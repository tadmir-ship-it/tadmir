from datetime import timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Category, ChangeLog, Claim, User
from app.seed import seed
from app.services.claims import create_claim, utc_now

PASSWORD = 'test-password-123'


@pytest.fixture
def data(mysql_connection):
    """Manager, two staff, and three claims: one for Ken, one for Aya, one unassigned and overdue."""
    with Session(bind=mysql_connection, join_transaction_mode='create_savepoint') as db:
        seed(db, PASSWORD, 'manager', 'Test Manager', 'm@example.com')
        users = {u.login_id: u for u in db.scalars(select(User))}
        category = db.scalars(select(Category).order_by(Category.sort_order)).first()
        now = utc_now()
        claims = {}
        for key, name, submitted_days_ago in [('ken', 'Ken Customer', 1), ('aya', 'Aya Customer', 1), ('late', 'Late Customer', 4)]:
            claims[key] = create_claim(db, name=name, email=f'{key}@example.com', phone=None, category_id=category.id,
                                       description='Problem', order_number=None, language='en',
                                       now=now - timedelta(days=submitted_days_ago))
        claims['ken'].assignee_id = users['ken.watanabe'].id
        claims['aya'].assignee_id = users['aya.kobayashi'].id
        db.commit()
        return {'claims': {k: c.id for k, c in claims.items()}, 'users': {k: u.id for k, u in users.items()},
                'numbers': {k: c.claim_number for k, c in claims.items()},
                'db': lambda: Session(bind=mysql_connection, join_transaction_mode='create_savepoint')}


def sign_in(client, login_id):
    client.cookies.clear()
    assert client.post('/api/auth/login', json={'login_id': login_id, 'password': PASSWORD}).status_code == 200


@pytest.mark.mysql
def test_manager_lists_all_open_claims_with_counts_and_overdue(mysql_client, data):
    sign_in(mysql_client, 'manager')
    body = mysql_client.get('/api/claims').json()
    assert {row['claim_number'] for row in body['items']} == set(data['numbers'].values())
    assert body['counts']['open'] == 3 and body['counts']['overdue'] == 1 and body['counts']['closed'] == 0
    late = next(row for row in body['items'] if row['id'] == data['claims']['late'])
    assert late['overdue'] is True and late['assignee'] is None and late['due_at'].endswith('Z')

    overdue = mysql_client.get('/api/claims', params={'tab': 'overdue'}).json()['items']
    assert [row['id'] for row in overdue] == [data['claims']['late']]
    unassigned = mysql_client.get('/api/claims', params={'assignee': 'unassigned'}).json()['items']
    assert [row['id'] for row in unassigned] == [data['claims']['late']]
    found = mysql_client.get('/api/claims', params={'q': 'Aya Cust'}).json()['items']
    assert [row['id'] for row in found] == [data['claims']['aya']]


@pytest.mark.mysql
def test_staff_see_only_their_own_claims(mysql_client, data):
    sign_in(mysql_client, 'ken.watanabe')
    body = mysql_client.get('/api/claims').json()
    assert [row['id'] for row in body['items']] == [data['claims']['ken']]
    assert body['counts']['open'] == 1
    assert mysql_client.get(f"/api/claims/{data['claims']['ken']}").status_code == 200
    for other in ('aya', 'late'):
        response = mysql_client.get(f"/api/claims/{data['claims'][other]}")
        assert response.status_code == 404 and response.json()['error']['code'] == 'NOT_FOUND'


@pytest.mark.mysql
def test_detail_has_form_contents_and_history(mysql_client, data):
    sign_in(mysql_client, 'manager')
    body = mysql_client.get(f"/api/claims/{data['claims']['late']}").json()
    assert body['customer_email'] == 'late@example.com' and body['description'] == 'Problem'
    assert body['notes'] == [] and body['history'][0]['change_type'] == 'new_claim'
    assert mysql_client.get('/api/claims/999999').status_code == 404


@pytest.mark.mysql
def test_manager_assigns_reassigns_and_changes_priority(mysql_client, data):
    sign_in(mysql_client, 'manager')
    claim_id, ken, aya = data['claims']['late'], data['users']['ken.watanabe'], data['users']['aya.kobayashi']

    assert mysql_client.patch(f'/api/claims/{claim_id}/assignee', json={'assignee_id': ken}).json()['assignee']['id'] == ken
    assert mysql_client.patch(f'/api/claims/{claim_id}/assignee', json={'assignee_id': aya}).json()['assignee']['id'] == aya
    # Same assignee again: no change and no extra log row.
    mysql_client.patch(f'/api/claims/{claim_id}/assignee', json={'assignee_id': aya})

    body = mysql_client.patch(f'/api/claims/{claim_id}/priority', json={'priority': 'high'}).json()
    assert body['priority'] == 'high'

    with data['db']() as db:
        claim = db.get(Claim, claim_id)
        assert claim.due_at - claim.submitted_at == timedelta(hours=24)
        logs = db.scalars(select(ChangeLog).where(ChangeLog.target_id == claim_id, ChangeLog.change_type != 'new_claim')
                          .order_by(ChangeLog.id)).all()
        assert [(log.change_type, log.before_value, log.after_value) for log in logs] == [
            ('assignment', None, 'Ken Watanabe'),
            ('assignment', 'Ken Watanabe', 'Aya Kobayashi'),
            ('priority', 'Medium', 'High'),
        ]
        assert all(log.actor_type == 'user' and log.actor_user_id == data['users']['manager'] for log in logs)


@pytest.mark.mysql
def test_assign_rejects_manager_or_unknown_user(mysql_client, data):
    sign_in(mysql_client, 'manager')
    claim_id = data['claims']['late']
    for assignee_id in (data['users']['manager'], 999999):
        response = mysql_client.patch(f'/api/claims/{claim_id}/assignee', json={'assignee_id': assignee_id})
        assert response.status_code == 422


@pytest.mark.mysql
def test_staff_cannot_assign_or_change_priority(mysql_client, data):
    sign_in(mysql_client, 'ken.watanabe')
    claim_id = data['claims']['ken']
    assert mysql_client.patch(f'/api/claims/{claim_id}/assignee',
                              json={'assignee_id': data['users']['aya.kobayashi']}).status_code == 403
    assert mysql_client.patch(f'/api/claims/{claim_id}/priority', json={'priority': 'low'}).status_code == 403
    assert mysql_client.get('/api/assignees').status_code == 403


@pytest.mark.mysql
def test_assignees_lists_active_staff_only(mysql_client, data):
    with data['db']() as db:
        db.get(User, data['users']['aya.kobayashi']).is_active = False
        db.commit()
    sign_in(mysql_client, 'manager')
    assert [p['name'] for p in mysql_client.get('/api/assignees').json()] == ['Ken Watanabe']
