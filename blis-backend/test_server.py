"""Run only against a disposable local database for the Playwright suite."""
import hashlib
import os
import shutil
from pathlib import Path
from tempfile import gettempdir
from urllib.parse import urlparse
from uuid import UUID

import uvicorn

import mail_codes
from main import Register, app, create_user, initialize

if __name__ == "__main__":
    url = urlparse(os.environ["DATABASE_URL"])
    if url.hostname not in ("localhost", "127.0.0.1") or not url.path.endswith("_test"):
        raise SystemExit("Use a disposable local database ending in _test")
    initialize()
    for role in ("advocate", "admin"):
        create_user(Register(email=f"{role}-{os.environ['E2E_RUN']}@example.test",
                             name=f"Test {role}", password=os.environ["E2E_SECRET"]), role)
    # Only this disposable test server writes codes to an isolated, temporary inbox.
    folder = Path(gettempdir()) / ("blis-mail-" + str(UUID(os.environ["E2E_RUN"])))
    folder.mkdir(mode=0o700)
    try:
        def capture(email, purpose, code):
            key = hashlib.sha256(email.encode()).hexdigest()
            (Path(folder) / key).write_text(code, encoding="ascii")

        mail_codes.deliver = capture
        uvicorn.run(app, host="127.0.0.1", port=8000, timeout_keep_alive=30)
    finally:
        shutil.rmtree(folder)
