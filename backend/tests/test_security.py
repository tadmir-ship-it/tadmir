from app.core.security import (SESSION_MAX_AGE, create_session_token, hash_password, read_session_token,
                               verify_password)

SECRET = 'unit-test-secret-0123456789abcdefghij'


def test_password_hash_round_trip_and_unique_salt():
    first, second = hash_password('correct horse'), hash_password('correct horse')
    assert first != second and 'correct horse' not in first
    assert verify_password('correct horse', first)
    assert not verify_password('wrong', first)
    assert not verify_password('correct horse', 'not-a-hash')


def test_session_token_valid_until_max_age():
    token = create_session_token(SECRET, 7, 'hash', now=1_000)
    assert read_session_token(SECRET, token, now=1_000 + SESSION_MAX_AGE)['uid'] == 7
    assert read_session_token(SECRET, token, now=1_000 + SESSION_MAX_AGE + 1) is None


def test_session_token_rejects_tampering_and_other_secret():
    token = create_session_token(SECRET, 7, 'hash', now=1_000)
    body, signature = token.split('.')
    forged = create_session_token(SECRET, 8, 'hash', now=1_000).split('.')[0]
    assert read_session_token(SECRET, f'{forged}.{signature}', now=1_000) is None
    assert read_session_token('another-secret-0123456789abcdefghijkl', token, now=1_000) is None
    assert read_session_token(SECRET, 'garbage', now=1_000) is None
    assert read_session_token(SECRET, '', now=1_000) is None

