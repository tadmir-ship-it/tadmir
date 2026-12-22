from datetime import timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api import claims as claims_api
from app.jobs.auto_close import close_resolved_claims
from app.models import Category, ChangeLog, Claim, ClaimNote, User
from app.seed import seed
from app.services.claims import create_claim, utc_now

PASSWORD = 'test-password-123'


@pytest.fixture
def flow(mysql_connection, monkeypatch):
    """One claim assigned to Ken; Aya is another staff member. Emails are captured, not sent."""
    sent = []
    monkeypatch.setattr(claims_api, 'send_mail', lambda config, to, subject, body: sent.append((to, subject, body)) or True)
    with Session(bind=mysql_connection, join_transaction_mode='create_savepoint') as db:
        seed(db, PASSWORD, 'manager', 'Test Manager', 'm@example.com')
        ken = db.scalar(select(User).where(User.login_id == 'ken.watanabe'))
        category = db.scalars(select(Category)).first()
        claim = create_claim(db, name='Flow Customer', email='flow@example.com', phone=None, category_id=category.id,
                             description='Broken', order_number=None, language='en')
        claim.assignee_id = ken.id
        db.commit()
        claim_id, number = claim.id, claim.claim_number
    return {'id': claim_id, 'number': number, 'sent': sent,
            'db': lambda: Session(bind=mysql_connection, join_transaction_mode='create_savepoint')}


def sign_in(client, login_id):
    client.cookies.clear()
    assert client.post('/api/auth/login', json={'login_id': login_id, 'password': PASSWORD}).status_code == 200


def move(client, claim_id, status):
    return client.patch(f'/api/claims/{claim_id}/status', json={'status': status})


@pytest.mark.mysql
def test_assigned_staff_resolves_and_customer_gets_one_email(mysql_client, flow):
    sign_in(mysql_client, 'ken.watanabe')
    body = move(mysql_client, flow['id'], 'in_progress').json()
    assert body['status'] == 'in_progress' and body['next_statuses'] == ['resolved']
    assert flow['sent'] == []  # no email for In progress (FR-10)
    body = move(mysql_client, flow['id'], 'resolved').json()
    assert body['status'] == 'resolved' and body['auto_close_at']
    move(mysql_client, flow['id'], 'resolved')  # same status again: no change, no second email
    assert len(flow['sent']) == 1 and flow['sent'][0][0] == 'flow@example.com' and flow['number'] in flow['sent'][0][1]

    with flow['db']() as db:
        logs = db.scalars(select(ChangeLog).where(ChangeLog.target_id == flow['id'], ChangeLog.change_type == 'status')
                          .order_by(ChangeLog.id)).all()
        assert [(l.before_value, l.after_value, l.actor_type) for l in logs] == [
            ('New', 'In progress', 'user'), ('In progress', 'Resolved', 'user')]


@pytest.mark.mysql
def test_invalid_moves_and_other_staff(mysql_client, flow):
    sign_in(mysql_client, 'ken.watanabe')
    response = move(mysql_client, flow['id'], 'resolved')  # New → Resolved skips In progress
    assert response.status_code == 422 and response.json()['error']['code'] == 'INVALID_STATUS'
    assert move(mysql_client, flow['id'], 'closed').status_code == 422
    sign_in(mysql_client, 'aya.kobayashi')
    assert move(mysql_client, flow['id'], 'in_progress').status_code == 404
    assert mysql_client.post(f"/api/claims/{flow['id']}/notes", json={'body': 'Hi'}).status_code == 404
    with flow['db']() as db:
        assert db.get(Claim, flow['id']).status == 'new'


@pytest.mark.mysql
def test_manager_can_change_status_and_reopen(mysql_client, flow):
    sign_in(mysql_client, 'manager')
    for status in ('in_progress', 'resolved', 'in_progress'):
        assert move(mysql_client, flow['id'], status).json()['status'] == status
    with flow['db']() as db:
        assert db.get(Claim, flow['id']).resolved_at is None
    assert len(flow['sent']) == 1


