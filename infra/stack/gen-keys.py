#!/usr/bin/env python3
"""Mint the anon and service_role JWTs a self-hosted Supabase needs.

Both are just HS256 tokens signed with JWT_SECRET; Kong and PostgREST read the
`role` claim out of them. Usage:

    gen-keys.py <jwt-secret> [years]

prints two lines: ANON_KEY=... and SERVICE_ROLE_KEY=...
"""

import base64
import hashlib
import hmac
import json
import sys
import time


def b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def token(secret: str, role: str, issued: int, expires: int) -> str:
    header = b64(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = b64(
        json.dumps(
            {"role": role, "iss": "supabase", "iat": issued, "exp": expires},
            separators=(",", ":"),
        ).encode()
    )
    signing_input = f"{header}.{payload}".encode()
    signature = hmac.new(secret.encode(), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{b64(signature)}"


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__, file=sys.stderr)
        return 2

    secret = sys.argv[1]
    if len(secret) < 32:
        print("jwt secret must be at least 32 characters", file=sys.stderr)
        return 2

    years = int(sys.argv[2]) if len(sys.argv) > 2 else 10
    issued = int(time.time())
    expires = issued + years * 365 * 24 * 3600

    print(f"ANON_KEY={token(secret, 'anon', issued, expires)}")
    print(f"SERVICE_ROLE_KEY={token(secret, 'service_role', issued, expires)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
