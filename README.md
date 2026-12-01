# FleetFlow – Smart Fleet & Transportation Management Platform

Web Engineering (CSWT-378L) course project. FleetFlow is a web app for a transport company in Faisalabad (about 50 trucks and 35 drivers). It keeps vehicles, drivers, delivery orders, trips, fuel, expenses and maintenance in one place, and it checks the business rules on the server.

| Part | Tech |
|---|---|
| Backend | Node.js + Express REST API, **Clean Architecture** (`domain`, `application`, `infra`, `routes`), TypeScript |
| Database | PostgreSQL + **TypeORM** (entities + migrations). `VehicleType` is the course "Category" entity |
| Auth | **JWT** (`POST /register`, `POST /login`), bcrypt, `authenticate` + `authorize`/`permit` middleware |
| Frontend | **React 19 + Vite + React Router + Redux Toolkit + TanStack Table**, react-hook-form + zod, Recharts, Leaflet (OpenStreetMap) |
| Extras | Swagger docs, node-cron alerts, audit log, CSV export, Jest + Supertest tests, Docker Compose |

Route protection happens on both sides: the backend checks every request (`authenticate`, then `permit(module, action)`), and the frontend uses `ProtectedRoute` and hides menus and buttons by role.

---

## 1. Features

- **6 roles (RBAC):** Super Admin, Fleet Manager, Dispatcher, Driver, Maintenance Staff, Accountant. See the [permission matrix](docs/permissions.md).
- **Vehicles:** registration, brand, model, type, documents (insurance and registration expiry), odometer, and a service schedule (every X km or Y days).
- **Drivers:** licence and expiry, regular vehicle, login account, performance (completed trips, on-time rate, delayed, cancelled, accidents) and accident records.
- **Trips and dispatch (main module):** order → assign → in transit → delivered. Delayed and cancelled are also possible, and only valid status moves are allowed.
  - The vehicle and driver switch to `on_trip` and back to `available` automatically.
  - A vehicle that is in maintenance or on a trip can't be assigned. Neither can a driver with an active trip or an expired licence.
  - **Smart assignment** ranks vehicles and drivers by eligibility, capacity and fewest trips in the last 30 days.
  - Each trip has deliveries (customers, proof of delivery), expenses, a cost calculator (profit), a timeline and a route map.
- **Fuel and expenses:** drivers submit expenses and the accountant approves them (one by one or in bulk). Fuel logs feed the **km/l analytics**.
- **Maintenance:** requested → scheduled → in progress → completed. While a job is in progress the vehicle is blocked from dispatch. Next-service reminders are shown.
- **Alerts:** a daily `node-cron` job creates notifications for licence, insurance and registration expiry and for service due. Notifications show in the bell with an unread count.
- **Reports:** monthly revenue, profit per trip, fuel, vehicle utilization, driver performance, maintenance cost and cost per vehicle. Each has a date range, **CSV export** and print/PDF.
- **Audit log:** who changed what and when, with old and new values. Each trip's timeline is built from it.
- **Multi-company ready:** every business table has `companyId`, and every query is scoped to the logged-in user's company.
- **Animated landing page** in the style of fruitful.com: splash loader, typing prompt, words that darken on scroll, pinned phone, branching workflow, counters and dark mode.

## 2. Project structure

```
FleetFlow/
├── docker-compose.yml            PostgreSQL for local development
├── backend/
│   ├── src/
│   │   ├── domain/               entities (TypeORM), enums, errors, permission matrix, business rules
│   │   ├── application/          services (use cases), DTO validation (zod), CrudService, context
│   │   ├── infra/                data source, migrations, seed, middleware, security, cron job, swagger
│   │   ├── routes/               routers + thin controllers
│   │   ├── app.ts                builds the Express app
│   │   └── server.ts             connects to the DB, starts the server and the cron job
│   └── tests/                    Jest + Supertest
├── frontend/
│   └── src/
│       ├── store/                Redux Toolkit (auth, notifications, dashboard, ui + one slice per module)
│       ├── components/           layout, DataTable (TanStack), forms, modals, charts, map
│       ├── pages/                one file per page
│       ├── lib/                  axios instance, permissions, format helpers
│       └── styles/               design system + landing page CSS
└── docs/                         architecture, ER diagram, permissions, viva notes, Postman collection
```

Layer details are in [docs/architecture.md](docs/architecture.md) and the database is in [docs/er-diagram.md](docs/er-diagram.md).

## 3. Run it locally (step by step)

> **New laptop with nothing installed?** Follow **[SETUP.md](SETUP.md)**: it installs Git, Node and Docker, then one script (`setup.ps1` on Windows, `setup.sh` on Ubuntu) does all the npm installs, the database and the demo data.

You need **Node.js 20+**, **Docker Desktop** (or a local PostgreSQL) and **VS Code**.

### 3.1 Database

```bash
# in the FleetFlow folder
docker compose up -d
```

This starts PostgreSQL on port **5433** (so it does not clash with a PostgreSQL already installed on your laptop) with the user/password `fleetflow`/`fleetflow`, a `fleetflow` database and a `fleetflow_test` database for tests.

