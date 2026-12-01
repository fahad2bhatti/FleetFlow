# Architecture

## Clean Architecture layers (backend)

```mermaid
flowchart TB
  subgraph Client["React 19 frontend"]
    UI["Pages + TanStack Table"] --> RTK["Redux Toolkit slices<br/>createAsyncThunk"]
    RTK --> AX["Axios instance<br/>token + 401 + error toast"]
  end

  AX -- "HTTPS JSON + JWT" --> R

  subgraph API["Express API"]
    R["routes/<br/>routers + thin controllers"] --> MW["infra/middleware<br/>authenticate → permit → validate(zod)"]
    MW --> S["application/services<br/>use cases + business rules"]
    S --> D["domain<br/>entities · enums · tripRules · permissions · errors"]
    S --> I["infra<br/>ScopedRepository · TypeORM DataSource · audit · jobs"]
    I --> DB[("PostgreSQL")]
    CRON["infra/jobs/alerts.job<br/>node-cron daily"] --> S
    EH["errorHandler<br/>one JSON error shape"]
  end
```

| Layer | Folder | What lives there | Example |
|---|---|---|---|
| Domain | `src/domain` | Entities, enums, pure rules, permission matrix, error types. No Express. | `tripRules.ts` says `pending → assigned → in_transit → delivered` |
| Application | `src/application` | Services (use cases), zod DTOs, generic `CrudService`, request context `Ctx` | `tripService.assign()` checks the dispatch rules inside a transaction |
| Infrastructure | `src/infra` | TypeORM data source, migrations, seed, middleware, JWT/bcrypt, cron job, Swagger | `ScopedRepository` adds `companyId` to every query |
| Routes | `src/routes` | Express routers and thin controllers: read the request, call one service, send JSON | `PATCH /trips/:id/status` → `tripService.changeStatus` |

**Dependency direction:** routes → application → domain. Infrastructure is used by the application layer for persistence. The domain layer doesn't import Express.

## One request, start to finish

```mermaid
sequenceDiagram
  participant D as Dispatcher (React)
  participant R as routes/trips.routes
  participant M as middleware
  participant S as tripService
  participant A as assignmentService
  participant DB as PostgreSQL
  D->>R: POST /trips/19/assign {vehicleId, driverId} + JWT
  R->>M: authenticate (verify JWT, load user, set ctx.companyId)
  M->>M: permit('trips','assign') · validate(assignSchema)
  M->>S: assign(ctx, 19, body)
  S->>DB: BEGIN · SELECT trip FOR UPDATE (scoped by companyId)
  S->>A: assertAssignable(vehicle, driver)
  A-->>S: ok / BusinessRuleError(422)
  S->>DB: UPDATE trip status=assigned · COMMIT
  S->>DB: INSERT audit_log · INSERT notification (driver)
  S-->>D: 200 { success, data: trip detail }
```

## Frontend structure

- `store/createResource.ts` is a factory that gives every module (vehicles, trips, …) a slice with `fetchList`, `fetchOne`, `createItem`, `updateItem` and `removeItem` thunks, plus `loading`, `saving` and `error` state.
- `components/ResourcePage.tsx` is one reusable list page: a TanStack table with server-side paging, sorting, search and filters, a create/edit modal (react-hook-form + zod) and a delete confirm. Buttons depend on the permission matrix.
- `components/ProtectedRoute.tsx` redirects to `/login` without a token, and to `/unauthorized` when the role isn't allowed.
- `lib/api.ts` is the Axios instance. It attaches the token, logs out on 401 and shows a global error toast.
