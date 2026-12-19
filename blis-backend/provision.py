"""Create a new verified staff account from a trusted terminal."""
import argparse
from getpass import getpass

from fastapi import HTTPException
from pydantic import ValidationError

from main import Register, create_user, initialize

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("role", choices=["advocate", "admin"])
    parser.add_argument("email")
    parser.add_argument("name")
    args = parser.parse_args()
    secret = getpass("Password (12–128 characters): ")
    if secret != getpass("Repeat password: "):
        raise SystemExit("Passwords differ.")
    try:
        entry = Register(email=args.email, name=args.name, password=secret)
        initialize()
        create_user(entry, args.role)
    except ValidationError:
        raise SystemExit("Invalid name, email or password.")
    except HTTPException as exc:
        raise SystemExit(exc.detail)
    print("Account created.")
