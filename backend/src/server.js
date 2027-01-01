'use strict';

require('dotenv').config();

const express = require('express');
const helmet  = require('helmet');
const cors    = require('cors');

const config     = require('./config');
const authRoutes = require('./routes/authRoutes');
const patientRoutes     = require('./routes/patientRoutes');
const doctorRoutes      = require('./routes/doctorRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const { startReminderJob }       = require('./jobs/reminderJob');

const app = express();

// ─────────────────────────────────────────────
// Security & parsing middleware
// ─────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─────────────────────────────────────────────
// Health check
// ─────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─────────────────────────────────────────────
// API Routes
// ─────────────────────────────────────────────
app.use('/api/v1/auth',         authRoutes);
app.use('/api/v1/patients',     patientRoutes);
app.use('/api/v1/doctors',      doctorRoutes);
app.use('/api/v1/appointments', appointmentRoutes);

// ─────────────────────────────────────────────
// 404 & Error handling
// ─────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ─────────────────────────────────────────────
// Start server
// ─────────────────────────────────────────────
const PORT = config.port;
app.listen(PORT, () => {
  console.log(`[Server] Appointment Booking API running on http://localhost:${PORT}`);
  console.log(`[Server] Environment: ${config.nodeEnv}`);

  // Start reminder cron job
  startReminderJob();
});

module.exports = app; // exported for testing
