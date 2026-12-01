# Delivery Phases and Quality Gates

Build one phase at a time. Stop after each phase and ask the user to test/approve before starting the next. Do not silently skip failed acceptance criteria.

## Phase 1 — Backend foundation (current priority)
Scope:
- inspect and validate existing backend;
- Node.js + Express + TypeScript;
- Clean Architecture folders;
- PostgreSQL Docker Compose;
- TypeORM DataSource, entities, initial migration;
- `GET /ping`.

Gate:
- clean install;
- build/typecheck passes;
- database starts;
- migration succeeds on fresh database;
- ping works with DB healthy and reports DB unavailable correctly;
- explain architecture and provide exact test commands.

**Archive snapshot assessment:** substantial initial code exists in `/backend`; runtime validation is still outstanding. This is not a verified completed phase.

## Phase 2 — Authentication, RBAC, tenant scope
- register/login;
- bcrypt and JWT;
- six roles and permission model;
- authenticate/authorize middleware;
- company scope;
- error handling and validation.

Gate: auth, role denial, and cross-company isolation tests pass.

## Phase 3 — Fleet registry
- VehicleType;
- vehicles;
- drivers;
- accident records;
- search/filter/pagination.

Gate: CRUD and validation tests pass; assignment-relevant status data is reliable.

## Phase 4 — Trips, dispatch, delivery
- create delivery orders/trips;
- assignment eligibility and suggestions;
- assignment transaction;
- trip state machine;
- driver execution;
- delivery completion.

Gate: no double assignment; invalid transitions rejected; resources change status consistently.

## Phase 5 — Fuel, expenses, maintenance
- suppliers;
- fuel logs;
- trip expenses and Accountant review;
- maintenance requests/records;
- cost calculations;
- daily expiry/maintenance alerts and notifications.

Gate: financial calculations are deterministic; maintenance blocks assignment; alert job is idempotent.

## Phase 6 — Frontend foundation and feature screens
- create `/frontend` with required stack;
- app shell, auth, routes, Redux;
- TanStack Table list pages;
- forms and role-aware actions;
- dashboard foundation.

Gate: all core workflows can be completed through the browser; protected routes and responsive layouts work.

## Phase 7 — Reports, analytics, audit, route display
- role-specific dashboards;
- reports and CSV;
- audit logs;
- optional Leaflet/OpenStreetMap map display.

Gate: aggregates match database records; permissions and date filters verified.

## Phase 8 — Testing, polish, documentation, deployment
- integration tests and bug fixes;
- accessibility/responsive review;
- seed data and demo credentials;
- README, diagrams, OpenAPI/Postman;
- deploy backend, database, frontend.

Gate: fresh setup works from documentation; demo can be presented end-to-end.

## Time-short priority

If time becomes limited, preserve in this order:
1. mandatory course stack and `/ping`;
2. PostgreSQL/TypeORM migrations;
3. authentication, backend protection, frontend protection;
4. RBAC and company scoping;
5. vehicle/driver/trip core workflow;
6. TanStack Table and Redux Toolkit use;
7. fuel/expense/maintenance;
8. analytics, PDF, maps, advanced alerts.

Cut or defer PDF export, map integration, refresh-token sophistication, and cosmetic extras before cutting mandatory course requirements or core business rules.
