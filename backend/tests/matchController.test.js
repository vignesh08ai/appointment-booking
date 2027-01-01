'use strict';

/**
 * matchController.test.js — REQ-M01 (Match Discovery)
 *
 * Unit tests for the controller helper functions and HTTP handler logic
 * using pure Jest mocks (no real DB connection required).
 *
 * Run:  npx jest backend/tests/matchController.test.js  --no-coverage
 */

// ─── Mock sequelize/models before requiring the controller ────────────────────

// We mock the Match model so no real DB is needed
const mockFindAndCountAll = jest.fn();
const mockFindByPk        = jest.fn();

jest.mock('../models/Match', () => ({
  findAndCountAll: (...args) => mockFindAndCountAll(...args),
  findByPk:        (...args) => mockFindByPk(...args),
}));

// Also mock sequelize Op so require('sequelize') doesn't need an install
jest.mock('sequelize', () => ({
  Op: {
    like:    Symbol('like'),
    between: Symbol('between'),
  },
}));

const { listMatches, getMatchById } = require('../controllers/matchController');

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Build a minimal Express-like req/res/next triple.
 * `resData` accumulates the response so assertions can inspect it.
 */
function makeReqRes(query = {}, params = {}) {
  const resData = { statusCode: null, body: null };

  const req = { query, params };

  const res = {
    status(code) {
      resData.statusCode = code;
      return res;
    },
    json(body) {
      resData.body = body;
      return res;
    },
  };

  const next = jest.fn();

  return { req, res, next, resData };
}

// ─── listMatches ─────────────────────────────────────────────────────────────

describe('listMatches', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns 200 with matches and pagination on empty query', async () => {
    const fakeRows = [
      { id: 1, title: 'India vs Australia', format: 'Test', status: 'upcoming' },
    ];
    mockFindAndCountAll.mockResolvedValueOnce({ count: 1, rows: fakeRows });

    const { req, res, next, resData } = makeReqRes({});
    await listMatches(req, res, next);

    expect(resData.statusCode).toBe(200);
    expect(resData.body.success).toBe(true);
    expect(resData.body.data.matches).toEqual(fakeRows);
    expect(resData.body.data.pagination).toMatchObject({
      total: 1, page: 1, limit: 20, totalPages: 1,
    });
    expect(next).not.toHaveBeenCalled();
  });

  // ── status filter ──────────────────────────────────────────────────────────

  test('filters by valid status "live"', async () => {
    mockFindAndCountAll.mockResolvedValueOnce({ count: 0, rows: [] });

    const { req, res, resData } = makeReqRes({ status: 'live' });
    await listMatches(req, res, jest.fn());

    expect(resData.statusCode).toBe(200);
    const callArg = mockFindAndCountAll.mock.calls[0][0];
    expect(callArg.where).toMatchObject({ status: 'live' });
  });

  test('returns 400 for invalid status value', async () => {
    const { req, res, resData } = makeReqRes({ status: 'invalid_status' });
    await listMatches(req, res, jest.fn());

    expect(resData.statusCode).toBe(400);
    expect(resData.body.success).toBe(false);
    expect(resData.body.errors[0]).toMatch(/status must be one of/);
    expect(mockFindAndCountAll).not.toHaveBeenCalled();
  });

  // ── format filter ──────────────────────────────────────────────────────────

  test('filters by valid format "T20"', async () => {
    mockFindAndCountAll.mockResolvedValueOnce({ count: 0, rows: [] });

    const { req, res } = makeReqRes({ format: 'T20' });
    await listMatches(req, res, jest.fn());

    const callArg = mockFindAndCountAll.mock.calls[0][0];
    expect(callArg.where).toMatchObject({ format: 'T20' });
  });

  test('returns 400 for invalid format value', async () => {
    const { req, res, resData } = makeReqRes({ format: 'IPL' });
    await listMatches(req, res, jest.fn());

    expect(resData.statusCode).toBe(400);
    expect(resData.body.errors[0]).toMatch(/format must be one of/);
  });

  // ── tournament filter ──────────────────────────────────────────────────────

  test('applies tournament partial match filter', async () => {
    mockFindAndCountAll.mockResolvedValueOnce({ count: 0, rows: [] });

    const { req, res } = makeReqRes({ tournament: 'World Cup' });
    await listMatches(req, res, jest.fn());

    const callArg = mockFindAndCountAll.mock.calls[0][0];
    // The value should be a Sequelize Op.like object
    expect(callArg.where.tournament).toBeDefined();
  });

  // ── date filter ────────────────────────────────────────────────────────────

  test('filters by valid date "2025-07-15"', async () => {
    mockFindAndCountAll.mockResolvedValueOnce({ count: 0, rows: [] });

    const { req, res } = makeReqRes({ date: '2025-07-15' });
    await listMatches(req, res, jest.fn());

    const callArg = mockFindAndCountAll.mock.calls[0][0];
    expect(callArg.where.start_date).toBeDefined();
  });

  test('returns 400 for invalid date format "15-07-2025"', async () => {
    const { req, res, resData } = makeReqRes({ date: '15-07-2025' });
    await listMatches(req, res, jest.fn());

    expect(resData.statusCode).toBe(400);
    expect(resData.body.errors[0]).toMatch(/YYYY-MM-DD/);
  });

  // ── pagination ─────────────────────────────────────────────────────────────

  test('respects page and limit query params', async () => {
    mockFindAndCountAll.mockResolvedValueOnce({ count: 50, rows: [] });

    const { req, res, resData } = makeReqRes({ page: '3', limit: '10' });
    await listMatches(req, res, jest.fn());

    expect(resData.body.data.pagination).toMatchObject({ page: 3, limit: 10 });
    const callArg = mockFindAndCountAll.mock.calls[0][0];
    expect(callArg.limit).toBe(10);
    expect(callArg.offset).toBe(20); // (3-1) * 10
  });

  test('clamps limit to MAX_LIMIT=100', async () => {
    mockFindAndCountAll.mockResolvedValueOnce({ count: 0, rows: [] });

    const { req, res } = makeReqRes({ limit: '9999' });
    await listMatches(req, res, jest.fn());

    const callArg = mockFindAndCountAll.mock.calls[0][0];
    expect(callArg.limit).toBe(100);
  });

  test('defaults to page=1, limit=20 for non-numeric values', async () => {
    mockFindAndCountAll.mockResolvedValueOnce({ count: 0, rows: [] });

    const { req, res } = makeReqRes({ page: 'abc', limit: 'xyz' });
    await listMatches(req, res, jest.fn());

    const callArg = mockFindAndCountAll.mock.calls[0][0];
    expect(callArg.limit).toBe(20);
    expect(callArg.offset).toBe(0);
  });

  test('calls next(err) when DB throws', async () => {
    const dbError = new Error('DB connection lost');
    mockFindAndCountAll.mockRejectedValueOnce(dbError);

    const { req, res, next } = makeReqRes({});
    await listMatches(req, res, next);

    expect(next).toHaveBeenCalledWith(dbError);
  });

  // ── combined filters ───────────────────────────────────────────────────────

  test('returns 400 when both status and format are invalid', async () => {
    const { req, res, resData } = makeReqRes({ status: 'bad', format: 'bad' });
    await listMatches(req, res, jest.fn());

    expect(resData.statusCode).toBe(400);
    expect(resData.body.errors.length).toBeGreaterThanOrEqual(2);
  });
});

