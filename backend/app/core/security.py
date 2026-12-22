"""Password hashing and signed session tokens, using only the standard library."""
import base64
import hashlib
import hmac
import json
import secrets
import time

# scrypt cost settings (about 16 MiB of memory per hash).
_N, _R, _P = 2**14, 8, 1
SESSION_COOKIE = 'claim_crm_session'
SESSION_MAX_AGE = 12 * 60 * 60  # 12 hours


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=32)
    return f'scrypt${_N}${_R}${_P}${salt.hex()}${digest.hex()}'


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt, digest = stored.split('$')
        if scheme != 'scrypt':
            return False
        candidate = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=int(n), r=int(r), p=int(p),
                                   dklen=len(bytes.fromhex(digest)))
    except ValueError:
        return False
    return hmac.compare_digest(candidate.hex(), digest)


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode()


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + '=' * (-len(text) % 4))


def _signature(secret: str, body: str) -> str:
    return _b64(hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest())


def password_marker(password_hash: str) -> str:
    """Short fingerprint of the stored hash: changing a password ends that user's existing sessions."""
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]


def create_session_token(secret: str, user_id: int, password_hash: str, now: float | None = None) -> str:
    if len(secret) < 32:
        raise RuntimeError('SESSION_SECRET must be at least 32 characters.')
    issued = int(now if now is not None else time.time())
    body = _b64(json.dumps({'uid': user_id, 'pwd': password_marker(password_hash), 'iat': issued}).encode())
    return f'{body}.{_signature(secret, body)}'


def read_session_token(secret: str, token: str, now: float | None = None) -> dict | None:
    """Return the token payload, or None when the token is malformed, tampered with or expired."""
    if not secret or not token or token.count('.') != 1:
        return None
    body, signature = token.split('.')
    if not hmac.compare_digest(signature, _signature(secret, body)):
        return None
    try:
        payload = json.loads(_unb64(body))
    except ValueError:
        return None
    current = now if now is not None else time.time()
    if not isinstance(payload.get('iat'), int) or current - payload['iat'] > SESSION_MAX_AGE:
        return None
    return payload
