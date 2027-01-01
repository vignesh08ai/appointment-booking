# Appointment Booking System

A full-stack appointment booking application that allows patients to schedule appointments with doctors, receive notifications, and manage their bookings end-to-end.

---

## Features Overview

### REQ01 — Patient & Doctor Management
- Patient self-registration and profile management
- Doctor profiles with specialization, availability, and slot configuration
- Admin panel to manage doctors and view all appointments

### REQ02 — Appointment Scheduling
- Patients can browse available doctors and time slots
- Real-time slot availability checking to prevent double-booking
- Appointment creation, rescheduling, and cancellation
- Status tracking: `pending` → `confirmed` → `completed` / `cancelled`

### REQ03 — Notifications & Reminders
- Email confirmations on booking via **Nodemailer**
- SMS notifications via **Twilio**
- Automated appointment reminders using **node-cron** scheduler (24h and 1h before)
- Cancellation and rescheduling notifications to both patient and doctor

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend Framework** | React 18 + Vite |
| **Frontend UI** | Tailwind CSS |
| **Frontend Routing** | React Router v6 |
| **Frontend State/Data** | TanStack Query (React Query) |
| **Frontend HTTP Client** | Axios |
| **Backend Runtime** | Node.js 18+ |
| **Backend Framework** | Express.js |
| **ORM** | Sequelize |
| **Database** | PostgreSQL |
| **Authentication** | JWT (access + refresh tokens) + bcrypt |
| **Email Notifications** | Nodemailer (SMTP) |
| **SMS Notifications** | Twilio |
| **Job Scheduler** | node-cron |
| **Containerization** | Docker + Docker Compose |
| **Testing (Backend)** | Jest + Supertest |
| **Testing (Frontend)** | Vitest + React Testing Library |

---

## Quick Start (Docker)

> Requires Docker and Docker Compose installed.

```bash
# Clone the repository
git clone https://github.com/vignesh08ai/CodemieProject.git
cd CodemieProject

# Copy and configure environment variables
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# Start all services (PostgreSQL + backend + frontend)
docker-compose up --build
```

The app will be available at:

| Service | URL |
|---|---|
| **Frontend** | http://localhost:5173 |
| **Backend API** | http://localhost:3001 |
| **Health Check** | http://localhost:3001/health |

---

## Local Development

### Prerequisites
- Node.js 18+
- npm 9+
- PostgreSQL 14+ (running locally or via Docker)

### Backend Setup

```bash
cd backend

# Copy environment file and fill in your values
cp .env.example .env

# Install dependencies
npm install

# Run database migrations and seeders
npm run db:migrate
npm run db:seed

# Start development server (with hot reload)
npm run dev
```

### Frontend Setup

```bash
# Open a new terminal
cd frontend

# Copy environment file and fill in your values
cp .env.example .env

# Install dependencies
npm install

# Start Vite development server
npm run dev
```

---

## Environment Variables

### Backend — `backend/.env`

```env
# ── Server ──────────────────────────────────────────
NODE_ENV=development
PORT=3001

# ── Database (PostgreSQL) ────────────────────────────
DB_HOST=localhost
DB_PORT=5432
DB_NAME=appointment_booking
DB_USER=postgres
DB_PASSWORD=yourpassword

# ── JWT ──────────────────────────────────────────────
JWT_ACCESS_SECRET=your_access_token_secret
JWT_REFRESH_SECRET=your_refresh_token_secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# ── Nodemailer (SMTP) ────────────────────────────────
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
EMAIL_FROM="Appointment Booking <your_email@gmail.com>"

# ── Twilio (SMS) ─────────────────────────────────────
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# ── Scheduler ────────────────────────────────────────
REMINDER_CRON_SCHEDULE="0 * * * *"
```

### Frontend — `frontend/.env`

```env
VITE_API_BASE_URL=http://localhost:3001/api
VITE_APP_NAME="Appointment Booking"
```

---

## API Documentation

### Auth

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | Public | Register a new patient account |
| POST | `/api/auth/login` | Public | Login and receive access + refresh tokens |
| POST | `/api/auth/refresh` | Public | Refresh access token using refresh token |
| POST | `/api/auth/logout` | Bearer | Logout and invalidate refresh token |

### Patients

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/patients/me` | Bearer | Get current patient profile |
| PATCH | `/api/patients/me` | Bearer | Update current patient profile |
| DELETE | `/api/patients/me` | Bearer | Delete patient account |

### Doctors & Slots

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/doctors` | Public | List all doctors (with filters: specialization, name) |
| GET | `/api/doctors/:id` | Public | Get doctor profile and details |
| GET | `/api/doctors/:id/slots` | Public | Get available slots for a doctor by date |
| POST | `/api/doctors` | Admin | Create a new doctor profile |
| PATCH | `/api/doctors/:id` | Admin | Update doctor profile |
| DELETE | `/api/doctors/:id` | Admin | Delete doctor profile |
| POST | `/api/doctors/:id/slots` | Admin | Create availability slots for a doctor |
| DELETE | `/api/slots/:id` | Admin | Delete a specific slot |

