# Feature Ticket Backlog

Tickets are grouped by phase. Priority: **P0** mandatory/core, **P1** important, **P2** enhancement. Status is a planning status, not a claim that code is complete.

## EPIC F0 — Phase 1: Backend foundation

### FF-001 — Validate backend project baseline (P0)
**Goal:** Verify existing `/backend` project can install, compile, connect to PostgreSQL, and start.  
**Acceptance:**
- dependency installation succeeds;
- TypeScript build/check succeeds;
- PostgreSQL starts using documented Docker Compose;
- TypeORM migration runs cleanly;
- server starts and shuts down gracefully;
- `GET /ping` returns process health and database health;
- commands and observed results are documented.

### FF-002 — Complete Clean Architecture boundaries (P0)
**Goal:** Establish domain, application, infrastructure, and route boundaries.  
**Acceptance:**
- application use-case layer exists;
- controllers do not contain business rules;
- domain does not import Express/TypeORM;
- repository interfaces are defined in the inner layer;
- infrastructure implements interfaces.

### FF-003 — Review schema and migrations (P0)
**Goal:** Ensure all initial entities and relationships migrate correctly.  
**Acceptance:**
- required entities and foreign keys exist;
- indexes and enum values are reviewed;
- migration is repeatable in a fresh database;
- no generated PGlite state is treated as production PostgreSQL schema.

## EPIC F1 — Authentication and access

### FF-010 — Register and login (P0)
**Acceptance:** bcrypt password hashing, JWT expiry, validated inputs, generic auth errors, rate limits, tests.

### FF-011 — Authentication middleware (P0)
**Acceptance:** protected routes reject missing, invalid, and expired JWTs; `/ping` remains public.

### FF-012 — Role and permission authorization (P0)
**Acceptance:** reusable permission middleware; six roles; backend tests for allowed/denied actions.

### FF-013 — Company data isolation (P0)
**Acceptance:** tenant scope derived from authenticated identity; cross-company access tests pass.

### FF-014 — User profile and administration (P1)
**Acceptance:** authorized user listing/management; role changes audited.

## EPIC F2 — Fleet registry

### FF-020 — Vehicle type management (P0)
**Acceptance:** CRUD/list; validation; company scope; table endpoint supports pagination/search/sort.

### FF-021 — Vehicle management (P0)
**Acceptance:** CRUD; unique registration; type relation; status and expiry fields; filters; detail history.

### FF-022 — Driver management (P0)
**Acceptance:** driver linked to user; license expiry; availability; performance summary.

### FF-023 — Accident records (P1)
**Acceptance:** create/list/detail; date, description, severity, related driver and optional vehicle; access restrictions.

## EPIC F3 — Trips and dispatch

### FF-030 — Delivery order and trip creation (P0)
**Acceptance:** create pending trip with customer/delivery/cargo details and company scope.

### FF-031 — Assignment eligibility service (P0)
**Acceptance:** rejects unavailable/maintenance vehicle, busy driver, expired license, capacity/type mismatch; transactional recheck.

### FF-032 — Smart assignment suggestions (P1)
**Acceptance:** eligible candidates ranked by recent workload; suggestions are advisory and revalidated on assignment.

### FF-033 — Assign trip (P0)
**Acceptance:** authorized Dispatcher/Manager assigns eligible driver and vehicle; trip/resources update atomically.

### FF-034 — Trip state machine (P0)
**Acceptance:** valid transitions only; invalid transitions return consistent conflict/validation error; tests cover all transitions.

### FF-035 — Driver trip execution (P0)
**Acceptance:** driver sees own trips, starts trip, updates manual location, and updates permitted progress fields.

### FF-036 — Delivery completion (P0)
**Acceptance:** received-by, delivery timestamp, notes/proof; completion updates trip and resource states correctly.

## EPIC F4 — Costs and maintenance

### FF-040 — Fuel logs (P0)
**Acceptance:** create/list/filter fuel logs; validate litres, price, total, odometer; link vehicle and optional trip/supplier.

### FF-041 — Trip expenses (P0)
**Acceptance:** driver submits categorized expense; accountant reviews; only approved expenses count toward profit.

### FF-042 — Suppliers (P1)
**Acceptance:** CRUD and links to fuel/maintenance records.

### FF-043 — Maintenance requests and records (P0)
**Acceptance:** request/schedule/in-progress/completed workflow; maintenance blocks vehicle assignment.

### FF-044 — Expiry and maintenance alert job (P1)
**Acceptance:** daily idempotent job; 30-day threshold configurable; in-app notifications created without duplicates.

## EPIC F5 — Frontend foundation and modules

### FF-050 — Create required React frontend (P0)
**Acceptance:** React 19 + Vite + TypeScript + React Router + Redux Toolkit + TanStack Table are installed and used.

### FF-051 — App shell and auth screens (P0)
**Acceptance:** responsive layout, login, registration policy, auth persistence, protected routes, role-aware navigation.

### FF-052 — Vehicle and driver screens (P0)
**Acceptance:** table, filters, forms, details, loading/empty/error states.

### FF-053 — Trips and dispatch screens (P0)
**Acceptance:** trip table, details/timeline, assignment suggestions, permitted status actions.

### FF-054 — Expense/fuel/maintenance screens (P0)
**Acceptance:** data tables, validated forms, role-aware actions, approval workflow.

### FF-055 — Notifications and user screens (P1)
**Acceptance:** unread indicator, mark read, authorized user administration.

## EPIC F6 — Analytics and quality

### FF-060 — Role-specific dashboard (P1)
**Acceptance:** real API data, KPIs, charts, recent trips, alerts; no fabricated metrics.

### FF-061 — Reports and CSV export (P1)
**Acceptance:** date filters, role permissions, accurate aggregation, CSV export.

### FF-062 — Audit log service and viewer (P1)
**Acceptance:** safe old/new values, actor/action/entity/time, Super Admin-only viewer.

### FF-063 — Automated tests (P0)
**Acceptance:** auth, permissions, tenant isolation, vehicle CRUD, assignment rules, trip transitions, expense approval tests.

### FF-064 — Documentation and deployment (P1)
**Acceptance:** README, environment setup, OpenAPI/Postman, ER diagram, architecture diagram, seed users, deployment notes.

## Definition of Done (all tickets)

- TypeScript types are explicit; avoid `any` unless justified.
- Validation and error handling exist.
- Authorization and company scoping are tested where relevant.
- No secrets committed.
- Tests/build pass.
- User-facing behavior has loading, empty, success, and error states.
- Documentation is updated.
- User is shown exact files changed, commands run, and how to test.
