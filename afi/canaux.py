"""Alarm channels (SPEC module 30): email over SMTP with STARTTLS, SMS through an Android « SMS Gateway for Android » phone
in local-server mode on the LAN or Tailscale. Secrets come from the environment only, never from a file in the repo.
A channel that is not configured returns None, and the alarm is stored as « preview »."""
from email.message import EmailMessage
import os
import smtplib

import httpx


class ChannelError(Exception):
    """The channel answered with an error; the alarm is retried on the next tick."""


def email_configured():
    return bool(os.getenv("AFI_SMTP_HOST") and os.getenv("AFI_SMTP_FROM"))


def sms_configured():
    return bool(os.getenv("AFI_SMS_GATEWAY_URL"))


def deliver_email(to, subject, body):
    """Returns the server's answer, or None when SMTP is not configured (preview)."""
    if not email_configured():
        return None
    message = EmailMessage()
    message["From"], message["To"], message["Subject"] = os.environ["AFI_SMTP_FROM"], to, subject
    message.set_content(body)
    try:
        with smtplib.SMTP(os.environ["AFI_SMTP_HOST"], int(os.getenv("AFI_SMTP_PORT", "587")), timeout=15) as server:
            server.starttls()
            if os.getenv("AFI_SMTP_USER"):
                server.login(os.environ["AFI_SMTP_USER"], os.getenv("AFI_SMTP_PASSWORD", ""))
            refused = server.send_message(message)
    except (OSError, smtplib.SMTPException) as error:
        raise ChannelError(f"SMTP : {type(error).__name__}") from error
    if refused:
        raise ChannelError(f"SMTP : destinataire refusé {sorted(refused)}")
    return "smtp:accepted"


def gateway_request(phone, text):
    """The request format of « SMS Gateway for Android » (local server): the only place to change for another gateway."""
    return {"url": os.environ["AFI_SMS_GATEWAY_URL"].rstrip("/") + "/message",
            "json": {"textMessage": {"text": text}, "phoneNumbers": [phone]},
            "headers": {"Authorization": f"Bearer {os.getenv('AFI_SMS_GATEWAY_TOKEN', '')}"}}


def deliver_sms(phone, text):
    """Returns the gateway's message id, or None when no gateway is configured (preview)."""
    if not sms_configured():
        return None
    request = gateway_request(phone, text)
    try:
        response = httpx.post(request["url"], json=request["json"], headers=request["headers"], timeout=15, trust_env=False)
        response.raise_for_status()
    except httpx.HTTPError as error:
        raise ChannelError(f"passerelle SMS : {type(error).__name__}") from error
    try:
        return str(response.json().get("id") or "sms:accepted")
    except ValueError:
        return "sms:accepted"
