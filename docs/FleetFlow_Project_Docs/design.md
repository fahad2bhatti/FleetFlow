# Product Design Specification

## 1. Design intent

FleetFlow should feel like a professional transportation operations product used daily by dispatchers, fleet managers, and accountants. Prioritize clarity, speed, information hierarchy, and trust over decoration.

## 2. Visual direction

- Modern enterprise SaaS dashboard.
- Neutral light surfaces as default.
- One restrained brand accent (choose during UI implementation; keep it consistent).
- High-contrast text and clear hierarchy.
- Subtle borders and restrained shadows.
- Consistent 8px spacing rhythm.
- Avoid excessive gradients, glassmorphism, oversized hero areas, and decorative animations.
- Dark mode is optional and must not delay core workflows.

## 3. Information architecture

Primary sidebar sections:
1. Overview
2. Fleet
   - Vehicles
   - Vehicle Types
   - Drivers
3. Operations
   - Trips & Dispatch
   - Deliveries
4. Finance
   - Fuel Logs
   - Expenses
   - Suppliers
   - Reports
5. Maintenance
6. Notifications
7. Administration (permission-gated)
   - Users & Roles
   - Audit Logs
   - Companies

Navigation items must be filtered by permissions. A hidden item is not a substitute for API authorization.

## 4. Component language

- KPI cards: concise label, prominent value, optional trend/context.
- Data tables: compact but readable; sticky header where useful; row hover; clear pagination.
- Status badges: consistent color mapping and text labels (never color alone).
- Forms: labels above fields, clear required markers, inline validation.
- Dialogs: use for confirmation and focused short workflows, not large multi-step forms.
- Alerts: severity and next action must be obvious.
- Empty states: explain why the list is empty and offer a permitted action.
- Loading: skeletons for page/table content; disable duplicate submissions.
- Toasts: concise success/error feedback.

## 5. Status color semantics

Use a consistent semantic palette:
- available / completed / approved: positive;
- pending / scheduled / assigned: neutral or informational;
- in_transit / in_progress: informational;
- delayed / due_soon: warning;
- maintenance / rejected / cancelled / overdue: danger or muted-danger.

Always include text labels for accessibility.

## 6. Dashboard layout

Top:
- page title and date context;
- role-relevant KPI cards.

Middle:
- trip status distribution;
- monthly expense/fuel trend;
- vehicle utilization.

Bottom:
- recent trips;
- upcoming maintenance/document expiry alerts.

Do not show financial information to roles that lack permission. Driver dashboard should emphasize assigned trips, delivery tasks, and submitted expense status.

## 7. Table behavior

- Default page size 10 or 20; allow user selection.
- Server-side pagination, sorting, and filtering.
- Search should be debounced.
- Column visibility control for dense datasets.
- Row actions based on permissions and record state.
- Confirm destructive or sensitive operations.
- Preserve filters when navigating to a record and returning where practical.

## 8. Responsive behavior

- Desktop: persistent sidebar and full data table.
- Tablet: collapsible sidebar and reduced optional columns.
- Mobile: drawer navigation, stacked forms, horizontally scrollable or card-adapted table rows.
- Driver workflows must be comfortable on a phone browser.
- Avoid relying on hover for critical actions.

## 9. Accessibility

- Semantic headings and landmarks.
- Keyboard navigable menus/dialogs/tables.
- Visible focus indicators.
- Sufficient contrast.
- Form errors connected to fields.
- Status communicated with text and icon/shape, not color only.
- Respect reduced-motion preferences.

## 10. Design implementation gate

Before polishing every screen, implement one representative screen (Dashboard or Vehicles list) and confirm its layout, typography, spacing, table density, and responsive behavior with the user. Then reuse its design system.
