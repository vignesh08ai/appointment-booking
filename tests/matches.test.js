/**
 * matches.test.js
 *
 * REQ-M01 (Match Discovery) — unit + integration tests.
 *
 * Strategy:
 *  - Use an in-memory SQLite DB (DB_PATH=:memory:) for isolation.
 *  - Seed known fixtures before each suite.
 *  - Test the full HTTP layer via Supertest so controller + model are covered.
 *
 * Run:  npx jest tests/matches.test.js --forceExit
 */

"use strict";

// ---------------------------------------------------------------------------
// Use in-memory SQLite for all tests (must be set before model is required)
// ---------------------------------------------------------------------------
process.env.DB_PATH = ":memory:";

const request = require("supertest");
const express = require("express");

const { createMatchesTable, seedMatches, getDb } = require("../src/models/match.model");
const matchesRouter = require("../src/routes/matches.route");

// ---------------------------------------------------------------------------
// Test application factory (avoids port conflicts; no listen needed)
// ---------------------------------------------------------------------------

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/matches", matchesRouter);

  // Generic error handler
  app.use((err, _req, res, _next) => {
    res.status(500).json({
      error: { code: "INTERNAL_ERROR", message: err.message },
    });
  });

  return app;
}

// ---------------------------------------------------------------------------
// Sample fixture data
// ---------------------------------------------------------------------------

const FIXTURES = [
  {
    id: "m001",
    title: "India vs Australia",
    format: "Test",
    status: "live",
    tournament: "Border-Gavaskar Trophy",
    match_date: "2025-07-01",
    venue: "MCG, Melbourne",
    team_home: "Australia",
    team_away: "India",
  },
  {
    id: "m002",
    title: "England vs South Africa",
    format: "ODI",
    status: "upcoming",
    tournament: "ICC Champions Trophy",
    match_date: "2025-07-05",
    venue: "Lord's, London",
    team_home: "England",
    team_away: "South Africa",
  },
  {
    id: "m003",
    title: "India vs Pakistan",
    format: "T20",
    status: "upcoming",
    tournament: "ICC World Cup",
    match_date: "2025-07-10",
    venue: "Eden Gardens, Kolkata",
    team_home: "India",
    team_away: "Pakistan",
  },
  {
    id: "m004",
    title: "New Zealand vs Sri Lanka",
    format: "ODI",
    status: "completed",
    tournament: null,
    match_date: "2025-06-28",
    venue: "Hagley Oval, Christchurch",
    team_home: "New Zealand",
    team_away: "Sri Lanka",
  },
  {
    id: "m005",
    title: "West Indies vs Bangladesh",
    format: "T20",
    status: "upcoming",
    tournament: "ICC World Cup",
    match_date: "2025-07-11",
    venue: "Sabina Park, Kingston",
    team_home: "West Indies",
    team_away: "Bangladesh",
  },
];

// ---------------------------------------------------------------------------
// Setup / teardown
// ---------------------------------------------------------------------------

let app;

beforeAll(() => {
  createMatchesTable();
  seedMatches(FIXTURES);
  app = buildApp();
});

afterAll(() => {
  // Close the DB connection cleanly
  const db = getDb();
  if (db && db.open) db.close();
});

// ---------------------------------------------------------------------------
// Test suites
// ---------------------------------------------------------------------------

