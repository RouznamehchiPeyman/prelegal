# Build and start Prelegal. Set $env:PRELEGAL_PORT to use a port other than 8000.
$compose = "$PSScriptRoot/../compose.yaml"
docker compose -f $compose up --build --detach --wait
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host "Prelegal is running at http://$(docker compose -f $compose port app 8000)"
