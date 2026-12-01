# ER diagram

Every business table also has `companyId → companies.id`. Those lines are left out below to keep the diagram readable.

```mermaid
erDiagram
  COMPANIES ||--o{ USERS : employs
  ROLES ||--o{ USERS : "has role"
  COMPANIES ||--o{ VEHICLE_TYPES : owns
  VEHICLE_TYPES ||--o{ VEHICLES : categorises
  USERS ||--o| DRIVERS : "login of"
  VEHICLES ||--o{ DRIVERS : "regular vehicle"
  VEHICLES ||--o{ TRIPS : "used in"
  DRIVERS ||--o{ TRIPS : drives
  VEHICLE_TYPES ||--o{ TRIPS : "required type"
  USERS ||--o{ TRIPS : creates
  TRIPS ||--|{ DELIVERIES : "drop-offs"
  TRIPS ||--o{ EXPENSES : costs
  VEHICLES ||--o{ EXPENSES : "charged to"
  USERS ||--o{ EXPENSES : "submits / reviews"
  VEHICLES ||--o{ FUEL_LOGS : fills
  TRIPS ||--o{ FUEL_LOGS : "optional trip"
  SUPPLIERS ||--o{ FUEL_LOGS : "fuel station"
  VEHICLES ||--o{ MAINTENANCE : "service history"
  SUPPLIERS ||--o{ MAINTENANCE : workshop
  USERS ||--o{ MAINTENANCE : "requests / handles"
  DRIVERS ||--o{ ACCIDENT_RECORDS : involved
  VEHICLES ||--o{ ACCIDENT_RECORDS : damaged
  TRIPS ||--o{ ACCIDENT_RECORDS : "during"
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ AUDIT_LOGS : "changed by"

  COMPANIES { int id PK  string name  string code UK  string city  bool isActive }
  ROLES { int id PK  enum name UK  string description }
  USERS { int id PK  int companyId FK  int roleId FK  string name  string email UK  string passwordHash  bool isActive }
  VEHICLE_TYPES { int id PK  int companyId FK  string name  int capacityKg }
  VEHICLES { int id PK  int companyId FK  string registrationNumber  int vehicleTypeId FK  enum status  date insuranceExpiry  date registrationExpiry  int odometerKm  int serviceIntervalKm }
  DRIVERS { int id PK  int companyId FK  int userId FK  string fullName  string licenseNumber  date licenseExpiry  enum status  int assignedVehicleId FK }
  TRIPS { int id PK  int companyId FK  string tripNumber  enum status  string origin  string destination  int vehicleId FK  int driverId FK  timestamptz scheduledAt  timestamptz deliveredAt  numeric distanceKm  numeric revenue }
  DELIVERIES { int id PK  int tripId FK  string customerName  string address  int weightKg  enum status  string receivedBy }
  EXPENSES { int id PK  int tripId FK  int vehicleId FK  enum type  numeric amount  enum status  int submittedById FK  int reviewedById FK }
  FUEL_LOGS { int id PK  int vehicleId FK  int tripId FK  int supplierId FK  numeric litres  numeric pricePerLitre  numeric totalCost  int odometerKm  date filledAt }
  SUPPLIERS { int id PK  int companyId FK  string name  enum type  string phone }
  MAINTENANCE { int id PK  int vehicleId FK  enum type  string title  enum status  enum priority  int supplierId FK  numeric cost  date scheduledDate  date completedDate }
  ACCIDENT_RECORDS { int id PK  int driverId FK  int vehicleId FK  int tripId FK  date occurredAt  enum severity  numeric damageCost }
  NOTIFICATIONS { int id PK  int userId FK  enum type  string title  bool isRead  string dedupeKey }
  AUDIT_LOGS { int id PK  int companyId FK  int userId FK  string action  string entity  string entityId  jsonb oldValues  jsonb newValues }
```

## Indexes

- Unique: `users.email`, `companies.code`, `(companyId, registrationNumber)` on vehicles, `(companyId, licenseNumber)` on drivers, `(companyId, tripNumber)` on trips, `(companyId, name)` on vehicle types, `(userId, dedupeKey)` on notifications.
- Lookups: `companyId` on every business table, plus `status` (vehicles, drivers, trips, expenses, maintenance) and dates (`scheduledAt`, `expenseDate`, `filledAt`, `audit_logs.createdAt`).

## Enums

`roles_name_enum`, `vehicles_status_enum`, `drivers_status_enum`, `trips_status_enum`, `deliveries_status_enum`, `expenses_type_enum`, `expenses_status_enum`, `suppliers_type_enum`, `maintenance_type_enum`, `maintenance_status_enum`, `maintenance_priority_enum`, `accident_records_severity_enum` and `notifications_type_enum`.
