"""Deadline rules (BR-03): limits count from the customer's submission time."""
from datetime import datetime, timedelta

PRIORITY_LIMITS = {
    'high': timedelta(hours=24),
    'medium': timedelta(days=3),
    'low': timedelta(days=7),
}


def due_at(priority: str, submitted_at: datetime) -> datetime:
    """Deadline for a priority. Changing the priority recalculates from submission, not from the change."""
    return submitted_at + PRIORITY_LIMITS[priority]


OPEN_STATUSES = ('new', 'in_progress')
AUTO_CLOSE_AFTER = timedelta(days=7)


def is_overdue(status: str, due: datetime, now: datetime) -> bool:
    """BR-04, BR-05: overdue only after the deadline has passed, and never once Resolved or Closed."""
    return status in OPEN_STATUSES and now > due


def auto_close_at(resolved_at: datetime | None) -> datetime | None:
    """BR-06: a Resolved claim closes 7 days after it was resolved."""
    return resolved_at + AUTO_CLOSE_AFTER if resolved_at else None