> No Docker? Install PostgreSQL, then create a user `fleetflow` (password `fleetflow`) and the two databases `fleetflow` and `fleetflow_test`.

### 3.2 Backend

```bash
cd backend
npm install
cp .env.example .env          # on Windows: copy .env.example .env
npm run migration:run         # creates all tables
npm run seed                  # demo company, users, 10 vehicles, 6 drivers, 20 trips…
npm run dev                   # http://localhost:5000
```

Check that it works:

```bash
curl http://localhost:5000/ping
# {"success":true,"message":"pong",...}
```

Swagger UI is at **http://localhost:5000/docs**. Log in with `POST /login`, click **Authorize** and paste the token.

### 3.3 Frontend

```bash
cd frontend
npm install
cp .env.example .env          # VITE_API_URL=http://localhost:5000/api
npm run dev                   # http://localhost:5173
```

### 3.4 Demo accounts (password for all: `Password123`)

| Role | Email |
|---|---|
| Super Admin | superadmin@fleetflow.pk |
| Fleet Manager | manager@fleetflow.pk |
| Dispatcher | dispatcher@fleetflow.pk |
| Driver (Imran Butt) | driver@fleetflow.pk |
| Maintenance Staff | maintenance@fleetflow.pk |
| Accountant | accountant@fleetflow.pk |
| Other drivers | asif@ / naveed@ / kamran@ / shahid@ / zahid@fleetflow.pk |
| Second company (scoping demo) | other@democargo.pk |

The login page has one-click buttons that fill these in.

### 3.5 Team accounts (one login per group member)

| Member | Email | Password | Role |
|---|---|---|---|
| Fahad | fahad@fleetflow.pk | `fahad123` | Super Admin |
| Khalil | khalil@fleetflow.pk | `khalil123` | Fleet Manager |
| Adeel | adeel@fleetflow.pk | `adeel123` | Dispatcher |
| Zain | zain@fleetflow.pk | `zain123` | Maintenance Staff |
| Ameena | ameena@fleetflow.pk | `ameena123` | Accountant |
| Muhib | muhib@fleetflow.pk | `muhib123` | Driver |

`npm run seed` creates them automatically. To add or update them on a database
that already has data (for example the live Neon one) without deleting anything:
`npm run team:users`. Names, passwords and roles live in
`backend/src/infra/database/teamAccounts.ts`.

## 4. Demo script (about 8 minutes)

1. **Landing page** (`/`): show the splash, the typing prompt, the pinned phone and the workflow tree. Toggle dark mode.
2. **Register** a new account. It joins the default company as a Driver, which shows that `POST /register` works. Log out.
3. **Fleet Manager:** open the dashboard (cards and charts), then Vehicles (TanStack Table with search, filters, sorting, pagination and column visibility). Open **FSD-8812**, which is in maintenance, and its service and document cards. Click **New delivery order** to create a trip.
4. **Dispatcher:** open **TR-1049** (pending). Smart assignment suggests **FSD-4521 + Imran Butt**. FSD-8812 shows as blocked (in maintenance) and Zahid as blocked (licence expired). Click **Assign**.
5. **Driver (driver@):** the dashboard shows the trip. Click **Start trip**, **Update location**, add a **toll expense**, then **Mark delivered**. The vehicle becomes available again.
6. **Accountant:** go to Expenses → **Approve all**. Back on the trip, the cost calculator now shows the profit.
7. **Maintenance:** start the brake job on LES-7781. It's on a trip, so the server blocks it. Then start and complete a job on another vehicle.
8. **Reports:** change the date range and export a CSV.
9. **Super Admin:** Users & roles (with the permission matrix), Audit logs, Companies. Log in as `other@democargo.pk` to show that the second company can't see this fleet.
10. Open the trip page and use **Trip report → Print** to save it as a PDF.

## 5. API overview

All routes work under `/api/...` and also at the root (the course asks for `GET /ping`, `POST /register` and `POST /login`).

| Area | Endpoints |
|---|---|
| Auth | `GET /ping` · `POST /register` · `POST /login` · `GET/PATCH /me` · `POST /me/password` · `GET /permissions` |
| Companies, users | `/companies` · `/users` · `GET /roles` |
| Fleet | `/vehicle-types` · `/vehicles` (+ `/:id/details`) · `/drivers` (+ `/:id/details`) · `/accidents` |
| Dispatch | `/trips` · `GET /trips/:id/suggestions` · `POST /trips/:id/assign` · `PATCH /trips/:id/status` · `PATCH /trips/:id/location` · `GET /trips/:id/report` · `/deliveries` |
| Money | `/expenses` · `PATCH /expenses/:id/review` · `POST /expenses/review-bulk` · `/fuel-logs` · `GET /fuel-logs/efficiency` · `/suppliers` |
| Workshop | `/maintenance` · `PATCH /maintenance/:id/status` · `GET /maintenance/due` |
| Insights | `GET /dashboard` · `GET /reports/:type?from&to&format=csv` · `GET /alerts` · `POST /alerts/run` |
| Other | `/notifications` (+ `/unread-count`, `/:id/read`, `/read-all`) · `GET /audit-logs` |

