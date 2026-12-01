# FleetFlow – setup on a new laptop (nothing installed)

This guide is for group members starting from zero. It takes about 30–60 minutes, most of it downloads.

---

## Step 1 – Install the tools (one time only)

You need 3 programs: **Git**, **Node.js 20+** and **Docker**. VS Code is recommended for editing.

### Windows 10 / 11

Open **PowerShell as Administrator** (Start → type "PowerShell" → right-click → *Run as administrator*) and run:

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Docker.DockerDesktop -e
winget install --id Microsoft.VisualStudioCode -e
```

Then:

1. **Restart the laptop.**
2. Open **Docker Desktop** from the Start menu, accept the terms and wait until it says *Engine running*. If it asks to install or update **WSL**, click yes and restart again.
3. Open a new PowerShell (not as admin) and check:

   ```powershell
   git --version
   node -v        # must be v20 or higher
   docker --version
   ```

> No `winget`? Download and install by hand: git-scm.com, nodejs.org (LTS), docker.com/products/docker-desktop.

### Ubuntu / Linux

```bash
# Git + curl
sudo apt update && sudo apt install -y git curl

# Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Docker + compose plugin
sudo apt install -y docker.io docker-compose-plugin
sudo usermod -aG docker $USER     # lets you run docker without sudo
```

**Log out and log in again** (needed for the docker group), then check:

```bash
git --version && node -v && docker compose version
```

### macOS

Install **Homebrew** from brew.sh, then:

```bash
brew install git node@20
brew install --cask docker
```

Open Docker from Applications and wait until it is running.

---

## Step 2 – Download the project

```bash
git clone https://github.com/fahad2bhatti/FleetFlow.git
cd FleetFlow
```

---

## Step 3 – Run the setup script (installs all npm packages + database + demo data)

**Windows (PowerShell, inside the FleetFlow folder):**

```powershell
powershell -ExecutionPolicy Bypass -File setup.ps1
```

**Ubuntu / macOS:**

```bash
bash setup.sh
```

The script does all of this for you:

1. Starts PostgreSQL in Docker (port **5433**).
2. Backend: creates `.env`, runs `npm install`, creates the tables and loads demo data.
3. Frontend: creates `.env` and runs `npm install`.

On slow internet `npm install` can take 10–20 minutes. If it stops with `ETIMEDOUT`, just run the script again.

---

## Step 4 – Start the app (every time you work on it)

Open **two terminals** in the FleetFlow folder.

1. Make sure Docker is running. On Windows, open Docker Desktop. Then run:

   ```bash
   docker compose up -d
   ```

2. **Terminal 1** (backend):

   ```bash
   cd backend
   npm run dev
   ```

   Wait for `FleetFlow API on http://localhost:5000`.

3. **Terminal 2** (frontend):

   ```bash
   cd frontend
   npm run dev
   ```

4. Open **http://localhost:5173** in your browser.

Login: `manager@fleetflow.pk` / `Password123`. All six demo accounts are listed in the README, and the login page has one-click buttons for them.

---

## Common problems

| Problem | Fix |
|---|---|
| `no configuration file provided` | You are not inside the FleetFlow folder. Run `cd FleetFlow` first. |
| `port is already allocated` / `address already in use` | Another program uses port 5433. Stop it, or change `"5433:5432"` in `docker-compose.yml` and the same port in `backend/.env`. |
| `ECONNREFUSED 127.0.0.1:5433` | The database isn't running. Open Docker Desktop, then run `docker compose up -d`. |
| `npm ERR! ETIMEDOUT` | Slow internet. Run `npm install` again, because it continues where it stopped. |
| esbuild `SIGSEGV` | Broken download. In `frontend`, run `rm -rf node_modules` (Windows: `rmdir /s /q node_modules`), then `npm cache clean --force` and `npm install`. |
| `vite: not found` | The frontend `npm install` didn't finish. Run it again. |
| Windows: `running scripts is disabled` | Use the full command: `powershell -ExecutionPolicy Bypass -File setup.ps1`. |
| Docker Desktop: WSL error | Run `wsl --update` in admin PowerShell, then restart. |
| Login says "Cannot reach the server" | The backend terminal isn't running. Start it with `npm run dev`. |
| Want fresh demo data | In `backend`, run `npm run seed` (it empties all tables first). |

## Updating to the latest code

```bash
git pull
cd backend && npm install && npm run migration:run
cd ../frontend && npm install
```
