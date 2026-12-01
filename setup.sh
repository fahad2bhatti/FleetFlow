#!/usr/bin/env bash
# FleetFlow one-time setup for Ubuntu / Linux / macOS
# Usage (inside the FleetFlow folder):  bash setup.sh
set -e
cd "$(dirname "$0")"

green() { printf "\033[32m%s\033[0m\n" "$1"; }
red()   { printf "\033[31m%s\033[0m\n" "$1"; }

# ---------- 1. check tools ----------
command -v node >/dev/null 2>&1 || { red "Node.js is not installed. See SETUP.md step 1."; exit 1; }
command -v docker >/dev/null 2>&1 || { red "Docker is not installed. See SETUP.md step 1."; exit 1; }
NODE_MAJOR=$(node -v | sed 's/v\([0-9]*\).*/\1/')
[ "$NODE_MAJOR" -ge 20 ] || { red "Node.js 20 or newer is needed (you have $(node -v))."; exit 1; }
green "✔ Node $(node -v) and Docker found"

# Slow internet? These settings stop npm from giving up too early.
npm config set fetch-timeout 600000 >/dev/null
npm config set fetch-retries 5 >/dev/null

# ---------- 2. database ----------
green "▶ Starting PostgreSQL (Docker)…"
docker compose up -d
printf "  waiting for the database"
for i in $(seq 1 60); do
  if docker exec fleetflow-db pg_isready -U fleetflow >/dev/null 2>&1; then echo; green "✔ Database ready"; break; fi
  printf "."; sleep 2
  [ "$i" -eq 60 ] && { echo; red "Database did not start. Run: docker logs fleetflow-db"; exit 1; }
done

# ---------- 3. backend ----------
green "▶ Backend: installing packages (can take a few minutes)…"
cd backend
[ -f .env ] || cp .env.example .env
npm install
green "▶ Creating tables…"
npm run migration:run
green "▶ Loading demo data…"
npm run seed
cd ..

# ---------- 4. frontend ----------
green "▶ Frontend: installing packages…"
cd frontend
[ -f .env ] || cp .env.example .env
npm install
cd ..

green ""
green "✅ Setup finished!"
echo "Now open TWO terminals:"
echo "  Terminal 1:  cd backend  && npm run dev     (API on http://localhost:5000)"
echo "  Terminal 2:  cd frontend && npm run dev     (open http://localhost:5173)"
echo "Login: manager@fleetflow.pk / Password123 (more accounts in README)"
