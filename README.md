# RecruitIO Enterprise ATS

Full-stack Applicant Tracking System built with React, Node.js/Express, and PostgreSQL.

---

## Folder Structure

```
recruitio/
├── backend/
│   ├── src/
│   │   ├── middleware/
│   │   │   └── auth.js          # JWT middleware
│   │   ├── routes/
│   │   │   ├── auth.js          # Login / logout / me
│   │   │   ├── jobs.js          # Job CRUD
│   │   │   ├── candidates.js    # Candidate CRUD
│   │   │   ├── interviews.js    # Interview CRUD
│   │   │   └── misc.js          # Offers, users, settings, comms, logs, docs
│   │   ├── db.js                # pg Pool
│   │   └── server.js            # Express entry point
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api.js               # API client (drop-in db replacement)
│   │   ├── App.jsx              # Main React application
│   │   └── main.jsx             # ReactDOM entry
│   ├── .env.example
│   ├── Dockerfile
│   ├── index.html
│   ├── nginx.conf
│   ├── package.json
│   └── vite.config.js
├── postgres/
│   ├── schema.sql               # Tables, indexes
│   └── seed.sql                 # Demo users, jobs, candidates
├── docker-compose.yml
└── README.md
```

---

## Quick Start (Docker — recommended)

### Prerequisites

- Docker Desktop ≥ 4.x
- Docker Compose v2

### 1. Clone / copy project files

```bash
# If using git
git clone <your-repo> recruitio && cd recruitio

# Or just copy the folder structure from here
```

### 2. Start everything

```bash
docker compose up --build
```

This will:

1. Start PostgreSQL and auto-run `schema.sql` + `seed.sql`
2. Build and start the Express API (waits for DB)
3. Build the React app with Nginx and serve it

### 3. Open the app

```
http://localhost:5173
```

### 4. Demo accounts

| Role           | Email                  | Password |
| -------------- | ---------------------- | -------- |
| Admin          | admin@recruit.io       | admin123 |
| Recruiter      | recruiter@recruit.io   | pass123  |
| Hiring Manager | manager@recruit.io     | pass123  |
| Interviewer    | interviewer@recruit.io | pass123  |
| Candidate      | candidate@recruit.io   | pass123  |

---

## Local Development (without Docker)

### Prerequisites

- Node.js ≥ 20
- PostgreSQL ≥ 14 running locally

### 1. Database setup

```bash
# Create DB and user
psql -U postgres -c "CREATE USER recruitio WITH PASSWORD 'recruitio_pass';"
psql -U postgres -c "CREATE DATABASE recruitio OWNER recruitio;"

# Run schema + seed
psql -U recruitio -d recruitio -f postgres/schema.sql
psql -U recruitio -d recruitio -f postgres/seed.sql
```

### 2. Backend

```bash
cd backend
cp .env.example .env
# Edit .env — set DATABASE_URL if needed
npm install
npm run dev     # starts on port 4000 with nodemon
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev     # starts on port 5173
```

### 4. Open

```
http://localhost:5173
```

---

## Environment Variables

### Backend (`backend/.env`)

| Variable                   | Default                                           | Description                                                          |
| -------------------------- | ------------------------------------------------- | -------------------------------------------------------------------- |
| PORT                       | 4000                                              | API server port                                                      |
| DATABASE_URL               | postgresql://recruitio:recruitio_pass@db:5432/... | PostgreSQL connection                                                |
| DB_SSL                     | false                                             | Enable TLS for PostgreSQL                                            |
| DB_SSL_REJECT_UNAUTHORIZED | false                                             | Validate DB cert chain (set `true` in production with trusted certs) |
| JWT_SECRET                 | (required)                                        | Secret for JWT signing                                               |
| JWT_EXPIRES_IN             | 8h                                                | Token expiry                                                         |
| FRONTEND_URL               | http://localhost:5173                             | CORS allowed origin                                                  |

### Frontend (`frontend/.env`)

| Variable     | Default                   | Description     |
| ------------ | ------------------------- | --------------- |
| VITE_API_URL | http://localhost:4000/api | Backend API URL |

---

## API Endpoints

```
POST   /api/auth/login          Login → { token, user }
GET    /api/auth/me             Current user
POST   /api/auth/logout         Logout

GET    /api/jobs                List jobs
POST   /api/jobs                Create / update job
DELETE /api/jobs/:id            Delete job

GET    /api/candidates          List candidates
POST   /api/candidates          Create / update candidate
DELETE /api/candidates/:id      Delete candidate

GET    /api/interviews          List interviews
POST   /api/interviews          Create / update interview
DELETE /api/interviews/:id      Delete interview

GET    /api/offers              List offers
POST   /api/offers              Create / update offer
DELETE /api/offers/:id          Delete offer

GET    /api/users               List users
POST   /api/users               Create / update user
DELETE /api/users/:id           Delete user

GET    /api/settings            Get settings
POST   /api/settings            Save settings

GET    /api/comms               Communications log
POST   /api/comms               Add comm entry

GET    /api/logs                Audit log
POST   /api/logs                Add log entry

GET    /api/documents           List documents
POST   /api/documents           Create / update document
DELETE /api/documents/:id       Delete document

GET    /api/stats               Record counts
GET    /api/seed/status         Whether DB has data
GET    /health                  Health check
```

---

## Production Checklist

- [ ] Change `JWT_SECRET` to a long random string (≥ 64 chars)
- [ ] Change `POSTGRES_PASSWORD` in `docker-compose.yml`
- [ ] Set `FRONTEND_URL` to your actual domain
- [ ] Set `VITE_API_URL` to your actual API domain
- [ ] If your DB requires TLS, set `DB_SSL=true` and `DB_SSL_REJECT_UNAUTHORIZED=true` in `backend/.env`
- [ ] Add a reverse proxy (Nginx/Traefik) with TLS in front
- [ ] Hash existing plain-text demo passwords via bcrypt before going live

---

## Stopping / Resetting

```bash
# Stop
docker compose down

# Stop and wipe DB data
docker compose down -v

# Rebuild after code changes
docker compose up --build
```
