"""Sign in with own ID and password (FR-17), sign out, the current user, and changing one's own password (FR-22)."""
from datetime import timedelta

from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import load_config
from ..core.database import get_db
from ..core.errors import ApiError
from ..core.security import SESSION_COOKIE, SESSION_MAX_AGE, create_session_token, hash_password, verify_password
from ..models import User
from ..services import change_log
from ..services.claims import utc_now
from .deps import current_user

router = APIRouter(prefix='/auth')

# Compared against when the login ID does not exist, so both failures take similar time.
_DUMMY_HASH = hash_password('not-a-real-password')

# Sign-in limit (user's decision, 2026-12-22): 3 wrong passwords in a row lock the ID for 3 minutes.
# A correct sign-in, or a manager setting a new password, clears the count.
MAX_FAILED_LOGINS = 3
LOCK_TIME = timedelta(minutes=3)


def locked_error() -> ApiError:
    return ApiError(429, 'LOGIN_LOCKED', 'Too many wrong passwords. This ID is locked for 3 minutes.')


class LoginIn(BaseModel):
    login_id: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=200)


# Shortest new password by role. The manager's matches app.set_password.
MIN_PASSWORD = {'manager': 12, 'staff': 8}


class PasswordIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=200)
    new_password: str = Field(min_length=1, max_length=200)


class UserOut(BaseModel):
    id: int
    name: str
    login_id: str
    email: str
    role: str


def user_out(user: User) -> UserOut:
    return UserOut(id=user.id, name=user.name, login_id=user.login_id, email=user.email, role=user.role)


def is_locked(user: User) -> bool:
    return bool(user.locked_until and user.locked_until > utc_now())


def count_wrong_password(db: Session, user: User) -> bool:
    """Count one wrong password and commit. True when this one locked the ID."""
    if user.locked_until:  # an old lock has run out: start counting again
        user.failed_logins, user.locked_until = 0, None
    user.failed_logins += 1
    locked = user.failed_logins >= MAX_FAILED_LOGINS
    if locked:
        user.failed_logins, user.locked_until = 0, utc_now() + LOCK_TIME
    db.commit()
    return locked


def start_session(response: Response, user: User) -> None:
    config = load_config()
    response.set_cookie(SESSION_COOKIE, create_session_token(config.session_secret, user.id, user.password_hash),
                        max_age=SESSION_MAX_AGE, httponly=True, samesite='lax', secure=config.session_cookie_secure,
                        path='/')


class AccountOut(BaseModel):
    name: str
    login_id: str
    role: str


@router.get('/accounts')
def accounts(db: Session = Depends(get_db)) -> list[AccountOut]:
    """Active accounts for the ID dropdown on the sign-in page (user's decision, 2026-12-22).
    Public on purpose: names and IDs only; the password is still required to sign in."""
    users = db.scalars(select(User).where(User.is_active.is_(True)))
    order = {'manager': 0, 'staff': 1}
    return [AccountOut(name=u.name, login_id=u.login_id, role=u.role)
            for u in sorted(users, key=lambda u: (order.get(u.role, 2), u.name.lower()))]


@router.post('/login')
def login(data: LoginIn, response: Response, db: Session = Depends(get_db)) -> UserOut:
    user = db.scalar(select(User).where(User.login_id == data.login_id.strip()))
    if user and is_locked(user):
        raise locked_error()  # checked before the password, so a locked ID cannot be guessed at all
    valid = verify_password(data.password, user.password_hash if user else _DUMMY_HASH)
    if user and not valid and count_wrong_password(db, user):
        raise locked_error()
    if not user or not valid or not user.is_active:
        raise ApiError(401, 'INVALID_LOGIN', 'The ID or password is incorrect.')
    if user.failed_logins or user.locked_until:
        user.failed_logins, user.locked_until = 0, None
        db.commit()
    start_session(response, user)
    return user_out(user)


@router.post('/password')
def change_password(data: PasswordIn, response: Response, user: User = Depends(current_user),
                    db: Session = Depends(get_db)) -> UserOut:
    """Change one's own password (FR-22). Wrong current passwords count towards the sign-in limit.
    This browser stays signed in; the person's other sessions end."""
    if is_locked(user):
        raise locked_error()
    if not verify_password(data.current_password, user.password_hash):
        if count_wrong_password(db, user):
            raise locked_error()
        # 422, not 401: the session is still valid.
        raise ApiError(422, 'WRONG_PASSWORD', 'The current password is incorrect.')
    if len(data.new_password.strip()) < MIN_PASSWORD[user.role]:
        raise ApiError(422, 'PASSWORD_TOO_SHORT', f'Use at least {MIN_PASSWORD[user.role]} characters.')
    if data.new_password == data.current_password:
        raise ApiError(422, 'SAME_PASSWORD', 'The new password must be different from the current one.')
    user.password_hash = hash_password(data.new_password)
    user.failed_logins, user.locked_until = 0, None
    change_log.record(db, actor=user, actor_type='user', target_type='user', target_id=user.id,
                      change_type='staff_account', before=user.name, after=user.name,
                      summary=f'{user.name} (ID {user.login_id}) changed their own password')
    db.commit()
    start_session(response, user)
    return user_out(user)


@router.post('/logout', status_code=204)
def logout(response: Response) -> Response:
    response.delete_cookie(SESSION_COOKIE, path='/')
    response.status_code = 204
    return response


@router.get('/me')
def me(user: User = Depends(current_user)) -> UserOut:
    return user_out(user)
