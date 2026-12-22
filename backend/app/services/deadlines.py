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
