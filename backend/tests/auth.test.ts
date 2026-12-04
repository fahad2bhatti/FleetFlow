import request from 'supertest';
import { app, auth, closeDb, EMAIL, resetDb, tokenFor } from './helpers';
import { passwordFor } from '../src/infra/database/seedData';

beforeAll(resetDb);
afterAll(closeDb);

describe('Auth', () => {
  it('GET /ping works without a token', async () => {
    const res = await request(app).get('/ping');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('pong');
  });

  it('POST /register creates an applicant account (not a driver) and returns a token', async () => {
    const res = await request(app).post('/register').send({ name: 'Bilal Ahmed', email: 'bilal@example.com', password: 'secret123' });
    expect(res.status).toBe(201);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.role).toBe('applicant');
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects a duplicate email with 409', async () => {
    const res = await request(app).post('/register').send({ name: 'Bilal Again', email: 'bilal@example.com', password: 'secret123' });
    expect(res.status).toBe(409);
  });

  it('validates the register body (422)', async () => {
    const res = await request(app).post('/register').send({ name: 'x', email: 'not-an-email', password: '1' });
    expect(res.status).toBe(422);
    expect(res.body.error.details).toHaveProperty('email');
  });

  it('POST /login rejects a wrong password with 401', async () => {
    const res = await request(app).post('/login').send({ email: EMAIL.manager, password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  it('POST /login returns a JWT for a correct password', async () => {
    const res = await request(app).post('/login').send({ email: EMAIL.manager, password: passwordFor(EMAIL.manager) });
    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('fleet_manager');
  });

  it('protected routes need a token', async () => {
    expect((await request(app).get('/vehicles')).status).toBe(401);
    expect((await request(app).get('/vehicles').set({ Authorization: 'Bearer nonsense' })).status).toBe(401);
  });

  it('GET /me returns the logged-in user', async () => {
    const token = await tokenFor(EMAIL.dispatcher);
    const res = await request(app).get('/me').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(EMAIL.dispatcher);
  });

  it('the same routes also work under /api', async () => {
    const res = await request(app).post('/api/login').send({ email: EMAIL.accountant, password: passwordFor(EMAIL.accountant) });
    expect(res.status).toBe(200);
  });
});
