#!/usr/bin/env sh
# Create searxng/secret.env with a random secret, once. Never committed.
set -eu
f="$(dirname "$0")/../searxng/secret.env"
[ -e "$f" ] && { echo "exists: $f"; exit 0; }
umask 077
printf 'SEARXNG_SECRET=%s\n' "$(openssl rand -hex 32)" > "$f"
echo "created: $f"
