# Appointment Booking System

A full-stack patient appointment booking system with real-time slot management, automated notifications, and strict business rule enforcement.

---

## Features

- **REQ01 – Patient Registration & Profile**: Account creation, login/logout, profile view and update with unique email/phone enforcement.
- **REQ02 – Doctor & Slot Selection**: Search doctors by specialty, view available slots (next 30 days), atomic booking with double-booking prevention.
- **REQ03 – Appointment Management & Notifications**: View, cancel, and reschedule appointments (2-hour cutoff), booking confirmation and 24-hour reminder notifications via email/SMS.

---

## Tech Stack

| Layer        | Technology                              |
|-------------|------------------------------------------|
| Backend      | Node.js + Express.js                    |
| Database     | SQLite (via better-sqlite3)             |
| Auth         | JWT (jsonwebtoken) + bcrypt             |
| Scheduler    | node-cron                               |
| Email        | Nodemailer (configurable SMTP)          |
| SMS          | Twilio SDK (configurable)               |
| Frontend     | React 18 + Vite + Tailwind CSS          |
| HTTP Client  | Axios                                   |
| Validation   | express-validator (backend)             |

---

## Project Structure

```
appointment-booking/
├── backend/
│   ├── src/
│   │   ├── config/          # App & DB configuration
│   │   ├── db/              # Database init & migration scripts
│   │   ├── middleware/      # Auth, validation, error handling
│   │   ├── models/          # Data access layer
│   │   ├── routes/          # Express route handlers
│   │   ├── services/        # Business logic
│   │   ├── jobs/            # Scheduled jobs (reminder worker)
│   │   └── server.js        # Express app entry point
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/             # Axios API client
│   │   ├── components/      # Reusable UI components
│   │   ├── context/         # React Context (AuthContext)
│   │   ├── pages/           # Page-level components
│   │   └── main.jsx         # React entry point
│   ├── index.html
│   └── package.json
└── README.md
```

---

## Quick Start

### Prerequisites
- Node.js >= 18
- npm >= 9

### 1. Clone the repository

```bash
git clone https://github.com/vignesh08ai/appointment-booking.git
cd appointment-booking
```

### 2. Backend Setup

```bash
cd backend
cp .env.example .env
# Edit .env with your SMTP / Twilio credentials
npm install
npm run db:migrate   # Run DB migrations + seed data
npm run dev          # Start dev server on http://localhost:5000
```

### 3. Frontend Setup

```bash
cd ../frontend
npm install
npm run dev          # Start React app on http://localhost:5173
```

---

## Environment Variables (backend/.env)

| Variable                | Description                              | Default              |
|------------------------|------------------------------------------|----------------------|
| `PORT`                 | Server port                              | `5000`               |
| `JWT_SECRET`           | Secret for JWT signing                   | *required*           |
| `JWT_EXPIRES_IN`       | Token expiry                             | `7d`                 |
| `DB_PATH`              | SQLite database file path                | `./data/app.db`      |
| `CLINIC_TIMEZONE`      | Timezone for cutoff/reminder logic       | `America/New_York`   |
| `NOTIFICATION_CHANNEL` | `email`, `sms`, or `auto`                | `email`              |
| `SMTP_HOST`            | SMTP server host                         | —                    |
| `SMTP_PORT`            | SMTP server port                         | `587`                |
| `SMTP_USER`            | SMTP username                            | —                    |
| `SMTP_PASS`            | SMTP password                            | —                    |
| `EMAIL_FROM`           | Sender email address                     | —                    |
| `TWILIO_ACCOUNT_SID`   | Twilio Account SID (for SMS)             | —                    |
| `TWILIO_AUTH_TOKEN`    | Twilio Auth Token                        | —                    |
| `TWILIO_FROM_NUMBER`   | Twilio sender phone number               | —                    |
| `REMINDER_CRON`        | Cron expression for reminder job         | `*/5 * * * *`        |

---

## API Reference

### Auth & Patients

| Method | Endpoint                        | Description                    |
|--------|---------------------------------|--------------------------------|
| POST   | `/api/v1/patients/register`     | Register a new patient         |
| POST   | `/api/v1/auth/login`            | Login and receive JWT          |
| POST   | `/api/v1/auth/logout`           | Logout (client-side token drop)|
| GET    | `/api/v1/patients/me`           | Get own profile                |
| PUT    | `/api/v1/patients/me`           | Update own profile             |

### Doctors & Slots

| Method | Endpoint                                  | Description                      |
|--------|-------------------------------------------|----------------------------------|
| GET    | `/api/v1/doctors?specialty=Cardiology`    | List doctors by specialty        |
| GET    | `/api/v1/doctors/:doctorId/slots`         | Get available slots (30 days)    |

### Appointments

| Method | Endpoint                                           | Description                      |
|--------|----------------------------------------------------|----------------------------------|
| POST   | `/api/v1/appointments`                             | Book a slot (atomic)             |
| GET    | `/api/v1/appointments`                             | List my appointments             |
| POST   | `/api/v1/appointments/:id/cancel`                  | Cancel (2-hour cutoff)           |
| POST   | `/api/v1/appointments/:id/reschedule`              | Reschedule (2-hour cutoff)       |

---

## Business Rules Summary

| Rule                              | Enforcement Point               |
|-----------------------------------|---------------------------------|
| Unique email + phone              | DB unique index + API 409       |
| Slots within next 30 days only    | Query filter + API validation   |
| No double-booking                 | Conditional DB update + 409     |
| Cancel/reschedule >= 2 hours prior| API checks scheduled_time       |
| Reminder sent 24h before          | Cron job with idempotency flag  |
| Confirmation on booking           | Post-booking notification call  |

---

## Database

SQLite is used for simplicity and portability. The schema is created via `backend/src/db/migrate.js` and seeded with sample doctors and slots via `backend/src/db/seed.js`.

To reset and reseed:
```bash
cd backend
npm run db:migrate
```

---

## Testing Key Scenarios

1. Register with duplicate email -> expect 409
2. Book same slot from two sessions simultaneously -> only one succeeds
3. Cancel an appointment within 2 hours -> expect 403
4. Reschedule outside 2 hours -> old slot released, new slot booked
5. Reminder job runs -> sends notifications only to unreached appointments ~24h away
