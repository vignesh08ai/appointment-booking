'use strict';

process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test_secret_32chars_minimum_here!!';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_32chars_here!!';
process.env.BCRYPT_ROUNDS = '1';

const request = require('supertest');
const { app, startServer } = require('../../src/app');
const { closeDb } = require('../../src/config/database');

let server;

beforeAll(async () => {
  server = await startServer();
});

afterAll(async () => {
  server.close();
  closeDb();
});

// ─── Helpers ──────────────────────────────────────────────────────────────────
const registerAndLogin = async (suffix = '') => {
  const email = `test${suffix}@example.com`;
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email, password: 'Password1!', full_name: `Test User${suffix}` });
  return { user: res.body.data.user, token: res.body.data.accessToken, refreshToken: res.body.data.refreshToken };
};

// ─── Health ───────────────────────────────────────────────────────────────────
describe('GET /health', () => {
  it('returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

// ─── Auth ─────────────────────────────────────────────────────────────────────
describe('Auth', () => {
  describe('POST /api/auth/register', () => {
    it('registers a new user and returns tokens', async () => {
      const res = await request(app).post('/api/auth/register').send({
        email: 'newuser@example.com',
        password: 'Password1!',
        full_name: 'New User',
      });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('accessToken');
      expect(res.body.data).toHaveProperty('refreshToken');
      expect(res.body.data.user).not.toHaveProperty('password');
    });

    it('returns 409 on duplicate email', async () => {
      await request(app).post('/api/auth/register').send({
        email: 'dup@example.com',
        password: 'Password1!',
        full_name: 'Dup User',
      });
      const res = await request(app).post('/api/auth/register').send({
        email: 'dup@example.com',
        password: 'Password1!',
        full_name: 'Dup User',
      });
      expect(res.status).toBe(409);
    });

    it('returns 400 on weak password', async () => {
      const res = await request(app).post('/api/auth/register').send({
        email: 'weak@example.com',
        password: 'weak',
        full_name: 'Weak Pass',
      });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in and returns tokens', async () => {
      await request(app).post('/api/auth/register').send({
        email: 'login@example.com',
        password: 'Password1!',
        full_name: 'Login User',
      });
      const res = await request(app).post('/api/auth/login').send({
        email: 'login@example.com',
        password: 'Password1!',
      });
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('accessToken');
    });

    it('returns 401 on wrong password', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'login@example.com',
        password: 'WrongPass1!',
      });
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('returns new tokens on valid refresh token', async () => {
      const { refreshToken } = await registerAndLogin('_refresh');
      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken });
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('accessToken');
      expect(res.body.data).toHaveProperty('refreshToken');
    });

    it('returns 401 on used refresh token (rotation)', async () => {
      const { refreshToken } = await registerAndLogin('_rotation');
      await request(app).post('/api/auth/refresh').send({ refreshToken });
      const res = await request(app).post('/api/auth/refresh').send({ refreshToken });
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('logs out and revokes refresh token', async () => {
      const { refreshToken } = await registerAndLogin('_logout');
      const logoutRes = await request(app).post('/api/auth/logout').send({ refreshToken });
      expect(logoutRes.status).toBe(200);

      const refreshRes = await request(app).post('/api/auth/refresh').send({ refreshToken });
      expect(refreshRes.status).toBe(401);
    });
  });
});

// ─── Users ────────────────────────────────────────────────────────────────────
describe('Users', () => {
  let token, userId;

  beforeAll(async () => {
    const auth = await registerAndLogin('_users');
    token = auth.token;
    userId = auth.user.id;
  });

  it('GET /api/users/me — returns profile', async () => {
    const res = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(userId);
    expect(res.body.data).not.toHaveProperty('password');
  });

  it('PATCH /api/users/me — updates full_name', async () => {
    const res = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ full_name: 'Updated Name' });
    expect(res.status).toBe(200);
    expect(res.body.data.full_name).toBe('Updated Name');
  });

  it('GET /api/users/me — returns 401 without token', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);
  });
});

// ─── Projects ─────────────────────────────────────────────────────────────────
describe('Projects', () => {
  let token, projectId;

  beforeAll(async () => {
    const auth = await registerAndLogin('_projects');
    token = auth.token;
  });

  it('POST /api/projects — creates a project', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'My Test Project', description: 'A description' });
    expect(res.status).toBe(201);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.name).toBe('My Test Project');
    projectId = res.body.data.id;
  });

  it('GET /api/projects — lists user projects', async () => {
    const res = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta).toHaveProperty('total');
  });

  it('GET /api/projects/:id — returns project details', async () => {
    const res = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(projectId);
    expect(Array.isArray(res.body.data.members)).toBe(true);
  });

  it('PATCH /api/projects/:id — updates project', async () => {
    const res = await request(app)
      .patch(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('completed');
  });

  // ─── Tasks ──────────────────────────────────────────────────────────────
  describe('Tasks (nested under project)', () => {
    let taskId;

    it('POST /api/projects/:id/tasks — creates a task', async () => {
      const res = await request(app)
        .post(`/api/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Implement feature X', priority: 'high' });
      expect(res.status).toBe(201);
      expect(res.body.data.title).toBe('Implement feature X');
      taskId = res.body.data.id;
    });

    it('GET /api/projects/:id/tasks — lists tasks', async () => {
      const res = await request(app)
        .get(`/api/projects/${projectId}/tasks`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('PATCH /api/tasks/:id — updates task status', async () => {
      const res = await request(app)
        .patch(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'in_progress' });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('in_progress');
    });

    it('DELETE /api/tasks/:id — deletes task', async () => {
      const res = await request(app)
        .delete(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    });
  });

  it('DELETE /api/projects/:id — deletes project', async () => {
    const res = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});
