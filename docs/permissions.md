# Permission matrix (role × module × action)

Source of truth: `backend/src/domain/permissions.ts`. The backend enforces it with `permit(module, action)`. The frontend copy (`frontend/src/lib/permissions.ts`) only hides menus and buttons.

| Module | Super Admin | Fleet Manager | Dispatcher | Driver | Maintenance | Accountant |
|---|---|---|---|---|---|---|
| Companies | view, create, update, delete | – | – | – | – | – |
| Users & roles | view, create, update, delete | – | – | – | – | – |
| Vehicle types | all | view, create, update, delete | view | – | view | view |
| Vehicles | all | view, create, update, delete | view | – | view | view |
| Drivers | all | view, create, update, delete | view | – | – | view |
| Accidents | all | view, create, update, delete | view, create | – | – | – |
| Trips | all | view, create, update, delete, assign, status | view, create, update, assign, status | view (own), status (own) | – | view |
| Deliveries | all | view, create, update, delete | view, create, update, delete | view (own), update (own) | – | – |
| Expenses | all | view, create | – | view (own), create, update (own, pending) | – | view, create, update, delete, **approve** |
| Fuel logs | all | view, create, update | – | – | – | view, create, update, delete |
| Suppliers | all | view, create, update, delete | – | – | view | view, create, update |
| Maintenance | all | view, create, update, delete, status | – | view (own), create (repair request) | view, create, update, status | – |
| Reports | view, export | view, export | – | – | – | view, export |
| Audit logs | view | – | – | – | – | – |
| Dashboard | ✓ | ✓ | ✓ | ✓ (own work) | ✓ | ✓ |
| Notifications | own | own | own | own | own | own |

**Row-level rules on top of the matrix** (enforced in the services):

- A Driver only sees trips where `trip.driverId` is their driver profile. They can set only `in_transit`, `delayed` or `delivered`, and only on their own trip.
- A Driver only sees expenses they submitted, and maintenance requests they raised.
- Everyone only sees rows of their own company (`companyId`).
