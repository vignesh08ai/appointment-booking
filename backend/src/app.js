'use strict';

require('dotenv').config();

const express     = require('express');
const helmet      = require('helmet');
const cors        = require('cors');
const rateLimit   = require('express-rate-limit');

const { getDb }              = require('./config/database');
const { errorHandler }       = require('./middleware/errorHandler');
const authRoutes             = require('./modules/auth/auth.routes');
const patientRoutes          = require('./modules/patient/patient.routes');
const doctorRoutes           = require('./modules/doctor/doctor.routes');
const appointmentRoutes      = require('./modules/appointment/appointment.routes');
const { startReminderJob }   = require('./jobs/reminderJob');

const app  = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Rate limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: 'TOO_MANY_REQUESTS', message: 'Too many requests, please try again later.' },
});

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(globalLimiter);

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// API Routes
app.use('/api/auth',         authLimiter, authRoutes);
app.use('/api/patients',     patientRoutes);
app.use('/api/doctors',      doctorRoutes);
app.use('/api/specialties',  doctorRoutes);
app.use('/api/appointments', appointmentRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    code: 'NOT_FOUND',
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
});

// Global error handler
app.use(errorHandler);

// Bootstrap
if (require.main === module) {
  getDb();
  startReminderJob();
  app.listen(PORT, () => {
    console.log(`[Server] Appointment Booking API running on http://localhost:${PORT}`);
  });
}

module.exports = app;
