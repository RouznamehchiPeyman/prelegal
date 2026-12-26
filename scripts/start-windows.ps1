# Build and start Prelegal. Set $env:PRELEGAL_PORT to use a port other than 8000.
docker compose -f "$PSScriptRoot/../compose.yaml" up --build --detach --wait
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$port = if ($env:PRELEGAL_PORT) { $env:PRELEGAL_PORT } else { 8000 }
Write-Host "Prelegal is running at http://localhost:$port"
