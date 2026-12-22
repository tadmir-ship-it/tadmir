# Phase 5 — Dashboard, staff and categories, Modified log

> Status: Done — 2026-12-22

## Goal

The manager sees live figures on the Dashboard, manages staff accounts and categories, and reviews every change in the Modified log.

## Runnable workflow

- Manager opens Dashboard → figures match the claims → adds a staff account and a category → both changes appear in the Modified log — complete

## Temporary measures

- None. This phase replaces the seeded staff accounts and categories from Phase 1 with management screens.

## Requirements in scope

- Claim counts by status (FR-13), overdue list (FR-14), counts by category across all statuses and all time (FR-15), average resolution time (FR-16, BR-07); figures calculated when the page opens or reloads — source: spec §6.6; design: `project/Main.dc.html`.
- Add and edit staff accounts including ID and password (FR-18) — source: spec §6.7; design: `project/Settings.dc.html`.
- Add and edit categories, reflected in the web form (FR-19) — source: spec §6.7; design: `project/Settings.dc.html`.
- Modified log from the "Modified" button, manager only (FR-21, BR-08) and log entries for account and category changes — source: spec §6.9, §7; design: `project/ModifiedLog.dc.html`, `project/Main.dc.html`.

## Deferred work

- None.

## Checklist

By default, continue through the planned items and phases. Use `/project-implementation next` for one item. Work from top to bottom and complete each group before starting the next. Check an item only after implementing it and passing its stated check. When reprioritizing, move the row within its group before checking it and preserve its ID. Omit unused groups.

**Backend**
- [x] 5.1 `GET /api/dashboard` (manager only): counts by status, overdue list, counts by category over all claims, average resolution time from submission to Resolved — check: pytest with MySQL on a known set of claims → every figure matches a hand count; staff get 403
- [x] 5.2 Staff account endpoints (list, add, edit, deactivate, reset password; login ID unique; manager only) with change log entries that never contain passwords — check: pytest with MySQL → new staff can sign in; duplicate login ID gets 422; log row has no password; staff get 403
- [x] 5.3 Category endpoints (list, add, edit English/Japanese names, deactivate; manager only) with change log entries; deactivated categories leave the web form but stay on old claims — check: pytest with MySQL → new category appears in `/api/public/categories`; deactivated one disappears there but old claims keep it
- [x] 5.4 `GET /api/change-logs` (manager only) with search, change type, actor and date filters, newest first, paginated — check: pytest with MySQL → filters return the right rows; staff get 403

**Frontend**
- [x] 5.5 Dashboard with KPI cards, overdue table, category bars, waiting-for-assignment table and the "Modified" button (design: `project/Main.dc.html`) — check: desktop 1440px matches the artboard; at 360px cards stack and tables scroll in their cards
- [x] 5.6 Staff & categories screen (design: `project/Settings.dc.html`) — check: desktop 1440px matches the artboard; at 360px forms and dialogs scroll and Save stays reachable
- [x] 5.7 Modified log screen with filters and "Load older changes" (design: `project/ModifiedLog.dc.html`) — check: desktop 1440px matches the artboard; at 360px the filters stack and the table scrolls in its card

**API integration**
- [x] 5.8 Dashboard, Staff & categories and Modified log connected to the real API with loading, empty, error and success states — check: as manager add a claim, a staff account and a category, reload the Dashboard → counts change; all three changes listed in the Modified log; as staff the Modified log URL is refused

## Exit criteria

- At 1440px and 360px: Dashboard figures match the claims in the database after reload.
- A staff account added on the Settings screen can sign in and sees only its assigned claims.
- Every change type in BR-08 (new claim, assign/reassign, priority, status including auto-close, note, staff account, category) appears in the Modified log.

## Implementation notes
- 2026-12-22 — 5.1–5.4 verified: MySQL pytest 39 passed (dashboard on 6 known claims: status counts, overdue 2, waiting 2, staff in progress 2, average (12 h + 36 h) / 2 = 24 h, category counts across all statuses; empty dashboard; staff 403 on all four manager APIs; new staff signs in, duplicate ID / short password → 422, password reset ends the old password, log rows contain no password; deactivated staff cannot sign in; managers not editable (404); new category in `/api/public/categories`, duplicate name → 422, hidden category leaves the form but old claims keep it; log filters by type, actor, search, date range; paging with `before_id`, 53 rows → 50 + 3). Database-free tests 37 passed; frontend `npm test` 9 passed.
- 2026-12-22 — 5.5–5.8 verified in the in-app browser with a temporary QA manager (deleted afterwards):
  - 1440px: Dashboard, Staff & categories and Modified log match `Main.dc.html`, `Settings.dc.html`, `ModifiedLog.dc.html`. Dashboard figures matched a hand count of the 5 claims in the database.
  - Added staff "Rina Test" in the dialog (empty Save → 4 field errors; taken ID → "This ID is already used"), added category "Packaging damage" / 梱包の破損, submitted claim CLM-2026-0006 in it; after reload the Dashboard showed New 4, 2 waiting, the new category bar. The Modified log listed all three, and after an assignment, priority, status and note on CLM-2026-0006 every BR-08 change type was present. Filters by type, changed by, search and date worked; a day without changes shows the empty message.
  - The new staff account signed in, saw only CLM-2026-0006 and only "My claims"; `/modified-log` redirected; dashboard, staff, categories and change-log APIs → 403.
  - 360px: no page-wide scroll on all three screens; KPI cards stack; tables scroll in their cards; filters stack; the edit dialog opens from the bottom with Save and Cancel visible, focus on the first field, Escape closes and returns focus; hiding a category in its dialog removed it from the public form while CLM-2026-0006 kept it.
- Fixes found while checking: hidden screen-reader column headings made the Dashboard scroll sideways on phones; every table scroll box is now `relative` so hidden labels stay inside. A sub-hour average showed "0.0 hours"; it now shows "< 1 hour".
- Decisions (spec over artboard text): KPI "Closed" is the all-time count (artboard: "This month"); the average covers every claim that reached Resolved, all time (artboard: "last 30 days"); "Claims by category" counts every status, all time (spec v1.3 FR-15; artboard: open claims). Manager accounts are listed but not editable on this screen. Adding a category asks for both the English and the Japanese name. Deactivated staff keep their assigned claims until the manager reassigns them.
- Development data: category "Packaging damage" (hidden) and claim CLM-2026-0006 (In progress, High, Aya Kobayashi) stay as test data; the QA accounts and the test staff account are deleted together with their log rows.
