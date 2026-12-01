# Viva notes – likely questions and short answers

**What is Clean Architecture here?**
There are four folders. `domain` holds entities, enums and pure rules. `application` holds services (use cases). `infra` holds the database, middleware, JWT, cron and Swagger. `routes` holds the HTTP layer. Controllers don't contain business logic. For example, the "expired licence can't be assigned" rule lives in `application/services/assignment.service.ts` and uses `domain/tripRules.ts`.

**Where is the Category entity?**
`VehicleType` (`domain/entities/VehicleType.ts`). One vehicle type has many vehicles. It also has a capacity, which the smart assignment uses.

**How does JWT auth work?**
`POST /login` checks the bcrypt hash and signs a token with `{ sub: userId, companyId, role }` and a 1-day expiry. On every protected request, `authenticate` verifies the token, loads the user again (so a disabled user is blocked immediately) and puts `req.ctx` on the request.

**How does role protection work on both sides?**
On the backend, `permit('trips','assign')` reads the allowed roles from the permission matrix and returns 403 otherwise. On the frontend, `ProtectedRoute` redirects to `/login` or `/unauthorized`, and the sidebar and buttons use `can(role, module, action)`. The backend check is the real security. The frontend check is only for a cleaner UI.

**How is company scoping done?**
`ScopedRepository` (`infra/repositories/scoped.ts`) always adds `WHERE companyId = :companyId`, using the company from the token. `CrudService` builds every list and every get through it, and new rows are stamped with the same company.

**Which trip status moves are allowed?**
They're defined in `TRIP_TRANSITIONS` in `domain/tripRules.ts`. `canTransition(from, to)` rejects anything else with a 422.

**What happens to the vehicle and driver when a trip moves?**
This happens inside a database transaction in `tripService.changeStatus`:
- `in_transit`: both become `on_trip`.
- `delivered`: both become `available`, the odometer goes up by the trip distance, and open deliveries are closed.
- `cancelled`: they're freed if the trip was on the road.

**How does smart assignment rank options?**
Vehicles and drivers that break a rule get a big penalty, so they go to the bottom with a reason. Eligible ones are sorted by fewest trips in the last 30 days (fair workload), then by the smallest vehicle that fits the cargo. A driver whose regular vehicle is the best vehicle is preferred.

**How do you stop two dispatchers assigning the same truck?**
`assign` runs in a transaction and locks the trip row with `SELECT … FOR UPDATE`. The "vehicle already on an active trip" check runs again inside that transaction.

**How is profit calculated?**
`costSummary()` in `trip.service.ts` gives revenue (freight charge) minus approved expenses, grouped by type. Pending expenses are shown separately.

**How do alerts work?**
`infra/jobs/alerts.job.ts` uses node-cron to run `alertService.runDaily()` every morning (Asia/Karachi time). It finds licences, insurance and registrations that expire within 30 days, and vehicles that are due for service. It creates notifications for the right roles. A `dedupeKey` with a unique index stops duplicate alerts.

**How is the audit log written?**
`auditService.log()` is called by `CrudService` and by the custom actions (assign, status change, approve). It stores the user, action, entity, id, and old/new values with only the changed fields. Passwords are never logged.

**How do validation errors look?**
zod schemas in `application/dtos/schemas.ts` are run by the `validate()` middleware. The response is a 422 with `details: { field: [messages] }`. On the frontend, the same kind of zod schema runs in react-hook-form before sending.

**How is pagination done?**
Every list accepts `page` and `limit`, and the server returns `meta: { page, limit, total, totalPages }`. TanStack Table runs with `manualPagination` and `manualSorting`, so only one page is loaded at a time.

**Why no live GPS?**
It needs device integration (a tracker or a phone app). In this version drivers type their location with `PATCH /trips/:id/location`. Live GPS is future scope.
