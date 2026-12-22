# Phase 2 — Customer claim form

> Status: Done — 2026-12-22

## Goal

A customer opens the public claim page without logging in, passes the CAPTCHA, submits a claim, sees a unique claim number and receives a confirmation email.

## Runnable workflow

- Customer submits a claim → claim number shown → confirmation email arrives in Mailpit → claim saved as New / Medium — complete

## Temporary measures

- Cloudflare Turnstile official test keys (always pass) → replace in deployment (outside this plan) with real site and secret keys.
- Mailpit catches all emails → replace in deployment with the chosen email service.
- Confirmation email in English only → replace in Phase 6 with English and Japanese emails (FR-20).

## Requirements in scope

- Public web form with required name, email, category, description; optional phone and order/product number (FR-01) — source: spec §6.1; design: `project/ClaimForm.dc.html`.
- Register as New with Medium priority and show the claim number (FR-02, BR-02) — source: spec §6.1, §7; design: `project/ClaimSubmitted.dc.html`.
- Confirmation email with the claim number (FR-03) — source: spec §6.1.
- CAPTCHA before submitting (NFR-03) — source: spec §8.
- Deadline set from submission time by priority (BR-03) and "new claim" change log entry (BR-08) — source: spec §7.

## Deferred work

- Customer email in Japanese (FR-20) → Phase 6.

## Checklist

By default, continue through the planned items and phases. Use `/project-implementation next` for one item. Work from top to bottom and complete each group before starting the next. Check an item only after implementing it and passing its stated check. When reprioritizing, move the row within its group before checking it and preserve its ID. Omit unused groups.

**Backend**
- [x] 2.1 Public `GET /api/public/categories` (active categories only) and `POST /api/public/claims` with field validation, server-side Turnstile check, unique claim number (`CLM-YYYY-NNNN`), status New, priority Medium, due date = submitted + 3 days, and a "New claim" change log entry — check: pytest → valid claim saved with correct number and due date; missing required field or failed CAPTCHA returns 422/400 and saves nothing; phone and order number may be empty
- [x] 2.2 Email service (SMTP settings from `.env`) and confirmation email with the claim number; a send failure does not lose the claim — check: submit a claim → email in Mailpit with the claim number; stop Mailpit and submit → claim still saved and error logged

**Frontend**
- [x] 2.3 Customer web form and Form submitted pages with headset logo, Home link, required markers and Turnstile widget (design: `project/ClaimForm.dc.html`, `project/ClaimSubmitted.dc.html`) — check: desktop 1440px matches the artboards; at 360px every field, the CAPTCHA and Submit are reachable without page-wide horizontal scrolling

**API integration**
- [x] 2.4 Form submit against the real API with loading state, inline validation errors, server error message and success page showing the claim number — check: submit with an empty description → error shown next to the field; submit a full claim → submitted page shows the same claim number as the email

## Exit criteria

- Open the claim page in a private window (not signed in), submit a claim at 1440px and at 360px → both get a claim number and a confirmation email in Mailpit.
- The new claims appear in the database as New / Medium with the correct deadline and a "New claim" change log entry.

## Implementation notes

- The Home link on the customer pages points to the company website URL from `.env` (`PUBLIC_HOME_URL`), not the staff Dashboard. Confirm the URL with the user before deployment.
- 2026-12-22 — 2.1 verified: backend pytest 18 passed (database-free: deadlines incl. spec FR-07 example, required/optional fields, email format, CAPTCHA errors, email text) and 17 passed (MySQL: active categories only, New/Medium claim with 3-day deadline, "new claim" log by customer, numbers increase, empty description / bad email → 422, failed or missing CAPTCHA → 400, inactive or unknown category → 422, nothing saved on rejection). Claim numbers: `CLM-YYYY-NNNN`, retried on a duplicate.
- 2026-12-22 — 2.2 verified live: CLM-2026-0001 → "We received your claim CLM-2026-0001" in Mailpit; with Mailpit stopped CLM-2026-0002 was still saved and the backend logged `Email ... could not be sent: gaierror` (no customer address in the log). The email is sent after the response (background task).
- 2026-12-22 — 2.3 / 2.4 verified in the in-app browser (viewport emulation):
  - 1440×1180: form matches `ClaimForm.dc.html`; empty submit → error under each required field and focus on Name; all but description → only "Describe the problem."; full claim → submitted page with CLM-2026-0003, same number in the Mailpit email; matches `ClaimSubmitted.dc.html`.
  - 360×740: no page-wide horizontal scroll (scrollWidth 360); full-width Submit; empty submit → field errors; full claim → CLM-2026-0004 and email.
- Fix found while checking: the 300px Cloudflare widget was cut off at 360px; it now switches to the compact size when its column is narrower than 300px.
- Fix found while checking: Vite in Docker did not reload on Windows file changes; `VITE_POLL=true` in Compose turns on polling.
- Deviation: the EN / 日本語 toggle on the customer pages comes in Phase 6. The Home link uses `PUBLIC_HOME_URL` (now `https://example.com`); set the company website before deployment.
- Development data: claims CLM-2026-0001 to 0004 are test claims with synthetic names; they stay for Phase 3 work.
