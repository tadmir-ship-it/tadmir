# Phase 5 — Dashboard, staff and categories, Modified log

> Status: Not started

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
- [ ] 5.1 `GET /api/dashboard` (manager only): counts by status, overdue list, counts by category over all claims, average resolution time from submission to Resolved — check: pytest with MySQL on a known set of claims → every figure matches a hand count; staff get 403
- [ ] 5.2 Staff account endpoints (list, add, edit, deactivate, reset password; login ID unique; manager only) with change log entries that never contain passwords — check: pytest with MySQL → new staff can sign in; duplicate login ID gets 422; log row has no password; staff get 403
- [ ] 5.3 Category endpoints (list, add, edit English/Japanese names, deactivate; manager only) with change log entries; deactivated categories leave the web form but stay on old claims — check: pytest with MySQL → new category appears in `/api/public/categories`; deactivated one disappears there but old claims keep it
- [ ] 5.4 `GET /api/change-logs` (manager only) with search, change type, actor and date filters, newest first, paginated — check: pytest with MySQL → filters return the right rows; staff get 403

**Frontend**
- [ ] 5.5 Dashboard with KPI cards, overdue table, category bars, waiting-for-assignment table and the "Modified" button (design: `project/Main.dc.html`) — check: desktop 1440px matches the artboard; at 360px cards stack and tables scroll in their cards
- [ ] 5.6 Staff & categories screen (design: `project/Settings.dc.html`) — check: desktop 1440px matches the artboard; at 360px forms and dialogs scroll and Save stays reachable
- [ ] 5.7 Modified log screen with filters and "Load older changes" (design: `project/ModifiedLog.dc.html`) — check: desktop 1440px matches the artboard; at 360px the filters stack and the table scrolls in its card

**API integration**
- [ ] 5.8 Dashboard, Staff & categories and Modified log connected to the real API with loading, empty, error and success states — check: as manager add a claim, a staff account and a category, reload the Dashboard → counts change; all three changes listed in the Modified log; as staff the Modified log URL is refused

## Exit criteria

- At 1440px and 360px: Dashboard figures match the claims in the database after reload.
- A staff account added on the Settings screen can sign in and sees only its assigned claims.
- Every change type in BR-08 (new claim, assign/reassign, priority, status including auto-close, note, staff account, category) appears in the Modified log.

## Implementation notes

