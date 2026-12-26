# Stop Prelegal and remove its container, including the temporary database.
docker compose -f "$PSScriptRoot/../compose.yaml" down
exit $LASTEXITCODE
