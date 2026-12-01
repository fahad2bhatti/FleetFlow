import request from 'supertest';
import { app, auth, closeDb, EMAIL, resetDb, tokenFor } from './helpers';

let manager: string;
let driver: string;
let other: string;

beforeAll(async () => {
  await resetDb();
  manager = await tokenFor(EMAIL.manager);
  driver = await tokenFor(EMAIL.driver);
  other = await tokenFor(EMAIL.otherCompany);
});
afterAll(closeDb);

describe('Vehicle CRUD', () => {
  let id: number;

  it('lists vehicles with pagination', async () => {
    const res = await request(app).get('/vehicles?page=1&limit=5').set(auth(manager));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.meta.total).toBe(10);
    expect(res.body.meta.totalPages).toBe(2);
  });

  it('searches and filters', async () => {
    const res = await request(app).get('/vehicles?search=FSD-88&status=maintenance').set(auth(manager));
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].registrationNumber).toBe('FSD-8812');
  });

  it('creates a vehicle', async () => {
    const res = await request(app).post('/vehicles').set(auth(manager)).send({
      registrationNumber: 'fsd-9999', brand: 'Hino', model: '300', vehicleTypeId: 1, odometerKm: 1000,
    });
    expect(res.status).toBe(201);
    expect(res.body.data.registrationNumber).toBe('FSD-9999'); // upper-cased by validation
    expect(res.body.data.status).toBe('available');
    id = res.body.data.id;
  });

  it('rejects a duplicate registration number (409)', async () => {
    const res = await request(app).post('/vehicles').set(auth(manager)).send({ registrationNumber: 'FSD-9999', brand: 'Hino', model: '300', vehicleTypeId: 1 });
    expect(res.status).toBe(409);
  });

  it('updates a vehicle', async () => {
    const res = await request(app).patch(`/vehicles/${id}`).set(auth(manager)).send({ odometerKm: 1500, status: 'maintenance' });
    expect(res.status).toBe(200);
    expect(res.body.data.odometerKm).toBe(1500);
    expect(res.body.data.status).toBe('maintenance');
  });

  it('does not allow setting "on_trip" by hand', async () => {
    const res = await request(app).patch(`/vehicles/${id}`).set(auth(manager)).send({ status: 'on_trip' });
    expect(res.status).toBe(422);
  });

  it('a driver cannot create vehicles (403)', async () => {
    const res = await request(app).post('/vehicles').set(auth(driver)).send({ registrationNumber: 'FSD-1111', brand: 'X', model: 'Y', vehicleTypeId: 1 });
    expect(res.status).toBe(403);
  });

  it('another company cannot see this vehicle (company scoping)', async () => {
    const res = await request(app).get(`/vehicles/${id}`).set(auth(other));
    expect(res.status).toBe(404);
    const list = await request(app).get('/vehicles').set(auth(other));
    expect(list.body.data.every((v: { registrationNumber: string }) => v.registrationNumber === 'KHI-1001')).toBe(true);
  });

  it('deletes a vehicle', async () => {
    const res = await request(app).delete(`/vehicles/${id}`).set(auth(manager));
    expect(res.status).toBe(200);
    expect((await request(app).get(`/vehicles/${id}`).set(auth(manager))).status).toBe(404);
  });

  it('writes an audit log for changes', async () => {
    const admin = await tokenFor(EMAIL.admin);
    const res = await request(app).get('/audit-logs?entity=Vehicle').set(auth(admin));
    expect(res.status).toBe(200);
    expect(res.body.data.some((a: { action: string }) => a.action === 'delete')).toBe(true);
  });
});
