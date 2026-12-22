"""Sign in with own ID and password (FR-17), sign out, and the current user."""
from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import load_config
from ..core.database import get_db
from ..core.errors import ApiError
from ..core.security import SESSION_COOKIE, SESSION_MAX_AGE, create_session_token, hash_password, verify_password
from ..models import User
from .deps import current_user

router = APIRouter(prefix='/auth')

# Compared against when the login ID does not exist, so both failures take similar time.
_DUMMY_HASH = hash_password('not-a-real-password')


class LoginIn(BaseModel):
    login_id: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=200)


class UserOut(BaseModel):
    id: int
    name: str
    login_id: str
    email: str
    role: str


def user_out(user: User) -> UserOut:
    return UserOut(id=user.id, name=user.name, login_id=user.login_id, email=user.email, role=user.role)


@router.post('/login')
def login(data: LoginIn, response: Response, db: Session = Depends(get_db)) -> UserOut:
    user = db.scalar(select(User).where(User.login_id == data.login_id.strip()))
    valid = verify_password(data.password, user.password_hash if user else _DUMMY_HASH)
    if not user or not valid or not user.is_active:
        raise ApiError(401, 'INVALID_LOGIN', 'The ID or password is incorrect.')
    config = load_config()
    response.set_cookie(SESSION_COOKIE, create_session_token(config.session_secret, user.id, user.password_hash),
                        max_age=SESSION_MAX_AGE, httponly=True, samesite='lax', secure=config.session_cookie_secure,
                        path='/')
    return user_out(user)


@router.post('/logout', status_code=204)
def logout(response: Response) -> Response:
    response.delete_cookie(SESSION_COOKIE, path='/')
    response.status_code = 204
    return response


@router.get('/me')
def me(user: User = Depends(current_user)) -> UserOut:
    return user_out(user)
