# Phase 6 — English and Japanese

> Status: Not started

## Goal

Every screen and every customer email works in English and Japanese, and the user can switch the screen language at any time.

## Runnable workflow

- Switch to 日本語 on the claim page → submit → Japanese screens and Japanese confirmation email; staff switch the CRM to 日本語 — complete

## Temporary measures

- None. This phase replaces the English-only emails from Phases 2 and 4.

## Requirements in scope

- EN / 日本語 switch on all screens and customer emails in both languages (FR-20, NFR-02) — source: spec §6.8, §8; design: `project/Topbar.dc.html`, `project/ClaimForm.dc.html`.

## Deferred work

- None.

## Checklist

By default, continue through the planned items and phases. Use `/project-implementation next` for one item. Work from top to bottom and complete each group before starting the next. Check an item only after implementing it and passing its stated check. When reprioritizing, move the row within its group before checking it and preserve its ID. Omit unused groups.

**Backend**
- [ ] 6.1 Store the customer's language with the claim and send confirmation and resolution emails in that language; category names returned in the requested language — check: pytest → a claim submitted in Japanese gets Japanese emails; one in English gets English emails

**Frontend**
- [ ] 6.2 Translation files (en, ja) for every screen and the EN / 日本語 toggle on the topbar and customer pages, remembered in the browser (design: `project/Topbar.dc.html`, `project/ClaimForm.dc.html`) — check: switch to 日本語 on every screen at 1440px and 360px → no English text left, no clipped labels, layout unchanged

**API integration**
- [ ] 6.3 Language connected end to end: customer page language sent with the claim, error messages from the API shown in the chosen language — check: submit a claim in 日本語 with a missing field → Japanese error; submit correctly → Japanese submitted page and Japanese email in Mailpit; resolve it → Japanese resolution email

## Exit criteria

- Full flow (submit, assign, resolve, auto-close) in Japanese at 1440px and 360px → all screens and both emails in Japanese.
- Same flow in English → all English.

## Implementation notes

