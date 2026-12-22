"""Manager dashboard (FR-13 to FR-16). Every figure is calculated from the claims at request time."""
from fastapi import APIRouter, Depends
from sqlalchemy import func, literal_column, select
from sqlalchemy.orm import Session, selectinload

from ..core.database import get_db
from ..models import Category, Claim, User
from ..services.claims import utc_now
from ..services.deadlines import OPEN_STATUSES
from .claims import claim_row
from .deps import require_manager

router = APIRouter()


@router.get('/dashboard')
def dashboard(user: User = Depends(require_manager), db: Session = Depends(get_db)) -> dict:
    now = utc_now()
    by_status = dict(db.execute(select(Claim.status, func.count()).group_by(Claim.status)).all())
    counts = {status: by_status.get(status, 0) for status in ('new', 'in_progress', 'resolved', 'closed')}

    with_rows = selectinload(Claim.category), selectinload(Claim.assignee)
    overdue = db.scalars(select(Claim).where(Claim.status.in_(OPEN_STATUSES), Claim.due_at < now)
                         .options(*with_rows).order_by(Claim.due_at)).all()
    waiting = db.scalars(select(Claim).where(Claim.status == 'new', Claim.assignee_id.is_(None))
                         .options(*with_rows).order_by(Claim.submitted_at)).all()
    staff_in_progress = db.scalar(select(func.count(func.distinct(Claim.assignee_id)))
                                  .where(Claim.status == 'in_progress', Claim.assignee_id.is_not(None)))

    # FR-15: every status, all time. Categories with no claims are left out.
    by_category = db.execute(
        select(Category.name_en, Category.name_ja, func.count(Claim.id)).join(Claim, Claim.category_id == Category.id)
        .group_by(Category.id, Category.name_en, Category.name_ja).order_by(func.count(Claim.id).desc(), Category.name_en)).all()

    # BR-07: average time from submission to Resolved, over every claim that reached Resolved
    # (Resolved and Closed claims; a claim moved back to In progress counts again once it is resolved).
    seconds = func.timestampdiff(literal_column('SECOND'), Claim.submitted_at, Claim.resolved_at)
    average, resolved_count = db.execute(
        select(func.avg(seconds), func.count(Claim.id)).where(Claim.resolved_at.is_not(None))).one()

    return {
        'generated_at': now.isoformat(timespec='seconds') + 'Z',
        'counts': {**counts, 'overdue': len(overdue)},
        'waiting_for_assignment': len(waiting),
        'staff_in_progress': staff_in_progress,
        'average_resolution_hours': round(float(average) / 3600, 1) if average is not None else None,
        'resolved_count': resolved_count,
        'by_category': [{'name': name, 'name_ja': name_ja, 'count': count} for name, name_ja, count in by_category],
        'overdue': [claim_row(c, now) for c in overdue],
        'waiting': [claim_row(c, now) for c in waiting],
    }
