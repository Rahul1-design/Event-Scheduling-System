# Event Scheduling System

BCA 6th-semester project: venue booking, conflict-free event scheduling, priority-based seat booking, and signed e-tickets.

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS
- **Backend:** Express, TypeScript, REST API
- **Database:** PostgreSQL with Prisma migrations
- **Roles:** Venue Manager, Event Organizer, Attendee

## How it works

1. A **venue manager** adds venues and publishes the time windows when each can be booked.
2. An **event organizer** creates an event, then either picks a venue and time (checked for capacity, availability and clashes) or lets the scheduler find a conflict-free slot for one or several events at once. The venue manager approves or rejects the request.
3. An **attendee** requests seats on a scheduled event. Requests are confirmed in priority order (VIP first, then earliest). Once confirmed, the attendee pays (simulated) and receives one signed e-ticket per seat.
4. At the door, the venue manager or organizer verifies a ticket code; each ticket can be checked in once.

See [docs/ALGORITHMS.md](docs/ALGORITHMS.md) for the three algorithms (interval scheduling, priority queue, backtracking CSP).

## Prerequisites

- Node.js 22
- PostgreSQL 18, with the Windows service running

Start the database service from an Administrator PowerShell if it is stopped:

```powershell
Start-Service postgresql-x64-18
```

Create the database once, using the `psql` installed with PostgreSQL:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE DATABASE event_scheduling;"
```

## Backend

```powershell
cd backend
copy .env.example .env
```

Set `DATABASE_URL`, `JWT_ACCESS_SECRET`, `TICKET_SIGNING_SECRET` (use a different long random value for each) and `SEED_PASSWORD` in `backend/.env`.

```powershell
npm install
npx prisma migrate dev
npm run db:seed
npm run dev
npm test
```

The API listens on `http://localhost:4000`. `migrate dev` applies both migrations, including a PostgreSQL exclusion constraint that makes double-booking a venue impossible.

Seeded demo accounts (password is the value of `SEED_PASSWORD`):

| Role | Email |
| --- | --- |
| Venue manager | `manager@events.local` |
| Event organizer | `organizer@events.local` |
| Attendee | `attendee@events.local` |

The seed also creates three venues with availability for the next 7 days. Organizers and attendees can also register through the app; venue managers are not self-registered.

## Frontend

```powershell
cd frontend
copy .env.example .env.local
npm install
npm run dev
```

The app listens on `http://localhost:3000`.

## API overview

All routes are under `/api/v1` and (except auth) need a bearer token.

| Area | Routes |
| --- | --- |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me` |
| Users | `PATCH /users/me`, `POST /users/me/password`, `GET /users`, `PATCH /users/:id/status` (manager) |
| Venues | `GET/POST /venues`, `GET/PATCH/DELETE /venues/:id`, `GET /venues/:id/schedule`, `GET/POST /venues/:id/availability`, `DELETE /venues/:id/availability/:availabilityId` |
| Events | `GET/POST /events`, `GET/PATCH /events/:id`, `POST /events/:id/schedule`, `POST /events/auto-schedule`, `POST /events/:id/approve`, `/reject`, `/cancel` |
| Bookings | `POST/GET /bookings`, `POST /bookings/:id/pay`, `/cancel`, `/refund`, `GET /events/:id/bookings`, `POST /events/:id/bookings/process` |
| Tickets | `GET /tickets`, `POST /tickets/verify` |
| Dashboard | `GET /dashboard` (content depends on role) |

Errors always look like `{ "error": { "code", "message", "details?" } }`.

## Auth model

- Access token: JSON Web Token returned in the response body. The frontend keeps it in memory.
- Refresh token: random value in an httpOnly cookie named `refreshToken`, stored in the database as a SHA-256 hash.
- Refresh rotates the cookie. Reuse of a revoked token revokes the user's remaining refresh tokens.
- Passwords are hashed with bcrypt.
