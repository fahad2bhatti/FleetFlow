/**
 * OpenAPI 3 document, served at /docs (Swagger UI) and /docs.json.
 * CRUD modules are generated from a short list to keep this file readable.
 */
type Op = Record<string, unknown>;

const bearer = [{ bearerAuth: [] }];
const json = (schema: object) => ({ content: { 'application/json': { schema } } });
const okResp = { 200: { description: 'Success' }, 401: { description: 'Not logged in' }, 403: { description: 'Role not allowed' } };
const listParams = [
  { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
  { name: 'search', in: 'query', schema: { type: 'string' } },
  { name: 'sortBy', in: 'query', schema: { type: 'string' } },
  { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
  { name: 'status', in: 'query', schema: { type: 'string' } },
  { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } },
  { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } },
];
const idParam = [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }];

const examples: Record<string, object> = {
  'vehicle-types': { name: '22-Wheeler Trailer', description: 'Long haul container', capacityKg: 40000 },
  vehicles: { registrationNumber: 'FSD-4521', brand: 'Hino', model: '500 FM', year: 2021, vehicleTypeId: 1, insuranceExpiry: '2027-03-01', registrationExpiry: '2027-06-30', odometerKm: 84000 },
  drivers: { fullName: 'Imran Butt', phone: '0300-1234567', licenseNumber: 'LTV-552211', licenseExpiry: '2027-12-31', email: 'imran@fleetflow.pk', password: 'Password123' },
  accidents: { driverId: 1, vehicleId: 1, occurredAt: '2026-10-02', description: 'Rear bumper scratch at toll plaza', severity: 'minor', damageCost: 8000 },
  trips: { origin: 'Faisalabad', destination: 'Lahore', scheduledAt: '2026-12-05T08:00:00+05:00', expectedDeliveryAt: '2026-12-05T14:00:00+05:00', distanceKm: 185, revenue: 65000, cargoWeightKg: 8000, cargoDescription: 'Textile bales', delivery: { customerName: 'Nishat Mills', customerPhone: '042-111-000', address: 'Sundar Industrial Estate, Lahore' } },
  deliveries: { tripId: 1, customerName: 'Gul Ahmed', address: 'Korangi, Karachi', weightKg: 3000 },
  expenses: { tripId: 1, type: 'toll', amount: 1850, expenseDate: '2026-12-05', description: 'M-3 motorway toll' },
  'fuel-logs': { vehicleId: 1, litres: 120, pricePerLitre: 270, odometerKm: 84500, filledAt: '2026-12-05' },
  suppliers: { name: 'PSO Sargodha Road', type: 'fuel', phone: '041-0000000' },
  maintenance: { vehicleId: 1, type: 'oil_change', title: 'Engine oil + filter', priority: 'medium', scheduledDate: '2026-12-10' },
  users: { name: 'Ali Raza', email: 'ali@fleetflow.pk', password: 'Password123', role: 'dispatcher' },
  companies: { name: 'Chenab Cargo', code: 'CHENAB', city: 'Faisalabad' },
};

function crud(path: string, tag: string): Record<string, Op> {
  const body = { requestBody: json({ type: 'object', example: examples[path] ?? {} }) };
  return {
    [`/${path}`]: {
      get: { tags: [tag], summary: `List ${tag} (paginated)`, security: bearer, parameters: listParams, responses: okResp },
      post: { tags: [tag], summary: `Create ${tag}`, security: bearer, ...body, responses: { 201: { description: 'Created' }, 422: { description: 'Validation or business rule failed' } } },
    },
    [`/${path}/{id}`]: {
      get: { tags: [tag], summary: `Get one`, security: bearer, parameters: idParam, responses: okResp },
      patch: { tags: [tag], summary: `Update`, security: bearer, parameters: idParam, ...body, responses: okResp },
      delete: { tags: [tag], summary: `Delete`, security: bearer, parameters: idParam, responses: okResp },
    },
  };
}

