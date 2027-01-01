'use strict';

require('dotenv').config();

const express = require('express');
const cors    = require('cors');

const matchRoutes = require('./routes/matchRoutes');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/matches', matchRoutes);

// ── 404 handler (unknown routes) ─────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// ── Global error handler (catches next(err) from controllers) ─────────────────
// Must have exactly 4 parameters for Express to treat it as an error handler.
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status  = err.status  || err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  // Never leak stack traces to clients; log them server-side only.
  if (status >= 500) {
    console.error('[ERROR]', err);
  }

  res.status(status).json({ error: message });
});

// ── Start ─────────────────────────────────────────────────────────────────────
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Appointment Booking API listening on port ${PORT}`);
  });
}

module.exports = app; // exported for Supertest in integration tests
