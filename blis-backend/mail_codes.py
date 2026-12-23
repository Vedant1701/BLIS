"""Short-lived email challenges. No codes are returned to the browser."""
import os
import secrets
import smtplib
import ssl
from email.message import EmailMessage

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import HTTPException

hasher = PasswordHasher()
purposes = {"citizen": "create a citizen account", "advocate": "apply for advocate access",
            "reset": "reset your password", "verify": "verify your account email"}


def deliver(email, purpose, code):
    mode = os.getenv("BLIS_MAIL_MODE", "smtp")
    if mode == "console" and os.getenv("COOKIE_SECURE", "0") != "1":
        if not email.endswith("@example.test"):
            raise HTTPException(422, "For a local demo use an address ending in @example.test.")
        print(f"LOCAL BLIS DEMO | {purpose} | {email} | {code}", flush=True)
        return
    if mode != "smtp" or not os.getenv("SMTP_HOST") or not os.getenv("SMTP_FROM"):
        raise HTTPException(503, "Mail is not configured. See the Phase 8 setup guide.")
    message = EmailMessage()
    message["From"] = os.environ["SMTP_FROM"]
    message["To"] = email
    message["Subject"] = "BLIS confirmation code"
    message.set_content(f"Use {code} to {purposes[purpose]} in BLIS. This code expires in "
                        "10 minutes. If you did not request it, ignore this message.")
    with smtplib.SMTP(os.environ["SMTP_HOST"], int(os.getenv("SMTP_PORT", "587")), timeout=8) as smtp:
        smtp.starttls(context=ssl.create_default_context())
        if os.getenv("SMTP_USER"):
            smtp.login(os.environ["SMTP_USER"], os.getenv("SMTP_PASSWORD", ""))
        smtp.send_message(message, to_addrs=[email])


def issue(db, email, purpose):
    code = f"{secrets.randbelow(100_000_000):08d}"
    db.execute("DELETE FROM email_challenges WHERE window_end <= now() AND expires_at <= now()")
    row = db.execute(
        """INSERT INTO email_challenges AS c(email,purpose,secret_hash,expires_at)
           VALUES (%s,%s,%s,now()+interval '10 minutes')
           ON CONFLICT (email,purpose) DO UPDATE SET
           issued=CASE WHEN c.window_end<=now() THEN 1 ELSE c.issued+1 END,
           window_end=CASE WHEN c.window_end<=now() THEN excluded.window_end ELSE c.window_end END,
           secret_hash=excluded.secret_hash,expires_at=excluded.expires_at,tries=0
           WHERE c.issued<3 OR c.window_end<=now() RETURNING issued""",
        (email, purpose, hasher.hash(code))).fetchone()
    if not row:
        raise HTTPException(429, "Code limit reached. Wait 15 minutes before retrying.")
    try:
        # Always send the same reset instructions, even for an unknown address.
        # Registration and provisioning invalidate outstanding recovery codes.
        deliver(email, purpose, code)
    except (OSError, smtplib.SMTPException, ValueError, OverflowError):
        raise HTTPException(503, "Could not send the code. Check mail settings and retry.") from None
    return {"demo": os.getenv("BLIS_MAIL_MODE") == "console"}


def consume(db, email, purpose, code):
    row = db.execute(
        """SELECT secret_hash FROM email_challenges WHERE email=%s AND purpose=%s
           AND expires_at>clock_timestamp() AND tries<5 FOR UPDATE""", (email, purpose)).fetchone()
    if row:
        try:
            hasher.verify(row["secret_hash"], code)
        except VerifyMismatchError:
            db.execute("UPDATE email_challenges SET tries=tries+1 WHERE email=%s AND purpose=%s",
                       (email, purpose))
        else:
            db.execute("UPDATE email_challenges SET tries=5,secret_hash='' WHERE email=%s AND purpose=%s",
                       (email, purpose))
            return
    # The challenge is the only write before this point. Retain the failure count.
    db.commit()
    raise HTTPException(400, "Invalid or expired code. Request a new code if needed.")
