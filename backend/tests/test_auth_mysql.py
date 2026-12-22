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


@pytest.mark.mysql
def test_login_accounts_list_only_active_names_and_ids(mysql_client, seeded):
    rows = mysql_client.get('/api/auth/accounts').json()
    assert [r['login_id'] for r in rows] == ['manager', 'ken.watanabe']  # manager first; inactive aya left out
    assert all(set(r) == {'name', 'login_id', 'role'} for r in rows)  # no email, no password data
    # Knowing the ID is not enough: a wrong password is still refused.
    assert mysql_client.post('/api/auth/login', json={'login_id': 'ken.watanabe', 'password': 'wrong-password'}).status_code == 401


def wrong(client, login_id='ken.watanabe'):
    return client.post('/api/auth/login', json={'login_id': login_id, 'password': 'wrong-password'})


@pytest.mark.mysql
def test_three_wrong_passwords_lock_the_id_for_3_minutes(mysql_client, mysql_connection, seeded, monkeypatch):
    from datetime import datetime, timedelta
    from app.api import auth
    start = datetime(2026, 12, 22, 3, 0, 0)
    monkeypatch.setattr(auth, 'utc_now', lambda: start)
    assert [wrong(mysql_client).status_code for _ in range(2)] == [401] * 2
    third = wrong(mysql_client)
    assert third.status_code == 429 and third.json()['error']['code'] == 'LOGIN_LOCKED'
    # While locked even the right password is refused; other IDs are not affected.
    right = {'login_id': 'ken.watanabe', 'password': PASSWORD}
    assert mysql_client.post('/api/auth/login', json=right).status_code == 429
    assert mysql_client.post('/api/auth/login', json={'login_id': 'manager', 'password': PASSWORD}).status_code == 200
    # Still locked just before 3 minutes; after 3 minutes the right password works and the count starts again.
    monkeypatch.setattr(auth, 'utc_now', lambda: start + timedelta(minutes=2, seconds=59))
    assert mysql_client.post('/api/auth/login', json=right).status_code == 429
    monkeypatch.setattr(auth, 'utc_now', lambda: start + timedelta(minutes=3, seconds=1))
    assert mysql_client.post('/api/auth/login', json=right).status_code == 200
    with Session(bind=mysql_connection, join_transaction_mode='create_savepoint') as db:
        ken = db.scalar(select(User).where(User.login_id == 'ken.watanabe'))
        assert ken.failed_logins == 0 and ken.locked_until is None


@pytest.mark.mysql
def test_a_correct_sign_in_clears_the_count(mysql_client, seeded):
    right = {'login_id': 'ken.watanabe', 'password': PASSWORD}
    for _ in range(2):
        wrong(mysql_client)
    assert mysql_client.post('/api/auth/login', json=right).status_code == 200
    assert [wrong(mysql_client).status_code for _ in range(2)] == [401] * 2  # counting from zero again


@pytest.mark.mysql
def test_a_manager_password_reset_lifts_the_lock(mysql_client, seeded):
    for _ in range(3):
        wrong(mysql_client)
    assert mysql_client.post('/api/auth/login', json={'login_id': 'manager', 'password': PASSWORD}).status_code == 200
    ken = next(s for s in mysql_client.get('/api/staff').json() if s['login_id'] == 'ken.watanabe')
    edit = {'name': ken['name'], 'email': ken['email'], 'login_id': 'ken.watanabe', 'is_active': True, 'password': 'new-password-456'}
    assert mysql_client.put(f"/api/staff/{ken['id']}", json=edit).status_code == 200
    assert mysql_client.post('/api/auth/login', json={'login_id': 'ken.watanabe', 'password': 'new-password-456'}).status_code == 200


@pytest.mark.mysql
def test_unknown_ids_are_never_locked(mysql_client, seeded):
    assert {wrong(mysql_client, 'nobody').status_code for _ in range(6)} == {401}


@pytest.mark.mysql
def test_seed_without_sample_staff_creates_only_the_manager(mysql_connection):
    with Session(bind=mysql_connection, join_transaction_mode='create_savepoint') as db:
        assert seed(db, PASSWORD, 'manager', 'M', 'm@example.com', sample_staff=False) == {'users': 1, 'categories': 5}
        assert [u.login_id for u in db.scalars(select(User))] == ['manager']


@pytest.mark.mysql
def test_set_password_command_changes_password_and_clears_lock(mysql_client, mysql_connection, seeded):
    from app.models import ChangeLog
    from app.set_password import set_password
    for _ in range(3):
        wrong(mysql_client, 'manager')
    with Session(bind=mysql_connection, join_transaction_mode='create_savepoint') as db:
        assert set_password(db, 'manager', 'a-new-strong-password') is True
        assert set_password(db, 'nobody', 'a-new-strong-password') is False
        log = db.scalars(select(ChangeLog).order_by(ChangeLog.id.desc())).first()
        assert log.summary == 'Password reset for Test Manager (ID manager) by an administrator'
        assert 'a-new-strong-password' not in log.summary
    assert mysql_client.post('/api/auth/login', json={'login_id': 'manager', 'password': PASSWORD}).status_code == 401
    assert mysql_client.post('/api/auth/login', json={'login_id': 'manager', 'password': 'a-new-strong-password'}).status_code == 200


@pytest.mark.mysql
def test_demo_data_adds_once_and_removes_only_demo_records(mysql_client, mysql_connection, seeded):
    from app import demo_data
    from app.models import ChangeLog, Claim, ClaimNote
    from app.services.claims import create_claim
    with Session(bind=mysql_connection, join_transaction_mode='create_savepoint') as db:
        category_id = db.scalar(select(Category.id).order_by(Category.id))
        real = create_claim(db, name='Real Customer', email='real@example.com', phone=None, category_id=category_id,
                            description='Real claim', order_number=None, language='en')
        real_id = real.id
        assert demo_data.add(db, 'demo-pass-123') == {'staff': 1, 'claims': 20}  # ken and aya exist from the seed
        assert demo_data.add(db, 'demo-pass-123') == {'staff': 0, 'claims': 0}
        demo = db.scalars(select(Claim).where(Claim.customer_email.like('%@demo.example.com'))).all()
        assert sorted({c.status for c in demo}) == ['closed', 'in_progress', 'new', 'resolved']
        assert all(c.assignee_id for c in demo if c.status != 'new')
    assert mysql_client.post('/api/auth/login', json={'login_id': 'yuki.sato', 'password': 'demo-pass-123'}).status_code == 200
    with Session(bind=mysql_connection, join_transaction_mode='create_savepoint') as db:
        assert demo_data.remove(db) == {'claims': 20, 'staff_removed': 1, 'staff_deactivated': 0}
        assert db.scalars(select(Claim.id)).all() == [real_id]
        assert db.scalar(select(ClaimNote.id)) is None
        assert {l.target_id for l in db.scalars(select(ChangeLog).where(ChangeLog.target_type == 'claim'))} == {real_id}
        assert db.scalar(select(User).where(User.login_id == 'yuki.sato')) is None
        assert db.scalar(select(User).where(User.login_id == 'ken.watanabe')) is not None  # not demo: kept