describe("GET /api/matches", () => {
  // -------------------------------------------------------------------------
  // Happy paths — no filters
  // -------------------------------------------------------------------------

  describe("no filters", () => {
    it("returns 200 with all seeded matches", async () => {
      const res = await request(app).get("/api/matches");

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("matches");
      expect(res.body).toHaveProperty("pagination");
      expect(res.body.matches).toHaveLength(FIXTURES.length);
      expect(res.body.pagination.total).toBe(FIXTURES.length);
    });

    it("returns live matches before upcoming, completed last (default sort)", async () => {
      const res = await request(app).get("/api/matches");
      const statuses = res.body.matches.map((m) => m.status);

      const firstLiveIdx = statuses.indexOf("live");
      const firstUpcomingIdx = statuses.indexOf("upcoming");
      const firstCompletedIdx = statuses.indexOf("completed");

      // live should appear before upcoming and completed
      if (firstLiveIdx !== -1 && firstUpcomingIdx !== -1) {
        expect(firstLiveIdx).toBeLessThan(firstUpcomingIdx);
      }
      if (firstUpcomingIdx !== -1 && firstCompletedIdx !== -1) {
        expect(firstUpcomingIdx).toBeLessThan(firstCompletedIdx);
      }
    });
  });

  // -------------------------------------------------------------------------
  // Filter by format
  // -------------------------------------------------------------------------

  describe("filter by format", () => {
    it("returns only T20 matches when format=T20", async () => {
      const res = await request(app).get("/api/matches?format=T20");

      expect(res.status).toBe(200);
      expect(res.body.matches.length).toBeGreaterThan(0);
      res.body.matches.forEach((m) => expect(m.format).toBe("T20"));
      expect(res.body.pagination.total).toBe(
        FIXTURES.filter((f) => f.format === "T20").length
      );
    });

    it("returns only ODI matches when format=ODI", async () => {
      const res = await request(app).get("/api/matches?format=ODI");

      expect(res.status).toBe(200);
      res.body.matches.forEach((m) => expect(m.format).toBe("ODI"));
    });

    it("returns only Test matches when format=Test", async () => {
      const res = await request(app).get("/api/matches?format=Test");

      expect(res.status).toBe(200);
      res.body.matches.forEach((m) => expect(m.format).toBe("Test"));
    });
  });

  // -------------------------------------------------------------------------
  // Filter by status
  // -------------------------------------------------------------------------

  describe("filter by status", () => {
    it("returns only upcoming matches when status=upcoming", async () => {
      const res = await request(app).get("/api/matches?status=upcoming");

      expect(res.status).toBe(200);
      res.body.matches.forEach((m) => expect(m.status).toBe("upcoming"));
    });

    it("returns only live matches when status=live", async () => {
      const res = await request(app).get("/api/matches?status=live");

      expect(res.status).toBe(200);
      res.body.matches.forEach((m) => expect(m.status).toBe("live"));
    });

    it("returns only completed matches when status=completed", async () => {
      const res = await request(app).get("/api/matches?status=completed");

      expect(res.status).toBe(200);
      res.body.matches.forEach((m) => expect(m.status).toBe("completed"));
    });
  });

  // -------------------------------------------------------------------------
  // Filter by tournament
  // -------------------------------------------------------------------------

  describe("filter by tournament", () => {
    it("returns matches for a specific tournament (case-insensitive)", async () => {
      const res = await request(app).get(
        "/api/matches?tournament=icc+world+cup"
      );

      expect(res.status).toBe(200);
      expect(res.body.matches.length).toBeGreaterThan(0);
      res.body.matches.forEach((m) =>
        expect(m.tournament.toLowerCase()).toBe("icc world cup")
      );
    });

    it("returns empty list for an unknown tournament", async () => {
      const res = await request(app).get(
        "/api/matches?tournament=Unknown+League"
      );

      expect(res.status).toBe(200);
      expect(res.body.matches).toHaveLength(0);
      expect(res.body.pagination.total).toBe(0);
    });
  });

  // -------------------------------------------------------------------------
  // Filter by date
  // -------------------------------------------------------------------------

  describe("filter by date", () => {
    it("returns matches on a specific date", async () => {
      const res = await request(app).get("/api/matches?date=2025-07-01");

      expect(res.status).toBe(200);
      res.body.matches.forEach((m) => expect(m.match_date).toBe("2025-07-01"));
    });

    it("returns empty list for a date with no matches", async () => {
      const res = await request(app).get("/api/matches?date=2000-01-01");

      expect(res.status).toBe(200);
      expect(res.body.matches).toHaveLength(0);
    });
  });

  // -------------------------------------------------------------------------
  // Combined filters (AND semantics)
  // -------------------------------------------------------------------------

  describe("combined filters", () => {
    it("narrows results when both format and status are supplied", async () => {
      const res = await request(app).get(
        "/api/matches?format=T20&status=upcoming"
      );

      expect(res.status).toBe(200);
      res.body.matches.forEach((m) => {
        expect(m.format).toBe("T20");
        expect(m.status).toBe("upcoming");
      });
    });
  });

  // -------------------------------------------------------------------------
  // Pagination
  // -------------------------------------------------------------------------

  describe("pagination", () => {
    it("respects the limit parameter", async () => {
      const res = await request(app).get("/api/matches?limit=2");

      expect(res.status).toBe(200);
      expect(res.body.matches).toHaveLength(2);
      expect(res.body.pagination.limit).toBe(2);
      expect(res.body.pagination.total).toBe(FIXTURES.length);
    });

    it("respects the offset parameter", async () => {
      const resAll = await request(app).get("/api/matches");
      const resOffset = await request(app).get("/api/matches?offset=1");

      expect(resOffset.status).toBe(200);
      expect(resOffset.body.matches[0].id).toBe(resAll.body.matches[1].id);
    });

    it("returns empty matches array when offset exceeds total", async () => {
      const res = await request(app).get("/api/matches?offset=999");

      expect(res.status).toBe(200);
      expect(res.body.matches).toHaveLength(0);
      expect(res.body.pagination.total).toBe(FIXTURES.length);
    });

    it("caps limit at 100", async () => {
      const res = await request(app).get("/api/matches?limit=200");

      // 200 is above the 100 cap but only FIXTURES.length records exist
      expect(res.status).toBe(200);
      expect(res.body.pagination.limit).toBe(100);
    });
  });

  // -------------------------------------------------------------------------
  // Validation — 400 errors
  // -------------------------------------------------------------------------

  describe("400 validation errors", () => {
    it("rejects an invalid format value", async () => {
      const res = await request(app).get("/api/matches?format=Twenty20");

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
      expect(res.body.error.fields).toEqual(
        expect.arrayContaining([expect.objectContaining({ param: "format" })])
      );
    });

    it("rejects an invalid status value", async () => {
      const res = await request(app).get("/api/matches?status=ongoing");

      expect(res.status).toBe(400);
      expect(res.body.error.fields).toEqual(
        expect.arrayContaining([expect.objectContaining({ param: "status" })])
      );
    });

    it("rejects a malformed date", async () => {
      const res = await request(app).get("/api/matches?date=01-07-2025");

      expect(res.status).toBe(400);
      expect(res.body.error.fields).toEqual(
        expect.arrayContaining([expect.objectContaining({ param: "date" })])
      );
    });

    it("rejects a limit below 1", async () => {
      const res = await request(app).get("/api/matches?limit=0");

      expect(res.status).toBe(400);
      expect(res.body.error.fields).toEqual(
        expect.arrayContaining([expect.objectContaining({ param: "limit" })])
      );
    });

    it("rejects a negative offset", async () => {
      const res = await request(app).get("/api/matches?offset=-5");

      expect(res.status).toBe(400);
      expect(res.body.error.fields).toEqual(
        expect.arrayContaining([expect.objectContaining({ param: "offset" })])
      );
    });

    it("returns multiple field errors in a single response", async () => {
      const res = await request(app).get(
        "/api/matches?format=BAD&status=invalid"
      );

      expect(res.status).toBe(400);
      expect(res.body.error.fields.length).toBeGreaterThanOrEqual(2);
    });
  });

  // -------------------------------------------------------------------------
  // Response shape
  // -------------------------------------------------------------------------

  describe("response shape", () => {
    it("each match object contains the expected fields", async () => {
      const res = await request(app).get("/api/matches?limit=1");

      expect(res.status).toBe(200);
      const match = res.body.matches[0];
      expect(match).toHaveProperty("id");
      expect(match).toHaveProperty("title");
      expect(match).toHaveProperty("format");
      expect(match).toHaveProperty("status");
      expect(match).toHaveProperty("match_date");
      expect(match).toHaveProperty("team_home");
      expect(match).toHaveProperty("team_away");
    });

    it("pagination object contains total, limit, offset", async () => {
      const res = await request(app).get("/api/matches");

      expect(res.body.pagination).toMatchObject({
        total: expect.any(Number),
        limit: expect.any(Number),
        offset: expect.any(Number),
      });
    });
  });
});
