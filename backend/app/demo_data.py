"""Add or remove clearly marked demo data: 3 staff accounts and 20 claims with notes and log entries.

Add:    python -m app.demo_data          (DEMO_STAFF_PASSWORD = the staff password, at least 8 characters)
Remove: python -m app.demo_data --remove
Demo records are recognised by the e-mail domain demo.example.com; real records are never touched.
Running "add" again does nothing while demo claims exist. Times are relative to now, so the dashboard
shows a realistic mix (new, in progress, overdue, resolved, closed).
"""
import os
import sys
from datetime import datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .core.database import _session_factory
from .core.security import hash_password
from .models import Category, ChangeLog, Claim, ClaimNote, User
from .services import change_log
from .services.claims import next_claim_number, utc_now
from .services.deadlines import due_at
from .services.status import STATUS_LABELS

DEMO_DOMAIN = '@demo.example.com'
PRIORITY_LABELS = {'high': 'High', 'medium': 'Medium', 'low': 'Low'}
DEMO_STAFF = [  # login ID, name
    ('ken.watanabe', 'Ken Watanabe'),
    ('aya.kobayashi', 'Aya Kobayashi'),
    ('yuki.sato', 'Yuki Sato'),
]

# days ago submitted, customer, language, category (sort order), priority, final status, staff (index or None), text, order
CLAIMS = [
    (13.0, '山田 太郎', 'ja', 1, 'medium', 'closed', 0, '購入した電気ケトルの電源が入りません。', 'ORD-50112'),
    (12.5, 'Emily Carter', 'en', 2, 'low', 'closed', 1, 'My parcel arrived five days later than promised.', 'ORD-50140'),
    (12.0, '鈴木 花子', 'ja', 3, 'medium', 'closed', 2, '同じ注文が二重に請求されています。', 'ORD-50151'),
    (11.0, 'Daniel Kim', 'en', 4, 'high', 'closed', 0, 'The support agent on the phone was rude and hung up.', None),
    (10.5, '高橋 健', 'ja', 1, 'medium', 'closed', 1, 'ヘッドホンの左側から音が出ません。', 'ORD-50203'),
    (6.0, 'Sophie Martin', 'en', 1, 'medium', 'resolved', 2, 'The blender lid cracked after one use.', 'ORD-50288'),
    (5.5, '伊藤 美咲', 'ja', 2, 'low', 'resolved', 0, '配送予定日を過ぎても荷物が届きません。', 'ORD-50301'),
    (5.0, 'James Wilson', 'en', 3, 'high', 'resolved', 1, 'I was charged after cancelling my subscription.', None),
    (4.5, '渡辺 翔', 'ja', 5, 'medium', 'resolved', 2, '取扱説明書が同梱されていませんでした。', 'ORD-50330'),
    (4.0, 'Olivia Brown', 'en', 4, 'low', 'resolved', 0, 'Nobody replied to my e-mail for a week.', None),
    (3.5, '中村 さくら', 'ja', 1, 'medium', 'in_progress', 1, '炊飯器の表示パネルが点滅したまま操作できません。', 'ORD-50377'),
    (3.0, 'Michael Lee', 'en', 2, 'high', 'in_progress', 2, 'Delivery marked as delivered but I never received it.', 'ORD-50391'),
    (2.5, '小林 大輔', 'ja', 3, 'medium', 'in_progress', 0, '領収書の宛名が間違っています。', 'ORD-50402'),
    (2.0, 'Grace Taylor', 'en', 1, 'low', 'in_progress', 1, 'The vacuum cleaner battery lasts only 5 minutes.', 'ORD-50418'),
    (1.5, '加藤 由美', 'ja', 4, 'high', 'in_progress', 2, '店舗スタッフの説明が不十分でした。', None),
    (1.0, 'Lucas Garcia', 'en', 5, 'medium', 'in_progress', 0, 'The product colour is different from the website photo.', 'ORD-50440'),
    (4.2, '吉田 拓也', 'ja', 1, 'medium', 'new', None, '電子レンジから異音がします。', 'ORD-50325'),
    (0.8, 'Hannah Davis', 'en', 3, 'medium', 'new', None, 'I need a corrected invoice for my company.', 'ORD-50452'),
    (0.4, '山本 陽菜', 'ja', 2, 'medium', 'new', None, '配送業者の連絡先を教えてください。', 'ORD-50460'),
    (0.1, 'Noah Thompson', 'en', 1, 'medium', 'new', None, 'The charger gets very hot while charging.', 'ORD-50471'),
]
NOTES = {
    'ja': ['お客様に電話で状況を確認しました。', '交換品の手配を進めています。'],
    'en': ['Called the customer to confirm the details.', 'Arranged a replacement with the warehouse.'],
}


def is_demo_email(column):
    return column.like(f'%{DEMO_DOMAIN}')


def _log(db, when: datetime, **fields) -> None:
    change_log.record(db, **fields).created_at = when


