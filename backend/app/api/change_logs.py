"""Modified log (FR-21, BR-08), manager only: every change, newest first, loaded in pages of 50."""
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..core.database import get_db
from ..models import Category, ChangeLog, Claim, User
from ..models.entities import CHANGE_TYPES
from .claims import iso
from .deps import require_manager

router = APIRouter()

PAGE_SIZE = 50


def targets(db: Session, rows: list[ChangeLog]) -> dict:
    """Names for the Target column, fetched once per type."""
    ids = {kind: {r.target_id for r in rows if r.target_type == kind} for kind in ('claim', 'user', 'category')}
    labels = {}
    if ids['claim']:
        labels.update({('claim', i): n for i, n in db.execute(select(Claim.id, Claim.claim_number).where(Claim.id.in_(ids['claim'])))})
    if ids['user']:
        labels.update({('user', i): n for i, n in db.execute(select(User.id, User.name).where(User.id.in_(ids['user'])))})
    if ids['category']:
        labels.update({('category', i): n for i, n in db.execute(select(Category.id, Category.name_en).where(Category.id.in_(ids['category'])))})
    return labels


@router.get('/change-logs')
def change_logs(
    q: str = Query(default='', max_length=100),
    change_type: Literal[CHANGE_TYPES] | None = None,  # type: ignore[valid-type]
    actor: str | None = Query(default=None, pattern=r'^(system|customer|\d+)$'),
    date_from: datetime | None = Query(default=None, alias='from'),
    date_to: datetime | None = Query(default=None, alias='to'),
    before_id: int | None = None,
    user: User = Depends(require_manager),
    db: Session = Depends(get_db),
) -> dict:
    """`from` / `to` are UTC times (the browser turns the chosen local day into them); `before_id` loads older rows."""
    query = select(ChangeLog).options(selectinload(ChangeLog.actor))
    if q.strip():
        query = query.where(ChangeLog.summary.like(f'%{q.strip()}%'))
    if change_type:
        query = query.where(ChangeLog.change_type == change_type)
    if actor in ('system', 'customer'):
        query = query.where(ChangeLog.actor_type == actor)
    elif actor:
        query = query.where(ChangeLog.actor_user_id == int(actor))
    if date_from:
        query = query.where(ChangeLog.created_at >= date_from.replace(tzinfo=None))
    if date_to:
        query = query.where(ChangeLog.created_at < date_to.replace(tzinfo=None))
    if before_id:
        query = query.where(ChangeLog.id < before_id)
    rows = db.scalars(query.order_by(ChangeLog.id.desc()).limit(PAGE_SIZE + 1)).all()
    more = len(rows) > PAGE_SIZE
    rows = rows[:PAGE_SIZE]
    labels = targets(db, rows)
    return {
        'items': [{
            'id': r.id, 'created_at': iso(r.created_at), 'actor_type': r.actor_type,
            'actor': {'id': r.actor.id, 'name': r.actor.name} if r.actor else None,
            'target_type': r.target_type, 'target_id': r.target_id,
            'target_label': labels.get((r.target_type, r.target_id)),
            'change_type': r.change_type, 'before': r.before_value, 'after': r.after_value, 'summary': r.summary,
        } for r in rows],
        'has_more': more,
    }
