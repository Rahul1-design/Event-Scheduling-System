# Event Scheduling System

BCA 6th-semester project: venue booking, conflict-free event scheduling, priority-based seat booking, and signed e-tickets.

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS
- **Backend:** Express, TypeScript, REST API
- **Database:** PostgreSQL with Prisma migrations
- **Roles:** Administrator, Venue Manager, Event Organizer, Attendee

## How it works

1. A **venue manager** adds venues and publishes the time windows when each can be booked.
2. An **event organizer** creates an event, then either picks a venue and time (checked for capacity, availability and clashes) or lets the scheduler find a conflict-free slot for one or several events at once. The venue manager approves or rejects the request.
3. An **attendee** requests seats on a scheduled event. Requests are confirmed in priority order (VIP first, then earliest). Once confirmed, the attendee pays and receives one signed e-ticket per seat. Payment is simulated for now, but modelled through a provider seam so eSewa/real gateways can replace it without changing bookings.
4. At the door, the venue manager or organizer verifies a ticket code; each ticket can be checked in once.
5. After an event's end time passes, the **organizer** confirms whether it was held. The event becomes **Completed** or **Did not happen**; the latter refunds paid bookings and voids remaining tickets. Until confirmed it shows as **Awaiting outcome** rather than staying "Scheduled".
6. An **administrator** manages accounts: activate or deactivate users. Every account change is written to an audit log. Admins have no business-role powers over events, venues or bookings.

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

The API listens on `http://localhost:4000`. `migrate dev` applies all migrations, including a PostgreSQL exclusion constraint that makes double-booking a venue impossible.

Seeded demo accounts (password is the value of `SEED_PASSWORD`):

| Role | Email |
| --- | --- |
| Administrator | `admin@events.local` |
| Venue manager | `manager@events.local` |
| Event organizer | `organizer@events.local` |
| Attendee | `attendee@events.local` |

The seed also creates three venues with availability for the next 7 days. Organizers and attendees can also register through the app; administrators and venue managers are not self-registered.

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
| Users | `PATCH /users/me`, `POST /users/me/password`, `GET /users`, `GET /users/audit`, `PATCH /users/:id/status` (admin) |
| Venues | `GET/POST /venues`, `GET/PATCH/DELETE /venues/:id`, `GET /venues/:id/schedule`, `GET/POST /venues/:id/availability`, `DELETE /venues/:id/availability/:availabilityId` |
| Events | `GET/POST /events`, `GET/PATCH /events/:id`, `POST /events/:id/schedule`, `POST /events/auto-schedule`, `POST /events/:id/approve`, `/reject`, `/cancel`, `/complete` |
| Bookings | `POST/GET /bookings`, `POST /bookings/:id/pay`, `/cancel`, `/refund`, `GET /events/:id/bookings`, `POST /events/:id/bookings/process` |
| Tickets | `GET /tickets`, `POST /tickets/verify` |
| Dashboard | `GET /dashboard` (content depends on role) |

Errors always look like `{ "error": { "code", "message", "details?" } }`.

## Auth model

- Access token: JSON Web Token returned in the response body. The frontend keeps it in memory.
- Refresh token: random value in an httpOnly cookie named `refreshToken`, stored in the database as a SHA-256 hash.
- Refresh rotates the cookie. Reuse of a revoked token revokes the user's remaining refresh tokens.
- Passwords are hashed with bcrypt.

## Roles and access

Permissions live in one place: `backend/src/policy/`. Routes declare a capability
(`event:create`, `booking:refund`, `user:manage`, ...) through the
`requirePermission` middleware, and services re-check ownership with `assertCan`.
Changing who can do what is a change to the policy catalogue, not a hunt through
route files.

Each capability has a single business owner, with the administrator kept narrow:

- **Administrator** — activate/deactivate accounts and read the audit log. No
  rights over events, venues or bookings.
- **Venue manager** — owns their venues, availability, approvals, ticket
  check-in, and may view/process booking queues for events at those venues.
  They never move money: no refunds, no cancelling or finalizing events.
- **Event organizer** — creates, edits, schedules, cancels and finalizes their
  own events, and handles bookings and refunds for their events. The organizer
  is the **payee** (merchant of record) for ticket revenue.
- **Attendee** — books seats, pays, and holds tickets.

## Payments

Money belongs to the event organizer; the venue is a resource, not the seller.

- `Payment` records `payeeId` (the organizer), `provider`, `currency`,
  `idempotencyKey` and an audit `rawPayload`.
- Refunds are their own auditable `Refund` rows (full amount for now) linked to
  a payment and the user who initiated them. Only the organizer can refund.
- `provider` is `SIMULATED` today. eSewa/Khalti/ConnectIPS adapters can replace
  the simulated charge without changing bookings, because the schema already
  carries the seam (provider, provider reference, idempotency, raw payload).

## Event lifecycle

Workflow statuses are persisted: `DRAFT`, `PENDING_APPROVAL`, `SCHEDULED`,
`REJECTED`, `CANCELLED`, `COMPLETED`, `NOT_HELD`. The user-facing phase is
derived from those plus the clock (`backend/src/domain/eventLifecycle.ts`):

| Condition | Phase shown |
| --- | --- |
| Scheduled, before start | Upcoming |
| Scheduled, between start and end | Happening now |
| Scheduled, after end (not confirmed) | Awaiting outcome |
| Finalized as held | Completed |
| Finalized as not held | Did not happen |

After the end time, the organizer calls `POST /events/:id/complete` with
`COMPLETED` or `NOT_HELD`. A `NOT_HELD` outcome refunds paid bookings (one
`Refund` row each) and cancels seats; both outcomes void tickets that were never
scanned. This is why a past event never lingers as "Scheduled".
