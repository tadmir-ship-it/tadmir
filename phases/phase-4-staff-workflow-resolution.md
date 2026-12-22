# Phase 4 — Staff workflow and resolution

> Status: Not started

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
- [ ] 4.1 Status transition rules service (allowed moves per BR-01; setting or clearing resolved_at) — check: pytest (no database) → every allowed move passes; New → Resolved skipping, manual Closed and Closed → anything are rejected
- [ ] 4.2 `PATCH /api/claims/{id}/status` for the manager and the assigned staff member, with change log entry and one resolution email per move to Resolved — check: pytest with MySQL → assigned staff resolves (email sent once, log row written); unassigned staff gets 404; invalid move gets 422
- [ ] 4.3 `POST /api/claims/{id}/notes` for the manager and the assigned staff member, with change log entry; notes never appear in public endpoints or emails — check: pytest with MySQL → note saved with author and time; unassigned staff gets 404
- [ ] 4.4 Auto-close job command (Resolved for more than 7 days → Closed, actor "System", log entry) and a Compose service that runs it every 5 minutes — check: pytest with MySQL → claim resolved 7 days and 1 minute ago closes; one moved back to In progress does not; running twice changes nothing more

**Frontend**
- [ ] 4.5 My claims screen for staff with summary cards and per-row status control (design: `project/MyClaims.dc.html`) — check: desktop 1440px matches the artboard; at 360px the table scrolls in its card and the status control stays usable
- [ ] 4.6 Status control and internal notes on the claim detail screen (design: `project/ClaimDetail.dc.html`) — check: desktop 1440px matches the artboard; at 360px the note box and its button are reachable

**API integration**
- [ ] 4.7 Status and notes connected to the real API from My claims and claim detail, with loading, error and success states — check: as staff move a claim New → In progress → Resolved and add a note → manager sees the same status and note; customer email in Mailpit; after running the job with the clock moved 7 days on, the claim shows Closed

## Exit criteria

- The full flow at 1440px and 360px: customer submits → manager assigns → staff resolves → resolution email in Mailpit → auto-close job closes it after 7 days (tested with a moved clock).
- Staff cannot see or change claims not assigned to them.

## Implementation notes

