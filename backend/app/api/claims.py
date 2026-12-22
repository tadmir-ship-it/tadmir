"""Claims for signed-in users: list and detail (FR-04, FR-05), assignment (FR-06), priority (FR-07), overdue (FR-12).

Managers see every claim; staff see only claims assigned to them. A staff member asking for someone
else's claim gets 404, so the API does not reveal that the claim exists.
"""
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import Select, and_, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..core.database import get_db
from ..core.errors import ApiError
from ..models import ChangeLog, Claim, ClaimNote, User
from ..services import change_log
from ..services.claims import utc_now
from ..services.deadlines import OPEN_STATUSES, auto_close_at, due_at, is_overdue
from .deps import current_user, require_manager

router = APIRouter()

PAGE_SIZE = 20
PRIORITY_LABELS = {'high': 'High', 'medium': 'Medium', 'low': 'Low'}
TABS = ('open', 'new', 'in_progress', 'resolved', 'closed', 'overdue')


def iso(value: datetime | None) -> str | None:
    """UTC timestamps with a Z, so browsers show them in local time."""
    return value.isoformat(timespec='seconds') + 'Z' if value else None


class Person(BaseModel):
    id: int
    name: str


def person(user: User | None) -> Person | None:
    return Person(id=user.id, name=user.name) if user else None


class ClaimRow(BaseModel):
    id: int
    claim_number: str
    customer_name: str
    category: str
    status: str
    priority: str
    assignee: Person | None
    submitted_at: str
    due_at: str
    overdue: bool
    auto_close_at: str | None


def claim_row(claim: Claim, now: datetime) -> ClaimRow:
    return ClaimRow(
        id=claim.id, claim_number=claim.claim_number, customer_name=claim.customer_name,
        category=claim.category.name_en, status=claim.status, priority=claim.priority,
        assignee=person(claim.assignee), submitted_at=iso(claim.submitted_at), due_at=iso(claim.due_at),
        overdue=is_overdue(claim.status, claim.due_at, now),
        auto_close_at=iso(auto_close_at(claim.resolved_at)) if claim.status == 'resolved' else None,
    )


def visible_claims(user: User) -> Select:
    query = select(Claim)
    if user.role != 'manager':
        query = query.where(Claim.assignee_id == user.id)
    return query


def tab_condition(tab: str, now: datetime):
    if tab == 'open':
        return Claim.status.in_(OPEN_STATUSES)
    if tab == 'overdue':
        return and_(Claim.status.in_(OPEN_STATUSES), Claim.due_at < now)
    return Claim.status == tab


def load_visible_claim(db: Session, user: User, claim_id: int) -> Claim:
    claim = db.scalar(visible_claims(user).where(Claim.id == claim_id))
    if not claim:
        raise ApiError(404, 'NOT_FOUND', 'Claim not found.')
    return claim


