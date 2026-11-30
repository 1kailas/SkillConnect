# SkillConnect Kerala

A production-ready platform connecting verified skilled workers with employers across Kerala's Tier 2 and Tier 3 cities.

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.13-green?style=flat-square&logo=node.js)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18-blue?style=flat-square&logo=react)](https://react.dev)
[![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-blue?style=flat-square&logo=sqlite)](https://nodejs.org/api/sqlite.html)
[![License](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)

**Version 2.0.0** - see [CHANGELOG.md](CHANGELOG.md) for release notes and [COMMANDS.md](COMMANDS.md) for every command you need.

## Overview

SkillConnect Kerala connects skilled workers (electricians, plumbers, carpenters, painters, masons, welders, AC technicians and more) with employers. Workers build verified profiles, upload certificates, showcase portfolios and apply to jobs. Employers post jobs, search workers, review applicants and communicate in real time. Admins moderate users, certificates, reviews, contact inquiries and platform settings.

Key capabilities:

- Worker and employer accounts with JWT authentication and role-based access
- Job posting, search, application lifecycle, direct/application hiring and consent-based live worker tracking
- Certificate upload and admin verification with private evidence files
- Portfolio management with image uploads
- Reviews and ratings after completed hirings: rating breakdown and category averages, filters and sorting, helpful votes, public replies, edit/delete, reporting with admin moderation
- Real-time chat (REST + Socket.IO) with an AI assistant
- AI-assisted job matching, worker matching, skill-gap analysis, salary estimation and text enhancement (Groq with local fallback)
- Admin dashboard: users, certificates, hirings, reviews, inquiries and platform settings
- Health checks, rate limiting, structured errors and graceful shutdown

## Tech Stack

| Layer | Technologies |
|-------|--------------|
| Frontend | React 18, Vite 7, Tailwind CSS, Framer Motion, Zustand, React Router 7, Socket.IO client |
| Backend | Node.js 22.13+, Express 4, `node:sqlite` (`DatabaseSync`), Socket.IO, JWT, bcrypt, Helmet, Multer, Nodemailer |
| AI | Groq SDK (optional) with deterministic local fallbacks |
| Database | SQLite file (no external database server required) |
| Operations | `start.sh`, `stop.sh`, GitHub Actions |

`node:sqlite` is built into Node.js. Node.js **22.13.0 or newer** is required.

## Project Structure

```
SkillConnect/
├── backend/
│   ├── controllers/         # Request handlers
│   ├── database/            # SQLite connection and document wrapper
│   ├── middleware/          # Auth, validation, sanitization, uploads, errors
│   ├── models/              # Model wrappers over the SQLite document store
│   ├── routes/              # Express route definitions
│   ├── scripts/             # CI runner, admin creation, backup and seed guard
│   ├── services/            # AI, mail, certificate and settings services
│   ├── utils/               # Sanitization and helper functions
│   ├── seed.js              # Demo data seeder
│   └── server.js            # HTTP + Socket.IO entry point
├── frontend/
│   └── src/
│       ├── components/      # Shared UI and AI components
│       ├── layouts/         # Public and dashboard layouts
│       ├── pages/           # Route pages
│       ├── services/        # API service wrappers
│       ├── store/           # Zustand stores
│       └── lib/             # API, socket and utility clients
├── start.sh                 # Production-style or dev startup
├── stop.sh                  # Graceful shutdown helper
└── .github/workflows/ci.yml
```

## Prerequisites

- Node.js **22.13+** (`node -v`; `.nvmrc` is provided for `nvm use`)
- npm
- Optional: Groq API key for live AI responses
- Optional: SMTP credentials for password-reset email delivery

## Run the app

### Production-style local run

```bash
./start.sh
```

This command:

- checks the Node.js version
- installs missing backend/frontend dependencies
- creates `backend/.env` from the example only when it does not already exist, generating a random `JWT_SECRET`
- builds the frontend when needed
- starts the production backend on port **5000**
- serves the built frontend with Vite preview on port **4173**
- proxies `/api`, `/uploads` and `/socket.io` from port 4173 to the backend
- writes logs to `logs/backend.log` and `logs/frontend.log`
- writes process IDs to `.run/backend.pid` and `.run/frontend.pid`

Open:

```text
http://localhost:4173
```

API health through the same origin:

```bash
curl http://localhost:4173/api/health
```

Force a frontend rebuild:

```bash
./start.sh --rebuild
```

Stop the app:

```bash
./stop.sh
```

`stop.sh` is idempotent and attempts a graceful shutdown before forcing termination.

### Development mode

```bash
./start.sh dev
```

Development mode starts the backend with nodemon on port **5000** and the Vite dev server on port **5173**.

## First run: admin and demo data

Create the first production administrator:

```bash
cd backend
npm run create-admin -- --email admin@example.com --name "Platform Admin"
```

The script prompts for a hidden password when `ADMIN_PASSWORD` is not set. Passwords must be at least 10 characters and include uppercase, lowercase and digit characters. Existing email addresses are refused.

For demo data only:

```bash
cd backend
NODE_ENV=development node seed.js
```

The seed **clears** users, jobs, hirings, reviews, notifications and chats. Never run it against live data. Demo credentials after seeding:

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@skillconnect-test.com | Admin@1234 |
| Employer | 00kailas000@gmail.com | password |
| Worker | kailas62827@gmail.com | password |
| Test User | test@example.com | password123 |

Change or remove demo accounts before going live.

## Environment Variables

Backend configuration lives in `backend/.env`. Real environment variables take precedence over values in that file.

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | No | `development` | `production` enables strict secret checks and hides internal errors |
| `PORT` | No | `5000` | Backend HTTP port |
| `HOST` | No | `0.0.0.0` | Backend bind address |
| `SQLITE_DB_PATH` | No | `./database.sqlite` | SQLite file path (directory must be writable) |
| `JWT_SECRET` | Yes in production | - | At least 32 characters; the server refuses to start otherwise |
| `JWT_EXPIRE` | No | `30d` | JWT lifetime |
| `FRONTEND_URL` | Yes in production | `http://localhost:5173` | Comma-separated list of allowed browser origins; `start.sh` also allows the local frontend port for the current run |
| `TRUST_PROXY` | Behind a proxy | - | Set to `1` when running behind a reverse proxy or load balancer |
| `GROQ_API_KEY` | No | - | Enables live Groq AI responses; local fallbacks are used when empty |
| `GROQ_MODEL` | No | `openai/gpt-oss-20b` | Groq model name |
| `SMTP_HOST` | No | - | SMTP host for password-reset emails |
| `SMTP_PORT` | No | `587` | SMTP port |
| `SMTP_SECURE` | No | `false` | `true` for implicit TLS (usually port 465) |
| `SMTP_USER` / `SMTP_PASS` | No | - | SMTP credentials |
| `EMAIL_FROM` | No | `SkillConnect Kerala <no-reply@skillconnect.local>` | Sender address |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | General rate-limit window (ms) |
| `RATE_LIMIT_MAX_REQUESTS` | No | `300` | General requests per window |
| `RATE_LIMIT_AUTH_MAX` | No | `20` | Auth requests per window |
| `RATE_LIMIT_AI_MAX` | No | `60` | AI requests per window |
| `RATE_LIMIT_CONTACT_MAX` | No | `10` | Contact form submissions per window |
| `RATE_LIMIT_LOCATION_MAX` | No | `40` | Worker location updates per minute |
| `RATE_LIMIT_VERIFY_MAX` | No | `30` | Public certificate-verification lookups per 15 minutes |
| `BACKUP_DIR` | No | `./backups` | SQLite backup output directory, relative to the backend working directory |
| `BACKUP_KEEP` | No | `14` | Number of SQLite backup files to retain |
| `ALLOW_SEED` | No | - | Must be `true` to permit seed/unseed while `NODE_ENV=production` |

The frontend normally needs no environment file. Production builds use same-origin `/api` and `/socket.io`. Set `VITE_API_URL` and `VITE_SOCKET_URL` only for a custom split-origin deployment.

When SMTP is not configured, password-reset links are logged outside production. In production, configure SMTP or users will not receive reset emails.

## Testing and quality checks

```bash
cd backend
npm test          # database/model checks
npm run test:ci   # isolated temp DB, unit tests, server boot and E2E tests
npm run test:e2e  # E2E against an already-running API

cd ../frontend
npm run lint
npm run build
```

CI runs backend tests, frontend lint and frontend build.

## Backups

Create a consistent SQLite backup:

```bash
cd backend
npm run backup
```

The script writes `database-<timestamp>.sqlite` under `BACKUP_DIR` (default `backend/backups` when run from the backend directory) and keeps the newest `BACKUP_KEEP` files, default 14.

Certificate evidence and other uploaded files are not inside the SQLite backup. Back up `backend/uploads` as well; certificate documents live in the private `backend/uploads/_private/certificates` subtree.

Restore procedure: stop the app, copy the selected backup over the database file configured by `SQLITE_DB_PATH`, restore the matching uploads backup, then start the app and verify login/admin counts before reopening traffic. Test this procedure before production use.

## Public server notes

For a public deployment, put a TLS-enabled reverse proxy of your choice (for example Caddy) in front of `http://127.0.0.1:4173` and set `FRONTEND_URL` in `backend/.env` to the public HTTPS origin. HTTPS is required by browsers for live location sharing outside localhost. Keep `JWT_SECRET` private and configure SMTP before relying on password-reset email.

## Production Checklist

- [ ] Node.js 22.13+ installed
- [ ] `NODE_ENV=production` used for the backend process (`./start.sh` does this)
- [ ] `JWT_SECRET` is random, at least 32 characters and stored outside version control
- [ ] `FRONTEND_URL` lists only real origins (no wildcards)
- [ ] SMTP configured and tested (forgot-password flow)
- [ ] Production admin created with `npm run create-admin`; demo users removed or passwords changed
- [ ] SQLite backups (`npm run backup`) and uploads directory backups scheduled and restore-tested
- [ ] HTTPS enabled at the public edge; required for browser geolocation/live location
- [ ] Logs monitored and rotated
- [ ] `npm run test:ci`, `npm run lint` and `npm run build` pass

## Hiring & Live Tracking

SkillConnect supports two hiring paths:

1. **Application hire** — an employer marks a job applicant as hired. The backend creates one active application-sourced hiring idempotently and links it to the job.
2. **Direct hire** — an employer opens **Hire** from the worker directory, map results, or worker profile; fills in the work details and optional job link; and sends a pending hire request. The worker accepts or declines it from **Dashboard → My Hirings**.

Live location is strictly consent-based:

- Only the hired worker can enable sharing, and only while that hiring is active.
- Only the participating employer (or an admin) can read the shared location.
- The worker can stop sharing at any time; sharing also stops automatically when the hiring ends.
- Employers see a live marker, accuracy circle, recent trail, distance to the work site, stale-location warnings and socket/polling status on the tracking page.

## Privacy & Data Model

Public worker and employer responses contain whitelisted profile fields only. Phone/email are included only for the owner, an admin, or users with the relevant application or active/completed hiring relationship. Certificate rejection reasons, evidence file paths, administrative notes and history are never exposed publicly. Reviews are permitted only after a completed hiring.

## Certificate Privacy & Verification

Certificate submission requires a JPEG, PNG or PDF document (maximum 5 MB). The backend validates file signatures, stores evidence in `backend/uploads/_private/certificates`, blocks static access to that directory, and streams files only to the owning worker or an admin through `/api/certificates/:workerId/:certId/file`. At startup an idempotent legacy migration moves older public certificate evidence into private storage and strips leftover public URL fields.

The public registry lookup at `GET /api/certificates/verify/:certId` uses exact certificate IDs only. It exposes holder details solely for currently verified certificates, reports expired certificates without the holder name, and returns the same not-found response for pending, rejected, revoked or nonexistent IDs.

## API Overview

All endpoints are prefixed with `/api`. Protected routes require `Authorization: Bearer <token>`.

| Area | Endpoints |
|------|-----------|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/forgot-password`, `POST /auth/reset-password/:token`, `GET /auth/me`, `PUT /auth/update-profile`, `PUT /auth/update-password` |
| Workers | `GET /workers`, `GET /workers/search`, `GET /workers/:id`, `PUT /workers/profile`, `POST /workers/certificate`, `PUT /workers/certificate/:certId`, `DELETE /workers/certificate/:certId`, `POST /workers/portfolio`, `DELETE /workers/portfolio/:portfolioId` |
| Jobs | `GET /jobs`, `GET /jobs/search`, `GET /jobs/:id`, `POST /jobs`, `PUT /jobs/:id`, `DELETE /jobs/:id`, `POST /jobs/:id/apply`, `GET /jobs/:id/applications`, `PUT /jobs/:id/applications/:applicationId`, `GET /jobs/applications/me` |
| Hirings | `GET /hirings`, `GET /hirings/:id`, `POST /hirings`, `PUT /hirings/:id/respond`, `PUT /hirings/:id/complete`, `PUT /hirings/:id/cancel`, `PUT /hirings/:id/sharing`, `PUT /hirings/:id/location`, `GET /hirings/:id/location` |
| Reviews | `GET /reviews`, `GET /reviews/given`, `GET /reviews/pending`, `GET /reviews/eligibility/:userId`, `GET /reviews/:userId` (includes rating summary), `POST /reviews`, `PUT /reviews/:id`, `DELETE /reviews/:id`, `POST /reviews/:id/helpful`, `PUT/DELETE /reviews/:id/reply`, `POST /reviews/:id/report` |
| Chat | `GET /chat`, `POST /chat`, `GET /chat/:id`, `GET /chat/:id/messages`, `POST /chat/:id/messages`, `POST /chat/ai/message` |
| Notifications | `GET /notifications`, `PUT /notifications/:id/read`, `PUT /notifications/read-all`, `DELETE /notifications/:id` |
| Public | `GET /stats/public` |
| Contact | `POST /contact` (public), `GET /contact`, `PATCH /contact/:id/read`, `DELETE /contact/:id` (admin) |
| Certificates | `GET /certificates/verify/:certId`, `GET /certificates/:workerId/:certId/file` (owner/admin), `POST /certificates/verify` (admin) |
| Admin | `GET /admin/stats`, `GET /admin/users`, `PUT /admin/users/:id/status`, `GET /admin/certificates`, `GET /admin/certificates/pending`, `GET /admin/reviews?flagged=true`, `PUT /admin/reviews/:id/dismiss-reports`, `GET /admin/settings`, `PUT /admin/settings` |
| AI | `GET /ai/health`, `POST /ai/chat`, `POST /ai/salary/estimate`, `POST /ai/recommendations/jobs`, `POST /ai/recommendations/workers`, `POST /ai/skills/gap-analysis`, `POST /ai/skills/recommendations`, `POST /ai/enhance`, `POST /ai/search/enhance`, `POST /ai/interview/questions` |
| Health | `GET /health` |

For admins, `GET /hirings` enters paged oversight mode when any of `page`, `limit`, `status` or `q` is present. `GET /reviews/eligibility/:userId` returns completed hirings between the authenticated user and `:userId` that the authenticated user has not reviewed yet.

Socket.IO events:

- Client connects with `auth: { token }`.
- Client emits `join-room` with a chat ID; the server verifies participation.
- Client may emit `send-message` with `{ roomId, text }` where `roomId` is the chat ID.
- Server emits `receive-message` to the chat room and `message-error` on failure.
- Client emits `join-hiring`/`leave-hiring` with a hiring ID; the server verifies participation.
- Server emits `hiring-sharing` when sharing changes or a hiring ends and `hiring-location` to the hiring room when the worker posts a location.

## Security

- JWT authentication with bcrypt password hashing and production secret enforcement
- Role-based authorization (`worker`, `employer`, `admin`)
- Helmet security headers, including CSP and HSTS in production
- CORS allowlist driven by `FRONTEND_URL`
- Per-route rate limiting for auth, AI, contact, verification, location and general traffic
- Input sanitization against prototype pollution, null bytes, NoSQL-style operators and XSS
- Parameterized SQLite queries through the data layer
- Upload restrictions: size limits, file-count limits, certificate type/magic-byte validation and sanitized filenames
- Private certificate evidence storage with owner/admin-only streaming and no public static exposure
- Public API projections hide worker/employer contact details unless the viewer has an authorized hiring/application relationship
- Generic forgot-password responses to prevent account enumeration
- Production error responses hide stack traces and internal details
- Graceful shutdown on `SIGTERM`/`SIGINT`

Report security issues privately to the project maintainers rather than opening a public issue.

## License

MIT. See [LICENSE](LICENSE).

## Public server with Caddy and Cloudflare

Recommended single-domain setup (used for `skillconnect.kailaz.in`): run `./start.sh` on the server and let Caddy terminate HTTPS on ports 80/443.

```
skillconnect.kailaz.in {
	encode zstd gzip
	@backend path /api/* /uploads/* /socket.io/* /health
	handle @backend {
		reverse_proxy 127.0.0.1:5000
	}
	handle {
		reverse_proxy 127.0.0.1:4173
	}
}
```

- Backend `backend/.env`: `FRONTEND_URL=https://skillconnect.kailaz.in`
- Open TCP 80 and 443 in the server firewall and cloud security list; port 4173 stays on localhost only.
- Cloudflare DNS: `A skillconnect -> <server-ip>`. Proxied (orange cloud) works with Caddy certificates; if you proxy, forward the real visitor IP so rate limits are per user: `header_up X-Forwarded-For {http.request.header.CF-Connecting-IP}` on the backend `reverse_proxy` (restrict it to Cloudflare IP ranges with a `remote_ip` matcher).

Alternative split hosting: frontend on Cloudflare Pages (`frontend/public/_redirects`, `_headers`, `frontend/.env.production`) and the API on a separate hostname behind Caddy. Update `VITE_API_URL`, `VITE_SOCKET_URL` and the `connect-src` entries in `_headers` if you use another API hostname.
