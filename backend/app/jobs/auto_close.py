"""Auto-close job (FR-11, BR-06): Resolved claims close 7 days after they were resolved.

Run every few minutes: `python -m app.jobs.auto_close` (a Compose service locally, Cloud Scheduler on Cloud Run).
`--now 2026-12-29T00:00:00` runs it as if it were that UTC time, for testing only.
"""
import argparse
import logging
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.database import _session_factory
from ..models import Claim
from ..services import change_log
from ..services.claims import utc_now
from ..services.deadlines import AUTO_CLOSE_AFTER
from ..services.status import apply_status

log = logging.getLogger(__name__)


def close_resolved_claims(db: Session, now: datetime) -> list[str]:
    """Close every claim resolved at least 7 days ago. Returns the closed claim numbers; running again closes nothing more."""
    claims = db.scalars(select(Claim).where(Claim.status == 'resolved', Claim.resolved_at <= now - AUTO_CLOSE_AFTER)
                        .with_for_update()).all()
    for claim in claims:
        apply_status(claim, 'closed', now)
        change_log.record(db, actor=None, actor_type='system', target_type='claim', target_id=claim.id,
                          change_type='status', before='Resolved', after='Closed',
                          summary=f'{claim.claim_number}: Resolved → Closed (auto-close after 7 days)')
    db.commit()
    return [claim.claim_number for claim in claims]


def main() -> None:
    logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--now', type=datetime.fromisoformat, help='UTC time to run as (testing only)')
    args = parser.parse_args()
    with _session_factory()() as db:
        closed = close_resolved_claims(db, args.now or utc_now())
    log.info('Auto-close: %d claim(s) closed %s', len(closed), ' '.join(closed))


if __name__ == '__main__':
    main()
