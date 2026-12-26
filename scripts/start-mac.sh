#!/bin/sh
# Build and start Prelegal. Set PRELEGAL_PORT to use a port other than 8000.
set -e
cd "$(dirname "$0")/.."
docker compose up --build --detach --wait
echo "Prelegal is running at http://localhost:${PRELEGAL_PORT:-8000}"
