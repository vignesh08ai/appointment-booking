# 🏥 Appointment Booking System

A full-stack patient appointment booking system built with **Node.js/Express** (backend), **React/TypeScript** (frontend), and **PostgreSQL** (database).

## Features

- **REQ01 – Patient Registration & Profile**: Register with unique email/phone, update profile details.
- **REQ02 – Doctor & Slot Selection**: Search doctors by specialty, view available slots (next 30 days), atomic booking with double-booking prevention.
- **REQ03 – Appointment Management & Notifications**: View/cancel/reschedule appointments (with 2-hour cutoff), automated booking confirmations and 24-hour reminders via SMS/email.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Node.js, Express, TypeScript |
| Frontend | React, TypeScript, Tailwind CSS |
| Database | PostgreSQL (via Prisma ORM) |
| Auth | JWT (httpOnly cookies) |
| Notifications | SendGrid (email) + Twilio (SMS) |
| Background Jobs | node-cron |
| Containerization | Docker + Docker Compose |

---

## Project Structure

```
appointment-booking/
├── backend/                  # Express API
│   ├── src/
│   │   ├── config/           # Environment configuration
│   │   ├── controllers/      # Route handlers
│   │   ├── middleware/       # Auth, error handling, validation
│   │   ├── services/         # Business logic
│   │   ├── jobs/             # Background jobs (reminders)
│   │   ├── utils/            # Helpers (JWT, hashing, dates)
│   │   ├── validators/       # Zod schemas
│   │   ├── routes/           # Express routers
│   │   └── app.ts            # App bootstrap
│   ├── prisma/
│   │   ├── schema.prisma     # DB schema
│   │   └── seed.ts           # Seed data (doctors + slots)
│   └── package.json
├── frontend/                 # React SPA
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   ├── context/          # Auth context
│   │   ├── hooks/            # Custom hooks
│   │   ├── pages/            # Page components
│   │   ├── services/         # API client
│   │   └── utils/            # Date/format helpers
│   └── package.json
├── docker-compose.yml        # PostgreSQL + App services
├── .env.example              # Environment template
└── README.md
```

---

## Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 18+
- npm 9+

### 1. Clone & configure environment

```bash
git clone https://github.com/vignesh08ai/appointment-booking.git
cd appointment-booking
cp .env.example .env
# Edit .env with your credentials
```

### 2. Start infrastructure

```bash
docker-compose up -d postgres
```

### 3. Start Backend

```bash
cd backend
npm install
npx prisma migrate dev --name init
npx prisma db seed
npm run dev
```

Backend runs at http://localhost:5000

### 4. Start Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at http://localhost:5173

---

## Environment Variables

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/appointment_booking
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES_IN=24h
SENDGRID_API_KEY=SG.xxxxxx
SENDGRID_FROM_EMAIL=noreply@yourapp.com
TWILIO_ACCOUNT_SID=ACxxxxxx
TWILIO_AUTH_TOKEN=xxxxxx
TWILIO_PHONE_NUMBER=+1234567890
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

> Dev mode: If SendGrid/Twilio credentials are not set, notifications are logged to console.

---

## API Endpoints

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | /api/auth/register | Register new patient |
| POST | /api/auth/login | Login |
| POST | /api/auth/logout | Logout |
| POST | /api/auth/forgot-password | Request password reset |
| POST | /api/auth/reset-password | Reset password with token |

### Patient Profile
| Method | Endpoint | Description |
|---|---|---|
| GET | /api/patient/profile | Get profile |
| PUT | /api/patient/profile | Update phone/email/preferences |

### Doctors & Slots
| Method | Endpoint | Description |
|---|---|---|
| GET | /api/doctors | List doctors (filter by ?specialty=) |
| GET | /api/doctors/specialties | List all specialties |
| GET | /api/doctors/:id/slots | Get available slots |

### Appointments
| Method | Endpoint | Description |
|---|---|---|
| POST | /api/appointments | Book appointment |
| GET | /api/appointments | List patient appointments |
| PUT | /api/appointments/:id/cancel | Cancel appointment |
| PUT | /api/appointments/:id/reschedule | Reschedule appointment |

---

## Key Business Rules

1. Unique email and phone per account
2. Booking limited to next 30 days
3. Atomic booking prevents double-booking
4. Cancel/reschedule only allowed more than 2 hours before appointment
5. Booking confirmation sent immediately
6. 24-hour reminder sent automatically
