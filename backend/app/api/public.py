"""Public endpoints for the customer web form. No login (FR-01)."""
import re
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import load_config
from ..core.database import get_db
from ..core.errors import ApiError
from ..models import Category
from ..services.captcha import verify_captcha
from ..services.claims import create_claim
from ..services.mail import confirmation_email, send_mail

router = APIRouter(prefix='/public')

EMAIL_PATTERN = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')


class CategoryOut(BaseModel):
    id: int
    name_en: str
    name_ja: str


class ClaimIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=254)
    phone: str | None = Field(default=None, max_length=30)
    category_id: int
    description: str = Field(min_length=1, max_length=5000)
    order_number: str | None = Field(default=None, max_length=100)
    language: Literal['en', 'ja'] = 'en'
    captcha_token: str = Field(default='', max_length=4096)

    @field_validator('email')
    @classmethod
    def email_format(cls, value: str) -> str:
        if not EMAIL_PATTERN.match(value):
            raise ValueError('Enter a valid email address.')
        return value


class ClaimCreated(BaseModel):
    claim_number: str
    email: str


@router.get('/config')
def public_config() -> dict:
    config = load_config()
    return {'turnstile_site_key': config.turnstile_site_key, 'home_url': config.public_home_url}


@router.get('/categories')
def categories(db: Session = Depends(get_db)) -> list[CategoryOut]:
    rows = db.scalars(select(Category).where(Category.is_active.is_(True)).order_by(Category.sort_order, Category.id))
    return [CategoryOut(id=c.id, name_en=c.name_en, name_ja=c.name_ja) for c in rows]


@router.post('/claims', status_code=201)
def submit_claim(data: ClaimIn, request: Request, background: BackgroundTasks,
                 db: Session = Depends(get_db)) -> ClaimCreated:
    category = db.get(Category, data.category_id)
    if not category or not category.is_active:
        raise ApiError(422, 'VALIDATION_ERROR', 'Please check the highlighted fields.',
                       [{'field': 'category_id', 'type': 'invalid', 'message': 'Choose a category.'}])
    config = load_config()
    client_ip = request.client.host if request.client else None
    if not verify_captcha(config.turnstile_secret_key, data.captcha_token, client_ip):
        raise ApiError(400, 'CAPTCHA_FAILED', 'Please complete the spam check and try again.')

    claim = create_claim(db, name=data.name, email=data.email, phone=data.phone, category_id=category.id,
                         description=data.description, order_number=data.order_number, language=data.language)
    subject, body = confirmation_email(claim.claim_number, claim.customer_name, claim.language)
    # Sent after the response so a slow mail server never delays or fails the submission.
    background.add_task(send_mail, config.mail, claim.customer_email, subject, body)
    return ClaimCreated(claim_number=claim.claim_number, email=claim.customer_email)
