from datetime import datetime, timedelta

import httpx
import pytest
from pydantic import ValidationError

from app.api.public import ClaimIn
from app.core.config import MailConfig
from app.services import captcha
from app.services.deadlines import auto_close_at, due_at, is_overdue
from app.services.mail import confirmation_email, send_mail

SUBMITTED = datetime(2026, 12, 20, 7, 0)


@pytest.mark.parametrize('priority,expected', [
    ('high', datetime(2026, 12, 21, 7, 0)),
    ('medium', datetime(2026, 12, 23, 7, 0)),
    ('low', datetime(2026, 12, 27, 7, 0)),
])
def test_deadline_counts_from_submission(priority, expected):
    assert due_at(priority, SUBMITTED) == expected


def test_spec_example_medium_to_high_moves_deadline_back():
    # Spec FR-07 example: submitted 12/20 07:00, Medium → High moves 12/23 07:00 to 12/21 07:00.
    assert due_at('medium', SUBMITTED) - due_at('high', SUBMITTED) == timedelta(days=2)


def valid(**changes):
    data = {'name': 'Test Customer', 'email': 'customer@example.com', 'category_id': 1,
            'description': 'The product stopped working.', 'captcha_token': 'token'}
    data.update(changes)
    return data


def test_required_and_optional_fields():
    claim = ClaimIn(**valid(phone='', order_number=''))
    assert claim.language == 'en'
    for field in ('name', 'email', 'description'):
        with pytest.raises(ValidationError):
            ClaimIn(**valid(**{field: '   '}))
    with pytest.raises(ValidationError):
        ClaimIn(**{k: v for k, v in valid().items() if k != 'category_id'})


@pytest.mark.parametrize('email', ['no-at-sign', 'a@b', 'two words@example.com'])
def test_invalid_email_rejected(email):
    with pytest.raises(ValidationError):
        ClaimIn(**valid(email=email))


def test_captcha_rejects_missing_token_and_errors(monkeypatch):
    assert captcha.verify_captcha('secret', '') is False
    assert captcha.verify_captcha('', 'token') is False

    def boom(*args, **kwargs):
        raise httpx.ConnectError('offline')
    monkeypatch.setattr(captcha.httpx, 'post', boom)
    assert captcha.verify_captcha('secret', 'token') is False

    monkeypatch.setattr(captcha.httpx, 'post', lambda *a, **k: httpx.Response(200, json={'success': True}))
    assert captcha.verify_captcha('secret', 'token') is True


def test_confirmation_email_has_claim_number():
    subject, body = confirmation_email('CLM-2026-0007', 'Test Customer')
    assert 'CLM-2026-0007' in subject and 'CLM-2026-0007' in body and 'Test Customer' in body


def test_send_mail_failure_returns_false():
    assert send_mail(MailConfig(host='127.0.0.1', port=1, sender='a@example.com'), 'b@example.com', 'S', 'B') is False


DUE = datetime(2026, 12, 21, 7, 0)


@pytest.mark.parametrize('status', ['new', 'in_progress'])
def test_overdue_only_after_the_deadline(status):
    assert is_overdue(status, DUE, DUE - timedelta(seconds=1)) is False
    assert is_overdue(status, DUE, DUE) is False  # exactly at the deadline is still on time (BR-04)
    assert is_overdue(status, DUE, DUE + timedelta(seconds=1)) is True


@pytest.mark.parametrize('status', ['resolved', 'closed'])
def test_resolved_and_closed_are_never_overdue(status):
    assert is_overdue(status, DUE, DUE + timedelta(days=30)) is False


def test_auto_close_date():
    assert auto_close_at(None) is None
    assert auto_close_at(DUE) == DUE + timedelta(days=7)
