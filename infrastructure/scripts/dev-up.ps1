# Start local A.T.A. infrastructure + API
Set-Location (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent)
Copy-Item .env.example .env -ErrorAction SilentlyContinue
docker compose -f infrastructure/docker/docker-compose.yml up -d --build
Write-Host "API: http://localhost:8000/docs"
Write-Host "Then run: pnpm --filter @ata/web dev"
