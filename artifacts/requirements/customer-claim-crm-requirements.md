# Customer Claim CRM Dashboard — Requirements

**Status:** Complete (6 rounds, reviewed 2026-12-21; updated 2026-12-22, open questions closed)

## Confirmed requirements

### Goal
- Build a CRM dashboard for managing customer claims.
- Claims are **complaints / problems** that customers raise about a product or service.
- Main success measure: **faster resolution**, tracked through average resolution time and overdue claims on the dashboard.

### Scope and exclusions
- **In scope:** complaint claims submitted by customers through a web form, handled by support staff and managers.
- **Not in this version** (offered but not selected):
  - Warranty/repair, refund/return, and insurance claims
  - Intake by email, CSV/Excel import, or staff manual entry (the web form is the only intake channel)
  - A customer login or portal, and a separate Admin role
  - File/photo attachments
  - Staff emailing customers from the system, or staff reassigning claims
  - Staff seeing claims that are not assigned to them

### Users and permissions
- **Support staff:**
  - Sign in with their **own ID and password**.
  - See **only the claims assigned to them**.
  - Work on those claims: internal notes and status changes.
- **Manager / supervisor:**
  - Signs in to the CRM.
  - Sees all claims, including new ones waiting for assignment.
  - Assigns and reassigns claims, and sets their priority.
  - Can also add notes and change status, like staff.
  - Views the dashboard.
  - Opens the **"Modified" log** from the manager panel.
  - Manages staff accounts and settings, such as the category list.
- **Customer:** no login. Submits the web form and receives emails.

### Workflows
1. The customer clicks a **"Claim" button on the company website**, which opens the app's claim page. They fill in and submit the **web form**. The claim starts as **New** with **Medium** priority, and the overdue clock starts.
2. The customer receives a **unique claim number** on screen and an **email confirmation with that claim number**.
3. A manager signs in, sees the new claim, and **manually assigns** it to a support staff member. The manager may change its priority.
4. The assigned staff member signs in with their own ID and password and sees the claim under their name. Staff work the claim: **New → In progress → Resolved**. The customer receives an email when it is Resolved.
5. A Resolved claim is **automatically Closed 7 days** after it was resolved.
6. If the customer reports the problem again within those 7 days, by phone or email outside the system, a staff member moves the claim **back to In progress** by hand. This stops the auto-close timer.

### Rules
- Overdue limits by priority, counted **from submission**:
  - **High:** 24 hours
  - **Medium:** 3 days
  - **Low:** 7 days
- A claim is overdue only **after** its limit has passed. For example, a High claim at exactly 24:00:00 is still on time, and anything after that is overdue.
- New claims default to **Medium** priority until the manager changes it.
- If the manager changes a claim's priority, the deadline is **recalculated with the new priority's limit, still counted from the submission time**.
- Resolved and Closed claims are never overdue. A claim moved back to In progress is checked again.
- Every change in the system is recorded in the **"Modified" log**, which only the manager sees.

### Data
- Web form fields:
  - Name, email and phone
  - Category (dropdown)
  - Description
  - Order or product number
- **Required fields:** name, email, category and description. Phone and order/product number are optional.
- The claim page has **spam protection (CAPTCHA)** that the customer must pass before submitting.
- Each claim also keeps:
  - Claim number
  - Status
  - Priority
  - Assigned staff member
  - Internal notes
  - Submission and resolution times

### Features
- **Dashboard:**
  - Count of claims per status (New / In progress / Resolved / Closed)
  - List of overdue claims, highlighted
  - Breakdown of claims by category (counts all claims in every status, from the start)
  - Dashboard figures come from the real claim data and are recalculated each time the page is opened or refreshed.
  - Average resolution time (from submission to Resolved)
- **Staff actions on a claim:**
  - Add an internal note (customers never see it)
  - Change the status
- **Customer emails:**
  - Confirmation with the claim number on submission
  - One email when the claim becomes Resolved
  - No emails for other status changes
- **Language:**
  - All screens and emails are available in **English and Japanese**.
  - Each user can switch between the two languages.

### Quality
- Small scale: **fewer than 50 claims per day** and **fewer than 10 staff**. A simple setup is enough.

### Constraints
- Hosted on **Google Cloud** (App Engine or Cloud Run, to be chosen in the spec).

## Open questions
- None.

## Interview log
- 2026-12-21 — Topic received: "Customer Claim CRM dashboard banate chai." File created.
- 2026-12-21 — Round 1: claim type, users, intake channel and success goal settled.
- 2026-12-21 — Round 2: status flow, manual assignment, priority-based overdue and email confirmation settled.
- 2026-12-21 — Round 3: overdue limits (24h/3d/7d from submission), form fields, 7-day auto close, and manager-managed accounts settled.
- 2026-12-21 — Round 4: dashboard contents, staff actions, default Medium priority and the "only after the limit" boundary settled.
- 2026-12-21 — Round 5: average resolution time added (resolves the goal vs dashboard gap), manual reopen, Resolved-only status email, and the English + Japanese switch settled.
- 2026-12-21 — Round 6: Google Cloud hosting and small scale (<50 claims/day, <10 staff) settled.
- 2026-12-21 — Final review: goal, scope, users and workflow all confirmed. No conflict between features and exclusions. Three minor permission and overdue questions left open for the spec. Status set to Complete.
- 2026-12-21 — Spec questions settled: manager can reassign, add notes and change status; Resolved and Closed claims are never overdue.
- 2026-12-22 — User described the full flow: website "Claim" button opens the claim page; staff sign in with their own ID and password and see only claims assigned to them; every change appears in the manager's "Modified" log.
- 2026-12-22 — Open questions closed: required fields stay as designed (name, email, category, description); priority change recalculates the deadline from submission time; CAPTCHA required on the claim page.
- 2026-12-22 — Dashboard: figures recalculated on page open/refresh; category breakdown counts all claims in every status.
