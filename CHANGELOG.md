# Changelog

## v2.1.1 - Site contact details

### Changed
- Footer and Contact page now show the real site contact details (phone, email, address) from one config file (`frontend/src/config/site.js`)
- Default admin support email updated
- Removed the "fill a demo account" box from the login page

## v2.1.0 - Reviews and Ratings upgrade

### Added
- Rating summary on profiles and dashboards: average, 1-5 star distribution (click to filter) and category averages
- Filter by stars and sort (newest, highest, lowest, most helpful)
- Helpful votes that toggle per user (reviewers cannot vote on their own review)
- Public replies: the reviewed person can reply, edit and remove their reply; the reviewer is notified
- Report review with reason and details; admins are notified and can keep or remove reported reviews (new "Reported" filter)
- Reviews dashboard with "Reviews about me", "Reviews I wrote" (edit and delete) and "Awaiting my review" (leave a review) for workers and employers
- New API: `GET /reviews/given`, `GET /reviews/pending`, `PUT/DELETE /reviews/:id/reply`, `POST /reviews/:id/report`, `PUT /admin/reviews/:id/dismiss-reports`

### Changed
- `helpful` is now a vote count with `helpfulByMe`; review categories are validated (1-5)
- Removed the unused ReviewCard component


## v2.0.0 - Hiring, Verification and Production Release

Release name: **Kerala Production Release**

### Added
- Direct and application-based hiring with accept, decline, complete and cancel flows
- Employer "Hired Workers" overview and per-hiring tracking pages, worker "My Hirings" page
- Consent-based live worker location sharing with Socket.IO updates, trail, accuracy, distance to worksite and stale-location warnings
- Certificate verification workflow: mandatory evidence upload, admin approve / reject / revoke with reasons, history, expiry handling and notifications
- Private certificate storage with owner/admin-only protected downloads and a public verification registry (exact certificate number lookup)
- Reviews restricted to completed hirings with category ratings, duplicate and self-review protection, and a review eligibility endpoint
- Admin oversight: hirings (server-side paging, search, status filters, cancel with reason), certificates desk, dashboard counts
- Map location picker for jobs and worker profiles, worker map view
- Privacy-safe public profiles (contact details only shown to authorised users)
- `start.sh` / `stop.sh` for simple start and stop, `npm run create-admin`, `npm run backup`
- Cloudflare Pages support (`_redirects`, `_headers`, `.env.production`) and Caddy reverse-proxy setup
- GitHub Actions CI (backend tests, frontend lint and build)

### Changed
- Jobs now save the entered location instead of a fixed Kochi location
- Production start refuses weak or missing `JWT_SECRET`; seed refuses to run in production without `ALLOW_SEED=true`
- Stronger security defaults: Helmet CSP, rate limits, upload magic-byte validation, sanitized input, CORS allow-list

### Fixed
- Worker map crash caused by a missing Leaflet icon
- Reviews without a `reported` field were hidden from profiles
- Dialogs could stay visible after closing
- Mobile overflow on several pages and public worker profile tabs
- Portfolio images when the frontend is hosted on a different origin

## v1.0.0 - Beta
- Initial SkillConnect Kerala release: workers, employers, jobs, applications, chat, AI helpers and admin panel
