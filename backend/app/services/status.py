"""Claim status moves (BR-01): New → In progress → Resolved; Resolved → In progress by hand.
Closed is set only by the auto-close job (BR-06), and a Closed claim never changes again."""
from datetime import datetime

from ..models import Claim

STATUS_LABELS = {'new': 'New', 'in_progress': 'In progress', 'resolved': 'Resolved', 'closed': 'Closed'}
MANUAL_MOVES = {
    'new': ('in_progress',),
    'in_progress': ('resolved',),
    'resolved': ('in_progress',),
    'closed': (),
}


def can_move(current: str, target: str) -> bool:
    return target in MANUAL_MOVES.get(current, ())


def apply_status(claim: Claim, target: str, now: datetime) -> None:
    """Change the status and keep resolved_at / closed_at in step. The caller checks the move first."""
    claim.status = target
    if target == 'resolved':
        claim.resolved_at = now          # starts the 7-day auto-close timer
    elif target == 'closed':
        claim.closed_at = now
    else:
        claim.resolved_at = None         # moving back to In progress stops the timer
