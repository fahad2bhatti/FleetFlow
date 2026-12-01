# Technical Architecture Document

## 1. Architecture goals

- Meet the course's Clean Architecture requirement.
- Keep business rules independent of Express, TypeORM, and React.
- Make modules testable and maintainable.
- Keep company data isolated.
- Use TypeScript throughout backend and frontend.
- Avoid premature microservices; use a modular monolith.

## 2. Target repository layout

```text
fleetflow/
├── backend/
│   ├── src/
│   │   ├── domain/
│   │   │   ├── entities/
│   │   │   ├── enums/
│   │   │   ├── errors/
│   │   │   └── interfaces/
│   │   ├── application/
│   │   │   ├── dto/
│   │   │   ├── services/
│   │   │   └── use-cases/
│   │   ├── infra/
│   │   │   ├── config/
│   │   │   ├── database/
│   │   │   │   ├── migrations/
│   │   │   │   └── repositories/
│   │   │   ├── middleware/
│   │   │   ├── jobs/
│   │   │   └── logging/
│   │   ├── routes/
│   │   │   ├── controllers/
│   │   │   └── routers/
│   │   └── index.ts
│   ├── test/
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── store/
│   │   ├── hooks/
│   │   ├── types/
│   │   └── styles/
│   └── package.json
├── docs/
├── docker-compose.yml
├── .env.example
└── README.md
```

This is the target layout. Preserve useful existing code and adapt incrementally rather than blindly recreating files.

## 3. Backend layers

### Domain
Contains core business concepts, enums, domain errors, and repository interfaces. Must not import Express, TypeORM, or infrastructure packages.

Examples:
- TripStatus and allowed state transitions;
- VehicleStatus;
- DriverStatus;
- assignment eligibility rules;
- repository contracts.

### Application
Coordinates use cases and business workflows. Depends on domain abstractions, not concrete database adapters.

Examples:
- RegisterUser;
- AssignTrip;
- StartTrip;
- CompleteDelivery;
- SubmitExpense;
- ApproveExpense;
- CompleteMaintenance;
- GenerateAssignmentSuggestions.

Validate business invariants here or in domain objects/services.

### Infrastructure
Implements technical details:
- TypeORM entities/data source/migrations;
- repository implementations;
- environment configuration;
- JWT/password adapters;
- scheduled jobs;
- logging and external integrations.

### Routes / delivery layer
Express controllers and routers:
- parse request;
- validate input;
- invoke a use case;
- map result to HTTP response.

Controllers must not contain business rules or direct complex TypeORM queries.

## 4. Dependency direction

```mermaid
flowchart TD
  Client[React 19 Client] --> API[Express REST API]
  API --> Routes[Routes / Controllers]
  Routes --> App[Application Use Cases]
  App --> Domain[Domain Rules and Interfaces]
  Infra[Infrastructure Adapters] --> Domain
  App --> Infra
  Infra --> DB[(PostgreSQL)]
```

The application layer should receive repository interfaces through dependency injection/composition. Domain must remain independent of infrastructure.

## 5. Frontend architecture

Required stack:
- React 19 + Vite + TypeScript;
- React Router;
- Redux Toolkit;
- TanStack Table;
- Axios or equivalent HTTP client;
- React Hook Form + Zod for forms;
- Tailwind with shadcn/ui or MUI (choose one and keep consistent);
- Recharts for dashboard charts.

Suggested feature-first layout:
- `features/auth`
- `features/vehicles`
- `features/drivers`
- `features/trips`
- `features/deliveries`
- `features/expenses`
- `features/fuel`
- `features/maintenance`
- `features/reports`
- `features/notifications`
- `features/users`

Each feature owns API functions, Redux slice/thunks, types, and feature components where practical.

## 6. API conventions

- Prefix: `/api/v1`.
- Health check: `GET /ping` remains available as required by course; do not require login for it.
- JSON request/response.
- Consistent error shape with machine-readable code and human-readable message.
- Use correct HTTP status codes.
- List endpoints support `page`, `limit`, `search`, `sortBy`, `sortOrder`, and documented filters.
- Validate query parameters and request bodies with Zod.
- Do not expose internal stack traces in production.

Example success response:
```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

Example error response:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": []
  }
}
```

## 7. Core endpoint groups

- `/auth`: register, login, current user, logout/refresh if implemented.
- `/companies`: Super Admin company management.
- `/users`: user administration.
- `/vehicle-types`
- `/vehicles`
- `/drivers`
- `/drivers/:id/accidents`
- `/trips`
- `/trips/:id/assign`
- `/trips/:id/start`
- `/trips/:id/status`
- `/trips/:id/deliveries`
- `/trips/:id/expenses`
- `/fuel-logs`
- `/expenses`
- `/suppliers`
- `/maintenance`
- `/notifications`
- `/audit-logs`
- `/dashboard`
- `/reports`

Exact route methods and payloads must be documented in OpenAPI/Postman as endpoints are implemented.

## 8. Database architecture

PostgreSQL is the source of truth. TypeORM entities map to database tables, and schema changes must be versioned through migrations.

Important relationships:
- Company has many users and business records.
- User belongs to a role and, for company users, a company.
- Driver profile references a User.
- Vehicle references VehicleType and Company.
- Trip references Company, Vehicle, and Driver.
- Delivery belongs to a Trip.
- Expense belongs to a Trip and has a submitter/reviewer.
- FuelLog references Vehicle and optionally Trip/Supplier.
- MaintenanceRecord references Vehicle and optionally Supplier.
- AccidentRecord references Driver and optionally Vehicle.
- Notification belongs to a User.
- AuditLog records actor and target entity.

Use decimal-safe monetary representation. Do not use JavaScript floating-point arithmetic for financial totals without a decimal library or integer minor-unit strategy.

## 9. Transaction boundaries

Use database transactions for operations that modify multiple related records:
- assign trip + reserve driver + reserve vehicle;
- start trip + update trip/driver/vehicle statuses;
- complete/cancel trip + release resources;
- approve expense + persist reviewer metadata;
- complete maintenance + update vehicle availability.

Re-check eligibility inside the transaction to avoid race conditions.

## 10. Background jobs

A daily job checks maintenance due dates/odometers and document expiries. Jobs must be idempotent and avoid duplicate notifications. Keep job scheduling in infrastructure, and put alert rules in application services.

## 11. Observability and reliability

- Structured logs with request ID.
- Global error handler.
- Health endpoint reports process and database status separately.
- Graceful shutdown for HTTP server and database connection.
- Basic rate limiting and security headers.
- Automated tests for use cases and API behavior.

## 12. Deployment direction

Initial deployment target:
- Backend: Render (or equivalent Node host).
- PostgreSQL: Neon (or equivalent managed PostgreSQL).
- Frontend: Vercel (or equivalent static hosting).

Keep environment variables documented. Do not commit secrets. Production deployment is a later phase, not a prerequisite for Phase 1.
