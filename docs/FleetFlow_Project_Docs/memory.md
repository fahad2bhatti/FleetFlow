# FleetFlow Project Memory

This file is the compact, durable context an AI agent should load first. Update it after each approved milestone.

## Project identity
- Name: FleetFlow.
- Type: advanced, real-world Web Engineering project; not a game.
- Scenario: transport company in Faisalabad, Pakistan.
- Purpose: manage vehicles, drivers, trips, dispatch, deliveries, fuel, expenses, maintenance, notifications, audit logs, and reports.
- User context: BSCS 5th semester Web Engineering project. Explain technical decisions in simple viva-friendly language.

## Mandatory course stack
- Node.js + Express + TypeScript.
- Clean Architecture.
- PostgreSQL + TypeORM + migrations.
- JWT authentication.
- `GET /ping`.
- React 19 + Vite + TypeScript.
- React Router.
- Redux Toolkit.
- TanStack Table.
- Backend and frontend protection.

## Approved product decisions
- Manual current-location text updates; no live GPS in initial version.
- One transport company initially; Company entity and `company_id`-based data model should be ready for future multi-company support.
- Driver uses same responsive web dashboard; no separate native app.
- Optional Leaflet/OpenStreetMap map using manual coordinates; no paid API requirement.
- Six roles: Super Admin, Fleet Manager, Dispatcher, Driver, Maintenance Staff, Accountant.

## Core workflows
1. Fleet Manager creates delivery order/trip.
2. Dispatcher assigns eligible vehicle and driver.
3. Driver starts trip and updates manual location/delivery status.
4. Driver records delivery completion and receiver details.
5. Expenses are submitted; Accountant approves/rejects.
6. Maintenance requests are handled by Maintenance Staff.
7. Alerts are generated for due service and expiring documents.

## Critical business rules
- Vehicle under maintenance or already on active trip cannot be assigned.
- Driver with active trip cannot receive another active trip.
- Expired license blocks assignment.
- Vehicle type/capacity must match cargo requirement when modeled.
- Assignment must revalidate rules in backend transaction.
- Trip status changes must follow a centralized state machine.
- Vehicle and driver statuses update consistently with trip lifecycle.
- Only approved expenses count toward trip profit.
- Maintenance completion returns vehicle to available only if no other blocker exists.
- Tenant scope comes from authenticated user context, not request input.

## Uploaded workspace inspection snapshot (2026-11-30)
The user uploaded `grok-workspace.zip`. The archive contained:
- `/backend/src/domain/entities`: AccidentRecord, AuditLog, Company, Delivery, Driver, Expense, FuelLog, MaintenanceRecord, Notification, Role, Supplier, Trip, User, Vehicle, VehicleType.
- `/backend/src/infra/database`: TypeORM DataSource, database health adapter, migration runner, initial schema migration.
- `/backend/src/routes`: ping controller and ping routes.
- `/backend/src/infra/config`: environment config.
- `/backend/src/infra/middleware`: async handler and error handler.
- `/backend/src/index.ts`.
- Root `/src`: separate TanStack Router/Start scaffold with Zustand-oriented app code and PGlite data directory/artifacts.

Assessment:
- Backend Phase 1 has substantial initial implementation, but was not runtime-verified during archive inspection.
- Application use-case layer and fully enforced Clean Architecture boundaries need review/completion.
- Phase 2 authentication and tenant/role authorization are not confirmed implemented in the backend snapshot.
- Fleet feature APIs and business workflows are not confirmed implemented.
- Root frontend scaffold does not satisfy required React Router + Redux Toolkit frontend stack as-is.
- Do not count entity files as completed functional modules.
- Do not claim build, migration, database, or `/ping` tests passed until actually run.

## Current project state
- The latest known source is the uploaded archive, not necessarily the user's current working directory or Git branch.
- First task: validate backend Phase 1 locally (install, build, PostgreSQL, migration, `/ping`).
- Then proceed Phase 2 only after user tests and approves Phase 1.
- No repository path, Git branch, or latest local working-tree status has been confirmed in this conversation.

## Working preferences
- Work one phase at a time.
- Use exact file paths and terminal commands.
- Prefer minimal, safe diffs.
- Explain what changed and why in practical Roman Urdu/Hinglish when speaking to the user.
- Provide test commands and ask user to run them.
- Do not make unapproved architecture/product changes.
- Never claim a task is complete without executing its checks.
