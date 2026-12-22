"""Write one change log row per change (BR-08). The caller commits."""
from sqlalchemy.orm import Session

from ..models import ChangeLog, User


def record(db: Session, *, actor: User | None, actor_type: str, target_type: str, target_id: int, change_type: str,
           summary: str, before: str | None = None, after: str | None = None) -> ChangeLog:
    entry = ChangeLog(actor_type=actor_type, actor_user_id=actor.id if actor else None, target_type=target_type,
                      target_id=target_id, change_type=change_type, before_value=before, after_value=after,
                      summary=summary[:500])
    db.add(entry)
    return entry
