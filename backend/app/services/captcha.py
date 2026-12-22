"""Cloudflare Turnstile check on the server (NFR-03)."""
import logging

import httpx

VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
log = logging.getLogger(__name__)


def verify_captcha(secret: str, token: str, remote_ip: str | None = None) -> bool:
    """True only when Cloudflare confirms the token. Any error counts as a failed check."""
    if not secret or not token:
        return False
    data = {'secret': secret, 'response': token}
    if remote_ip:
        data['remoteip'] = remote_ip
    try:
        response = httpx.post(VERIFY_URL, data=data, timeout=10)
        return bool(response.json().get('success'))
    except (httpx.HTTPError, ValueError) as error:
        log.warning('CAPTCHA check failed: %s', type(error).__name__)
        return False
