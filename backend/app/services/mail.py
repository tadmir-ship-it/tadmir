"""Customer emails. A failed send is logged and never undoes the saved claim."""
import logging
import smtplib
from email.message import EmailMessage

from ..core.config import MailConfig

log = logging.getLogger(__name__)


def send_mail(config: MailConfig, to: str, subject: str, body: str) -> bool:
    if not config.host:
        # Email off (SMTP_HOST empty), e.g. before a mail service is chosen: the claim is still saved.
        log.info('Email off: "%s" was not sent', subject)
        return False
    message = EmailMessage()
    message['From'] = config.sender
    message['To'] = to
    message['Subject'] = subject
    message.set_content(body)
    try:
        with smtplib.SMTP(config.host, config.port, timeout=10) as smtp:
            smtp.send_message(message)
        return True
    except (OSError, smtplib.SMTPException) as error:
        # The address is customer data: log only the failure type.
        log.error('Email "%s" could not be sent: %s', subject, type(error).__name__)
        return False


def confirmation_email(claim_number: str, customer_name: str, language: str = 'en') -> tuple[str, str]:
    """Subject and body of the receipt email (FR-03), in the language the customer used on the form (FR-20)."""
    if language == 'ja':
        subject = f'【受付完了】クレーム番号 {claim_number}'
        body = (
            f'{customer_name} 様\n\n'
            'カスタマーサポートへお問い合わせいただき、ありがとうございます。クレームを受け付けました。\n\n'
            f'クレーム番号: {claim_number}\n\n'
            'このクレームについてお問い合わせの際は、上記の番号をお伝えください。'
            '問題が解決しましたら、改めてメールでお知らせします。\n\n'
            'カスタマーサポート\n'
        )
        return subject, body
    subject = f'We received your claim {claim_number}'
    body = (
        f'Dear {customer_name},\n\n'
        'Thank you for contacting Customer Support. We received your claim.\n\n'
        f'Your claim number: {claim_number}\n\n'
        'Please quote this number if you contact us about this claim. '
        'We will email you again when the problem is resolved.\n\n'
        'Customer Support\n'
    )
    return subject, body


def resolution_email(claim_number: str, customer_name: str, language: str = 'en') -> tuple[str, str]:
    """Subject and body of the email sent when a claim becomes Resolved (FR-10). Never includes internal notes."""
    if language == 'ja':
        subject = f'【解決のお知らせ】クレーム番号 {claim_number}'
        body = (
            f'{customer_name} 様\n\n'
            f'お問い合わせいただいたクレーム（番号 {claim_number}）は解決いたしました。\n\n'
            '問題が解消していない場合は、7日以内にクレーム番号を添えてご返信ください。改めて確認いたします。\n\n'
            'カスタマーサポート\n'
        )
        return subject, body
    subject = f'Your claim {claim_number} has been resolved'
    body = (
        f'Dear {customer_name},\n\n'
        f'Our support team has resolved your claim {claim_number}.\n\n'
        'If the problem is not solved, please reply within 7 days and quote your claim number '
        'so we can look into it again.\n\n'
        'Customer Support\n'
    )
    return subject, body
