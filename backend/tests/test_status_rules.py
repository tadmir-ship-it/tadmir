from datetime import datetime

import pytest

from app.models import Claim
from app.services.mail import resolution_email
from app.services.status import apply_status, can_move

NOW = datetime(2026, 12, 21, 9, 0)


@pytest.mark.parametrize('current, target', [('new', 'in_progress'), ('in_progress', 'resolved'), ('resolved', 'in_progress')])
def test_allowed_moves(current, target):
    assert can_move(current, target) is True


@pytest.mark.parametrize('current, target', [
    ('new', 'resolved'),            # skipping In progress
    ('in_progress', 'new'), ('resolved', 'new'),
    ('new', 'closed'), ('in_progress', 'closed'), ('resolved', 'closed'),  # Closed only by auto-close
    ('closed', 'new'), ('closed', 'in_progress'), ('closed', 'resolved'),
])
def test_rejected_moves(current, target):
    assert can_move(current, target) is False


def test_resolved_at_starts_and_stops_the_timer():
    claim = Claim(status='in_progress')
    apply_status(claim, 'resolved', NOW)
    assert claim.status == 'resolved' and claim.resolved_at == NOW
    apply_status(claim, 'in_progress', NOW)
    assert claim.resolved_at is None
    apply_status(claim, 'closed', NOW)
    assert claim.closed_at == NOW


def test_resolution_email_has_claim_number():
    subject, body = resolution_email('CLM-2026-0009', 'Test Customer')
    assert 'CLM-2026-0009' in subject and 'resolved' in subject and 'Test Customer' in body


def test_emails_in_japanese_and_english():
    from app.services.mail import confirmation_email
    ja_subject, ja_body = confirmation_email('CLM-2026-0010', '山田 太郎', 'ja')
    assert 'CLM-2026-0010' in ja_subject and '受付' in ja_subject and '山田 太郎 様' in ja_body
    en_subject, en_body = confirmation_email('CLM-2026-0010', 'Taro', 'en')
    assert en_subject == 'We received your claim CLM-2026-0010' and 'Dear Taro' in en_body
    ja_subject, ja_body = resolution_email('CLM-2026-0010', '山田 太郎', 'ja')
    assert '解決' in ja_subject and 'CLM-2026-0010' in ja_body
