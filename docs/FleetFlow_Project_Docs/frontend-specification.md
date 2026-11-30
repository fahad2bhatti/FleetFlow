# Frontend Specification

## 1. Mandatory stack

- React 19
- Vite
- TypeScript
- React Router
- Redux Toolkit (`createSlice`, `createAsyncThunk` or RTK Query if explicitly approved)
- TanStack Table
- Axios or equivalent API client
- React Hook Form + Zod
- Tailwind CSS with shadcn/ui OR MUI. Select one UI system and do not mix without a reason.
- Recharts for dashboard analytics.

The existing root `/src` scaffold in the uploaded archive uses a different TanStack-oriented stack. It must not be presented as satisfying the required React Router + Redux Toolkit frontend requirements.

## 2. Application shell

Desktop layout:
- collapsible left sidebar;
- top navigation with page title/breadcrumbs;
- global search where meaningful;
- notification indicator;
- user menu/profile/logout;
- main content area with consistent spacing.

Responsive behavior:
- sidebar becomes a drawer on smaller screens;
- tables remain usable with horizontal overflow or column visibility controls;
- forms stack into one column;
- touch targets remain accessible.

## 3. Routes and pages

Public:
- `/login`
- `/register` (if public registration is enabled)
- `/unauthorized`
- `*` not-found

Protected:
- `/dashboard`
- `/vehicles`
- `/vehicles/:id`
- `/vehicle-types`
- `/drivers`
- `/drivers/:id`
- `/trips`
- `/trips/:id`
- `/deliveries`
- `/fuel-logs`
- `/expenses`
- `/maintenance`
- `/suppliers`
- `/reports`
- `/notifications`
- `/users`
- `/audit-logs`
- `/profile`

Role guards must be applied at route level and permissions checked for sensitive actions.

## 4. Page requirements

### Dashboard
- role-specific KPI cards;
- trip status chart;
- monthly expense and fuel trend charts;
- vehicle utilization;
- recent trips;
- expiry/maintenance alerts;
- loading, empty, and error states.

### Vehicles
- TanStack Table;
- server-side pagination, sorting, filters, and search;
- status badge;
- create/edit form;
- detail view with trips, fuel, and maintenance history;
- confirmation before destructive actions.

### Drivers
- searchable/filterable table;
- profile and license expiry;
- availability status;
- trip history and performance metrics;
- accident records.

### Trips and dispatch
- trip list and filters;
- trip detail timeline;
- delivery information;
- eligible vehicle/driver suggestions;
- assignment confirmation;
- status transition actions based on role and current status;
- expense summary and profit where authorized.

### Expenses
- driver submission form;
- Accountant approval/rejection queue;
- status and date filters;
- trip/vehicle linkage.

### Fuel logs
- record fuel purchase;
- vehicle, optional trip, supplier, litres, price, total, odometer, date;
- validate odometer and numeric values.

### Maintenance
- request queue;
- schedule and status workflow;
- due date/odometer reminders;
- vehicle maintenance history.

### Reports
- date range filters;
- role-authorized report cards/charts;
- CSV export;
- clear indication of filters applied.

### Notifications
- unread count;
- mark as read;
- link to relevant record.

### Users and audit logs
- user/role management according to permissions;
- audit log table restricted to Super Admin.

## 5. Tables

All major list pages should use TanStack Table:
- server-side pagination;
- sorting;
- global search;
- column filters;
- column visibility;
- status badges;
- row action menu;
- loading skeleton;
- empty state;
- error/retry state.

Do not fetch an unbounded dataset just to paginate in the browser.

## 6. State management

Redux slices or feature APIs should cover:
- auth;
- vehicles;
- drivers;
- trips;
- expenses;
- fuel;
- maintenance;
- notifications;
- dashboard.

Each asynchronous flow must expose loading, success/data, and error state. Avoid duplicating server state in multiple slices unnecessarily.

Auth state:
- restore session on refresh;
- attach access token through API client interceptor;
- handle 401 consistently;
- clear session on logout/invalid session;
- do not store secrets beyond what the chosen token strategy requires.

## 7. Forms and validation

- React Hook Form + Zod schemas.
- Match frontend validation to backend validation, but backend remains authoritative.
- Display field-level errors.
- Disable submit while saving.
- Prevent duplicate submission.
- Confirm sensitive state transitions.
- Use consistent date, currency, distance, and number formatting.

## 8. Visual design direction

Use a professional operations dashboard aesthetic:
- clean, modern, restrained;
- neutral surfaces with one clear accent color;
- strong typography hierarchy;
- dense but readable operational tables;
- status colors used consistently;
- avoid excessive gradients, glass effects, and decorative cards;
- clear focus and keyboard states;
- accessible contrast.

Design details live in `design.md`.

## 9. Frontend acceptance criteria

- Required stack is visible in package dependencies and actual implementation.
- React Router protects private routes.
- Role/permission-aware navigation and actions.
- API 401 handling works.
- All key list pages use TanStack Table.
- Responsive layouts at desktop, tablet, and mobile widths.
- Forms have validation and error handling.
- No fake hardcoded metrics in production UI; demo seed data may populate real API responses.
