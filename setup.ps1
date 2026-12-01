# FleetFlow one-time setup for Windows (PowerShell)
# Usage (inside the FleetFlow folder):
#   powershell -ExecutionPolicy Bypass -File setup.ps1
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Ok($m)   { Write-Host $m -ForegroundColor Green }
function Fail($m) { Write-Host $m -ForegroundColor Red; exit 1 }
function Run($cmd) { cmd /c $cmd; if ($LASTEXITCODE -ne 0) { Fail "Failed: $cmd" } }

# ---------- 1. check tools ----------
if (-not (Get-Command node -ErrorAction SilentlyContinue))   { Fail "Node.js is not installed. See SETUP.md step 1." }
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Fail "Docker Desktop is not installed. See SETUP.md step 1." }
$major = [int]((node -v).TrimStart('v').Split('.')[0])
if ($major -lt 20) { Fail "Node.js 20 or newer is needed (you have $(node -v))." }
Ok "OK  Node $(node -v) and Docker found"
docker info *> $null
if ($LASTEXITCODE -ne 0) { Fail "Docker Desktop is not running. Open Docker Desktop, wait until it says 'running', then run this again." }

Run "npm config set fetch-timeout 600000"
Run "npm config set fetch-retries 5"

# ---------- 2. database ----------
Ok ">> Starting PostgreSQL (Docker)..."
Run "docker compose up -d"
Write-Host "   waiting for the database" -NoNewline
$ready = $false
for ($i = 0; $i -lt 60; $i++) {
  docker exec fleetflow-db pg_isready -U fleetflow *> $null
  if ($LASTEXITCODE -eq 0) { $ready = $true; break }
  Write-Host "." -NoNewline; Start-Sleep -Seconds 2
}
Write-Host ""
if (-not $ready) { Fail "Database did not start. Run: docker logs fleetflow-db" }
Ok "OK  Database ready"

# ---------- 3. backend ----------
Ok ">> Backend: installing packages (can take a few minutes)..."
Set-Location backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
Run "npm install"
Ok ">> Creating tables..."
Run "npm run migration:run"
Ok ">> Loading demo data..."
Run "npm run seed"
Set-Location ..

# ---------- 4. frontend ----------
Ok ">> Frontend: installing packages..."
Set-Location frontend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
Run "npm install"
Set-Location ..

Ok ""
Ok "DONE  Setup finished!"
Write-Host "Now open TWO terminals in the FleetFlow folder:"
Write-Host "  Terminal 1:  cd backend;  npm run dev    (API on http://localhost:5000)"
Write-Host "  Terminal 2:  cd frontend; npm run dev    (open http://localhost:5173)"
Write-Host "Login: manager@fleetflow.pk / Password123 (more accounts in README)"
