# AI Agent Rules — FleetFlow

These rules apply to every AI coding agent working on this repository.

## 1. Before coding
- Read `README.md`, `memory.md`, `product-requirements.md`, `architecture.md`, `security-and-access.md`, `frontend-specification.md`, `design.md`, `feature-tickets.md`, and `phases.md`.
- Inspect the current repository before proposing edits.
- Read the relevant files in full before modifying them.
- Check `git status`, current branch, and recent changes.
- Do not overwrite user work or reset files without explicit permission.
- Do not assume the archive's current state is the latest repository state.

## 2. Work one phase at a time
- Follow `phases.md`.
- Implement only the approved phase/ticket.
- Stop at the phase gate and ask the user to test/approve.
- Do not start a later phase just because it seems convenient.
- If a dependency blocks progress, explain it and propose the smallest prerequisite change.

## 3. Course stack is non-negotiable
Backend:
- Node.js + Express + TypeScript;
- Clean Architecture;
- PostgreSQL + TypeORM + migrations;
- JWT authentication;
- `GET /ping`.

Frontend:
- React 19 + Vite + TypeScript;
- React Router;
- Redux Toolkit;
- TanStack Table.

Do not substitute TanStack Router, Zustand, Firebase, MongoDB, Prisma, or another stack for required technologies unless the user explicitly approves a change. Additional libraries may be used only when they do not replace required tools.

## 4. Architecture rules
- Domain layer must not import Express, TypeORM, or infrastructure packages.
- Business rules belong in domain/application, not controllers or React components.
- Controllers are thin: validate/parse, call use case, return response.
- Use repository interfaces and infrastructure implementations.
- Keep a modular monolith; do not introduce microservices without approval.
- Use transactions for multi-record fleet state changes.
- Do not duplicate business rules between API and frontend.

## 5. Security rules
- Backend authorization is authoritative.
- Every tenant query must be scoped by authenticated company context.
- Never trust client-supplied `company_id` for access decisions.
- Protect all business routes; keep only explicitly public routes such as `/ping` and auth endpoints public.
- Hash passwords; never log passwords/tokens/secrets.
- Validate all external input.
- Audit sensitive actions.
- Do not weaken security to make a demo work.

## 6. Product decision rules
Do not change these without asking:
- manual location updates; no live GPS;
- single-company initial deployment, company-aware schema;
- responsive web dashboard for drivers; no separate native app;
- optional free OpenStreetMap/Leaflet route display;
- six roles as documented.

## 7. Code quality
- TypeScript throughout; no JavaScript/TypeScript mixing in application code.
- Prefer explicit types; avoid `any`.
- Use readable names and small functions.
- Avoid unnecessary abstractions and dependencies.
- Use consistent formatting and linting.
- No placeholder implementations presented as complete.
- No fake data in production flows.
- Use safe decimal/integer arithmetic for money.
- Keep migrations and entity definitions consistent.

## 8. Editing discipline
For each task:
1. State the ticket/goal and files expected to change.
2. Make the smallest coherent change.
3. Show complete contents for newly created files when asked.
4. Do not rewrite unrelated files.
5. Run relevant build, lint, and tests.
6. Report exact commands and outcomes.
7. Explain any checks not run and why.
8. List remaining risks or follow-up tasks.

## 9. User communication
- Explain in simple, practical language suitable for a BSCS project viva.
- Give exact terminal commands and file paths.
- Do not claim code was run if it was only inspected.
- Do not claim a feature is complete based only on entity/model files.
- Ask before making architectural/product decisions not covered by the documents.
- When a choice is necessary, recommend one option and explain briefly.

## 10. Git safety
- Never force-push, delete branches, rewrite history, or commit/push without user approval.
- Do not include `.env`, secrets, local databases, `.data`, build outputs, or dependency folders in commits.
- Check `git diff` before reporting completion.