def add(db: Session, staff_password: str, now: datetime | None = None) -> dict:
    now = now or utc_now()
    if db.scalar(select(Claim.id).where(is_demo_email(Claim.customer_email)).limit(1)) is not None:
        return {'staff': 0, 'claims': 0}
    manager = db.scalar(select(User).where(User.role == 'manager', User.is_active.is_(True)).order_by(User.id))
    categories = db.scalars(select(Category).order_by(Category.sort_order, Category.id)).all()
    if manager is None or not categories:
        raise RuntimeError('Run the seed first: a manager and categories are needed.')
    created_staff, staff = 0, []
    for login_id, name in DEMO_STAFF:
        user = db.scalar(select(User).where(User.login_id == login_id))
        if user is None:
            user = User(login_id=login_id, name=name, email=login_id + DEMO_DOMAIN, role='staff',
                        password_hash=hash_password(staff_password), is_active=True)
            db.add(user)
            db.flush()
            _log(db, now - timedelta(days=14), actor=manager, actor_type='user', target_type='user',
                 target_id=user.id, change_type='staff_account', after=name,
                 summary=f'Added staff account {name} (ID {login_id}, Support staff)')
            created_staff += 1
        staff.append(user)

    for days, name, lang, cat, priority, final, who, text, order in sorted(CLAIMS, key=lambda c: -c[0]):
        submitted = now - timedelta(days=days)
        category = categories[min(cat, len(categories)) - 1]
        email = name.lower().replace(' ', '.') if lang == 'en' else f'customer{len(name)}{int(days * 10)}'
        claim = Claim(claim_number=next_claim_number(db, submitted.year), customer_name=name,
                      customer_email=email + DEMO_DOMAIN, customer_phone='090-0000-0000', category_id=category.id,
                      description=text, order_number=order, status='new', priority='medium', language=lang,
                      submitted_at=submitted, due_at=due_at('medium', submitted))
        db.add(claim)
        db.flush()
        num = claim.claim_number
        claim_log = dict(target_type='claim', target_id=claim.id)
        _log(db, submitted, actor=None, actor_type='customer', change_type='new_claim', after='new',
             summary=f'{num} submitted by {name} · status New, priority Medium', **claim_log)
        if priority != 'medium':
            claim.priority, claim.due_at = priority, due_at(priority, submitted)
            _log(db, submitted + timedelta(minutes=30), actor=manager, actor_type='user', change_type='priority',
                 before='medium', after=priority,
                 summary=f'{num}: priority Medium → {PRIORITY_LABELS[priority]}', **claim_log)
        if who is None:
            continue
        person = staff[who]
        claim.assignee_id = person.id
        _log(db, submitted + timedelta(hours=1), actor=manager, actor_type='user', change_type='assignment',
             after=person.name, summary=f'{num}: assigned to {person.name}', **claim_log)
        steps = ['in_progress'] + (['resolved'] if final in ('resolved', 'closed') else [])
        when = submitted + timedelta(hours=3)
        before = 'new'
        for i, target in enumerate(steps):
            _log(db, when, actor=person, actor_type='user', change_type='status', before=before, after=target,
                 summary=f'{num}: {STATUS_LABELS[before]} → {STATUS_LABELS[target]}', **claim_log)
            if target == 'in_progress':
                body = NOTES[lang][0]
                db.add(ClaimNote(claim_id=claim.id, author_id=person.id, body=body, created_at=when + timedelta(minutes=20)))
                _log(db, when + timedelta(minutes=20), actor=person, actor_type='user', change_type='note', after=body,
                     summary=f'{num}: note added — {body}', **claim_log)
            before, when = target, when + timedelta(hours=20)
        claim.status = before
        if before == 'resolved':
            claim.resolved_at = when - timedelta(hours=20)
        if final == 'closed':
            closed = claim.resolved_at + timedelta(days=7)
            claim.status, claim.closed_at = 'closed', closed
            _log(db, closed, actor=None, actor_type='system', change_type='status', before='resolved', after='closed',
                 summary=f'{num}: Resolved → Closed (auto-close after 7 days)', **claim_log)
    db.commit()
    return {'staff': created_staff, 'claims': len(CLAIMS)}


def remove(db: Session) -> dict:
    claim_ids = db.scalars(select(Claim.id).where(is_demo_email(Claim.customer_email))).all()
    if claim_ids:
        db.execute(delete(ClaimNote).where(ClaimNote.claim_id.in_(claim_ids)))
        db.execute(delete(ChangeLog).where(ChangeLog.target_type == 'claim', ChangeLog.target_id.in_(claim_ids)))
        db.execute(delete(Claim).where(Claim.id.in_(claim_ids)))
    removed, kept = 0, 0
    for user in db.scalars(select(User).where(is_demo_email(User.email), User.role == 'staff')).all():
        still_used = db.scalar(select(Claim.id).where(Claim.assignee_id == user.id).limit(1)) or \
            db.scalar(select(ClaimNote.id).where(ClaimNote.author_id == user.id).limit(1)) or \
            db.scalar(select(ChangeLog.id).where(ChangeLog.actor_user_id == user.id).limit(1))
        if still_used:  # someone used this account on real claims: keep the history, just switch it off
            user.is_active = False
            kept += 1
            continue
        db.execute(delete(ChangeLog).where(ChangeLog.target_type == 'user', ChangeLog.target_id == user.id))
        db.delete(user)
        removed += 1
    db.commit()
    return {'claims': len(claim_ids), 'staff_removed': removed, 'staff_deactivated': kept}


def main(argv: list[str]) -> int:
    with _session_factory()() as db:
        if '--remove' in argv:
            result = remove(db)
            print(f"Demo data removed: {result['claims']} claims, {result['staff_removed']} staff accounts"
                  f" ({result['staff_deactivated']} deactivated because real claims use them).")
            return 0
        password = os.environ.get('DEMO_STAFF_PASSWORD', '').strip()
        if len(password) < 8:
            print('Set DEMO_STAFF_PASSWORD (at least 8 characters).', file=sys.stderr)
            return 1
        result = add(db, password)
    if not result['claims']:
        print('Demo data already present: nothing added. Remove it first to add it again.')
    else:
        print(f"Demo data added: {result['staff']} staff accounts, {result['claims']} claims.")
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