@pytest.mark.mysql
def test_notes_saved_with_author_and_never_public(mysql_client, flow):
    sign_in(mysql_client, 'ken.watanabe')
    assert mysql_client.post(f"/api/claims/{flow['id']}/notes", json={'body': '   '}).status_code == 422
    body = mysql_client.post(f"/api/claims/{flow['id']}/notes", json={'body': '  Called the customer.  '}).json()
    assert body['notes'][0]['body'] == 'Called the customer.' and body['notes'][0]['author']['name'] == 'Ken Watanabe'
    assert body['notes'][0]['created_at'].endswith('Z')
    assert body['history'][0]['change_type'] == 'note'
    move(mysql_client, flow['id'], 'in_progress')
    move(mysql_client, flow['id'], 'resolved')
    assert all('Called the customer' not in text for _, subject, text in flow['sent'])
    for path in ('/api/public/categories', '/api/public/config'):
        assert 'Called the customer' not in mysql_client.get(path).text
    with flow['db']() as db:
        assert db.scalar(select(ClaimNote).where(ClaimNote.claim_id == flow['id'])).author_id is not None


@pytest.mark.mysql
def test_auto_close_after_seven_days(mysql_client, flow):
    sign_in(mysql_client, 'ken.watanabe')
    move(mysql_client, flow['id'], 'in_progress')
    move(mysql_client, flow['id'], 'resolved')
    with flow['db']() as db:
        resolved_at = db.get(Claim, flow['id']).resolved_at
        assert close_resolved_claims(db, resolved_at + timedelta(days=7) - timedelta(minutes=1)) == []
        assert close_resolved_claims(db, resolved_at + timedelta(days=7, minutes=1)) == [flow['number']]
        assert close_resolved_claims(db, resolved_at + timedelta(days=8)) == []  # running twice changes nothing more
        claim = db.get(Claim, flow['id'])
        assert claim.status == 'closed' and claim.closed_at is not None
        log = db.scalars(select(ChangeLog).where(ChangeLog.target_id == flow['id']).order_by(ChangeLog.id.desc())).first()
        assert (log.actor_type, log.actor_user_id, log.before_value, log.after_value) == ('system', None, 'Resolved', 'Closed')
    response = move(mysql_client, flow['id'], 'in_progress')
    assert response.status_code == 422  # Closed never changes again


@pytest.mark.mysql
def test_reopened_claim_is_not_auto_closed(mysql_client, flow):
    sign_in(mysql_client, 'ken.watanabe')
    for status in ('in_progress', 'resolved', 'in_progress'):
        move(mysql_client, flow['id'], status)
    with flow['db']() as db:
        assert close_resolved_claims(db, utc_now() + timedelta(days=30)) == []
        assert db.get(Claim, flow['id']).status == 'in_progress'


@pytest.mark.mysql
def test_active_tab_lists_all_but_closed(mysql_client, flow):
    sign_in(mysql_client, 'ken.watanabe')
    move(mysql_client, flow['id'], 'in_progress')
    move(mysql_client, flow['id'], 'resolved')
    body = mysql_client.get('/api/claims', params={'tab': 'active'}).json()
    assert [row['id'] for row in body['items']] == [flow['id']]
    assert body['counts']['resolved'] == 1 and body['counts']['open'] == 0


@pytest.mark.mysql
def test_resolution_email_in_the_customer_language(mysql_client, flow):
    with flow['db']() as db:
        db.get(Claim, flow['id']).language = 'ja'
        db.commit()
    sign_in(mysql_client, 'ken.watanabe')
    for status in ('in_progress', 'resolved'):
        assert mysql_client.patch(f"/api/claims/{flow['id']}/status", json={'status': status}).status_code == 200
    (_, subject, body), = flow['sent']
    assert '解決' in subject and flow['number'] in subject and 'Flow Customer 様' in body
    detail = mysql_client.get(f"/api/claims/{flow['id']}").json()
    assert detail['language'] == 'ja' and detail['category_ja']
