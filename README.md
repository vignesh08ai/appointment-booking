# Appointment Booking System

A full-stack appointment booking system built with Node.js (Express) backend and React frontend, using SQLite as the database.

## Features

- **REQ00 – Authentication**: Register, login, logout with JWT tokens
- **REQ01 – Patient Profile**: Register with unique email/phone, update contact details
- **REQ02 – Doctor & Slot Discovery**: Search doctors by specialty, view available slots (next 30 days)
- **REQ03 – Booking**: Atomic booking with concurrency protection (no double-booking)
- **REQ04 – Appointment Management**: View, cancel, reschedule with 2-hour cutoff enforcement
- **REQ05 – Notifications**: Booking confirmation + 24-hour reminder via email (nodemailer/mock)

## Tech Stack

| Layer      | Technology                  |
|------------|-----------------------------|
| Backend    | Node.js, Express            |
| Database   | SQLite (via better-sqlite3) |
| Auth       | JWT (jsonwebtoken) + bcrypt |
| Frontend   | React (Vite)                |
| Scheduler  | node-cron (reminder worker) |
| Email      | Nodemailer (configurable)   |

## Project Structure

```
appointment-booking/
├── backend/
│   ├── src/
│   │   ├── config/          # DB init, env config
│   │   ├── middleware/       # Auth middleware
│   │   ├── modules/
│   │   │   ├── auth/        # Login, logout
│   │   │   ├── patient/     # Registration, profile
│   │   │   ├── doctor/      # Doctor search, slot listing
│   │   │   ├── appointment/ # Book, cancel, reschedule
│   │   │   └── notification/# Email/SMS notification service
│   │   ├── jobs/            # Reminder scheduler worker
│   │   └── app.js           # Express app entry
│   ├── tests/               # Unit & integration tests
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── api/             # Axios API client
    │   ├── components/      # Shared UI components
    │   ├── pages/           # Route-level pages
    │   ├── context/         # Auth context
    │   └── main.jsx
    ├── package.json
    └── vite.config.js
```

## Getting Started

### Prerequisites
- Node.js >= 18
- npm >= 9

### Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your SMTP credentials (or leave mock mode)
npm run seed       # Seeds doctors, specialties, and slots
npm run dev        # Starts backend on http://localhost:3001
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev        # Starts frontend on http://localhost:5173
```

### Run Tests

```bash
cd backend
npm test
```

## Environment Variables (backend/.env)

| Variable                | Description                            | Default              |
|-------------------------|----------------------------------------|----------------------|
| PORT                    | Backend port                           | 3001                 |
| JWT_SECRET              | Secret key for JWT signing             | (required)           |
| JWT_EXPIRES_IN          | JWT expiry duration                    | 7d                   |
| DB_PATH                 | SQLite file path                       | ./data/app.db        |
| SMTP_HOST               | SMTP server host                       | (optional)           |
| SMTP_PORT               | SMTP server port                       | 587                  |
| SMTP_USER               | SMTP username                          | (optional)           |
| SMTP_PASS               | SMTP password                          | (optional)           |
| SMTP_FROM               | From email address                     | noreply@clinic.com   |
| NOTIFICATION_MOCK       | Set true to log emails instead send    | true                 |
| CLINIC_TIMEZONE         | Timezone for slot/cutoff calculations  | UTC                  |

## API Overview

| Method | Path | Description |
|--------|------|-------------|
| POST   | /api/auth/login | Login |
| POST   | /api/auth/logout | Logout |
| POST   | /api/patients/register | Register new patient |
| GET    | /api/patients/me | Get profile |
| PUT    | /api/patients/me | Update profile |
| GET    | /api/specialties | List all specialties |
| GET    | /api/doctors?specialty= | Search doctors |
| GET    | /api/doctors/:id/slots | Get available slots |
| POST   | /api/appointments | Book appointment |
| GET    | /api/appointments | List upcoming appointments |
| POST   | /api/appointments/:id/cancel | Cancel appointment |
| POST   | /api/appointments/:id/reschedule | Reschedule appointment |

## Security Notes

- Passwords are hashed with bcrypt (salt rounds = 12)
- JWT tokens expire per JWT_EXPIRES_IN
- All patient-data endpoints require Authorization: Bearer token
- Patients can only access their own data
- Booking uses DB-level unique constraint to prevent double-booking races
