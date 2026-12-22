from datetime import timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Category, ChangeLog, Claim, User
from app.seed import seed
from app.services.claims import create_claim, utc_now
from app.services.deadlines import due_at

PASSWORD = 'test-password-123'


@pytest.fixture
def db_factory(mysql_connection):
    def make():
        return Session(bind=mysql_connection, join_transaction_mode='create_savepoint')
    with make() as db:
        seed(db, PASSWORD, 'manager', 'Test Manager', 'm@example.com')
    return make


def sign_in(client, login_id, password=PASSWORD):
    client.cookies.clear()
    return client.post('/api/auth/login', json={'login_id': login_id, 'password': password})


def add_claim(db, category, *, status='new', priority='medium', submitted_ago=timedelta(hours=1), resolved_after=None,
              assignee=None):
    now = utc_now()
    claim = create_claim(db, name='Known Customer', email='k@example.com', phone=None, category_id=category.id,
                         description='x', order_number=None, language='en', now=now - submitted_ago)
    claim.status, claim.priority = status, priority
    claim.due_at = due_at(priority, claim.submitted_at)
    claim.assignee_id = assignee.id if assignee else None
    if resolved_after is not None:
        claim.resolved_at = claim.submitted_at + resolved_after
    db.commit()
    return claim


@pytest.mark.mysql
def test_dashboard_matches_a_hand_count(mysql_client, db_factory):
    with db_factory() as db:
        cats = db.scalars(select(Category).order_by(Category.sort_order)).all()
        ken = db.scalar(select(User).where(User.login_id == 'ken.watanabe'))
        aya = db.scalar(select(User).where(User.login_id == 'aya.kobayashi'))
        add_claim(db, cats[0])                                                             # new, waiting
        add_claim(db, cats[0], submitted_ago=timedelta(days=4))                            # new, waiting, overdue
        add_claim(db, cats[1], status='in_progress', priority='high', submitted_ago=timedelta(days=2), assignee=ken)  # overdue
        add_claim(db, cats[1], status='in_progress', assignee=aya)
        add_claim(db, cats[0], status='resolved', submitted_ago=timedelta(days=10), resolved_after=timedelta(hours=12), assignee=ken)
        add_claim(db, cats[2], status='closed', submitted_ago=timedelta(days=30), resolved_after=timedelta(hours=36), assignee=ken)
        names = [c.name_en for c in cats]
    sign_in(mysql_client, 'manager')
    body = mysql_client.get('/api/dashboard').json()
    assert body['counts'] == {'new': 2, 'in_progress': 2, 'resolved': 1, 'closed': 1, 'overdue': 2}
    assert body['waiting_for_assignment'] == 2 and len(body['waiting']) == 2
    assert body['staff_in_progress'] == 2
    assert body['average_resolution_hours'] == 24.0 and body['resolved_count'] == 2  # (12 h + 36 h) / 2
    assert [(row['name'], row['count']) for row in body['by_category']] == [(names[0], 3), (names[1], 2), (names[2], 1)]
    assert all(row['name_ja'] for row in body['by_category'])
    assert len(body['overdue']) == 2 and all(row['overdue'] for row in body['overdue'])


@pytest.mark.mysql
def test_dashboard_with_no_claims(mysql_client, db_factory):
    sign_in(mysql_client, 'manager')
    body = mysql_client.get('/api/dashboard').json()
    assert body['average_resolution_hours'] is None and body['by_category'] == [] and body['counts']['new'] == 0


@pytest.mark.mysql
def test_staff_cannot_use_manager_tools(mysql_client, db_factory):
    sign_in(mysql_client, 'ken.watanabe')
    for path in ('/api/dashboard', '/api/staff', '/api/categories', '/api/change-logs'):
        assert mysql_client.get(path).status_code == 403, path
    assert mysql_client.post('/api/staff', json={'name': 'X', 'email': 'x@example.com', 'login_id': 'xxx',
                                                 'password': 'long-enough-1'}).status_code == 403
    assert mysql_client.post('/api/categories', json={'name_en': 'X', 'name_ja': 'X'}).status_code == 403


NEW_STAFF = {'name': 'New Person', 'email': 'new.person@example.com', 'login_id': 'new.person', 'password': 'first-pass-123'}


@pytest.mark.mysql
def test_add_staff_who_can_sign_in_and_log_has_no_password(mysql_client, db_factory):
    sign_in(mysql_client, 'manager')
    rows = mysql_client.post('/api/staff', json=NEW_STAFF).json()
    added = next(r for r in rows if r['login_id'] == 'new.person')
    assert added['role'] == 'staff' and added['is_active'] and added['open_claims'] == 0
    assert all(r['editable'] is (r['role'] == 'staff') for r in rows)
    assert 'password' not in str(rows) or all('password_hash' not in r for r in rows)

    assert mysql_client.post('/api/staff', json=NEW_STAFF).status_code == 422          # duplicate ID
    assert mysql_client.post('/api/staff', json={**NEW_STAFF, 'login_id': 'other', 'password': 'short'}).status_code == 422

    edit = {k: v for k, v in NEW_STAFF.items() if k != 'password'} | {'is_active': True, 'password': 'second-pass-456'}
    mysql_client.put(f"/api/staff/{added['id']}", json=edit)

    assert sign_in(mysql_client, 'new.person', 'first-pass-123').status_code == 401
    assert sign_in(mysql_client, 'new.person', 'second-pass-456').status_code == 200
    assert mysql_client.get('/api/auth/me').json()['role'] == 'staff'

    with db_factory() as db:
        logs = db.scalars(select(ChangeLog).where(ChangeLog.change_type == 'staff_account').order_by(ChangeLog.id)).all()
        assert len(logs) == 2 and 'password reset' in logs[1].summary
        text = ' '.join(f'{l.summary} {l.before_value} {l.after_value}' for l in logs)
        assert 'first-pass-123' not in text and 'second-pass-456' not in text and 'scrypt' not in text