@router.get('/claims')
def list_claims(
    tab: Literal['open', 'new', 'in_progress', 'resolved', 'closed', 'overdue'] = 'open',
    q: str = Query(default='', max_length=100),
    priority: Literal['high', 'medium', 'low'] | None = None,
    category_id: int | None = None,
    assignee: str | None = Query(default=None, pattern=r'^(unassigned|\d+)$'),
    page: int = Query(default=1, ge=1),
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> dict:
    now = utc_now()
    filters = []
    if q.strip():
        term = f'%{q.strip()}%'
        filters.append(or_(Claim.claim_number.like(term), Claim.customer_name.like(term),
                           Claim.customer_email.like(term), Claim.order_number.like(term)))
    if priority:
        filters.append(Claim.priority == priority)
    if category_id:
        filters.append(Claim.category_id == category_id)
    if assignee == 'unassigned':
        filters.append(Claim.assignee_id.is_(None))
    elif assignee:
        filters.append(Claim.assignee_id == int(assignee))

    base = visible_claims(user).where(*filters)
    counts = {name: db.scalar(select(func.count()).select_from(base.where(tab_condition(name, now)).subquery()))
              for name in TABS}
    query = (base.where(tab_condition(tab, now))
             .options(selectinload(Claim.category), selectinload(Claim.assignee))
             .order_by(Claim.submitted_at.desc(), Claim.id.desc())
             .offset((page - 1) * PAGE_SIZE).limit(PAGE_SIZE))
    items = [claim_row(claim, now) for claim in db.scalars(query)]
    return {'items': items, 'total': counts[tab], 'page': page, 'page_size': PAGE_SIZE, 'counts': counts}


@router.get('/claims/{claim_id}')
def claim_detail(claim_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    now = utc_now()
    claim = load_visible_claim(db, user, claim_id)
    notes = db.scalars(select(ClaimNote).where(ClaimNote.claim_id == claim.id)
                       .options(selectinload(ClaimNote.author)).order_by(ClaimNote.created_at.desc(), ClaimNote.id.desc()))
    history = db.scalars(select(ChangeLog).where(ChangeLog.target_type == 'claim', ChangeLog.target_id == claim.id)
                         .options(selectinload(ChangeLog.actor)).order_by(ChangeLog.created_at.desc(), ChangeLog.id.desc()))
    return {
        **claim_row(claim, now).model_dump(),
        'category_id': claim.category_id,
        'customer_email': claim.customer_email,
        'customer_phone': claim.customer_phone,
        'order_number': claim.order_number,
        'description': claim.description,
        'resolved_at': iso(claim.resolved_at),
        'notes': [{'id': n.id, 'author': person(n.author), 'body': n.body, 'created_at': iso(n.created_at)} for n in notes],
        'history': [{'id': h.id, 'change_type': h.change_type, 'actor_type': h.actor_type, 'actor': person(h.actor),
                     'before': h.before_value, 'after': h.after_value, 'summary': h.summary,
                     'created_at': iso(h.created_at)} for h in history],
    }


@router.get('/assignees')
def assignees(user: User = Depends(require_manager), db: Session = Depends(get_db)) -> list[Person]:
    """Active staff a manager can assign claims to."""
    rows = db.scalars(select(User).where(User.role == 'staff', User.is_active.is_(True)).order_by(User.name))
    return [Person(id=u.id, name=u.name) for u in rows]


class AssigneeIn(BaseModel):
    assignee_id: int


class PriorityIn(BaseModel):
    priority: Literal['high', 'medium', 'low']


@router.patch('/claims/{claim_id}/assignee')
def assign_claim(claim_id: int, data: AssigneeIn, user: User = Depends(require_manager),
                 db: Session = Depends(get_db)) -> dict:
    claim = load_visible_claim(db, user, claim_id)
    staff = db.get(User, data.assignee_id)
    if not staff or staff.role != 'staff' or not staff.is_active:
        raise ApiError(422, 'VALIDATION_ERROR', 'Please check the highlighted fields.',
                       [{'field': 'assignee_id', 'type': 'invalid', 'message': 'Choose an active staff member.'}])
    previous = claim.assignee
    if previous and previous.id == staff.id:
        return claim_detail(claim.id, user, db)
    claim.assignee_id = staff.id
    summary = (f'{claim.claim_number}: reassigned {previous.name} → {staff.name}' if previous
               else f'{claim.claim_number}: assigned to {staff.name}')
    change_log.record(db, actor=user, actor_type='user', target_type='claim', target_id=claim.id,
                      change_type='assignment', before=previous.name if previous else None, after=staff.name,
                      summary=summary)
    db.commit()
    return claim_detail(claim.id, user, db)


@router.patch('/claims/{claim_id}/priority')
def set_priority(claim_id: int, data: PriorityIn, user: User = Depends(require_manager),
                 db: Session = Depends(get_db)) -> dict:
    claim = load_visible_claim(db, user, claim_id)
    if claim.priority == data.priority:
        return claim_detail(claim.id, user, db)
    before = claim.priority
    claim.priority = data.priority
    claim.due_at = due_at(data.priority, claim.submitted_at)  # BR-03: recalculated from submission
    change_log.record(db, actor=user, actor_type='user', target_type='claim', target_id=claim.id,
                      change_type='priority', before=PRIORITY_LABELS[before], after=PRIORITY_LABELS[data.priority],
                      summary=f'{claim.claim_number}: priority {PRIORITY_LABELS[before]} → {PRIORITY_LABELS[data.priority]}')
    db.commit()
    return claim_detail(claim.id, user, db)
