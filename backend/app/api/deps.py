"""Shared request dependencies: the signed-in user and role checks."""
from fastapi import Depends, Request
from sqlalchemy.orm import Session

from ..core.config import load_config
from ..core.database import get_db
from ..core.errors import ApiError
from ..core.security import SESSION_COOKIE, password_marker, read_session_token
from ..models import User


def current_user(request: Request, db: Session = Depends(get_db)) -> User:
    payload = read_session_token(load_config().session_secret, request.cookies.get(SESSION_COOKIE, ''))
    user = db.get(User, payload['uid']) if payload else None
    if not user or not user.is_active or payload.get('pwd') != password_marker(user.password_hash):
        raise ApiError(401, 'UNAUTHENTICATED', 'Please sign in.')
    return user


def require_manager(user: User = Depends(current_user)) -> User:
    if user.role != 'manager':
        raise ApiError(403, 'FORBIDDEN', 'Only managers can do this.')
    return user
