from datetime import timedelta

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api import public
from app.models import Category, ChangeLog, Claim
from app.seed import seed


@pytest.fixture
def form(mysql_connection, monkeypatch):
    """Seeded categories, a CAPTCHA that passes and a fake mail sender."""
    with Session(bind=mysql_connection, join_transaction_mode='create_savepoint') as db:
        seed(db, 'test-password-123', 'manager', 'M', 'm@example.com')
        categories = db.scalars(select(Category).order_by(Category.sort_order)).all()
        categories[-1].is_active = False
        db.commit()
        ids = {'active': categories[0].id, 'inactive': categories[-1].id}
    sent = []
    monkeypatch.setattr(public, 'verify_captcha', lambda secret, token, ip=None: token == 'ok')
    monkeypatch.setattr(public, 'send_mail', lambda config, to, subject, body: sent.append((to, subject, body)) or True)
    return {'ids': ids, 'sent': sent, 'db': lambda: Session(bind=mysql_connection, join_transaction_mode='create_savepoint')}


def payload(category_id, **changes):
    data = {'name': 'Naoko Fujii', 'email': 'n.fujii@example.com', 'category_id': category_id,
            'description': 'The screen cracked on the first day.', 'captcha_token': 'ok'}
    data.update(changes)
    return data


def claim_count(form):
    with form['db']() as db:
        return db.scalar(select(func.count()).select_from(Claim))


@pytest.mark.mysql
def test_categories_list_only_active(mysql_client, form):
    rows = mysql_client.get('/api/public/categories').json()
    ids = [row['id'] for row in rows]
    assert form['ids']['active'] in ids and form['ids']['inactive'] not in ids
    assert {'name_en', 'name_ja'} <= rows[0].keys()


@pytest.mark.mysql
def test_submit_saves_new_medium_claim_with_deadline_log_and_email(mysql_client, form):
    response = mysql_client.post('/api/public/claims', json=payload(form['ids']['active'], phone='', order_number=''))
    assert response.status_code == 201
    number = response.json()['claim_number']
    assert number.startswith('CLM-') and len(number) == len('CLM-2026-0001')

    with form['db']() as db:
        claim = db.scalar(select(Claim).where(Claim.claim_number == number))
        assert (claim.status, claim.priority, claim.assignee_id) == ('new', 'medium', None)
        assert claim.customer_phone is None and claim.order_number is None
        assert claim.due_at - claim.submitted_at == timedelta(days=3)
        log = db.scalar(select(ChangeLog).where(ChangeLog.target_id == claim.id))
        assert (log.change_type, log.actor_type, log.target_type) == ('new_claim', 'customer', 'claim')

    assert len(form['sent']) == 1
    to, subject, body = form['sent'][0]
    assert to == 'n.fujii@example.com' and number in subject and number in body


@pytest.mark.mysql
def test_claim_numbers_increase(mysql_client, form):
    first = mysql_client.post('/api/public/claims', json=payload(form['ids']['active'])).json()['claim_number']
    second = mysql_client.post('/api/public/claims', json=payload(form['ids']['active'])).json()['claim_number']
    assert int(second[-4:]) == int(first[-4:]) + 1


@pytest.mark.mysql
@pytest.mark.parametrize('changes,status,code', [
    ({'description': ''}, 422, 'VALIDATION_ERROR'),
    ({'email': 'not-an-email'}, 422, 'VALIDATION_ERROR'),
    ({'captcha_token': 'bad'}, 400, 'CAPTCHA_FAILED'),
    ({'captcha_token': ''}, 400, 'CAPTCHA_FAILED'),
])
def test_rejected_submissions_save_nothing(mysql_client, form, changes, status, code):
    response = mysql_client.post('/api/public/claims', json=payload(form['ids']['active'], **changes))
    assert response.status_code == status and response.json()['error']['code'] == code
    assert claim_count(form) == 0 and form['sent'] == []


@pytest.mark.mysql
def test_inactive_or_unknown_category_rejected(mysql_client, form):
    for category_id in (form['ids']['inactive'], 999999):
        response = mysql_client.post('/api/public/claims', json=payload(category_id))
        assert response.status_code == 422
        assert response.json()['error']['fields'][0]['field'] == 'category_id'
    assert claim_count(form) == 0


@pytest.mark.mysql
def test_mail_failure_keeps_claim(mysql_client, form, monkeypatch):
    monkeypatch.setattr(public, 'send_mail', lambda *args: False)
    response = mysql_client.post('/api/public/claims', json=payload(form['ids']['active']))
    assert response.status_code == 201 and claim_count(form) == 1


@pytest.mark.mysql
def test_confirmation_email_in_the_form_language(mysql_client, form):
    ja = mysql_client.post('/api/public/claims', json=payload(form['ids']['active'], name='山田 太郎', language='ja'))
    en = mysql_client.post('/api/public/claims', json=payload(form['ids']['active'], language='en'))
    assert ja.status_code == en.status_code == 201
    (_, ja_subject, ja_body), (_, en_subject, en_body) = form['sent']
    assert ja.json()['claim_number'] in ja_subject and '受付' in ja_subject and '山田 太郎 様' in ja_body
    assert en_subject == f"We received your claim {en.json()['claim_number']}" and 'Dear Naoko Fujii' in en_body
    with form['db']() as db:
        assert [c.language for c in db.scalars(select(Claim).order_by(Claim.id))] == ['ja', 'en']


@pytest.mark.mysql
def test_unknown_language_is_refused(mysql_client, form):
    assert mysql_client.post('/api/public/claims', json=payload(form['ids']['active'], language='fr')).status_code == 422