Every list endpoint accepts `page`, `limit`, `search`, `sortBy`, `sortOrder`, `from`, `to` and module filters (`status`, `type`, `vehicleId`…).

Successful responses look like this: `{ "success": true, "data": …, "meta": { page, limit, total, totalPages } }`.

Errors look like this: `{ "success": false, "error": { "code", "message", "details" } }`, with the status codes 400, 401, 403, 404, 409 and 422.

The Postman collection is at `docs/FleetFlow.postman_collection.json`.

## 6. Tests

```bash
cd backend
npm test
```

The tests use the `fleetflow_test` database. They cover auth, vehicle CRUD (including scoping and permissions), trip status rules, assignment rules and the automatic vehicle and driver statuses.

## 7. Deployment (free, no credit card)

Neon hosts the database. **Vercel** hosts both the backend (as a serverless function) and the frontend.

1. **Database on Neon:** create a project (region Singapore) and copy the connection string with the password shown. Then load the tables and demo data from your laptop:
   ```bash
   cd backend
   read -r -p "Paste Neon URL: " NEON_URL
   DATABASE_URL="$NEON_URL" DB_SSL=true npm run migration:run
   DATABASE_URL="$NEON_URL" DB_SSL=true npm run seed
   ```
2. **Backend on Vercel:** Add New → Project → import the repo.
   - Project name: `fleetflow-api`. Root Directory: `backend`. Framework: Other.
   - Environment variables: `DATABASE_URL` (Neon), `DB_SSL=true`, `JWT_SECRET`, `NODE_ENV=production`, `CRON_SECRET`, `CLIENT_URL=https://<frontend>.vercel.app`.
   - `backend/vercel.json` sends every path to `api/index.ts` (Express) and runs the alert job daily at 07:00 PKT.
   - Check it: `https://fleetflow-api.vercel.app/ping`
3. **Frontend on Vercel:** Add New → Project → the same repo again.
   - Root Directory: `frontend`. Framework: Vite.
   - Environment variable: `VITE_API_URL=https://fleetflow-api.vercel.app/api`
4. Put the frontend URL into the backend's `CLIENT_URL` and redeploy the backend.

The same backend also runs on any Node host (Render, Railway, a VPS) with `npm run build`, `npm run migration:run:prod` and `npm start`.

## 8. Environment variables

| Variable | Example | Meaning |
|---|---|---|
| `PORT` | 5000 | API port |
| `DATABASE_URL` | postgres://fleetflow:fleetflow@localhost:5433/fleetflow | Main database |
| `DATABASE_URL_TEST` | …/fleetflow_test | Used by `npm test` |
| `DB_SSL` | false | `true` for Neon |
| `JWT_SECRET` | long random text | Signs tokens |
| `JWT_EXPIRES_IN` | 1d | Token lifetime |
| `CLIENT_URL` | http://localhost:5173 | Allowed CORS origin(s), comma separated |
| `DEFAULT_COMPANY_CODE` | FSD-LOGISTICS | Company that self-registered users join |
| `ALERT_CRON` | `0 7 * * *` | When the alert job runs (Pakistan time) |
| `ALERT_DAYS_AHEAD` | 30 | How many days ahead to warn |
| `VITE_API_URL` (frontend) | http://localhost:5000/api | Backend URL |

## 9. Design choices (short)

- **Clean Architecture:** controllers only read the request and call a service. Business rules live in `application/services` and `domain` (for example `domain/tripRules.ts`), and database access goes through `infra`.
- **Pragmatic entities:** the domain entities carry TypeORM decorators so the project stays small. A strict version would map plain domain objects to separate ORM models.
- **Company scoping** goes through `ScopedRepository`, so no query can forget the `companyId`.
- **Hand-written migration** (`InitialSchema`) creates enums, foreign keys and indexes. Later changes use `npm run migration:generate`.
- **Trip cost** is approved expenses only. Fuel logs are the fleet's fuel records and are used for km/l and the monthly fuel report.
- **Registration** creates a Driver account (lowest privilege). A Super Admin changes roles.
- **Styling** uses a custom CSS design system that matches the animated homepage, instead of Tailwind or MUI, so that every page has the same look.

## 10. Future scope

- Live GPS tracking with a device integration (right now drivers type their location)
- A separate driver mobile app (Flutter) with offline support
- Full multi-company SaaS with sign-up, billing and per-company settings
- Refresh tokens and password reset by email
- Photo upload for receipts and proof of delivery
- Route optimisation and real road distances (OSRM or Google Directions)

## 11. Splitting the work in a group

| Member | Owns |
|---|---|
| Fahad (admin) | Architecture, database schema and migrations, joining the modules, deployment |
| Muhib | Backend core: auth, middleware, users/companies, audit log, tests |
| Khalil | Fleet: vehicles, drivers, vehicle types, accidents (backend and pages) |
| Adeel | Dispatch: trips, assignment rules, deliveries, trip detail page |
| Zain | Money and workshop: expenses, fuel, suppliers, maintenance, alerts |
| Ameena | Frontend shell, landing page, dashboard, reports, README and diagrams |
