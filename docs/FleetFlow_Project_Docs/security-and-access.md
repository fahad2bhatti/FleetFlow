# Security and Access Control Specification

## 1. Security principles

1. Deny by default: every protected endpoint requires authentication and explicit authorization.
2. Server-side enforcement is authoritative. Hiding frontend controls is usability, not security.
3. Tenant isolation: a company user can access only records belonging to their authenticated company.
4. Least privilege: each role receives only the actions required for its work.
5. Validate all untrusted input.
6. Never expose passwords, tokens, secrets, or sensitive audit data.

## 2. Authentication

- Email/password registration and login.
- Passwords hashed with bcrypt (never plaintext).
- JWT signed with a strong secret from environment variables.
- Token includes stable user ID, role identifier, and company ID where applicable; avoid placing unnecessary personal data in JWT.
- Verify signature, issuer/audience if configured, and expiry.
- Access token expiry must be finite and documented.
- Do not put JWT in URLs or logs.
- If refresh tokens are implemented, rotate/revoke them safely; refresh is optional for initial course scope.
- Rate-limit login and registration.
- Return generic authentication errors to reduce account enumeration.

## 3. Authorization middleware

Recommended order:
1. request ID / logging;
2. security headers and CORS;
3. rate limiting where appropriate;
4. authenticate JWT;
5. resolve trusted user context;
6. resolve tenant/company scope;
7. authorize role/permission;
8. validate request;
9. controller/use case;
10. centralized error handling.

Use reusable middleware such as:
- `authenticate`
- `authorize(permission)`
- `requireCompanyScope`
- `validate(schema)`

Use explicit permissions such as `vehicles.read`, `vehicles.create`, `trips.assign`, `expenses.approve`. Avoid scattered role-name conditionals.

## 4. Permission matrix

Legend: **M** = manage/create/update; **R** = read; **A** = approve/reject; **S** = submit/update own; **—** = no access. Super Admin is platform-level.

| Module / action | Super Admin | Fleet Manager | Dispatcher | Driver | Maintenance Staff | Accountant |
|---|---:|---:|---:|---:|---:|---:|
| Companies | M | — | — | — | — | — |
| Users & roles | M | R/M company users* | — | — | — | — |
| Vehicles | M | M | R | R assigned context | R | R |
| Vehicle types | M | M | R | — | R | R |
| Drivers | M | M | R | R own profile | R | R |
| Accident records | M | M | R | S own/report | R | — |
| Delivery orders | M | M | M | R assigned | — | R |
| Trip assignment | M | M | M | — | — | R |
| Own trip execution | M | R | R | S | — | R |
| Fuel logs | M | R | R | S if assigned | — | M |
| Trip expenses | M | R | R | S own | — | A/M |
| Suppliers | M | M | R | — | M | M |
| Maintenance requests | M | M | R | S | M | R |
| Maintenance records | M | M | R | R own vehicle context | M | R |
| Notifications | M | R | R | R own | R | R |
| Audit logs | M | — | — | — | — | — |
| Reports | M | M | operational R | own performance R | maintenance R | financial M/R |

`*` Company user administration for Fleet Manager is an initial policy proposal; confirm whether Fleet Manager should create users or only request them. Until confirmed, restrict user/role administration to Super Admin.

## 5. Record ownership and tenant isolation

- `company_id` must be derived from authenticated user context, not accepted blindly from request body/query.
- Every tenant-owned repository query must include company scope.
- Read, update, delete, exports, counts, dashboard aggregates, and nested resource lookups must all apply the same scope.
- Nested IDs must be checked for ownership (e.g. a trip ID must belong to the user's company before adding an expense).
- Super Admin access must be explicit and audited.
- Company-less platform records must be deliberately distinguished from tenant records.

## 6. Driver-specific restrictions

- Driver can read only own driver profile and assigned trips.
- Driver can update only permitted trip progress fields for currently assigned trips.
- Driver cannot assign vehicles/drivers or alter trip revenue.
- Driver can submit expenses only against an eligible assigned trip.
- Driver can create accident/repair reports subject to validation.
- Backend checks assignment ownership on every request.

## 7. Sensitive operations

Require explicit permission and audit:
- assigning/reassigning a trip;
- approving/rejecting expenses;
- completing maintenance;
- changing user roles;
- modifying vehicle/driver statuses outside normal workflow;
- deleting or archiving operational records;
- viewing/exporting audit or financial reports.

## 8. Input and output safety

- Validate payloads with Zod.
- Enforce maximum lengths, numeric bounds, enum values, and date formats.
- Use parameterized ORM queries; never concatenate user input into SQL.
- Sanitize/escape user-provided text when rendered.
- Restrict file uploads by type/size if receipt upload is added.
- CORS allowlist must be configured per environment.
- Use Helmet and authentication rate limits.
- Do not return stack traces or database internals in production.

## 9. Audit and privacy

Audit events should include actor, company, action, entity type/ID, timestamp, and safe old/new values. Redact password hashes, credentials, JWTs, and secrets. Avoid copying entire records into audit payloads if they contain personal or confidential data.

## 10. Security acceptance tests

- unauthenticated requests cannot access protected routes;
- expired/invalid JWT is rejected;
- each role is denied forbidden actions;
- company A cannot read or mutate company B records by changing IDs or query parameters;
- driver cannot access another driver's trips;
- expired license prevents trip assignment;
- maintenance vehicle cannot be assigned;
- active driver/vehicle cannot be assigned to a second active trip;
- expense approval is restricted to Accountant/authorized admin;
- sensitive operations create audit events.
