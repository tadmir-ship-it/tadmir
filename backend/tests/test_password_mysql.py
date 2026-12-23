"""Changing one's own password (FR-22)."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ChangeLog, User
from app.seed import seed

OLD = 'test-password-123'
NEW = 'my-new-password-456'


@pytest.fixture
def seeded(mysql_connection):
    with Session(bind=mysql_connection, join_transaction_mode='create_savepoint') as db:
        seed(db, OLD, 'manager', 'Test Manager', 'manager@example.com')


def sign_in(client, login_id, password=OLD):
    return client.post('/api/auth/login', json={'login_id': login_id, 'password': password})


def change(client, current=OLD, new=NEW):
    return client.post('/api/auth/password', json={'current_password': current, 'new_password': new})


@pytest.mark.mysql
@pytest.mark.parametrize('login_id', ['manager', 'ken.watanabe'])
def test_change_own_password_only(mysql_client, mysql_connection, seeded, login_id):
    assert sign_in(mysql_client, login_id).status_code == 200
    old_cookies = dict(mysql_client.cookies)
    response = change(mysql_client)
    assert response.status_code == 200 and response.json()['login_id'] == login_id
    assert mysql_client.get('/api/auth/me').status_code == 200  # this browser stays signed in
    other = TestClient(mysql_client.app, cookies=old_cookies)
    assert other.get('/api/auth/me').status_code == 401  # other sessions end
    assert sign_in(other, login_id).status_code == 401
    assert sign_in(other, login_id, NEW).status_code == 200
    assert sign_in(other, 'aya.kobayashi').status_code == 200  # nobody else's password changed
    with Session(bind=mysql_connection, join_transaction_mode='create_savepoint') as db:
        user = db.scalar(select(User).where(User.login_id == login_id))
        log = db.scalars(select(ChangeLog).order_by(ChangeLog.id.desc())).first()
        assert log.summary == f'{user.name} (ID {login_id}) changed their own password'
        assert log.actor_user_id == user.id and log.target_id == user.id
        assert NEW not in f'{log.summary}{log.before_value}{log.after_value}'


@pytest.mark.mysql
def test_needs_sign_in(mysql_client, seeded):
    assert change(mysql_client).status_code == 401


@pytest.mark.mysql
@pytest.mark.parametrize('login_id,new,code', [
    ('manager', 'elevenchars', 'PASSWORD_TOO_SHORT'),  # managers need 12
    ('ken.watanabe', 'seven77', 'PASSWORD_TOO_SHORT'),  # staff need 8
    ('ken.watanabe', ' ' * 20, 'PASSWORD_TOO_SHORT'),
    ('manager', OLD, 'SAME_PASSWORD'),
])
def test_rejected_new_passwords_change_nothing(mysql_client, seeded, login_id, new, code):
    sign_in(mysql_client, login_id)
    response = change(mysql_client, new=new)
    assert response.status_code == 422 and response.json()['error']['code'] == code
    assert sign_in(mysql_client, login_id).status_code == 200


@pytest.mark.mysql
def test_wrong_current_password_keeps_session_and_locks_after_three(mysql_client, seeded):
    sign_in(mysql_client, 'ken.watanabe')
    first = change(mysql_client, current='wrong-password')
    assert first.status_code == 422 and first.json()['error']['code'] == 'WRONG_PASSWORD'
    assert mysql_client.get('/api/auth/me').status_code == 200
    assert change(mysql_client, current='wrong-password').status_code == 422
    assert change(mysql_client, current='wrong-password').status_code == 429
    assert change(mysql_client).status_code == 429  # locked: even the right one is refused
    assert sign_in(mysql_client, 'ken.watanabe').status_code == 429
