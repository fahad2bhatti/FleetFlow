import request from 'supertest';
import { app, auth, closeDb, EMAIL, resetDb, tokenFor } from './helpers';
import { canTransition, isLicenseValid } from '../src/domain/tripRules';
import { TripStatus } from '../src/domain/enums';

// Seed ids (see seedData.ts): vehicles 1=FSD-4521 (available) 2=FSD-8812 (maintenance) 5=FSD-3390 (on trip)
// drivers 1=team driver, was Imran (free) 2=Asif (on trip) 6=Zahid (licence expired). Trip 19 = TR-1049 (pending), 15 = TR-1045 (delayed, Kamran)
const V_FREE = 1, V_MAINT = 2, V_BUSY = 5;
const D_IMRAN = 1, D_BUSY = 2, D_EXPIRED = 6;
const PENDING_TRIP = 19;

let dispatcher: string;
let driver: string; // Imran
let otherDriver: string; // Asif

beforeAll(async () => {
  await resetDb();
  dispatcher = await tokenFor(EMAIL.dispatcher);
  driver = await tokenFor(EMAIL.driver);
  otherDriver = await tokenFor('asif@fleetflow.pk');
});
afterAll(closeDb);

describe('Trip status rules (unit)', () => {
  it('allows only valid moves', () => {
    expect(canTransition(TripStatus.PENDING, TripStatus.ASSIGNED)).toBe(true);
    expect(canTransition(TripStatus.PENDING, TripStatus.DELIVERED)).toBe(false);
    expect(canTransition(TripStatus.IN_TRANSIT, TripStatus.DELAYED)).toBe(true);
    expect(canTransition(TripStatus.DELIVERED, TripStatus.IN_TRANSIT)).toBe(false);
    expect(canTransition(TripStatus.CANCELLED, TripStatus.PENDING)).toBe(false);
  });

  it('checks licence expiry', () => {
    expect(isLicenseValid('2020-01-01')).toBe(false);
    expect(isLicenseValid('2999-01-01')).toBe(true);
  });
});

describe('Assignment rules (API)', () => {
  const assign = (vehicleId: number, driverId: number) =>
    request(app).post(`/trips/${PENDING_TRIP}/assign`).set(auth(dispatcher)).send({ vehicleId, driverId });

  it('a pending trip cannot jump to in_transit', async () => {
    const res = await request(app).patch(`/trips/${PENDING_TRIP}/status`).set(auth(dispatcher)).send({ status: 'in_transit' });
    expect(res.status).toBe(422);
  });

  it('blocks a vehicle in maintenance', async () => {
    const res = await assign(V_MAINT, D_IMRAN);
    expect(res.status).toBe(422);
    expect(res.body.error.message).toMatch(/maintenance/i);
  });

  it('blocks a vehicle already on a trip', async () => {
    const res = await assign(V_BUSY, D_IMRAN);
    expect(res.status).toBe(422);
  });

  it('blocks a driver with an expired licence', async () => {
    const res = await assign(V_FREE, D_EXPIRED);
    expect(res.status).toBe(422);
    expect(res.body.error.message).toMatch(/licence/i);
  });

  it('blocks a driver who already has an active trip', async () => {
    const res = await assign(V_FREE, D_BUSY);
    expect(res.status).toBe(422);
  });

  it('suggests eligible vehicles and drivers first', async () => {
    const res = await request(app).get(`/trips/${PENDING_TRIP}/suggestions`).set(auth(dispatcher));
    expect(res.status).toBe(200);
    expect(res.body.data.vehicles[0].eligible).toBe(true);
    expect(res.body.data.drivers[0].eligible).toBe(true);
    expect(res.body.data.best).not.toBeNull();
    const zahid = res.body.data.drivers.find((d: { id: number }) => d.id === D_EXPIRED);
    expect(zahid.eligible).toBe(false);
  });

  it('assigns a free vehicle and a licensed driver', async () => {
    const res = await assign(V_FREE, D_IMRAN);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('assigned');
    expect(res.body.data.vehicle.id).toBe(V_FREE);
  });
});

describe('Trip workflow and automatic statuses', () => {
  it('another driver cannot update this trip', async () => {
    const res = await request(app).patch(`/trips/${PENDING_TRIP}/status`).set(auth(otherDriver)).send({ status: 'in_transit' });
    expect(res.status).toBe(403);
  });

  it('driver starts the trip -> vehicle and driver become on_trip', async () => {
    const res = await request(app).patch(`/trips/${PENDING_TRIP}/status`).set(auth(driver)).send({ status: 'in_transit', currentLocation: 'Faisalabad' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('in_transit');
    const v = await request(app).get(`/vehicles/${V_FREE}`).set(auth(dispatcher));
    expect(v.body.data.status).toBe('on_trip');
  });

  it('driver updates location', async () => {
    const res = await request(app).patch(`/trips/${PENDING_TRIP}/location`).set(auth(driver)).send({ currentLocation: 'Sheikhupura bypass' });
    expect(res.status).toBe(200);
    expect(res.body.data.currentLocation).toBe('Sheikhupura bypass');
  });

  it('driver cannot cancel a trip', async () => {
    const res = await request(app).patch(`/trips/${PENDING_TRIP}/status`).set(auth(driver)).send({ status: 'cancelled' });
    expect(res.status).toBe(403);
  });

  it('driver delivers -> vehicle and driver are available again', async () => {
    const res = await request(app).patch(`/trips/${PENDING_TRIP}/status`).set(auth(driver)).send({ status: 'delivered', receivedBy: 'Store keeper' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('delivered');
    expect(res.body.data.deliveries.every((d: { status: string }) => d.status === 'delivered')).toBe(true);
    const v = await request(app).get(`/vehicles/${V_FREE}`).set(auth(dispatcher));
    expect(v.body.data.status).toBe('available');
    const d = await request(app).get(`/drivers/${D_IMRAN}`).set(auth(dispatcher));
    expect(d.body.data.status).toBe('available');
  });

  it('a delivered trip cannot move again', async () => {
    const res = await request(app).patch(`/trips/${PENDING_TRIP}/status`).set(auth(dispatcher)).send({ status: 'in_transit' });
    expect(res.status).toBe(422);
  });

  it('driver only sees own trips', async () => {
    const res = await request(app).get('/trips?limit=100').set(auth(driver));
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.every((t: { driverId: number }) => t.driverId === D_IMRAN)).toBe(true);
  });

  it('trip report includes cost and profit', async () => {
    const res = await request(app).get('/trips/1/report').set(auth(dispatcher));
    expect(res.status).toBe(200);
    expect(res.body.data.costs.totalCost).toBeGreaterThan(0);
    expect(res.body.data.costs.profit).toBe(res.body.data.costs.revenue - res.body.data.costs.totalCost);
    expect(res.body.data.timeline.length).toBeGreaterThan(0);
  });
});
