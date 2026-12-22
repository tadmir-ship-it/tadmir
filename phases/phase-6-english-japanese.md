# Phase 6 — English and Japanese

> Status: Done — 2026-12-22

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
- [x] 6.1 Store the customer's language with the claim and send confirmation and resolution emails in that language; category names returned in the requested language — check: pytest → a claim submitted in Japanese gets Japanese emails; one in English gets English emails

**Frontend**
- [x] 6.2 Translation files (en, ja) for every screen and the EN / 日本語 toggle on the topbar and customer pages, remembered in the browser (design: `project/Topbar.dc.html`, `project/ClaimForm.dc.html`) — check: switch to 日本語 on every screen at 1440px and 360px → no English text left, no clipped labels, layout unchanged

**API integration**
- [x] 6.3 Language connected end to end: customer page language sent with the claim, error messages from the API shown in the chosen language — check: submit a claim in 日本語 with a missing field → Japanese error; submit correctly → Japanese submitted page and Japanese email in Mailpit; resolve it → Japanese resolution email

## Exit criteria

- Full flow (submit, assign, resolve, auto-close) in Japanese at 1440px and 360px → all screens and both emails in Japanese.
- Same flow in English → all English.

## Implementation notes
- 2026-12-22 — 6.1 verified: MySQL pytest 42 passed (a claim submitted with `language: ja` gets the 【受付完了】 email addressed "様", one with `en` the English email; both languages stored on the claim; an unknown language → 422; resolving a Japanese claim sends the 【解決のお知らせ】 email). Database-free tests 38 passed (email texts in both languages). Claim rows, claim detail and the dashboard category list now carry the Japanese category name too; the detail returns the claim's language.
- 2026-12-22 — 6.2 verified: frontend `npm test` 12 passed (ja.js has exactly the keys of en.js; text follows the switch even through sections pages keep at module level; Japanese log sentences). In the in-app browser with temporary QA accounts (deleted afterwards), every screen was switched to 日本語 at 1440px and 360px and scanned for leftover English (customer form, submitted page, sign-in, dashboard, claim list, claim detail, my claims, staff & categories with dialog, Modified log): only data remained (names, emails, claim numbers). Switching back to EN left no Japanese. No page scrolls sideways at 360px.
- 2026-12-22 — 6.3 verified end to end: in 日本語 an empty submit showed Japanese errors (switching to EN changed them to English in place); a filled submit created CLM-2026-0007 → Japanese submitted page and 【受付完了】 email in Mailpit; the staff member set it to 対応中, then 解決済み → 【解決のお知らせ】 email; `python -m app.jobs.auto_close --now 2026-12-30T03:00:00` closed it, and the Modified log showed the whole flow in Japanese. In English, CLM-2026-0008 got the English email. A taken sign-in ID shows the server's error in Japanese.
- How it works: `src/i18n/index.js` holds the chosen language (remembered in the browser, default English, sets `<html lang>`); `t` always points at the current language, and App re-renders on a switch. The EN / 日本語 switch is in the top bar, on the customer pages' header and on the sign-in page. Customer form messages are kept as keys so they change language with the switch; other screens' short notices change at the next action.
- The change log keeps its stored English sentences (audit data is not rewritten). In 日本語 the screen shows known sentence patterns and status / priority values in Japanese; anything unknown is shown as stored.
- Fixes found while checking: the long Japanese email hint pushed the email box below the name box (shortened to クレーム番号の送付先); an English full stop after the email address on the submitted page; the hidden "Breadcrumb" label; My claims showed the English category name; at 360px the page name in the top bar was cut to "ダッ…" by the switch, so on phones the top bar shows only the menu, switch and account (the page title is right below); a dashboard button wrapped onto two lines in Japanese (shortened to すべてのクレーム).
- Known limits: the date filter's mm/dd/yyyy hint is drawn by the browser in the browser's own language; the Turnstile widget takes the page language when it is drawn. On phones the customer header wraps to two rows (logo, then Home and the switch).
- Development data: claims CLM-2026-0007 (Japanese, closed) and CLM-2026-0008 (English, new) stay as test data; the QA accounts are deleted together with their notes and log rows.
