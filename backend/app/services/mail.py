"""Customer emails. A failed send is logged and never undoes the saved claim."""
import logging
import smtplib
from email.message import EmailMessage

from ..core.config import MailConfig

log = logging.getLogger(__name__)


def send_mail(config: MailConfig, to: str, subject: str, body: str) -> bool:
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


def confirmation_email(claim_number: str, customer_name: str) -> tuple[str, str]:
    """Subject and body of the receipt email (FR-03). English only until Phase 6."""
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


def resolution_email(claim_number: str, customer_name: str) -> tuple[str, str]:
    """Subject and body of the email sent when a claim becomes Resolved (FR-10). Never includes internal notes."""
    subject = f'Your claim {claim_number} has been resolved'
    body = (
        f'Dear {customer_name},\n\n'
        f'Our support team has resolved your claim {claim_number}.\n\n'
        'If the problem is not solved, please reply within 7 days and quote your claim number '
        'so we can look into it again.\n\n'
        'Customer Support\n'
    )
    return subject, body
