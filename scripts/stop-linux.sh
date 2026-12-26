#!/bin/sh
# Stop Prelegal and remove its container, including the temporary database.
set -e
cd "$(dirname "$0")/.."
docker compose down
