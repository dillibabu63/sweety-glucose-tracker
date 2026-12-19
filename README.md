# Sweety — Blood Glucose Tracker

A clean full-stack web application where a diabetes patient can log up to **4 blood glucose readings per day** and view **Daily**, **Month-to-date**, and **Previous Month** reports with interactive trends.

Built with **Node.js + Express**, **PostgreSQL**, and **React (Vite + Tailwind CSS)**.

---

## Features

### Core (Required)
- **Authentication:** Sign up (name, email, password) and log in. Passwords are hashed with `bcrypt`. JWT auth ensures users only see and manage their own readings.
- **Readings CRUD:** Add, view, edit, and delete readings with a date, time slot (`Morning (fasting)`, `After breakfast`, `After lunch`, `After dinner`), and value (`mg/dl`).
- **Validation (Frontend + Backend + PostgreSQL constraints):**
  - Required value: `"Please enter a glucose value."`
  - Whole number 40–600: `"Value must be between 40 and 600 mg/dl."`
  - One reading per slot per day: `"You already have an After lunch reading for this date."`
  - Max 4 readings per day: `"You can add only 4 readings per day."`
  - No future dates: `"Date cannot be in the future."`
- **Reports:** Highest, lowest, average (rounded to 1 decimal), and total reading count for:
  - **Daily** (selected date, including the full list of readings by slot)
  - **Month-to-date** (1st of selected date's month through the selected date)
  - **Previous month** (entire previous calendar month, handling year rollovers and leap years)
  - Friendly empty states when a period has no readings.

### Bonus Features Included
- **Pagination:** `GET /api/readings?page=1&limit=20` with optional `from`, `to`, `date`, and `slot` filters.
- **Charts:** Interactive daily-average line chart built with **Recharts**, with a toggle between Month-to-date and Previous Month.
- **Docker:** `docker-compose.yml` running PostgreSQL, Redis, the Express API, the BullMQ reminder worker, and the React app (served by Nginx).
- **Frontend Tests:** **React Testing Library** tests covering reading form validation, duplicate slot checks, and edit flows.
- **Redis Caching:** Caches `/api/reports` (and doctor patient reports) in Redis with `X-Cache: HIT|MISS` headers and invalidates automatically on reading create/update/delete. Gracefully degrades to a no-op when `REDIS_URL` is omitted.
- **BullMQ Background Job:** Scheduled daily reminder worker (`server/src/jobs/worker.js`) that logs patients with fewer than 4 readings on the current day.
- **Doctor Role:** Doctor accounts can assign patients by email and view their Daily, Month-to-date, and Monthly reports (read-only) through the Doctor Portal (`/doctor`).
- **Backend Tests:** **Vitest + Supertest** tests covering validation, date range math, auth, user isolation, pagination, reports, Redis cache invalidation, BullMQ reminder logic, and doctor RBAC.

---

## Project Structure

```text
├── server/
│   ├── src/
│   │   ├── config/env.js
│   │   ├── db/
│   │   │   ├── pool.js          # pg Pool (returns DATE as 'YYYY-MM-DD')
│   │   │   ├── schema.sql       # Tables, CHECK constraints, UNIQUE slot index
│   │   │   ├── migrate.js       # Runs schema.sql
│   │   │   └── seed.js          # Idempotent demo user + sample readings
│   │   ├── middleware/          # JWT auth & centralized error handling
│   │   ├── routes/              # auth, readings, reports
│   │   ├── utils/               # timezone-safe date math & report stats
│   │   ├── validators/          # Zod auth schemas & reading validation
│   │   ├── app.js               # Express app factory (injectable DB for tests)
│   │   └── index.js
│   └── tests/                   # Unit & API tests (Vitest + Supertest)
├── client/
│   └── src/
│       ├── api/client.js        # Fetch wrapper with Bearer token
│       ├── context/AuthContext.jsx
│       ├── components/          # Layout, Modal, ReadingForm, ReportCard, GlucoseChart
│       └── pages/               # Login, Register, Dashboard, Reading History
├── docker-compose.yml
└── .env.example
```

---

## Getting Started

### 1. Configure Environment Variables

Copy `.env.example` to `.env` in the project root and update values as needed:

```bash
cp .env.example .env
```

> On Windows PowerShell: `Copy-Item .env.example .env`

Make sure `DATABASE_URL` points to your PostgreSQL instance and replace `JWT_SECRET` with a long random string.

### 2. Install Dependencies

```bash
npm run install:all
```

Or individually:

```bash
cd server && npm install
cd ../client && npm install
```

### 3. Set Up the Database & Seed Demo Data

With PostgreSQL running and `DATABASE_URL` configured:

```bash
npm run migrate
npm run seed
```

**Demo accounts created by `seed.js`:**
- **Patient:** `demo@sweety.app` / `Password123!`
- **Doctor:** `doctor@sweety.app` / `Password123!` (already assigned to the demo patient)

The seed script is idempotent and inserts realistic readings across the **entire previous month** and **current month up to today**, leaving 2 open slots on today so you can test adding readings immediately.

### 4. Run the App

In two separate terminals:

```bash
# Terminal 1 — API server (http://localhost:5000)
npm run dev:server

# Terminal 2 — React client (http://localhost:5173)
npm run dev:client
```

### Option B: Run Everything with Docker

```bash
docker compose up --build
```

Then seed the demo account:

```bash
docker compose exec server node src/db/seed.js
```

Open `http://localhost:5173`.

---

## Running Tests

Run both backend and frontend test suites:

```bash
npm test
```

Or separately:

```bash
npm run test:server   # Vitest + Supertest (validation, date math, API & auth isolation)
npm run test:client   # Vitest + React Testing Library (ReadingForm validation & submit)
```

---

## API Overview

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/health` | No | Health check |
| `POST` | `/api/auth/register` | No | Register a new account |
| `POST` | `/api/auth/login` | No | Log in and receive JWT |
| `GET` | `/api/auth/me` | Yes | Current user profile |
| `GET` | `/api/readings?page=1&limit=20&from=&to=&slot=` | Yes | List user's readings with pagination & filters |
| `POST` | `/api/readings` | Yes | Create a reading |
| `PUT` | `/api/readings/:id` | Yes | Update a reading |
| `DELETE` | `/api/readings/:id` | Yes | Delete a reading |
| `GET` | `/api/reports?date=YYYY-MM-DD` | Yes | Daily, month-to-date, monthly stats + chart series (Redis-cached) |
| `GET` | `/api/doctor/patients` | Doctor | List patients assigned to the doctor |
| `POST` | `/api/doctor/patients` | Doctor | Assign a patient by email |
| `GET` | `/api/doctor/patients/:patientId/reports?date=YYYY-MM-DD` | Doctor | Read-only patient reports (assigned patients only) |

### Running the BullMQ Reminder Worker (Optional)

With Redis and PostgreSQL running and `REDIS_URL` set in `.env`:

```bash
npm run worker --prefix server
# Run an immediate one-off reminder sweep as well:
node server/src/jobs/worker.js --run-now
```

---

## Notes

### Assumptions & Design Decisions
1. **PostgreSQL over MongoDB:** Although the assignment header mentions "MERN + PostgreSQL", the requirements explicitly ask for Node.js + Express + PostgreSQL + React, so no MongoDB is used.
2. **Date handling without timezone bugs:** Readings use PostgreSQL's `DATE` column (not `TIMESTAMPTZ`), and `pg` is configured to return `DATE` columns as raw `'YYYY-MM-DD'` strings. Future-date checks compare `'YYYY-MM-DD'` strings against `APP_TIMEZONE` (defaulting to `Asia/Kolkata` in `.env.example` or the server's local timezone).
3. **Database-level integrity:** In addition to frontend and Express validation, PostgreSQL enforces `CHECK (value >= 40 AND value <= 600)`, `CHECK (slot IN (...))`, and `UNIQUE (user_id, reading_date, slot)`.
4. **Max 4 readings vs. unique slot:** Because there are exactly 4 fixed slots and 1 reading per slot per day, both rules align. The API explicitly checks both and returns clear `409 Conflict` messages.
5. **Testability without a live DB:** `createApp({ query })` accepts an injectable query function, allowing the `supertest` API suite to run fast in CI or on machines without PostgreSQL using a faithful in-memory double while still exercising real `bcrypt` hashing and JWT verification.
6. **Auth token storage:** The JWT is stored in `localStorage` for simplicity in a fresher assignment. For production, I'd switch to `HttpOnly; Secure; SameSite=Lax` cookies with CSRF protection.

### What I'd Improve With More Time
- Add a real PostgreSQL integration test job in GitHub Actions (using a Postgres service container) to test `schema.sql`, `migrate.js`, and `seed.js` end-to-end.
- Switch JWT storage to `HttpOnly` cookies with refresh tokens and rate limiting on `/api/auth/*`.
- Add CSV/PDF export for doctor visits and optional target glucose range preferences per user.
- Add Redis caching for `/api/reports` with invalidation on reading mutations, and a BullMQ daily reminder job for patients with fewer than 4 readings.
