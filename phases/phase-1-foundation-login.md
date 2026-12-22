# Phase 1 — Foundation and login

> Status: Done — 2026-12-22

## Goal

The app runs locally with the full database schema, and a manager or staff member can sign in with their own ID and password and sign out.

## Runnable workflow

- Sign in as the seeded manager → empty Dashboard shell with sidebar; sign out — minimal

## Temporary measures

- Seeded manager account and seeded staff accounts (synthetic names) → replace in Phase 5 with staff account management (FR-18). The seeded manager stays as the first account.
- Seeded claim categories (Product defect, Delivery delay, Billing, Service quality, Other; English and Japanese names) → replace in Phase 5 with category management (FR-19).
- Screens after login are empty placeholders → replaced in Phases 3–5.

## Requirements in scope

- Login with own ID and password (FR-17) — source: `artifacts/specs/customer-claim-crm-spec.md` §6.7; design: `project/Sidebar.dc.html`, `project/Topbar.dc.html` (login page follows the same look).
- Roles and permissions (manager vs staff) — source: spec §3.
- Key data: claims, internal notes, users, categories, change log — source: spec §5.

## Deferred work

- Staff account and category management (FR-18, FR-19) → Phase 5.
- Language switch (FR-20) → Phase 6. Phase 1–5 screens are built in English with text kept in one place for translation.

## Checklist

By default, continue through the planned items and phases. Use `/project-implementation next` for one item. Work from top to bottom and complete each group before starting the next. Check an item only after implementing it and passing its stated check. When reprioritizing, move the row within its group before checking it and preserve its ID. Omit unused groups.

**Database**
- [x] 1.2 Initial Alembic migration for `users` (name, login ID unique, password hash, email, role manager/staff, active), `categories` (name_en, name_ja, active, sort order), `claims` (claim number unique, name, email, phone, category, description, order/product number, status, priority, assignee, submitted_at, due_at, resolved_at, closed_at, language), `claim_notes` (claim, author, body, created_at) and `change_logs` (created_at, actor user or system or customer, target type, target ID, change type, before, after, summary) — check: upgrade an empty MySQL 8.0 test database to head → `SHOW CREATE TABLE` matches for all 5 tables
- [x] 1.3 Seed command for the first manager, two staff accounts and the default categories — check: run the seed twice → one copy of each record, passwords stored only as hashes
- [x] 1.1 Copy the web scaffold into the repo root, set the project name, add Mailpit to Compose, fill `.env.example` (DB, SMTP, Turnstile test keys, session secret) and record run commands in `CLAUDE.md` — check: `docker compose up --build` → backend `/api/health` returns OK, frontend opens on port 3000, Mailpit UI opens on port 8025

**Backend**
- [x] 1.4 Login, logout and current-user endpoints (`/api/auth/login`, `/api/auth/logout`, `/api/auth/me`) with hashed passwords and an HTTP-only session cookie; role-check helpers for manager-only and staff-own-claim access — check: pytest → correct password signs in, wrong password and inactive user get 401, `/api/auth/me` without a session gets 401

**Frontend**
- [x] 1.5 Login page and app layout (sidebar with role-based menu, topbar with user name, role and sign-out) (design: `project/Sidebar.dc.html`, `project/Topbar.dc.html`) — check: desktop 1440px matches the sidebar/topbar artboards; at 360px the menu collapses into a menu button and every item stays reachable

**API integration**
- [x] 1.6 Login flow against the real API, including wrong password message, loading state and redirect to sign-in when the session ends — check: sign in as manager → manager menu (Claims, Staff & categories, Modified log, Open customer web form); sign in as staff → My claims only; sign out → back to sign-in page

## Exit criteria

- `docker compose up --build` on a clean checkout with `.env` filled → all services start and migrations reach head.
- Sign in as the seeded manager and a seeded staff member at 1440px and 360px → each sees their own menu; sign-out works.
- Backend pytest suite → passes.

## Implementation notes

- 2026-12-22 — Decision (user): MySQL 8.0 runs as a Docker Compose service (`mysql`, volume `mysql-data`, host port 127.0.0.1:3307) instead of host MySQL. The container creates database `claim_crm` and account `claim_crm_app` from `.env`; root gets a random password and is never used.
- 2026-12-22 — Docker Desktop would not start (stale socket files `%LOCALAPPDATA%\Docker\run\dockerInference` and `%LOCALAPPDATA%\docker-secrets-engine\engine.sock`). Removed them; Docker 29.6.1 now runs. If it happens again, quit Docker Desktop, delete those two files and start it again.
- 2026-12-22 — 1.2 verified on MySQL 8.0.46 (isolated `compose.test.yml`, database `app_test`): `alembic heads` = `0001_initial`; upgrade → `current` = `0001_initial`; `SHOW CREATE TABLE` checked for users, categories, claims, claim_notes, change_logs (utf8mb4, BIGINT UNSIGNED keys, foreign keys, indexes); downgrade to base removes all five.
- 2026-12-22 — 1.3 verified by `test_seed_is_idempotent_and_stores_hashes` (second run creates nothing; no plain passwords stored). Seed accounts: manager login from `SEED_MANAGER_LOGIN`, staff `ken.watanabe` and `aya.kobayashi`, all with `SEED_PASSWORD`.
- 2026-12-22 — 1.4 verified: backend pytest 7 passed (database-free) and 8 passed (MySQL): login, me, logout, staff role, wrong password / unknown ID / deactivated account → 401, missing or forged session → 401. Passwords use scrypt; the session is an HMAC-signed HTTP-only SameSite=Lax cookie (12 hours) that ends when the password changes.
- 2026-12-22 — 1.5 built (login page, sidebar, topbar, drawer menu on small screens); `npm run build` and `npm test` (4 passed) pass. Browser checks below.
- Deviations from the artboards: staff do not get a Dashboard link (the Dashboard is manager-only in the spec); the EN / 日本語 toggle is added in Phase 6; the login page has no artboard and follows the same look.
- 1.1 moved below 1.3 (same group, ID kept): its files are done but its check needs the `.env` passwords.
- 2026-12-22 — Unblocked: the user set `DB_PASSWORD` and `SEED_PASSWORD` in `.env`. Compose project named `claim-crm` (fixed volume name `claim-crm_mysql-data`).
- 2026-12-22 — 1.1 verified: `docker compose up -d --build --wait` → mysql, mailpit, backend, frontend healthy; `/api/health` = ok; frontend 200 on 127.0.0.1:3000; Mailpit 200 on 127.0.0.1:8025. Development database migrated to `0001_initial` and seeded (second seed run: 0 new).
- 2026-12-22 — 1.5 and 1.6 verified in the in-app browser (viewport emulation) with temporary accounts qa.manager / qa.staff, removed afterwards:
  - 1440×900: login page; wrong password → "The ID or password is incorrect."; manager → /dashboard with Dashboard, Claims, Staff & categories, Modified log, Open customer web form; manager opening /my-claims → back to /dashboard; account menu → Sign out → /login; /dashboard while signed out → /login.
  - 360×740: staff → /my-claims; no page-wide horizontal scroll (scrollWidth 360); menu button opens drawer with My claims only; staff opening /modified-log → back to /my-claims; account menu shows name, role and Sign out; manager drawer shows the full manager menu.