@pytest.mark.mysql
def test_deactivated_staff_cannot_sign_in_and_managers_are_not_editable(mysql_client, db_factory):
    sign_in(mysql_client, 'manager')
    rows = mysql_client.get('/api/staff').json()
    ken = next(r for r in rows if r['login_id'] == 'ken.watanabe')
    manager = next(r for r in rows if r['role'] == 'manager')
    body = {'name': ken['name'], 'email': ken['email'], 'login_id': ken['login_id'], 'is_active': False}
    assert mysql_client.put(f"/api/staff/{ken['id']}", json=body).status_code == 200
    assert mysql_client.put(f"/api/staff/{manager['id']}", json={**body, 'login_id': 'mgr2'}).status_code == 404
    assert mysql_client.put(f"/api/staff/{ken['id']}", json={**body, 'login_id': 'aya.kobayashi'}).status_code == 422
    assert sign_in(mysql_client, 'ken.watanabe').status_code == 401


@pytest.mark.mysql
def test_categories_follow_the_web_form(mysql_client, db_factory):
    sign_in(mysql_client, 'manager')
    rows = mysql_client.post('/api/categories', json={'name_en': 'Packaging', 'name_ja': '梱包'}).json()
    packaging = next(r for r in rows if r['name_en'] == 'Packaging')
    assert 'Packaging' in [c['name_en'] for c in mysql_client.get('/api/public/categories').json()]
    assert mysql_client.post('/api/categories', json={'name_en': 'packaging', 'name_ja': 'x'}).status_code == 422

    with db_factory() as db:
        claim = add_claim(db, db.get(Category, packaging['id']))
        claim_id = claim.id
    mysql_client.put(f"/api/categories/{packaging['id']}", json={'name_en': 'Packaging damage', 'name_ja': '梱包', 'is_active': False})
    assert 'Packaging damage' not in [c['name_en'] for c in mysql_client.get('/api/public/categories').json()]
    assert mysql_client.get(f'/api/claims/{claim_id}').json()['category'] == 'Packaging damage'  # old claims keep it

    with db_factory() as db:
        logs = db.scalars(select(ChangeLog).where(ChangeLog.change_type == 'category').order_by(ChangeLog.id)).all()
        assert [l.after_value for l in logs] == ['Packaging', 'Packaging damage']
        assert 'removed from the web form' in logs[1].summary


@pytest.mark.mysql
def test_change_log_filters_and_paging(mysql_client, db_factory):
    with db_factory() as db:
        cat = db.scalars(select(Category)).first()
        claim = add_claim(db, cat)            # writes a "new_claim" row by the customer
        number = claim.claim_number
    sign_in(mysql_client, 'manager')
    mysql_client.post('/api/staff', json=NEW_STAFF)
    mysql_client.post('/api/categories', json={'name_en': 'Packaging', 'name_ja': '梱包'})
    manager_id = mysql_client.get('/api/auth/me').json()['id']

    everything = mysql_client.get('/api/change-logs').json()
    assert [r['change_type'] for r in everything['items']] == ['category', 'staff_account', 'new_claim']  # newest first
    assert everything['items'][2]['target_label'] == number and everything['items'][2]['actor_type'] == 'customer'
    assert everything['items'][1]['target_label'] == 'New Person' and everything['items'][0]['actor']['id'] == manager_id

    def types(**params):
        return [r['change_type'] for r in mysql_client.get('/api/change-logs', params=params).json()['items']]
    assert types(change_type='category') == ['category']
    assert types(actor='customer') == ['new_claim']
    assert types(actor=str(manager_id)) == ['category', 'staff_account']
    assert types(q='New Person') == ['staff_account']
    tomorrow = (utc_now() + timedelta(days=1)).isoformat()
    assert types(**{'from': tomorrow}) == []
    assert types(**{'to': tomorrow}) == ['category', 'staff_account', 'new_claim']
    newest = everything['items'][0]['id']
    assert types(before_id=newest) == ['staff_account', 'new_claim']
    assert everything['has_more'] is False


@pytest.mark.mysql
def test_change_log_loads_older_pages(mysql_client, db_factory):
    with db_factory() as db:
        cat = db.scalars(select(Category)).first()
        for _ in range(53):
            add_claim(db, cat)  # one "new claim" row each
    sign_in(mysql_client, 'manager')
    first = mysql_client.get('/api/change-logs').json()
    assert len(first['items']) == 50 and first['has_more'] is True
    second = mysql_client.get('/api/change-logs', params={'before_id': first['items'][-1]['id']}).json()
    assert len(second['items']) == 3 and second['has_more'] is False
    ids = [r['id'] for r in first['items'] + second['items']]
    assert ids == sorted(ids, reverse=True) and len(set(ids)) == 53
