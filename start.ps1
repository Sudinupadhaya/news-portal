# Starts the portal on this computer. Docker Desktop must be running.
#   .\start.ps1         the real database
#   .\start.ps1 -Demo   a separate demo database with sample stories
param([switch]$Demo)

$root = $PSScriptRoot
$python = Join-Path $root "backend\.venv\Scripts\python.exe"

function Test-PortFree([int]$Port) {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
    try { $listener.Start(); $listener.Stop(); return $true } catch { return $false }
}

if (-not (Test-PortFree 3000)) {
    Write-Host "Port 3000 is already in use. Close the site that is running there first."
    exit 1
}
# Another copy of the API may already be running on 8000.
$apiPort = 8000..8010 | Where-Object { Test-PortFree $_ } | Select-Object -First 1
if (-not $apiPort) { Write-Host "Ports 8000-8010 are all in use."; exit 1 }

Push-Location $root
docker compose up -d --wait db
Pop-Location
if ($LASTEXITCODE -ne 0) { Write-Host "Database did not start. Is Docker Desktop open?"; exit 1 }

if ($Demo) {
    Push-Location (Join-Path $root "backend")
    & $python -m database.seed_demo
    $seeded = $LASTEXITCODE
    Pop-Location
    if ($seeded -ne 0) { exit 1 }
    $env:DB_NAME = "ai_news_demo"
    $env:AUTOMATION_ENABLED = "false"
}

Start-Process powershell -WorkingDirectory (Join-Path $root "backend") -ArgumentList "-NoExit", "-Command", "& '$python' -m uvicorn main:app --host 127.0.0.1 --port $apiPort"
$env:NEXT_PUBLIC_API_URL = "http://127.0.0.1:$apiPort"
Start-Process powershell -WorkingDirectory (Join-Path $root "frontend") -ArgumentList "-NoExit", "-Command", "npm run dev"

Remove-Item Env:DB_NAME, Env:AUTOMATION_ENABLED, Env:NEXT_PUBLIC_API_URL -ErrorAction SilentlyContinue
Write-Host "Site:  http://localhost:3000"
Write-Host "Admin: http://localhost:3000/admin"
Write-Host "Close the two new windows to stop the portal."
