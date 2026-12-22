# Phase 3 — Manager claim handling

> Status: Done — 2026-12-22

## Goal

The manager sees every claim in a list and detail view, assigns or reassigns it to a staff member, and sets its priority; deadlines and overdue marks follow the priority rules.

## Runnable workflow

- Customer submits → manager opens Claims → opens the claim → assigns to staff and sets High priority → deadline updates and overdue claims are highlighted — complete

## Temporary measures

- None.

## Requirements in scope

- Claim list with claim number, customer, category, status, priority, assignee, submitted time and deadline; manager sees all, staff only their own (FR-04) — source: spec §6.2; design: `project/ClaimList.dc.html`.
- Claim detail with form contents, status, priority, assignee and notes; staff open only their own claims (FR-05) — source: spec §6.2; design: `project/ClaimDetail.dc.html`.
- Assign and reassign (FR-06) — source: spec §6.3.
- Set or change priority, manager only, deadline recalculated from submission time (FR-07, BR-02, BR-03) — source: spec §6.3, §7.
- Overdue detection and highlight (FR-12, BR-04, BR-05) — source: spec §6.5, §7.
- Change log entries for assignment, reassignment and priority (BR-08) — source: spec §7.

## Deferred work

- Status changes and notes on the detail screen (FR-08, FR-09) → Phase 4.
- Staff "My claims" screen → Phase 4 (uses the staff filter built here).

## Checklist

By default, continue through the planned items and phases. Use `/project-implementation next` for one item. Work from top to bottom and complete each group before starting the next. Check an item only after implementing it and passing its stated check. When reprioritizing, move the row within its group before checking it and preserve its ID. Omit unused groups.

**Backend**
- [x] 3.1 Deadline and overdue service: High 24h, Medium 3 days, Low 7 days from submission; exactly at the deadline is not overdue; Resolved and Closed are never overdue — check: pytest (no database) → boundary cases at deadline, one second after, and for each status pass
- [x] 3.2 `GET /api/claims` (search, status, priority, category, assignee and overdue filters; manager sees all, staff only assigned) and `GET /api/claims/{id}` (staff get 404 for claims not assigned to them) — check: pytest with MySQL → manager lists all; staff lists only theirs; staff opening another staff's claim gets 404
- [x] 3.3 `PATCH /api/claims/{id}/assignee` and `PATCH /api/claims/{id}/priority`, manager only, with deadline recalculation and change log entries (before → after) — check: pytest with MySQL → manager assigns, reassigns and changes Medium to High (due date moves to submitted + 24h, two log rows); staff get 403

**Frontend**
- [x] 3.4 Claim list screen with filters, overdue highlight and pagination (design: `project/ClaimList.dc.html`) — check: desktop 1440px matches the artboard; at 360px the table scrolls inside its card and the filters stack
- [x] 3.5 Claim detail screen with customer details, assignee and priority controls for the manager (design: `project/ClaimDetail.dc.html`) — check: desktop 1440px matches the artboard; at 360px the panels stack and the controls are usable by touch

**API integration**
- [x] 3.6 List and detail connected to the real API with loading, empty, error and success states; assign and priority changes save and show at once — check: as manager assign a new claim to staff and set High → list shows the assignee, new deadline and overdue mark when past due; as staff the claim list only shows assigned claims

## Exit criteria

- Manager signs in, assigns a customer-submitted claim and changes its priority at 1440px and 360px → changes persist after reload.
- Staff signs in and opens a claim assigned to someone else by URL → access denied.
- Change log table holds the assignment and priority entries.

## Implementation notes
- 2026-12-22 — 3.1 verified: database-free pytest 23 passed (deadline −1s / exactly / +1s for New and In progress; Resolved and Closed never overdue; auto-close date = resolved + 7 days).
- 2026-12-22 — 3.2 / 3.3 verified: MySQL pytest 24 passed (manager lists all with tab counts, overdue / unassigned / search filters; staff list only theirs and get 404 for others; assign, reassign, same assignee again adds no row; Medium → High moves the deadline to submitted + 24h; log rows before → after by the manager; manager or unknown user as assignee → 422; staff → 403 on assign, priority and the assignee list; inactive staff not offered).
- 2026-12-22 — 3.4–3.6 verified in the in-app browser with temporary QA accounts (deleted afterwards):
  - 1440px: list and detail match `ClaimList.dc.html` / `ClaimDetail.dc.html`; assign CLM-2026-0001 to staff and set High → saved at once, deadline 12/23 (submitted + 24h), history rows; after reload the list shows the assignee, High and the new deadline. A test claim moved 4 days back shows the red row, Overdue mark and Overdue tab count; filters, search and the empty message work.
  - 360px: no page-wide horizontal scroll; filters stack; the table scrolls inside its card; detail panels stack; dropdowns and Save are 44px tall; assign to Ken + Low saved and kept after reload (deadline submitted + 7 days, Overdue mark gone).
  - Staff: list API returns only their claim; another claim by URL → "This claim does not exist or is not assigned to you" (API 404); PATCH priority → 403; `/claims` redirects to My claims; their own claim opens read-only.
  - Change log in MySQL held the 4 assignment / priority rows with before → after values.
- Decisions: the status selector on the detail page is shown read-only until Phase 4 (status changes). Staff open claim details at `/claims/:id` too; their list screen comes in Phase 4. Times show in the browser's local time; the API sends UTC with `Z`.
- Development data: CLM-2026-0002 was moved 4 days back for the overdue check; CLM-2026-0001 is now assigned to Aya Kobayashi, CLM-2026-0002 to Ken Watanabe.
