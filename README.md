# appointment-booking

A full-stack project and task management application built with Node.js (Express) backend and React (Vite) frontend.

## Tech Stack

### Backend
- **Runtime:** Node.js 18+
- **Framework:** Express.js
- **Database:** SQLite (via better-sqlite3) — zero-config, file-based
- **Auth:** JWT (access + refresh tokens) with bcrypt password hashing
- **Validation:** Joi
- **Logging:** Winston

### Frontend
- **Framework:** React 18 + Vite
- **Routing:** React Router v6
- **State/Data:** React Query (TanStack Query)
- **UI:** Tailwind CSS
- **HTTP Client:** Axios

### DevOps
- **Containerization:** Docker + Docker Compose
- **CI/CD:** GitHub Actions
- **Testing:** Jest (backend), Vitest + React Testing Library (frontend)

## Getting Started

### Prerequisites
- Node.js 18+
- npm 9+
- Docker & Docker Compose (optional)

### Local Development

```bash
# Clone the repo
git clone https://github.com/vignesh08ai/CodemieProject.git
cd CodemieProject

# Backend
cd backend
cp .env.example .env
npm install
npm run migrate
npm run dev

# Frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev
```

### Docker

```bash
docker-compose up --build
```

The app will be available at:
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:3001
- **API Docs:** http://localhost:3001/health

## Project Structure

```
CodemieProject/
├── backend/
│   ├── src/
│   │   ├── config/          # App & DB configuration
│   │   ├── middleware/       # Auth, validation, error handling
│   │   ├── modules/
│   │   │   ├── auth/         # Login, register, refresh, logout
│   │   │   ├── users/        # User CRUD, profile
│   │   │   ├── projects/     # Project management
│   │   │   └── tasks/        # Task management
│   │   ├── utils/            # Helpers, logger, response builder
│   │   └── app.js
│   ├── migrations/           # SQL migration files
│   ├── tests/
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/              # Axios client + API hooks
│   │   ├── components/       # Reusable UI components
│   │   ├── context/          # Auth context
│   │   ├── hooks/            # Custom React hooks
│   │   ├── pages/            # Route-level page components
│   │   └── main.jsx
│   └── package.json
├── docker-compose.yml
├── .github/workflows/
└── README.md
```

## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register new user |
| POST | /api/auth/login | Login |
| POST | /api/auth/refresh | Refresh access token |
| POST | /api/auth/logout | Logout |
| GET | /api/users/me | Get current user profile |
| PATCH | /api/users/me | Update profile |
| GET | /api/projects | List projects |
| POST | /api/projects | Create project |
| GET | /api/projects/:id | Get project |
| PATCH | /api/projects/:id | Update project |
| DELETE | /api/projects/:id | Delete project |
| GET | /api/projects/:id/tasks | List tasks |
| POST | /api/projects/:id/tasks | Create task |
| PATCH | /api/tasks/:id | Update task |
| DELETE | /api/tasks/:id | Delete task |

## License

MIT