const extra: Record<string, Op> = {
  '/ping': { get: { tags: ['Auth'], summary: 'Health check', responses: { 200: { description: 'pong' } } } },
  '/register': {
    post: {
      tags: ['Auth'],
      summary: 'Register (joins the default company as a Driver)',
      requestBody: json({ type: 'object', example: { name: 'Bilal Ahmed', email: 'bilal@example.com', password: 'Password123', companyCode: 'FSD-LOGISTICS' } }),
      responses: { 201: { description: 'Token + user' }, 409: { description: 'Email taken' } },
    },
  },
  '/login': {
    post: {
      tags: ['Auth'],
      summary: 'Login and get a JWT',
      requestBody: json({ type: 'object', example: { email: 'manager@fleetflow.pk', password: 'Password123' } }),
      responses: { 200: { description: 'Token + user' }, 401: { description: 'Wrong email or password' } },
    },
  },
  '/me': { get: { tags: ['Auth'], summary: 'Current user', security: bearer, responses: okResp } },
  '/permissions': { get: { tags: ['Auth'], summary: 'Permission matrix', security: bearer, responses: okResp } },
  '/trips/{id}/suggestions': { get: { tags: ['Trips'], summary: 'Smart vehicle + driver suggestions', security: bearer, parameters: idParam, responses: okResp } },
  '/trips/{id}/assign': { post: { tags: ['Trips'], summary: 'Assign vehicle + driver (rules enforced)', security: bearer, parameters: idParam, requestBody: json({ type: 'object', example: { vehicleId: 1, driverId: 1 } }), responses: okResp } },
  '/trips/{id}/status': {
    patch: {
      tags: ['Trips'],
      summary: 'Change status: in_transit | delayed | delivered | cancelled',
      security: bearer,
      parameters: idParam,
      requestBody: json({ type: 'object', example: { status: 'in_transit', currentLocation: 'Sheikhupura bypass' } }),
      responses: okResp,
    },
  },
  '/trips/{id}/location': { patch: { tags: ['Trips'], summary: 'Driver updates current location', security: bearer, parameters: idParam, requestBody: json({ type: 'object', example: { currentLocation: 'Pindi Bhattian' } }), responses: okResp } },
  '/trips/{id}/report': { get: { tags: ['Trips'], summary: 'Trip report (costs, profit, timeline)', security: bearer, parameters: idParam, responses: okResp } },
  '/expenses/{id}/review': { patch: { tags: ['Expenses'], summary: 'Approve or reject', security: bearer, parameters: idParam, requestBody: json({ type: 'object', example: { status: 'approved' } }), responses: okResp } },
  '/expenses/review-bulk': { post: { tags: ['Expenses'], summary: 'Approve/reject many', security: bearer, requestBody: json({ type: 'object', example: { ids: [1, 2, 3], status: 'approved' } }), responses: okResp } },
  '/fuel-logs/efficiency': { get: { tags: ['Fuel logs'], summary: 'km per litre per vehicle and per month', security: bearer, responses: okResp } },
  '/maintenance/{id}/status': { patch: { tags: ['Maintenance'], summary: 'requested → scheduled → in_progress → completed', security: bearer, parameters: idParam, requestBody: json({ type: 'object', example: { status: 'in_progress' } }), responses: okResp } },
  '/maintenance/due': { get: { tags: ['Maintenance'], summary: 'Vehicles due for service', security: bearer, responses: okResp } },
  '/vehicles/{id}/details': { get: { tags: ['Vehicles'], summary: 'Vehicle profile + history', security: bearer, parameters: idParam, responses: okResp } },
  '/drivers/{id}/details': { get: { tags: ['Drivers'], summary: 'Driver profile + performance', security: bearer, parameters: idParam, responses: okResp } },
  '/dashboard': { get: { tags: ['Dashboard'], summary: 'Role-based dashboard data', security: bearer, responses: okResp } },
  '/alerts': { get: { tags: ['Alerts'], summary: 'Upcoming expiries and service due', security: bearer, responses: okResp } },
  '/alerts/run': { post: { tags: ['Alerts'], summary: 'Run the daily alert job now', security: bearer, responses: okResp } },
  '/reports/{type}': {
    get: {
      tags: ['Reports'],
      summary: 'revenue | fuel | utilization | drivers | maintenance | trip-profit | vehicle-cost',
      security: bearer,
      parameters: [
        { name: 'type', in: 'path', required: true, schema: { type: 'string' } },
        { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } },
        { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } },
        { name: 'format', in: 'query', schema: { type: 'string', enum: ['json', 'csv'] } },
      ],
      responses: okResp,
    },
  },
  '/notifications': { get: { tags: ['Notifications'], summary: 'My notifications + unread count', security: bearer, parameters: listParams, responses: okResp } },
  '/notifications/{id}/read': { patch: { tags: ['Notifications'], summary: 'Mark as read', security: bearer, parameters: idParam, responses: okResp } },
  '/notifications/read-all': { patch: { tags: ['Notifications'], summary: 'Mark all as read', security: bearer, responses: okResp } },
  '/audit-logs': { get: { tags: ['Audit logs'], summary: 'Who changed what (Super Admin)', security: bearer, parameters: listParams, responses: okResp } },
  '/roles': { get: { tags: ['Users'], summary: 'All roles', security: bearer, responses: okResp } },
};

const modules: [string, string][] = [
  ['companies', 'Companies'], ['users', 'Users'], ['vehicle-types', 'Vehicle types'], ['vehicles', 'Vehicles'],
  ['drivers', 'Drivers'], ['accidents', 'Accidents'], ['trips', 'Trips'], ['deliveries', 'Deliveries'],
  ['expenses', 'Expenses'], ['fuel-logs', 'Fuel logs'], ['suppliers', 'Suppliers'], ['maintenance', 'Maintenance'],
];

const paths: Record<string, Op> = { ...extra };
for (const [path, tag] of modules) {
  for (const [p, ops] of Object.entries(crud(path, tag))) paths[p] = { ...(paths[p] ?? {}), ...ops };
}

export const openApiDoc = {
  openapi: '3.0.3',
  info: {
    title: 'FleetFlow API',
    version: '1.0.0',
    description: 'Smart Fleet & Transportation Management Platform. Log in with POST /login, click "Authorize" and paste the token.',
  },
  servers: [{ url: '/api' }, { url: '/' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths,
};