### Appointments

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/appointments` | Bearer | List appointments for the current patient |
| POST | `/api/appointments` | Bearer | Book a new appointment |
| GET | `/api/appointments/:id` | Bearer | Get appointment details |
| PATCH | `/api/appointments/:id/reschedule` | Bearer | Reschedule an existing appointment |
| PATCH | `/api/appointments/:id/cancel` | Bearer | Cancel an appointment |
| GET | `/api/admin/appointments` | Admin | List all appointments (admin view) |
| PATCH | `/api/admin/appointments/:id/confirm` | Admin | Confirm a pending appointment |
| PATCH | `/api/admin/appointments/:id/complete` | Admin | Mark appointment as completed |

---

## Database Schema

```
patients
├── id              UUID PRIMARY KEY
├── name            VARCHAR(100) NOT NULL
├── email           VARCHAR(150) UNIQUE NOT NULL
├── password_hash   VARCHAR NOT NULL
├── phone           VARCHAR(20)
├── created_at      TIMESTAMP
└── updated_at      TIMESTAMP

doctors
├── id              UUID PRIMARY KEY
├── name            VARCHAR(100) NOT NULL
├── email           VARCHAR(150) UNIQUE NOT NULL
├── specialization  VARCHAR(100) NOT NULL
├── phone           VARCHAR(20)
├── bio             TEXT
├── created_at      TIMESTAMP
└── updated_at      TIMESTAMP

slots
├── id              UUID PRIMARY KEY
├── doctor_id       UUID REFERENCES doctors(id)
├── start_time      TIMESTAMP NOT NULL
├── end_time        TIMESTAMP NOT NULL
├── is_available    BOOLEAN DEFAULT TRUE
├── created_at      TIMESTAMP
└── updated_at      TIMESTAMP

appointments
├── id              UUID PRIMARY KEY
├── patient_id      UUID REFERENCES patients(id)
├── doctor_id       UUID REFERENCES doctors(id)
├── slot_id         UUID REFERENCES slots(id)
├── status          ENUM('pending','confirmed','completed','cancelled')
├── notes           TEXT
├── created_at      TIMESTAMP
└── updated_at      TIMESTAMP

refresh_tokens
├── id              UUID PRIMARY KEY
├── patient_id      UUID REFERENCES patients(id)
├── token           TEXT NOT NULL
├── expires_at      TIMESTAMP NOT NULL
└── created_at      TIMESTAMP
```

---

## Testing

### Backend Tests

```bash
cd backend

# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage report
npm run test:coverage
```

### Frontend Tests

```bash
cd frontend

# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage report
npm run test:coverage
```

---

## Project Structure

```
CodemieProject/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js          # Sequelize instance & connection
│   │   │   └── app.js               # Express app setup
│   │   ├── middleware/
│   │   │   ├── auth.js              # JWT verification middleware
│   │   │   ├── isAdmin.js           # Admin role guard
│   │   │   ├── validate.js          # Joi request validation
│   │   │   └── errorHandler.js      # Global error handler
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   │   ├── auth.routes.js
│   │   │   │   ├── auth.controller.js
│   │   │   │   └── auth.service.js
│   │   │   ├── patients/
│   │   │   │   ├── patient.routes.js
│   │   │   │   ├── patient.controller.js
│   │   │   │   ├── patient.service.js
│   │   │   │   └── patient.model.js
│   │   │   ├── doctors/
│   │   │   │   ├── doctor.routes.js
│   │   │   │   ├── doctor.controller.js
│   │   │   │   ├── doctor.service.js
│   │   │   │   └── doctor.model.js
│   │   │   ├── slots/
│   │   │   │   ├── slot.routes.js
│   │   │   │   ├── slot.controller.js
│   │   │   │   ├── slot.service.js
│   │   │   │   └── slot.model.js
│   │   │   └── appointments/
│   │   │       ├── appointment.routes.js
│   │   │       ├── appointment.controller.js
│   │   │       ├── appointment.service.js
│   │   │       └── appointment.model.js
│   │   ├── notifications/
│   │   │   ├── email.service.js     # Nodemailer email sender
│   │   │   ├── sms.service.js       # Twilio SMS sender
│   │   │   └── templates/           # Email HTML templates
│   │   ├── scheduler/
│   │   │   └── reminder.cron.js     # node-cron reminder jobs
│   │   └── utils/
│   │       ├── logger.js            # Winston logger
│   │       └── response.js          # Standard API response builder
│   ├── migrations/                  # Sequelize migration files
│   ├── seeders/                     # Sequelize seeder files
│   ├── tests/
│   │   ├── auth.test.js
│   │   ├── appointments.test.js
│   │   └── doctors.test.js
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   ├── axios.js             # Axios instance with interceptors
│   │   │   ├── auth.api.js          # Auth API calls
│   │   │   ├── doctors.api.js       # Doctors & slots API calls
│   │   │   └── appointments.api.js  # Appointments API calls
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   ├── DoctorCard.jsx
│   │   │   ├── SlotPicker.jsx
│   │   │   ├── AppointmentCard.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx      # JWT auth context + provider
│   │   ├── hooks/
│   │   │   ├── useDoctors.js
│   │   │   ├── useSlots.js
│   │   │   └── useAppointments.js
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── RegisterPage.jsx
│   │   │   ├── DoctorsPage.jsx
│   │   │   ├── BookingPage.jsx
│   │   │   ├── AppointmentsPage.jsx
│   │   │   └── ProfilePage.jsx
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
│
├── docker-compose.yml
├── .github/
│   └── workflows/
│       └── ci.yml
└── README.md
```

---

## License

MIT
