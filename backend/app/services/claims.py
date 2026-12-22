"""Creating claims from the customer web form (FR-01, FR-02, BR-02, BR-03, BR-08)."""
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..models import Claim
from . import change_log
from .deadlines import due_at


def utc_now() -> datetime:
    """Current UTC time without time zone, as stored in the database."""
    return datetime.now(UTC).replace(tzinfo=None)


def next_claim_number(db: Session, year: int) -> str:
    prefix = f'CLM-{year}-'
    last = db.scalar(select(func.max(Claim.claim_number)).where(Claim.claim_number.like(f'{prefix}%')))
    number = int(last.removeprefix(prefix)) + 1 if last else 1
    return f'{prefix}{number:04d}'


def create_claim(db: Session, *, name: str, email: str, phone: str | None, category_id: int, description: str,
                 order_number: str | None, language: str, now: datetime | None = None) -> Claim:
    """Save a new claim as New / Medium with its deadline and a "new claim" log entry.

    Two customers submitting at the same moment can get the same next number; the unique key rejects
    the second insert and we retry with a fresh number.
    """
    submitted = now or utc_now()
    for _ in range(5):
        claim = Claim(
            claim_number=next_claim_number(db, submitted.year), customer_name=name, customer_email=email,
            customer_phone=phone or None, category_id=category_id, description=description,
            order_number=order_number or None, status='new', priority='medium', language=language,
            submitted_at=submitted, due_at=due_at('medium', submitted),
        )
        db.add(claim)
        try:
            db.flush()
        except IntegrityError:
            db.rollback()
            continue
        change_log.record(db, actor=None, actor_type='customer', target_type='claim', target_id=claim.id,
                          change_type='new_claim', after='new',
                          summary=f'{claim.claim_number} submitted by {name} · status New, priority Medium')
        db.commit()
        return claim
    raise RuntimeError('Could not allocate a unique claim number.')
