"""Set a new password for one account, for example the manager (who has no password screen).

Run on Cloud Run as the job claim-crm-set-password, with NEW_PASSWORD from Secret Manager.
Locally: docker compose run --rm -e NEW_PASSWORD=... backend python -m app.set_password manager
The password is never printed or logged; the Modified log records only that it was reset.
"""
import os
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from .core.database import _session_factory
from .core.security import hash_password
from .models import User
from .services import change_log

MIN_LENGTH = 12


def set_password(db: Session, login_id: str, password: str) -> bool:
    user = db.scalar(select(User).where(User.login_id == login_id))
    if user is None:
        return False
    user.password_hash = hash_password(password)  # also ends this person's open sessions
    user.failed_logins, user.locked_until = 0, None
    change_log.record(db, actor=None, actor_type='system', target_type='user', target_id=user.id,
                      change_type='staff_account', before=user.name, after=user.name,
                      summary=f'Password reset for {user.name} (ID {user.login_id}) by an administrator')
    db.commit()
    return True


def main(argv: list[str]) -> int:
    login_id = argv[0] if argv else 'manager'
    password = os.environ.get('NEW_PASSWORD', '').strip()
    if len(password) < MIN_LENGTH:
        print(f'Set NEW_PASSWORD (at least {MIN_LENGTH} characters).', file=sys.stderr)
        return 1
    with _session_factory()() as db:
        if not set_password(db, login_id, password):
            print(f'No account with ID {login_id}.', file=sys.stderr)
            return 1
    print(f'Password updated for {login_id}; sign-in lock cleared.')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
