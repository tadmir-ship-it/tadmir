# Project instructions — Customer Claim CRM

## Working scope

The Customer Claim CRM app lives at the repository root (`backend/`, `frontend/`, `phases/`). Other folders (`videos/`, `HOW-TO-USE.md`, `Start Dashboard.bat`) belong to other work: leave them alone.

## Requirements

- Primary source: [artifacts/specs/customer-claim-crm-spec.md](artifacts/specs/customer-claim-crm-spec.md) (v1.4, Japanese; FR-01–FR-22, BR-01–BR-08, NFR-01–NFR-03).
- Background: [artifacts/requirements/customer-claim-crm-requirements.md](artifacts/requirements/customer-claim-crm-requirements.md).
- Plan and progress: `phases/phase-N-*.md`.
- If a missing decision affects behavior, permissions or stored data, ask a focused question.

## Design

Claude Design artifact: https://claude.ai/artifact/3VAG1LCHS2yMWyCY8rom17 (slug `1420cf0b-7100-42f9-ad1d-c688bb418c16`). Read files with the artifact tools, not WebFetch.

| Screen | Artboard |
|---|---|
| Dashboard (manager) | `project/Main.dc.html` |
| Claim list (manager) | `project/ClaimList.dc.html` |
| Claim detail | `project/ClaimDetail.dc.html` |
| My claims (staff) | `project/MyClaims.dc.html` |
| Modified log (manager) | `project/ModifiedLog.dc.html` |
| Staff & categories (manager) | `project/Settings.dc.html` |
| Customer web form (public) | `project/ClaimForm.dc.html` |
| Form submitted (public) | `project/ClaimSubmitted.dc.html` |
| Sidebar / Topbar (shared) | `project/Sidebar.dc.html`, `project/Topbar.dc.html` |

