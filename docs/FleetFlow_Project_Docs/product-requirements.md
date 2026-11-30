# Product Requirements Document (PRD)

## 1. Product overview

**Name:** FleetFlow  
**Product type:** Web-based fleet and transportation operations management system  
**Initial operating context:** A transport company based in Faisalabad, Pakistan  
**Primary users:** Super Admin, Fleet Manager, Dispatcher, Driver, Maintenance Staff, Accountant.

FleetFlow provides one central system for managing vehicles, drivers, trips, delivery orders, fuel usage, trip expenses, maintenance, operational alerts, and business reports.

Illustrative company scale: approximately 50 trucks, 35 drivers, and hundreds of deliveries. These numbers are examples for realistic seed data, not fixed system limits.

## 2. Problem statement

Transport operations are often tracked through disconnected spreadsheets, calls, and paper records. This makes it difficult to know:
- which vehicles and drivers are available;
- which deliveries are pending, assigned, or in transit;
- how much each trip and vehicle costs;
- when a vehicle needs maintenance or documents expire;
- which drivers are performing well;
- whether a trip is profitable.

FleetFlow centralizes these records and enforces operational rules.

## 3. Goals

1. Maintain a reliable vehicle and driver registry.
2. Plan and dispatch deliveries with valid driver/vehicle assignments.
3. Track trip progress and delivery completion.
4. Record fuel and other expenses and calculate trip profitability.
5. Schedule maintenance and prevent unsafe vehicle assignment.
6. Notify relevant users about due maintenance and expiring documents.
7. Provide role-specific dashboards, reports, and audit history.
8. Meet the course's required technology stack and demonstrate Clean Architecture.

## 4. Non-goals for the initial release

- Live GPS tracking or automatic telematics.
- A separate native driver mobile application.
- Paid route optimization or map APIs.
- Multi-company SaaS billing/subscriptions.
- Automated customer SMS/WhatsApp integration.
- Payment gateway or payroll processing.

The initial product is a single-company deployment with a company-aware data model. GPS and separate driver app are future scope.

## 5. Approved product decisions

| Area | Decision |
|---|---|
| Tracking | Manual current-location text updates on trips; no live GPS |
| Initial tenancy | One transport company |
| Data model | Company entity and `company_id` on business records to support future multi-company operation |
| Driver experience | Same responsive web dashboard; no separate mobile app |
| Maps | Optional Leaflet/OpenStreetMap using manually entered coordinates; core route display can use origin/destination text |
| Currency | PKR for initial company-facing presentation; store monetary values as fixed precision decimal or integer minor units consistently |
| Language | English-first interface; keep text centralized for future Urdu support |

Do not change these decisions without asking the user.

## 6. User roles and outcomes

### Super Admin
Manage companies, users, roles/settings, and audit logs. In the initial single-company setup, this role has platform-level administrative capability.

### Fleet Manager
Manage vehicles and drivers, oversee assignments and fleet operations, create delivery orders, and review operational performance.

### Dispatcher
Manage delivery orders, select eligible vehicles/drivers, assign trips, and update dispatch/trip progress.

### Driver
View only assigned trips, start trips, update location and delivery status, submit trip expenses, and report accidents or repair needs.

### Maintenance Staff
Review maintenance requests, schedule work, update maintenance records, and mark maintenance complete.

### Accountant
Manage fuel logs and supplier/financial records, review submitted expenses, and view financial reports.

## 7. Functional requirements

### 7.1 Authentication and users
- Register and login using email/password.
- Hash passwords with bcrypt.
- Issue signed JWT access tokens with expiry.
- Protect all business API routes.
- Support role-based authorization.
- Link each non-platform user to a company.
- Restore frontend authentication state on page refresh.
- Logout and handle expired/invalid sessions.

### 7.2 Companies and roles
- Maintain Company records.
- Maintain the six defined roles.
- Scope all company business data by authenticated user's `company_id`.
- Super Admin may manage companies and platform users.
- Never trust a client-supplied company ID as the source of tenant authorization.

### 7.3 Vehicle types and vehicles
Vehicle fields should include:
- registration number (unique within agreed scope);
- brand and model;
- vehicle type;
- purchase date;
- operational status: `available`, `on_trip`, `maintenance`;
- insurance expiry;
- registration expiry;
- odometer;
- capacity where applicable.

Features:
- create/read/update/archive or delete according to referential integrity policy;
- search, filtering, sorting, and server-side pagination;
- vehicle detail and trip/maintenance/fuel history;
- prevent assignment while in maintenance or already on a trip.

`VehicleType` is a required entity (the course specification refers to this as the Category entity).

### 7.4 Drivers
Driver profile is linked to a User account and includes:
- license number and expiry;
- phone;
- assigned vehicle (if the business rule permits a current assignment);
- status: `available`, `on_trip`, `off_duty`;
- trip history and performance metrics;
- accident records.

Performance metrics:
- completed trip count;
- on-time delivery rate;
- delayed/cancelled trip count.

Rules:
- a driver with an active trip cannot receive another active assignment;
- expired license blocks assignment;
- status changes should follow trip lifecycle and availability rules.

