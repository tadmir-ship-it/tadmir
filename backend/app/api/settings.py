"""Staff accounts (FR-18) and claim categories (FR-19), manager only. Every change goes to the change log;
log rows never contain passwords or password hashes."""
import re

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from ..core.database import get_db
from ..core.errors import ApiError
from ..core.security import hash_password
from ..models import Category, Claim, User
from ..services import change_log
from ..services.claims import utc_now
from ..services.deadlines import OPEN_STATUSES
from .deps import require_manager

router = APIRouter()

EMAIL = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
LOGIN_ID = re.compile(r'^[A-Za-z0-9._-]{3,50}$')
ROLE_LABELS = {'manager': 'Manager', 'staff': 'Support staff'}


def field_error(field: str, message: str, kind: str = 'invalid') -> ApiError:
    """`type` lets the screen show its own text in the chosen language ('taken' = already used)."""
    return ApiError(422, 'VALIDATION_ERROR', 'Please check the highlighted fields.',
                    [{'field': field, 'type': kind, 'message': message}])


# ---------- Staff accounts ----------

class StaffBase(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=100)
    email: str = Field(max_length=254)
    login_id: str

    @field_validator('email')
    @classmethod
    def valid_email(cls, value: str) -> str:
        if not EMAIL.match(value):
            raise ValueError('Enter a valid email address.')
        return value

    @field_validator('login_id')
    @classmethod
    def valid_login_id(cls, value: str) -> str:
        if not LOGIN_ID.match(value):
            raise ValueError('Use 3–50 letters, numbers, dots, hyphens or underscores.')
        return value


class StaffCreate(StaffBase):
    password: str = Field(min_length=8, max_length=200)


class StaffUpdate(StaffBase):
    is_active: bool
    # Empty or missing keeps the current password.
    password: str | None = Field(default=None, max_length=200)

    @field_validator('password')
    @classmethod
    def valid_password(cls, value: str | None) -> str | None:
        if value in (None, ''):
            return None
        if len(value) < 8:
            raise ValueError('Use at least 8 characters.')
        return value


def staff_rows(db: Session) -> list[dict]:
    now = utc_now()
    open_counts = dict((assignee, (total, overdue)) for assignee, total, overdue in db.execute(
        select(Claim.assignee_id, func.count(), func.sum(case((Claim.due_at < now, 1), else_=0)))
        .where(Claim.status.in_(OPEN_STATUSES), Claim.assignee_id.is_not(None)).group_by(Claim.assignee_id)))
    users = db.scalars(select(User).order_by(User.role, User.is_active.desc(), User.name))
    rows = []
    for u in users:
        total, overdue = open_counts.get(u.id, (0, 0))
        rows.append({'id': u.id, 'name': u.name, 'email': u.email, 'login_id': u.login_id, 'role': u.role,
                     'is_active': u.is_active, 'open_claims': int(total) if u.role == 'staff' else None,
                     'overdue_claims': int(overdue or 0) if u.role == 'staff' else None,
                     'editable': u.role == 'staff'})
    return rows


def ensure_unique_login(db: Session, login_id: str, except_id: int | None = None) -> None:
    query = select(User.id).where(User.login_id == login_id)
    if except_id:
        query = query.where(User.id != except_id)
    if db.scalar(query):
        raise field_error('login_id', 'This ID is already used. Choose another one.', 'taken')


@router.get('/staff')
def list_staff(user: User = Depends(require_manager), db: Session = Depends(get_db)) -> list[dict]:
    return staff_rows(db)


@router.post('/staff', status_code=201)
def add_staff(data: StaffCreate, user: User = Depends(require_manager), db: Session = Depends(get_db)) -> list[dict]:
    ensure_unique_login(db, data.login_id)
    staff = User(name=data.name, email=data.email, login_id=data.login_id, role='staff',
                 password_hash=hash_password(data.password), is_active=True)
    db.add(staff)
    db.flush()
    change_log.record(db, actor=user, actor_type='user', target_type='user', target_id=staff.id,
                      change_type='staff_account', after=staff.name,
                      summary=f'Added staff account {staff.name} (ID {staff.login_id}, Support staff)')
    db.commit()
    return staff_rows(db)


