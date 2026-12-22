import os
from dataclasses import dataclass


@dataclass(frozen=True)
class DatabaseConfig:
    host: str
    port: int
    user: str
    password: str
    database: str
    socket: str = ''  # Cloud Run: /cloudsql/PROJECT:REGION:INSTANCE (used instead of host and port)


@dataclass(frozen=True)
class MailConfig:
    host: str
    port: int
    sender: str


@dataclass(frozen=True)
class Config:
    database: DatabaseConfig
    mail: MailConfig
    session_secret: str
    session_cookie_secure: bool
    recaptcha_site_key: str
    recaptcha_secret_key: str
    public_home_url: str


def load_config() -> Config:
    return Config(
        database=DatabaseConfig(
            host=os.environ.get('DB_HOST', '127.0.0.1'),
            port=int(os.environ.get('DB_PORT', '3306')),
            # No default account: never fall back to root; DB_USER must come from .env.
            user=os.environ.get('DB_USER', ''),
            password=os.environ.get('DB_PASSWORD', ''),
            database=os.environ.get('DB_NAME', 'claim_crm'),
            socket=os.environ.get('DB_SOCKET', ''),
        ),
        mail=MailConfig(
            host=os.environ.get('SMTP_HOST', 'mailpit'),  # empty = email off (nothing is sent)
            port=int(os.environ.get('SMTP_PORT', '1025')),
            sender=os.environ.get('MAIL_FROM', 'Customer Support <support@example.com>'),
        ),
        session_secret=os.environ.get('SESSION_SECRET', ''),
        session_cookie_secure=os.environ.get('SESSION_COOKIE_SECURE', 'false').lower() == 'true',
        recaptcha_site_key=os.environ.get('RECAPTCHA_SITE_KEY', ''),
        recaptcha_secret_key=os.environ.get('RECAPTCHA_SECRET_KEY', ''),
        public_home_url=os.environ.get('PUBLIC_HOME_URL', ''),
    )