### 7.5 Trips and dispatch
Workflow:
1. Fleet Manager creates a delivery order/trip request.
2. Dispatcher selects an eligible vehicle and driver.
3. Trip becomes assigned.
4. Driver starts trip; status becomes `in_transit`.
5. Driver updates manual current location and delivery progress.
6. Delivery is marked received/delivered with proof/notes and receiver details.
7. Trip is completed and resources become available again.

Trip data:
- origin, destination, current location (manual text);
- scheduled, started, delivered/completed timestamps;
- distance in km;
- revenue/freight charge;
- assigned driver and vehicle;
- trip status.

Delivery data:
- customer name and phone;
- delivery address;
- cargo description and weight;
- delivery status;
- proof/notes;
- received-by name;
- delivery timestamp.

Statuses:
- `pending`, `assigned`, `in_transit`, `delivered`, `delayed`, `cancelled`.

Only valid state transitions are allowed. The exact transition map must be implemented centrally in the application/domain layer, not duplicated in controllers or UI.

Assignment eligibility:
- vehicle is `available`;
- vehicle is not under maintenance;
- driver is `available`;
- driver has no active trip;
- driver's license is not expired;
- vehicle type/capacity matches cargo requirements where those values are available.

When a trip starts, vehicle and driver become `on_trip`. When a trip is delivered or validly cancelled, they return to `available` unless another business condition requires otherwise.

### 7.6 Fuel and expenses
Fuel log fields:
- vehicle;
- optional trip;
- supplier;
- quantity in litres;
- price per litre;
- total amount;
- odometer reading;
- date.

Trip expense fields:
- trip;
- category: `fuel`, `toll`, `driver_allowance`, `repair`, `other`;
- amount;
- description;
- receipt note/reference;
- submitted_by;
- review status and reviewer metadata.

Driver submits expenses. Accountant approves or rejects them.

Calculations:
- trip total approved expense;
- expense by vehicle/trip;
- trip profit = revenue − approved expenses;
- fuel efficiency = distance travelled / litres consumed, with a clearly defined period and odometer validation.

### 7.7 Suppliers
Store supplier name, type (fuel/service/other), phone, and address. Link supplier to fuel and maintenance records where applicable.

### 7.8 Maintenance
- Drivers and Managers can raise repair/maintenance requests.
- Maintenance Staff can review, schedule, start, and complete work.
- Schedule service by date and/or odometer.
- Record maintenance type, cost, supplier, date, odometer, notes, and status.
- Status values: `requested`, `scheduled`, `in_progress`, `completed`.
- Keep vehicle maintenance history.
- Maintenance status blocks vehicle assignment.
- Completing maintenance can return vehicle to `available` only after confirming no other blocking condition exists.

### 7.9 Alerts and notifications
Use a daily scheduled job (for example node-cron) to identify:
- service due by date or odometer;
- insurance expiry;
- registration expiry;
- driver license expiry.

Initial threshold: notify within 30 days. Make threshold configurable.

Create in-app notifications with unread count and mark-as-read action. Avoid duplicate daily notifications for the same entity/expiry event.

### 7.10 Smart assignment suggestions
Suggest eligible drivers and vehicles based on:
- availability;
- valid license;
- no active trip;
- not in maintenance;
- vehicle type/capacity match;
- fewer recent trips as a fairness/load-balancing heuristic.

Suggestions are advisory. The backend must revalidate eligibility when the dispatcher confirms an assignment.

### 7.11 Dashboard and reports
Dashboard cards:
- total vehicles;
- active trips;
- total/available drivers;
- vehicles in maintenance;
- pending deliveries/expenses where relevant.

Charts:
- trip status distribution;
- monthly expenses;
- fuel trend;
- vehicle utilization.

Other dashboard content:
- recent trips;
- upcoming expiry/maintenance alerts.

Reports:
- monthly revenue;
- fuel cost;
- vehicle utilization;
- driver performance;
- maintenance cost.

Support date filters and CSV export. PDF export is optional if time permits. Dashboard data must be role-filtered.

### 7.12 Audit logs
Capture:
- actor/user;
- action;
- entity type and ID;
- old/new values where safe;
- timestamp;
- company scope;
- request/correlation ID if available.

Do not log passwords, raw tokens, secrets, or unnecessary personal data. Super Admin can view audit history.

## 8. Data model inventory

Expected tables/entities:
- companies
- users
- roles
- vehicle_types
- vehicles
- drivers
- trips
- deliveries
- expenses
- fuel_logs
- maintenance_records
- suppliers
- notifications
- audit_logs
- accident_records

Use foreign keys, appropriate indexes, and migrations. Common indexes include company ID, registration number, status, and relevant date columns.

## 9. Seed data

Development seed should create:
- 1 company;
- one user for each role;
- 4 vehicle types;
- 10 vehicles;
- 6 drivers;
- 20 trips with mixed statuses;
- representative expenses, fuel logs, maintenance records, and suppliers.

Use clearly documented demo credentials and never reuse seed passwords in production.

## 10. Acceptance criteria for the product

The product is considered course-ready when:
- all mandatory course technologies are used meaningfully;
- authentication and protected routes work on backend and frontend;
- company scoping and role permissions are enforced server-side;
- vehicle/driver/trip workflows enforce business rules;
- data persists in PostgreSQL through TypeORM migrations;
- key lists use TanStack Table with server-side operations;
- dashboards and reports display real database data;
- automated tests cover critical auth and fleet rules;
- setup and API documentation allow another developer to run the project.
