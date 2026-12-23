# Phase 8 • Sign-in and account approval

Choose **Citizen**, **Advocate** or **Administrator** on the BLIS home page. The API checks the selected portal against the stored account role. Choosing a portal never grants a role. Use separate browser profiles for concurrent logins.

## Local demonstration

Follow the [Windows quick start](../README.md#quick-start). Use a local demonstration database and fictional data. In the backend PowerShell terminal before starting Uvicorn, run

```powershell
$env:BLIS_MAIL_MODE = "console"
```

Only addresses ending in `@example.test` work for codes in this mode. The latest eight digits appear after **LOCAL BLIS DEMO** in the backend terminal. Keep that terminal private. This simulates mailbox access and sends no email. Never enable console delivery on a shared server or use the demo database for real accounts. Secure-cookie mode disables console delivery.

1. **Citizen** → **Create a citizen account** → enter `citizen@example.test` → **Send code**. Enter the code, name and a password of 12–128 characters. Register and sign in.
2. **Advocate** → **Apply for advocate access**. Use a different email such as `applicant@example.test`. Enter the code, fictional name, enrolment number, city, practice area and password. Submit the application. Sign-in stays blocked during review.
3. **Administrator** → sign in using an [administrator created in the trusted terminal](../SETUP.md#4-optional-staff-accounts). No public administrator signup is available. Select **Advocate verification** → **Refresh records** → **View**. Review the details and choose **Approve access** or **Reject application**. The decision is recorded in the audit log. Rejected applicants can submit again using a fresh code.
4. An approved advocate can now sign in. The directory entry stays private. Use **Professional profile** to complete the summary and request a separate listing review. Follow the [consultation walkthrough](PHASE7.md). BLIS does not check the Bar Council register.
5. In **Settings**, edit the account name. This leaves the professional listing unchanged. Existing and terminal-created users retain access and can verify their email here. Sign out to change roles.

## Recovery and errors

Choose **Forgot password?** under the appropriate portal. Send a code, enter it and set a new password. The response is deliberately generic. A successful reset of an enabled account revokes all its sessions. It does not restore a disabled account or approve an application.

Codes expire after ten minutes. Each email and action has its own limit of three sends per 15-minute window. Only the newest code works. Five incorrect attempts exhaust a code. Delivery failure rolls back the new challenge. Codes are stored as Argon2 hashes. Use a new code after changing address or action.

## SMTP delivery

For a controlled mail test use an SMTP server that supports STARTTLS. Replace the example values in the backend terminal and restart the API. The service reads environment variables directly. Never commit credentials or send them in chat.

```powershell
$env:BLIS_MAIL_MODE = "smtp"
$env:SMTP_HOST = "smtp.example.org"
$env:SMTP_PORT = "587"
$env:SMTP_FROM = "sender@example.org"
$env:SMTP_USER = "sender@example.org"
$mailSecret = Read-Host "SMTP password" -AsSecureString
$env:SMTP_PASSWORD = [System.Net.NetworkCredential]::new("", $mailSecret).Password
```

Omit the user and password only for a trusted relay that requires no authentication. If delivery is unconfigured, code requests fail with a setup message. Existing sign-in remains available. Confirm actual inbox delivery and recovery with an authorized test recipient before use. The automated suite uses a temporary test inbox and a mocked SMTP transport. Provider delivery, global abuse controls, credential review, privacy, hosting and production security remain separate work.
