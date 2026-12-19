"""Run only against a disposable local database for the Playwright suite."""
import os
from urllib.parse import urlparse

import uvicorn

from main import Register, app, create_user, initialize

if __name__ == "__main__":
    url = urlparse(os.environ["DATABASE_URL"])
    if url.hostname not in ("localhost", "127.0.0.1") or not url.path.endswith("_test"):
        raise SystemExit("Use a disposable local database ending in _test")
    initialize()
    for role in ("advocate", "admin"):
        create_user(Register(email=f"{role}-{os.environ['E2E_RUN']}@example.test",
                             name=f"Test {role}", password=os.environ["E2E_SECRET"]), role)
    uvicorn.run(app, host="127.0.0.1", port=8000)
