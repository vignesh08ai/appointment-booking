'use strict';

// ─── Environment ──────────────────────────────────────────────────────────────
process.env.NODE_ENV        = 'test';
process.env.JWT_SECRET      = 'test_secret_32chars_minimum_here!!';
process.env.JWT_EXPIRES_IN  = '1h';
process.env.DB_PATH         = ':memory:';
process.env.NOTIFICATION_MOCK = 'true';

const request = require('supertest');
const { app }   = require('../../src/app');
const { getDb, closeDb } = require('../../src/config/database');

afterAll(() => closeDb());

// ─── Helpers ──────────────────────────────────────────────────────────────────
const futureISO = (hoursFromNow) => {
  const d = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
  return d.toISOString();
};

const makePatient = (suffix = '') => ({
  full_name: `Test Patient${suffix}`,
  email:     `patient${suffix}@example.com`,
  phone:     `05000000${suffix.toString().padStart(2, '0')}`,
  password:  'Password1!',
});

let _patientCounter = 0;
const registerAndLogin = async (suffix) => {
  if (suffix === undefined) suffix = ++_patientCounter;
  const payload = makePatient(suffix);
  await request(app).post('/api/auth/register').send(payload);
  const loginRes = await request(app).post('/api/auth/login').send({
    email: payload.email,
    password: payload.password,
  });
  return {
    token:     loginRes.body.data.token,
    patientId: loginRes.body.data.patient.id,
  };
};

let _doctorCounter = 0;
const seedDoctorAndSlot = (hoursFromNow = 48) => {
  const db = getDb();
  const doctorId = `doc-${++_doctorCounter}-${Date.now()}`;
  db.prepare(`
    INSERT INTO doctors (id, full_name, specialty, bio)
    VALUES (?, ?, ?, ?)
  `).run(doctorId, `Dr. Seed ${_doctorCounter}`, 'Cardiology', 'Seeded doctor');

  const slotId = `slot-${_doctorCounter}-${Date.now()}`;
  const start  = futureISO(hoursFromNow);
  const end    = futureISO(hoursFromNow + 1);
  db.prepare(`
    INSERT INTO slots (id, doctor_id, start_time, end_time, is_available)
    VALUES (?, ?, ?, ?, 1)
  `).run(slotId, doctorId, start, end);

  return { doctorId, slotId, start, end };
};

// ─── REQ01 — Registration ─────────────────────────────────────────────────────
describe('REQ01 — Registration', () => {
  it('success: 201 + returns patient object without password', async () => {
    const res = await request(app).post('/api/auth/register').send(makePatient('_reg1'));
    expect(res.status).toBe(201);
    expect(res.body.data.patient).toBeDefined();
    expect(res.body.data.patient).not.toHaveProperty('password');
    expect(res.body.data).toHaveProperty('token');
  });

  it('duplicate email → 409', async () => {
    const payload = makePatient('_dupEmail');
    await request(app).post('/api/auth/register').send(payload);
    const res = await request(app).post('/api/auth/register').send({
      ...payload,
      phone: '0599999901',
    });
    expect(res.status).toBe(409);
  });

  it('duplicate phone → 409', async () => {
    const payload = makePatient('_dupPhone');
    await request(app).post('/api/auth/register').send(payload);
    const res = await request(app).post('/api/auth/register').send({
      ...payload,
      email: 'other_dupphone@example.com',
    });
    expect(res.status).toBe(409);
  });

  it('invalid email → 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      ...makePatient('_badEmail'),
      email: 'not-an-email',
    });
    expect(res.status).toBe(400);
  });

  it('weak password → 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/auth/register').send({
      ...makePatient('_weakPw'),
      password: 'weak',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ─── REQ00 — Auth ─────────────────────────────────────────────────────────────
describe('REQ00 — Auth', () => {
  let token;
  const creds = makePatient('_auth');

  beforeAll(async () => {
    await request(app).post('/api/auth/register').send(creds);
    const res = await request(app).post('/api/auth/login').send({
      email: creds.email, password: creds.password,
    });
    token = res.body.data.token;
  });

  it('login returns token', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: creds.email, password: creds.password,
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('token');
  });

  it('wrong password → 401', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: creds.email, password: 'WrongPass1!',
    });
    expect(res.status).toBe(401);
  });

  it('no token → 401 on protected route', async () => {
    const res = await request(app).get('/api/patients/me');
    expect(res.status).toBe(401);
  });

  it('logout revokes token — subsequent request returns 401 TOKEN_REVOKED', async () => {
    const { token: t } = await registerAndLogin('_logout');
    await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${t}`);
    const res = await request(app).get('/api/patients/me').set('Authorization', `Bearer ${t}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_REVOKED');
  });
});

