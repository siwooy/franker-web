#!/usr/bin/env python3
"""Harden upstream's docker-compose.yml before it is ever started.

Two changes, both YAML-aware so they survive upstream reformatting:

  1. every published port is rebound to 127.0.0.1, so Kong, Postgres, Studio and
     the pooler are reachable only from the box itself. Caddy is the one process
     the internet talks to.
  2. optionally drop the analytics (Logflare) and vector services. They are the
     least portable part of the stack — notably on arm64 — and this app never
     reads them. Any depends_on pointing at a removed service goes too.

If upstream ever restructures the file such that the services we rely on are
missing, this exits non-zero rather than quietly leaving something exposed.

    patch-compose.py <docker-compose.yml> [--keep-analytics]
"""

import shutil
import sys

try:
    import yaml
except ImportError:  # pragma: no cover - the box installs python3-yaml
    print("python3-yaml is required (apt-get install -y python3-yaml)", file=sys.stderr)
    raise SystemExit(2)

REQUIRED = ("db", "auth", "rest", "kong", "storage", "meta")
DROPPABLE = ("analytics", "vector")


def bind_to_loopback(entry):
    """Rewrite one compose port entry so the host side is 127.0.0.1."""
    if isinstance(entry, dict):
        # long syntax: {target: 8000, published: 8000, ...}
        if "published" in entry:
            entry.setdefault("host_ip", "127.0.0.1")
        return entry

    text = str(entry)
    # already pinned to an interface, e.g. "127.0.0.1:8000:8000"
    parts = text.split(":")
    if len(parts) >= 3:
        return text
    if len(parts) == 2:
        return f"127.0.0.1:{text}"
    # a bare container port publishes on a random host port; pin it too
    return f"127.0.0.1::{text}"


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__, file=sys.stderr)
        return 2

    path = sys.argv[1]
    keep_analytics = "--keep-analytics" in sys.argv

    with open(path, encoding="utf-8") as fh:
        doc = yaml.safe_load(fh)

    services = doc.get("services") or {}
    missing = [name for name in REQUIRED if name not in services]
    if missing:
        print(
            f"refusing to patch {path}: expected services missing: {', '.join(missing)}.\n"
            "upstream's compose file has changed shape - review it by hand.",
            file=sys.stderr,
        )
        return 1

    dropped = set()
    if not keep_analytics:
        for name in DROPPABLE:
            if services.pop(name, None) is not None:
                dropped.add(name)

    for name, service in services.items():
        if "ports" in service and service["ports"]:
            service["ports"] = [bind_to_loopback(p) for p in service["ports"]]

        depends = service.get("depends_on")
        if isinstance(depends, dict):
            for gone in dropped:
                depends.pop(gone, None)
            if not depends:
                service.pop("depends_on", None)
        elif isinstance(depends, list):
            kept = [d for d in depends if d not in dropped]
            if kept:
                service["depends_on"] = kept
            else:
                service.pop("depends_on", None)

    shutil.copyfile(path, path + ".upstream")
    with open(path, "w", encoding="utf-8") as fh:
        yaml.safe_dump(doc, fh, sort_keys=False, width=4096)

    published = [
        f"{name}:{service['ports']}" for name, service in services.items() if service.get("ports")
    ]
    print(f"patched {path} (original kept at {path}.upstream)")
    print(f"dropped: {', '.join(sorted(dropped)) or 'nothing'}")
    print("published ports now:")
    for line in published:
        print(f"  {line}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