// ─── getMatchById ─────────────────────────────────────────────────────────────

describe('getMatchById', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns 200 with match when found', async () => {
    const fakeMatch = { id: 42, title: 'India vs England – T20I', format: 'T20' };
    mockFindByPk.mockResolvedValueOnce(fakeMatch);

    const { req, res, resData } = makeReqRes({}, { id: '42' });
    await getMatchById(req, res, jest.fn());

    expect(resData.statusCode).toBe(200);
    expect(resData.body.success).toBe(true);
    expect(resData.body.data.match).toEqual(fakeMatch);
  });

  test('returns 404 when match is not found', async () => {
    mockFindByPk.mockResolvedValueOnce(null);

    const { req, res, resData } = makeReqRes({}, { id: '999' });
    await getMatchById(req, res, jest.fn());

    expect(resData.statusCode).toBe(404);
    expect(resData.body.success).toBe(false);
    expect(resData.body.errors[0]).toMatch(/999/);
  });

  test('returns 400 for non-integer id "abc"', async () => {
    const { req, res, resData } = makeReqRes({}, { id: 'abc' });
    await getMatchById(req, res, jest.fn());

    expect(resData.statusCode).toBe(400);
    expect(resData.body.errors[0]).toMatch(/positive integer/);
    expect(mockFindByPk).not.toHaveBeenCalled();
  });

  test('returns 400 for id "0"', async () => {
    const { req, res, resData } = makeReqRes({}, { id: '0' });
    await getMatchById(req, res, jest.fn());

    expect(resData.statusCode).toBe(400);
    expect(mockFindByPk).not.toHaveBeenCalled();
  });

  test('returns 400 for negative id "-5"', async () => {
    const { req, res, resData } = makeReqRes({}, { id: '-5' });
    await getMatchById(req, res, jest.fn());

    expect(resData.statusCode).toBe(400);
  });

  test('calls next(err) when DB throws', async () => {
    mockFindByPk.mockRejectedValueOnce(new Error('timeout'));

    const { req, res, next } = makeReqRes({}, { id: '1' });
    await getMatchById(req, res, next);

    expect(next).toHaveBeenCalled();
  });
});