Look (updated 2026-12-22, user's choice): layout of the second design artifact https://claude.ai/artifact/SBvdafmLUewuicVpEg9gJn (`project/Login.dc.html`, `project/Main.dc.html`) in the app's own brand: #0A3ECC, headset logo, name "Claim CRM", background #F6F8FC, Roboto / Noto Sans JP. Full-width blue header (logo, claim search, AI assistant button, language, account), white sidebar with a "New claim" button and a left accent bar on the current page (collapsible), one combined number card, rounded white cards (20px), tables with a blue header row and striped rows. The login page shows the artifact's "Keep me signed in" and "Forgot password" items (not available yet; they only show a note). The Passkey / Google / SSO section was removed at the user's request. Dashboard also shows a status ring, Team workload and Recent activity (existing `/staff` and `/change-logs` data); the claim page has progress steps, a key-facts strip and a timeline (user's request, 2026-12-23). The number cards tilt toward the mouse (`Tilt.jsx`; user's request, 2026-12-23). The Overdue, Waiting for assignment and Claims by status cards are interactive: sorting, priority filter, clickable rows, assigning in the row, clickable ring (`DashboardClaims.jsx`, `DashboardPanels.jsx`; user's request, 2026-12-23). Dashboard and number cards have a sakura tint, #FFB7C5 at 0.1 on white (`.sakura-card`; user's request, 2026-12-23). No watermark, no other animations, no company name.

## Stack

Default scaffold from the project-implementation skill (the spec leaves the stack open; hosting is Cloud Run):
- Backend: Python, FastAPI, SQLAlchemy 2.x, Alembic, PyMySQL (`backend/app/api|models|schemas|services|core`).
- Frontend: React, Vite, Tailwind CSS (`frontend/`), simple Tailwind styles matching the design.
- Database: MySQL 8.0 as a Docker Compose service (user's choice, 2026-12-22); Cloud SQL for MySQL in production.
- Dev mail: Mailpit container (catches all emails, web UI on port 8025).
- CAPTCHA: Google reCAPTCHA v2 (checkbox), using Google's official test keys during development (user's choice, 2026-12-22; replaced Cloudflare Turnstile).
- Time-based jobs (auto-close BR-06): a job command run every few minutes; locally by a Compose service, on Cloud Run by Cloud Scheduler (set up at deploy time).

## Run

Database: MySQL 8.0 in Docker Compose (service `mysql`, database `claim_crm`, account `claim_crm_app`, host port 127.0.0.1:3307). The password lives only in `.env`.

```sh
cp .env.example .env              # then type DB_PASSWORD and SEED_PASSWORD; SESSION_SECRET is a random string
docker compose up -d --build      # mysql, mailpit (http://127.0.0.1:8025), backend (8000), frontend (http://127.0.0.1:3000)
docker compose run --rm backend alembic upgrade head
docker compose run --rm backend python -m app.seed
```

Auto-close job (BR-06): the `auto-close` Compose service runs `python -m app.jobs.auto_close` every 5 minutes. To test it with a moved clock: `docker compose exec backend python -m app.jobs.auto_close --now 2026-12-29T03:00:00` (UTC).

Verified checks:
- Backend database-free tests: `docker compose -p claimcrm-unit -f compose.test.yml run --rm --no-deps api-tests python -m pytest -q -p no:cacheprovider` then `docker compose -p claimcrm-unit -f compose.test.yml down -v`.
- Backend MySQL tests: `docker compose -p claimcrm-test -f compose.test.yml up --build --abort-on-container-exit --exit-code-from api-tests` then `docker compose -p claimcrm-test -f compose.test.yml down -v`.
- Frontend: `npm ci`, `npm run build`, `npm test` in `frontend/`.
- If Docker Desktop shows "unexpected error" on start: quit it, delete `%LOCALAPPDATA%\Docker\run\dockerInference` and `%LOCALAPPDATA%\docker-secrets-engine\engine.sock`, start it again.

## Cloud Run (production)

Project `sateraito-n8n` (shared with n8n on Compute Engine: leave n8n alone), region `asia-northeast1`. Use `gcloud.cmd` in PowerShell (script policy blocks `gcloud.ps1`).
- Service `claim-crm` (one container: nginx + FastAPI), runtime account `claim-crm-run`, Cloud SQL `claim-crm-db` (database `claim_crm`, user `claim_crm_app`) through `DB_SOCKET=/cloudsql/sateraito-n8n:asia-northeast1:claim-crm-db`.
- Secrets (Secret Manager): `claim-crm-db-password`, `claim-crm-db-root-password`, `claim-crm-session-secret`, `claim-crm-manager-initial-password`, `claim-crm-recaptcha-secret` (reCAPTCHA secret key; the site key is the plain env var `RECAPTCHA_SITE_KEY`).
- Jobs: `claim-crm-migrate` (`alembic upgrade head`), `claim-crm-seed` (manager only, `SEED_SAMPLE_STAFF=false`), `claim-crm-auto-close` started every 5 minutes by Cloud Scheduler `claim-crm-auto-close-every-5-min` (account `claim-crm-scheduler`).
- Build: `sh deploy/cloudrun/build.sh asia-northeast1-docker.pkg.dev/sateraito-n8n/claim-crm/app:TAG` (current code, never ignored files), push, then point the service and the three jobs at the new image; run `claim-crm-migrate` before the service when a release adds a migration.
- Own password: every account changes it in the account menu, "Change password" (FR-22; manager 12+ characters, staff 8+). Forgotten manager password: add a new version of `claim-crm-manager-initial-password`, then run the job `claim-crm-set-password` (`python -m app.set_password manager`, at least 12 characters; clears the sign-in lock, logs only "Password reset").
- Demo data (user's request, 2026-12-22): job `claim-crm-demo-data` (`python -m app.demo_data`, 3 staff + 20 claims, staff password = manager secret) and `claim-crm-demo-data-remove` (`--remove`). Demo records use the e-mail domain `demo.example.com`; removal never touches other records.
- Email is off (`SMTP_HOST` empty) until a mail service is chosen.

## Security

- Keep credentials, tokens, private keys and session cookies out of source control, logs, chat and generated artifacts. Use placeholders in examples and redact sensitive values from evidence.
- Use synthetic test data by default. Include personal or customer data in screenshots, fixtures or reports only when explicitly authorized and necessary for the task.
- Staff may only see and change claims assigned to them; the Modified log, assignment, priority and settings are manager-only. For changes to access rules, verify both an allowed case and a denied case.
- Confirm the target environment before operations that modify data, deploy services or change public access. Obtain explicit authorization for production changes.

## Verification

Choose build and test commands from the project's configuration once they exist, and record verified commands here. Report the checks run, their results and any gaps.

## Deliverables

Save new documents and reports under `artifacts/`, using the subdirectory defined by the skill. A path supplied by the user takes precedence. Update existing documents in place.