@router.put('/staff/{staff_id}')
def edit_staff(staff_id: int, data: StaffUpdate, user: User = Depends(require_manager),
               db: Session = Depends(get_db)) -> list[dict]:
    staff = db.get(User, staff_id)
    if not staff or staff.role != 'staff':
        raise ApiError(404, 'NOT_FOUND', 'Staff account not found.')
    ensure_unique_login(db, data.login_id, except_id=staff.id)
    changes = []
    if data.name != staff.name:
        changes.append(f'name "{staff.name}" → "{data.name}"')
    if data.email != staff.email:
        changes.append('email changed')
    if data.login_id != staff.login_id:
        changes.append(f'ID {staff.login_id} → {data.login_id}')
    if data.is_active != staff.is_active:
        changes.append('reactivated' if data.is_active else 'deactivated')
    if data.password:
        changes.append('password reset')  # never the password itself
    if not changes:
        return staff_rows(db)
    before_name = staff.name
    staff.name, staff.email, staff.login_id, staff.is_active = data.name, data.email, data.login_id, data.is_active
    if data.password:
        staff.password_hash = hash_password(data.password)  # also ends this person's open sessions
        staff.failed_logins, staff.locked_until = 0, None  # a new password also lifts a sign-in lock
    change_log.record(db, actor=user, actor_type='user', target_type='user', target_id=staff.id,
                      change_type='staff_account', before=before_name, after=staff.name,
                      summary=f'Edited staff account {staff.name}: ' + ', '.join(changes))
    db.commit()
    return staff_rows(db)


# ---------- Categories ----------

class CategoryIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name_en: str = Field(min_length=1, max_length=100)
    name_ja: str = Field(min_length=1, max_length=100)


class CategoryUpdate(CategoryIn):
    is_active: bool


def category_rows(db: Session) -> list[dict]:
    counts = dict(db.execute(select(Claim.category_id, func.count()).group_by(Claim.category_id)).all())
    return [{'id': c.id, 'name_en': c.name_en, 'name_ja': c.name_ja, 'is_active': c.is_active,
             'claims': counts.get(c.id, 0)}
            for c in db.scalars(select(Category).order_by(Category.is_active.desc(), Category.sort_order, Category.id))]


def ensure_unique_category(db: Session, name_en: str, except_id: int | None = None) -> None:
    query = select(Category.id).where(func.lower(Category.name_en) == name_en.lower())
    if except_id:
        query = query.where(Category.id != except_id)
    if db.scalar(query):
        raise field_error('name_en', 'A category with this name already exists.', 'taken')


@router.get('/categories')
def list_categories(user: User = Depends(require_manager), db: Session = Depends(get_db)) -> list[dict]:
    return category_rows(db)


@router.post('/categories', status_code=201)
def add_category(data: CategoryIn, user: User = Depends(require_manager), db: Session = Depends(get_db)) -> list[dict]:
    ensure_unique_category(db, data.name_en)
    last = db.scalar(select(func.max(Category.sort_order))) or 0
    category = Category(name_en=data.name_en, name_ja=data.name_ja, is_active=True, sort_order=last + 1)
    db.add(category)
    db.flush()
    change_log.record(db, actor=user, actor_type='user', target_type='category', target_id=category.id,
                      change_type='category', after=category.name_en,
                      summary=f'Added category "{category.name_en}" / "{category.name_ja}"')
    db.commit()
    return category_rows(db)


@router.put('/categories/{category_id}')
def edit_category(category_id: int, data: CategoryUpdate, user: User = Depends(require_manager),
                  db: Session = Depends(get_db)) -> list[dict]:
    category = db.get(Category, category_id)
    if not category:
        raise ApiError(404, 'NOT_FOUND', 'Category not found.')
    ensure_unique_category(db, data.name_en, except_id=category.id)
    changes = []
    if data.name_en != category.name_en:
        changes.append(f'renamed "{category.name_en}" → "{data.name_en}"')
    if data.name_ja != category.name_ja:
        changes.append(f'Japanese name "{category.name_ja}" → "{data.name_ja}"')
    if data.is_active != category.is_active:
        changes.append('shown in the web form again' if data.is_active else 'removed from the web form')
    if not changes:
        return category_rows(db)
    before = category.name_en
    category.name_en, category.name_ja, category.is_active = data.name_en, data.name_ja, data.is_active
    change_log.record(db, actor=user, actor_type='user', target_type='category', target_id=category.id,
                      change_type='category', before=before, after=category.name_en,
                      summary=f'Category "{category.name_en}": ' + ', '.join(changes))
    db.commit()
    return category_rows(db)
