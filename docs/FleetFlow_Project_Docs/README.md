# FleetFlow — AI Project Context Pack

**Document version:** 1.0  
**Prepared:** 2026-11-30  
**Project:** FleetFlow — Smart Fleet & Transportation Management Platform  
**Primary context:** User-provided FleetFlow requirements and the uploaded `grok-workspace.zip`.

## How an AI agent should use this pack

Read these files in this order before changing code:

1. `memory.md` — current project facts, decisions, and known implementation state.
2. `product-requirements.md` — what the product must do.
3. `architecture.md` — target system structure and boundaries.
4. `security-and-access.md` — identity, tenancy, roles, and authorization rules.
5. `frontend-specification.md` — required frontend stack, routes, screens, and UI behavior.
6. `design.md` — visual and interaction direction.
7. `feature-tickets.md` — implementation backlog and acceptance criteria.
8. `phases.md` — delivery sequence and phase gates.
9. `rules.md` — non-negotiable instructions for AI coding agents.

If documents conflict, use this precedence:

1. Explicit decisions in `memory.md` that the user has approved.
2. Course-required technology constraints in `product-requirements.md`.
3. Security invariants in `security-and-access.md`.
4. Architecture boundaries in `architecture.md`.
5. Feature details and design preferences.

Do not silently change an approved product decision. Ask first.

## Important status distinction

This pack describes both:
- **Current implementation:** what was found in the uploaded workspace archive.
- **Target specification:** what the complete course project is expected to become.

A feature appearing in the target specification does not mean it is already implemented.

## Current workspace snapshot

The uploaded archive contains a separate `/backend` TypeScript/Express project with:
- Clean Architecture-inspired folders (`domain`, `infra`, `routes`; application layer is not yet visibly established).
- TypeORM DataSource and an initial schema migration.
- Domain entity files for Company, User, Role, VehicleType, Vehicle, Driver, Trip, Delivery, Expense, FuelLog, MaintenanceRecord, Supplier, Notification, AuditLog, and AccidentRecord.
- `GET /ping` route/controller and database health implementation.
- Environment config and basic async/error middleware.

The archive root also contains a separate Grok/TanStack-based app scaffold under `/src`, plus `.data/pglite` and generated/deployment artifacts. This is **not** the required final React 19 + Vite + React Router + Redux Toolkit frontend. Do not mistake this scaffold for completed FleetFlow frontend functionality.

The source archive was inspected as files, but the project was not executed in a live environment during preparation. Build, migration, database connectivity, and endpoint behavior must be verified locally.

## Project goal

Build a real, responsive, role-based fleet operations platform for a transport company in Faisalabad, Pakistan. It centralizes fleet assets, drivers, dispatch, deliveries, fuel, expenses, maintenance, notifications, audit history, and reporting.

## Course technology requirements

- Backend: Node.js, Express, TypeScript, Clean Architecture.
- Database: PostgreSQL, TypeORM, migrations.
- Authentication: JWT, registration/login, protected API routes.
- Frontend: React 19, Vite, React Router, Redux Toolkit, TanStack Table.
- Required health endpoint: `GET /ping`.
- Backend and frontend route protection are both required.

## First engineering action

Before adding features, run the existing backend and validate Phase 1:
- install dependencies,
- start PostgreSQL with Docker Compose,
- configure environment variables,
- run TypeScript build/check,
- run migrations,
- call `GET /ping`,
- verify database health response.

Record actual command output and fix Phase 1 defects before Phase 2.