// ─── REQ01 — Profile ──────────────────────────────────────────────────────────
describe('REQ01 — Profile', () => {
  let token, patientId;
  const creds = makePatient('_profile');

  beforeAll(async () => {
    await request(app).post('/api/auth/register').send(creds);
    const res = await request(app).post('/api/auth/login').send({
      email: creds.email, password: creds.password,
    });
    token     = res.body.data.token;
    patientId = res.body.data.patient.id;
  });

  it('GET /patients/me — returns profile', async () => {
    const res = await request(app)
      .get('/api/patients/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(patientId);
    expect(res.body.data).not.toHaveProperty('password');
  });

  it('PUT /patients/me — updates phone', async () => {
    const res = await request(app)
      .put('/api/patients/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '0511111111' });
    expect(res.status).toBe(200);
    expect(res.body.data.phone).toBe('0511111111');
  });

  it('PUT /patients/me — rejects duplicate email → 409', async () => {
    const other = makePatient('_profileOther');
    await request(app).post('/api/auth/register').send(other);
    const res = await request(app)
      .put('/api/patients/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: other.email });
    expect(res.status).toBe(409);
  });
});

// ─── REQ02 — Doctors & Slots ──────────────────────────────────────────────────
describe('REQ02 — Doctors & Slots', () => {
  let token;

  beforeAll(async () => {
    ({ token } = await registerAndLogin('_docSlot'));
    seedDoctorAndSlot(48);
  });

  it('GET /specialties — returns list', async () => {
    const res = await request(app)
      .get('/api/specialties')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('GET /doctors — lists all doctors', async () => {
    const res = await request(app)
      .get('/api/doctors')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('GET /doctors?specialty=Cardiology — filters by specialty', async () => {
    const res = await request(app)
      .get('/api/doctors?specialty=Cardiology')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    res.body.data.forEach((d) => expect(d.specialty).toBe('Cardiology'));
  });

  it('GET /doctors/:id/slots — returns available slots', async () => {
    const { doctorId } = seedDoctorAndSlot(72);
    const res = await request(app)
      .get(`/api/doctors/${doctorId}/slots`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('GET /doctors/unknown-id/slots — unknown doctor → 404', async () => {
    const res = await request(app)
      .get('/api/doctors/non-existent-doctor-id/slots')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});

// ─── REQ03/REQ04 — Appointments ───────────────────────────────────────────────
describe('REQ03/REQ04 — Appointments', () => {
  let token, patientId, doctorId, slotId;

  beforeEach(async () => {
    ({ token, patientId } = await registerAndLogin());
    ({ doctorId, slotId } = seedDoctorAndSlot(48));
  });

  it('book success → 201 CONFIRMED', async () => {
    const res = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({ slot_id: slotId });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('CONFIRMED');
  });

  it('double-booking same slot → 409 SLOT_ALREADY_BOOKED', async () => {
    await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({ slot_id: slotId });
    const res = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({ slot_id: slotId });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SLOT_ALREADY_BOOKED');
  });

  it('booked slot disappears from available slots list', async () => {
    await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({ slot_id: slotId });
    const res = await request(app)
      .get(`/api/doctors/${doctorId}/slots`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const ids = res.body.data.map((s) => s.id);
    expect(ids).not.toContain(slotId);
  });

  it('list appointments — returns booked appointment', async () => {
    await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({ slot_id: slotId });
    const res = await request(app)
      .get('/api/appointments')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.some((a) => a.slot_id === slotId)).toBe(true);
  });

  it('cancel >2h before → 200, slot released', async () => {
    const bookRes = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({ slot_id: slotId });
    const appointmentId = bookRes.body.data.id;

    const cancelRes = await request(app)
      .delete(`/api/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(cancelRes.status).toBe(200);

    const slotsRes = await request(app)
      .get(`/api/doctors/${doctorId}/slots`)
      .set('Authorization', `Bearer ${token}`);
    const ids = slotsRes.body.data.map((s) => s.id);
    expect(ids).toContain(slotId);
  });

  it('cancel within 2h → 409 CANCELLATION_NOT_ALLOWED', async () => {
    const db = getDb();
    const nearSlotId = `near-slot-${Date.now()}`;
    const start = futureISO(1);
    const end   = futureISO(2);
    db.prepare(`
      INSERT INTO slots (id, doctor_id, start_time, end_time, is_available)
      VALUES (?, ?, ?, ?, 1)
    `).run(nearSlotId, doctorId, start, end);

    const bookRes = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({ slot_id: nearSlotId });
    const appointmentId = bookRes.body.data.id;

    const res = await request(app)
      .delete(`/api/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CANCELLATION_NOT_ALLOWED');
  });

  it('reschedule success → 200, new slot confirmed', async () => {
    const bookRes = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({ slot_id: slotId });
    const appointmentId = bookRes.body.data.id;

    const { slotId: newSlotId } = seedDoctorAndSlot(96);
    const res = await request(app)
      .patch(`/api/appointments/${appointmentId}/reschedule`)
      .set('Authorization', `Bearer ${token}`)
      .send({ slot_id: newSlotId });
    expect(res.status).toBe(200);
    expect(res.body.data.slot_id).toBe(newSlotId);
    expect(res.body.data.status).toBe('CONFIRMED');
  });

  it('reschedule within 2h → 409 RESCHEDULE_NOT_ALLOWED', async () => {
    const db = getDb();
    const nearSlotId = `near-slot-reschedule-${Date.now()}`;
    const start = futureISO(1);
    const end   = futureISO(2);
    db.prepare(`
      INSERT INTO slots (id, doctor_id, start_time, end_time, is_available)
      VALUES (?, ?, ?, ?, 1)
    `).run(nearSlotId, doctorId, start, end);

    const bookRes = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({ slot_id: nearSlotId });
    const appointmentId = bookRes.body.data.id;

    const { slotId: newSlotId } = seedDoctorAndSlot(120);
    const res = await request(app)
      .patch(`/api/appointments/${appointmentId}/reschedule`)
      .set('Authorization', `Bearer ${token}`)
      .send({ slot_id: newSlotId });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('RESCHEDULE_NOT_ALLOWED');
  });

  it("cancel another patient's appointment → 404", async () => {
    const bookRes = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({ slot_id: slotId });
    const appointmentId = bookRes.body.data.id;

    const { token: otherToken } = await registerAndLogin();
    const res = await request(app)
      .delete(`/api/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(res.status).toBe(404);
  });
});
