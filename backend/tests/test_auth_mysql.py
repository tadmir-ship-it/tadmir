import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import SESSION_COOKIE
from app.models import Category, User
from app.seed import seed

PASSWORD = 'test-password-123'


@pytest.fixture
def seeded(mysql_connection):
    with Session(bind=mysql_connection, join_transaction_mode='create_savepoint') as db:
        seed(db, PASSWORD, 'manager', 'Test Manager', 'manager@example.com')
        inactive = db.scalar(select(User).where(User.login_id == 'aya.kobayashi'))
        inactive.is_active = False
        db.commit()


@pytest.mark.mysql
def test_seed_is_idempotent_and_stores_hashes(mysql_connection):
    with Session(bind=mysql_connection, join_transaction_mode='create_savepoint') as db:
        assert seed(db, PASSWORD, 'manager', 'M', 'm@example.com') == {'users': 3, 'categories': 5}
        assert seed(db, PASSWORD, 'manager', 'M', 'm@example.com') == {'users': 0, 'categories': 0}
        users = db.scalars(select(User)).all()
        assert len(users) == 3 and all(PASSWORD not in u.password_hash for u in users)
        assert {u.role for u in users} == {'manager', 'staff'}
        assert len(db.scalars(select(Category)).all()) == 5


@pytest.mark.mysql
def test_login_me_logout(mysql_client, seeded):
    response = mysql_client.post('/api/auth/login', json={'login_id': 'manager', 'password': PASSWORD})
    assert response.status_code == 200
    assert response.json()['role'] == 'manager'
    cookie = response.headers['set-cookie'].lower()
    assert SESSION_COOKIE in cookie and 'httponly' in cookie and 'samesite=lax' in cookie

    me = mysql_client.get('/api/auth/me')
    assert me.status_code == 200 and me.json()['login_id'] == 'manager'

    assert mysql_client.post('/api/auth/logout').status_code == 204
    assert mysql_client.get('/api/auth/me').status_code == 401


@pytest.mark.mysql
def test_staff_login_returns_staff_role(mysql_client, seeded):
    response = mysql_client.post('/api/auth/login', json={'login_id': 'ken.watanabe', 'password': PASSWORD})
    assert response.status_code == 200 and response.json()['role'] == 'staff'


@pytest.mark.mysql
@pytest.mark.parametrize('login_id,password', [
    ('manager', 'wrong-password'),
    ('nobody', PASSWORD),
    ('aya.kobayashi', PASSWORD),  # deactivated account
])
def test_login_rejected(mysql_client, seeded, login_id, password):
    response = mysql_client.post('/api/auth/login', json={'login_id': login_id, 'password': password})
    assert response.status_code == 401
    assert response.json()['error']['code'] == 'INVALID_LOGIN'
    assert SESSION_COOKIE not in response.headers.get('set-cookie', '')


@pytest.mark.mysql
def test_me_without_or_with_forged_session_is_401(mysql_client, seeded):
    assert mysql_client.get('/api/auth/me').status_code == 401
    mysql_client.cookies.set(SESSION_COOKIE, 'eyJ1aWQiOjF9.forged')
    response = mysql_client.get('/api/auth/me')
    assert response.status_code == 401 and response.json()['error']['code'] == 'UNAUTHENTICATED'
