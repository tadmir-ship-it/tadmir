import pytest
from pydantic import BaseModel, Field, ValidationError



class ItemIn(BaseModel):
    name: str = Field(min_length=1)
    quantity: int = Field(ge=0)


def test_validation_error_uses_common_format_with_fields(app, client):
    @app.post('/api/_test/items')
    def create_item(item: ItemIn):
        return item

    response = client.post('/api/_test/items', json={'name': '', 'quantity': -1})
    assert response.status_code == 422
    error = response.json()['error']
    assert error['code'] == 'VALIDATION_ERROR'
    assert error['message']
    assert {f['field'] for f in error['fields']} == {'name', 'quantity'}
    assert 'detail' not in response.json()

    missing = client.post('/api/_test/items', json={}).json()['error']['fields']
    assert {(f['field'], f['type']) for f in missing} == {('name', 'missing'), ('quantity', 'missing')}


def test_quantity_accepts_zero_and_rejects_negative_values():
    assert ItemIn(name='sample', quantity=0).quantity == 0
    with pytest.raises(ValidationError):
        ItemIn(name='sample', quantity=-1)


def test_cloud_sql_socket_url():
    from app.core.config import DatabaseConfig
    from app.core.database import database_url
    url = database_url(DatabaseConfig(host='127.0.0.1', port=3306, user='app', password='x', database='claim_crm',
                                      socket='/cloudsql/proj:asia-northeast1:db'))
    assert url.host is None and url.query['unix_socket'] == '/cloudsql/proj:asia-northeast1:db'
    assert database_url(DatabaseConfig('db', 3306, 'app', 'x', 'claim_crm')).host == 'db'


def test_email_off_sends_nothing(monkeypatch):
    import smtplib
    from app.core.config import MailConfig
    from app.services.mail import send_mail
    monkeypatch.setattr(smtplib, 'SMTP', lambda *a, **k: (_ for _ in ()).throw(AssertionError('no SMTP when email is off')))
    assert send_mail(MailConfig(host='', port=25, sender='s@example.com'), 'c@example.com', 'Subject', 'Body') is False
