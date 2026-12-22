"""Create the first manager, two sample staff accounts and the default categories.

Run: docker compose run --rm backend python -m app.seed
Production: SEED_SAMPLE_STAFF=false creates only the manager and the categories.
Safe to run more than once: existing records are left as they are.
Temporary (Phase 1): Phase 5 adds screens to manage staff and categories (FR-18, FR-19).
"""
import os
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from .core.database import _session_factory
from .core.security import hash_password
from .models import Category, User

DEFAULT_CATEGORIES = [
    ('Product defect', '製品の不具合'),
    ('Delivery delay', '配送の遅れ'),
    ('Billing', '請求'),
    ('Service quality', 'サービス品質'),
    ('Other', 'その他'),
]


def seed(db: Session, password: str, manager_login: str, manager_name: str, manager_email: str,
         sample_staff: bool = True) -> dict:
    created = {'users': 0, 'categories': 0}
    accounts = [(manager_login, manager_name, manager_email, 'manager')]
    if sample_staff:
        accounts += [
            ('ken.watanabe', 'Ken Watanabe', 'ken.watanabe@example.com', 'staff'),
            ('aya.kobayashi', 'Aya Kobayashi', 'aya.kobayashi@example.com', 'staff'),
        ]
    for login_id, name, email, role in accounts:
        if db.scalar(select(User.id).where(User.login_id == login_id)) is None:
            db.add(User(login_id=login_id, name=name, email=email, role=role, password_hash=hash_password(password)))
            created['users'] += 1
    if db.scalar(select(Category.id).limit(1)) is None:
        for order, (name_en, name_ja) in enumerate(DEFAULT_CATEGORIES, start=1):
            db.add(Category(name_en=name_en, name_ja=name_ja, sort_order=order))
            created['categories'] += 1
    db.commit()
    return created


def main() -> int:
    password = os.environ.get('SEED_PASSWORD', '')
    if len(password) < 8:
        print('Set SEED_PASSWORD in .env (at least 8 characters) before seeding.', file=sys.stderr)
        return 1
    with _session_factory()() as db:
        created = seed(db, password, os.environ.get('SEED_MANAGER_LOGIN', 'manager'),
                       os.environ.get('SEED_MANAGER_NAME', 'Manager'),
                       os.environ.get('SEED_MANAGER_EMAIL', 'manager@example.com'),
                       sample_staff=os.environ.get('SEED_SAMPLE_STAFF', 'true').lower() != 'false')
    print(f"Seed done: {created['users']} new accounts, {created['categories']} new categories.")
    return 0


if __name__ == '__main__':
    sys.exit(main())
