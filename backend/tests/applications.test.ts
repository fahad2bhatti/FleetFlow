import request from 'supertest';
import { app, auth, closeDb, EMAIL, resetDb, tokenFor } from './helpers';

beforeAll(resetDb);
afterAll(closeDb);

async function newApplicant(email: string) {
  const res = await request(app).post('/register').send({ name: 'Test Applicant', email, password: 'secret123' });
  expect(res.status).toBe(201);
  return res.body.data.token as string;
}

describe('Applicant flow', () => {
  let applicant: string;
  let admin: string;
  let appId: number;

  beforeAll(async () => {
    admin = await tokenFor(EMAIL.admin);
    applicant = await newApplicant('applicant1@example.com');
  });

  it('an applicant cannot see company data', async () => {
    for (const path of ['/vehicles', '/drivers', '/trips', '/dashboard', '/alerts']) {
      const res = await request(app).get(path).set(auth(applicant));
      expect(res.status).toBe(403);
    }
  });

  it('driver application needs licence details (422)', async () => {
    const res = await request(app).post('/applications').set(auth(applicant)).send({ requestedRole: 'driver' });
    expect(res.status).toBe(422);
  });

  it('cannot apply for super_admin (422)', async () => {
    const res = await request(app).post('/applications').set(auth(applicant)).send({ requestedRole: 'super_admin' });
    expect(res.status).toBe(422);
  });

  it('applicant sends an application and the Super Admin is notified', async () => {
    const res = await request(app).post('/applications').set(auth(applicant)).send({
      requestedRole: 'driver', licenseNumber: 'LHR-APP-001', licenseExpiry: '2030-01-01', message: '5 years on heavy trucks',
    });
    expect(res.status).toBe(201);
    appId = res.body.data.id;
    const n = await request(app).get('/notifications').set(auth(admin));
    expect(n.body.data.some((x: { type: string }) => x.type === 'role_application')).toBe(true);
  });

  it('a second pending application is rejected (409)', async () => {
    const res = await request(app).post('/applications').set(auth(applicant)).send({ requestedRole: 'dispatcher' });
    expect(res.status).toBe(409);
  });

  it('only the Super Admin can list or decide', async () => {
    const manager = await tokenFor(EMAIL.manager);
    expect((await request(app).get('/applications').set(auth(manager))).status).toBe(403);
    expect((await request(app).get('/applications').set(auth(applicant))).status).toBe(403);
    expect((await request(app).post(`/applications/${appId}/decision`).set(auth(applicant)).send({ decision: 'approve' })).status).toBe(403);
    const list = await request(app).get('/applications').set(auth(admin));
    expect(list.status).toBe(200);
    expect(list.body.data[0].applicantEmail).toBe('applicant1@example.com');
  });

  it('approve as driver changes the role and creates the driver profile', async () => {
    const res = await request(app).post(`/applications/${appId}/decision`).set(auth(admin)).send({ decision: 'approve' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('approved');
    const me = await request(app).get('/me').set(auth(applicant));
    expect(me.body.data.role).toBe('driver');
    expect(me.body.data.driverId).not.toBeNull();
    const again = await request(app).post(`/applications/${appId}/decision`).set(auth(admin)).send({ decision: 'reject' });
    expect(again.status).toBe(422);
  });

  it('admin can give a different role than the one requested', async () => {
    const t = await newApplicant('applicant2@example.com');
    const a = await request(app).post('/applications').set(auth(t)).send({ requestedRole: 'driver', licenseNumber: 'LHR-APP-002', licenseExpiry: '2030-01-01' });
    const res = await request(app).post(`/applications/${a.body.data.id}/decision`).set(auth(admin)).send({ decision: 'approve', role: 'dispatcher' });
    expect(res.status).toBe(200);
    expect((await request(app).get('/me').set(auth(t))).body.data.role).toBe('dispatcher');
  });

  it('rejecting keeps the account an applicant, who can apply again', async () => {
    const t = await newApplicant('applicant3@example.com');
    const a = await request(app).post('/applications').set(auth(t)).send({ requestedRole: 'accountant' });
    await request(app).post(`/applications/${a.body.data.id}/decision`).set(auth(admin)).send({ decision: 'reject', note: 'No vacancy' });
    expect((await request(app).get('/me').set(auth(t))).body.data.role).toBe('applicant');
    expect((await request(app).post('/applications').set(auth(t)).send({ requestedRole: 'dispatcher' })).status).toBe(201);
  });
});
