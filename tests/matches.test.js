'use strict';

// BLOCKER-2: isolate to in-memory DB before any require resolves the singleton
process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const express = require('express');

const {
  getSingletonDb,
  closeSingletonDb,
  initializeDb,
  seedMatches,
} = require('../src/models/match.model');

const matchesRouter = require('../src/routes/matches.route');

let app;

beforeAll(() => {
  const db = getSingletonDb(':memory:');
  initializeDb(db);
  seedMatches(db);

  app = express();
  app.use(express.json());
  app.use('/api/matches', matchesRouter);
});

afterAll(() => {
  closeSingletonDb(); // BLOCKER-2: release DB handle
});

// ─── Helper ───────────────────────────────────────────────────────────────────
async function get(query = '') {
  return request(app).get(`/api/matches${query}`);
}

// ─── Browse (no filters) ─────────────────────────────────────────────────────
describe('GET /api/matches — no filters', () => {
  it('returns 200 with matches array and pagination', async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.matches)).toBe(true);
    expect(res.body.matches.length).toBeGreaterThan(0);
    expect(res.body.pagination).toMatchObject({
      limit: 20,
      offset: 0,
    });
    expect(typeof res.body.pagination.total).toBe('number');
  });
});

// ─── Ordering (MAJOR-3) ──────────────────────────────────────────────────────
describe('GET /api/matches — status ordering', () => {
  it('live matches appear before upcoming', async () => {
    const res = await get();
    const statuses = res.body.matches.map((m) => m.status);
    const firstUpcoming = statuses.indexOf('upcoming');
    const lastLive = statuses.lastIndexOf('live');
    if (firstUpcoming !== -1 && lastLive !== -1) {
      expect(lastLive).toBeLessThan(firstUpcoming);
    }
  });

  it('upcoming matches appear before completed', async () => {
    const res = await get();
    const statuses = res.body.matches.map((m) => m.status);
    const firstCompleted = statuses.indexOf('completed');
    const lastUpcoming = statuses.lastIndexOf('upcoming');
    if (firstCompleted !== -1 && lastUpcoming !== -1) {
      expect(lastUpcoming).toBeLessThan(firstCompleted);
    }
  });

  it('completed matches are ordered newest-first', async () => {
    const res = await get('?status=completed');
    const dates = res.body.matches.map((m) => m.match_date);
    const sorted = [...dates].sort((a, b) => b.localeCompare(a));
    expect(dates).toEqual(sorted);
  });
});

// ─── Filter: format ───────────────────────────────────────────────────────────
describe('GET /api/matches — filter by format', () => {
  it('returns only T20 matches', async () => {
    const res = await get('?format=T20');
    expect(res.status).toBe(200);
    res.body.matches.forEach((m) => expect(m.format).toBe('T20'));
  });

  it('returns only ODI matches', async () => {
    const res = await get('?format=ODI');
    expect(res.status).toBe(200);
    res.body.matches.forEach((m) => expect(m.format).toBe('ODI'));
  });

  it('returns only Test matches', async () => {
    const res = await get('?format=Test');
    expect(res.status).toBe(200);
    res.body.matches.forEach((m) => expect(m.format).toBe('Test'));
  });

  it('rejects invalid format with 400 VALIDATION_ERROR', async () => {
    const res = await get('?format=invalid');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields[0].path).toBe('format');
  });
});

// ─── Filter: status ───────────────────────────────────────────────────────────
describe('GET /api/matches — filter by status', () => {
  it('returns only upcoming matches', async () => {
    const res = await get('?status=upcoming');
    expect(res.status).toBe(200);
    res.body.matches.forEach((m) => expect(m.status).toBe('upcoming'));
  });

  it('returns only live matches', async () => {
    const res = await get('?status=live');
    expect(res.status).toBe(200);
    res.body.matches.forEach((m) => expect(m.status).toBe('live'));
  });

  it('returns only completed matches', async () => {
    const res = await get('?status=completed');
    expect(res.status).toBe(200);
    res.body.matches.forEach((m) => expect(m.status).toBe('completed'));
  });

  it('rejects invalid status with 400 VALIDATION_ERROR', async () => {
    const res = await get('?status=unknown');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields[0].path).toBe('status');
  });
});

