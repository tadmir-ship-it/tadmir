# Phase 4 — Staff workflow and resolution

> Status: Done — 2026-12-22

## Goal

Staff sign in, see only their assigned claims, move them through In progress and Resolved, and add internal notes; the customer gets a resolution email and resolved claims close automatically after 7 days.

## Runnable workflow

- Manager assigns → staff opens My claims → sets In progress → adds a note → sets Resolved → customer gets an email → 7 days later the claim is Closed — complete

## Temporary measures

- Resolution email in English only → replace in Phase 6 with English and Japanese emails (FR-20).

## Requirements in scope

- Status changes by staff and manager following New → In progress → Resolved, manual Resolved → In progress, Closed only by auto-close (FR-08, BR-01) — source: spec §6.4, §7; design: `project/MyClaims.dc.html`, `project/ClaimDetail.dc.html`.
- Internal notes, never shown to customers (FR-09) — source: spec §6.4; design: `project/ClaimDetail.dc.html`.
- One resolution email when a claim becomes Resolved (FR-10) — source: spec §6.4.
- Auto-close 7 days after resolution unless moved back (FR-11, BR-06) — source: spec §6.4, §7, §9.1.
- Change log entries for status (including auto-close) and notes (BR-08) — source: spec §7.

## Deferred work

- None.

## Checklist

By default, continue through the planned items and phases. Use `/project-implementation next` for one item. Work from top to bottom and complete each group before starting the next. Check an item only after implementing it and passing its stated check. When reprioritizing, move the row within its group before checking it and preserve its ID. Omit unused groups.

**Backend**
- [x] 4.1 Status transition rules service (allowed moves per BR-01; setting or clearing resolved_at) — check: pytest (no database) → every allowed move passes; New → Resolved skipping, manual Closed and Closed → anything are rejected
- [x] 4.2 `PATCH /api/claims/{id}/status` for the manager and the assigned staff member, with change log entry and one resolution email per move to Resolved — check: pytest with MySQL → assigned staff resolves (email sent once, log row written); unassigned staff gets 404; invalid move gets 422
- [x] 4.3 `POST /api/claims/{id}/notes` for the manager and the assigned staff member, with change log entry; notes never appear in public endpoints or emails — check: pytest with MySQL → note saved with author and time; unassigned staff gets 404
- [x] 4.4 Auto-close job command (Resolved for more than 7 days → Closed, actor "System", log entry) and a Compose service that runs it every 5 minutes — check: pytest with MySQL → claim resolved 7 days and 1 minute ago closes; one moved back to In progress does not; running twice changes nothing more

**Frontend**
- [x] 4.5 My claims screen for staff with summary cards and per-row status control (design: `project/MyClaims.dc.html`) — check: desktop 1440px matches the artboard; at 360px the table scrolls in its card and the status control stays usable
- [x] 4.6 Status control and internal notes on the claim detail screen (design: `project/ClaimDetail.dc.html`) — check: desktop 1440px matches the artboard; at 360px the note box and its button are reachable

**API integration**
- [x] 4.7 Status and notes connected to the real API from My claims and claim detail, with loading, error and success states — check: as staff move a claim New → In progress → Resolved and add a note → manager sees the same status and note; customer email in Mailpit; after running the job with the clock moved 7 days on, the claim shows Closed

## Exit criteria

- The full flow at 1440px and 360px: customer submits → manager assigns → staff resolves → resolution email in Mailpit → auto-close job closes it after 7 days (tested with a moved clock).
- Staff cannot see or change claims not assigned to them.

## Implementation notes
- 2026-12-22 — 4.1 verified: database-free pytest 37 passed (allowed New → In progress → Resolved and Resolved → In progress; rejected New → Resolved, any move back to New, manual Closed, Closed → anything; resolved_at set and cleared; resolution email text).
- 2026-12-22 — 4.2–4.4 verified: MySQL pytest 31 passed (assigned staff resolves → one email, log rows; same status again → no second email; invalid move → 422 `INVALID_STATUS`; other staff → 404 for status and notes; manager reopens; note saved with author and time, blank note → 422, note text never in emails or public endpoints; auto-close at 7 days − 1 min no, + 1 min yes, second run nothing, actor System; reopened claim never closes; `active` tab lists everything but Closed).
- Auto-close: `python -m app.jobs.auto_close` (optional `--now` UTC time for testing). Compose service `auto-close` runs it every 5 minutes; on Cloud Run, Cloud Scheduler runs the same command (deploy step).
- 2026-12-22 — 4.5–4.7 verified in the in-app browser with temporary QA accounts (deleted afterwards): customer claim CLM-2026-0005 → manager assigned it to QA staff (1440px) → My claims row New → In progress (1440px; cards updated) → on the 360px detail page: empty note shows "Write a note first.", note added, Mark as Resolved → banner with the auto-close date → "Your claim CLM-2026-0005 has been resolved" in Mailpit without the note text → manager sees Resolved, the note and the history → job with `--now` 7 days later: 2 minutes before the 7 days nothing closed, after it CLM-2026-0005 closed, a third run nothing; detail shows Closed and "Resolved → Closed (auto-close)"; status change on Closed → 422. At 360px My claims has no page-wide scroll, the table scrolls in its card and the 44px status control changed CLM-2026-0003 to In progress.
- Fixes found while checking: the hidden "Status of …" label made the page scroll sideways on phones (now kept inside the cell); empty / loading / error messages sat inside the wide table and were cut off on phones (now shown under the table, also on the Claims list).
- Deviation from the artboard: status dropdowns list only the current status and the allowed next moves (BR-01), so a New claim does not offer Resolved and nothing offers New again.
- Decision: a Closed claim hides the note box and locks the status; the manager can still change its priority and assignee.
- Development data: CLM-2026-0005 is Closed, CLM-2026-0003 In progress; claims handled by the QA accounts now belong to Aya Kobayashi.