// ─── Filter: tournament ───────────────────────────────────────────────────────
describe('GET /api/matches — filter by tournament', () => {
  it('returns matches for ICC World Cup', async () => {
    const res = await get('?tournament=ICC+World+Cup');
    expect(res.status).toBe(200);
    expect(res.body.matches.length).toBeGreaterThan(0);
    res.body.matches.forEach((m) =>
      expect(m.tournament).toContain('ICC World Cup')
    );
  });

  it('returns empty array for unknown tournament', async () => {
    const res = await get('?tournament=NonExistentTournament999');
    expect(res.status).toBe(200);
    expect(res.body.matches).toHaveLength(0);
  });
});

// ─── Filter: date ─────────────────────────────────────────────────────────────
describe('GET /api/matches — filter by date', () => {
  it('returns only matches on 2025-07-10', async () => {
    const res = await get('?date=2025-07-10');
    expect(res.status).toBe(200);
    res.body.matches.forEach((m) => expect(m.match_date).toBe('2025-07-10'));
  });

  it('rejects invalid date format with 400', async () => {
    const res = await get('?date=10-07-2025');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields[0].path).toBe('date');
  });
});

// ─── Combined filters ─────────────────────────────────────────────────────────
describe('GET /api/matches — combined filters', () => {
  it('filters by format + status', async () => {
    const res = await get('?format=T20&status=upcoming');
    expect(res.status).toBe(200);
    res.body.matches.forEach((m) => {
      expect(m.format).toBe('T20');
      expect(m.status).toBe('upcoming');
    });
  });

  it('filters by format + tournament + date', async () => {
    const res = await get('?format=T20&tournament=ICC+World+Cup&date=2025-07-10');
    expect(res.status).toBe(200);
    res.body.matches.forEach((m) => {
      expect(m.format).toBe('T20');
      expect(m.tournament).toContain('ICC World Cup');
      expect(m.match_date).toBe('2025-07-10');
    });
  });
});

// ─── Pagination (MAJOR-1 + MAJOR-4 validation) ────────────────────────────────
describe('GET /api/matches — pagination', () => {
  it('respects custom limit', async () => {
    const res = await get('?limit=2');
    expect(res.status).toBe(200);
    expect(res.body.matches.length).toBeLessThanOrEqual(2);
    expect(res.body.pagination.limit).toBe(2);
  });

  it('respects offset', async () => {
    const all  = await get('?limit=10&offset=0');
    const page = await get('?limit=10&offset=1');
    expect(page.body.matches[0]?.match_id).not.toBe(all.body.matches[0]?.match_id);
  });

  it('caps limit at MAX_LIMIT (100)', async () => {
    const res = await get('?limit=200');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields[0].path).toBe('limit');
  });

  it('rejects limit=0', async () => {
    const res = await get('?limit=0');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects non-integer limit', async () => {
    const res = await get('?limit=abc');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects negative offset', async () => {
    const res = await get('?offset=-5');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields[0].path).toBe('offset');
  });
});

// ─── Response shape ───────────────────────────────────────────────────────────
describe('GET /api/matches — response shape', () => {
  it('each match has required fields', async () => {
    const res = await get();
    expect(res.status).toBe(200);
    const m = res.body.matches[0];
    expect(m).toHaveProperty('match_id');
    expect(m).toHaveProperty('format');
    expect(m).toHaveProperty('status');
    expect(m).toHaveProperty('tournament');
    expect(m).toHaveProperty('match_date');
    expect(m).toHaveProperty('team_home');
    expect(m).toHaveProperty('team_away');
  });
});
