# Sprint 7 Payments: One-Time Course Purchase with Cardcom

*   **Author:** Orel (developer), drafted with Claude
*   **Owner:** Kobi (site owner)
*   **Status:** Draft (reviews in `docs/designs/reviews/sprint-7/`)
*   **Date:** 2026-12-28

--------------------------------------------------------------------------------

## Overview

Sprint 7 of [`CLAUDE-IMPLEMENTATION-PLAN.md`](../../CLAUDE-IMPLEMENTATION-PLAN.md) ("רכישה חד־פעמית, מסמכים וקהילה", one-time purchase, documents and community) lets a signed-in student buy a course on the site and get access without anyone at Alpha Dog doing anything by hand.

The payment provider is Cardcom (API v11), chosen by Orel and Kobi on 2026-12-28 (`decisions.md #12`): its test company is set up, and Kobi's real terminal is connected at launch. Cardcom's rules and unknowns are in [cardcom.md](../cardcom.md) and in the `cardcom` skill ([SKILL.md](../../.claude/skills/cardcom/SKILL.md)). The project's architecture rules are in [CLAUDE.md](../../CLAUDE.md). Open decisions are numbered in [decisions.md](../decisions.md) and cited here as `decisions.md #N`.

The flow, in one line: the server creates an order at the server's price, sends the buyer to Cardcom's hosted payment page, and opens the course only after it has asked Cardcom itself whether the payment went through (`LowProfile/GetLpResult`). Cardcom produces the tax document and emails it to the buyer.

This design covers:

1.  **Checkout.** `/checkout/[courseSlug]` creates the order and sends the buyer to Cardcom. `/checkout/result` shows that order's status.
2.  **Payment confirmation.** A webhook route receives Cardcom's notice, verifies it with `GetLpResult`, and marks the order paid and creates the entitlement in one database transaction.
3.  **Documents.** One Cardcom document per paid order; its number is stored on the order and shown to the buyer.
4.  **History screens.** `/account/purchases` for the buyer and `/admin/orders` for Kobi.
5.  **Refunds.** Kobi refunds in Cardcom's own dashboard, which also handles the credit document, then clicks "סמן כהוחזר" ("mark as refunded") on the order at `/admin/orders`. That ends only the entitlement created by that order.
6.  **Anomalies.** A payment that Cardcom reports as paid but the site cannot apply cleanly is recorded on the order and listed first at `/admin/orders`.
7.  **Course group link.** A WhatsApp group link shown to students with active access. Kobi adds and removes members by hand.

### What exists today (Sprint 6)

The Sprint 6 work this builds on is on branch `feat/sprint6-learn-access`, not yet merged to `main`. `/learn` shows any course for which the student has an active entitlement, enforced by RLS through `private.has_course_access(course_id)`. The existing `entitlements` table has:

*   `kind`: an enum, `trial`, `purchase` or `subscription`. Only `purchase` rows with a `course_id` open a course today.
*   `course_id`, `starts_at`, `ends_at` (with a check that `ends_at > starts_at`); a row is active while `now()` is between them.
*   `source`: free text written by server code. The manual grant at `/admin/students` writes `kind = 'purchase'` and `source = 'admin-grant:<admin id>'`.

Sprint 7 adds the code that creates such a row automatically, plus an `order_id` column that tells a purchase apart from a manual grant. The manual grant stays, for gifts, payments received some other way, and faults.

Sprint 5 (leads from `/training-assessment` and WhatsApp delivery) is independent of this design: nothing here uses it, and it uses nothing here.

## The Problem

Today a student pays through a generic Isracard Pay360 link on Kobi's landing page. Nothing connects that payment to a site account. Kobi has to notice the payment, find the buyer's registered email and open the course at `/admin/students`. Until he does, the buyer has paid and sees "אין לך כרגע גישה" ("you don't have access right now"). Every sale waits for a manual grant by Kobi, with no limit on the delay. The site keeps no order, no amount, no document number and no refund record.

What makes this harder than "redirect to a payment page":

*   **The success page proves nothing.** Cardcom says not to rely on it: the buyer can close the window before it loads, and anyone can type its address. Access must come from our server's own question to Cardcom, not from the browser.
*   **The webhook body is undocumented and can repeat.** Cardcom retries the webhook up to 7 times, over about a day, until it gets HTTP 200. The same payment can arrive more than once, or late. Each must change nothing the second time.
*   **Money and access must move together.** An order marked paid without an entitlement, or an entitlement without a paid order, is a support case. Both must be written in one transaction.
*   **A paid buyer must not be stuck unseen.** Anything that charges a buyer without opening the course (a mismatch, a second purchase, a stuck confirmation) must reach Kobi's screen.
*   **There is no test mode on a real terminal.** Every call on Kobi's real terminal charges real money. Testing runs only on Cardcom's separate test company ("חברת בדיקות - אלפא דוג"), whose keys are set in Netlify's Previews and Branches deploy contexts. The production site (Netlify's "Live app" context) gets the real keys only at launch.
*   **A refund must not take away more than it should.** A student may hold access from a manual grant and from a purchase at the same time. Refunding the purchase ends only the purchase's entitlement.
*   **Kobi works from his phone.** `/admin/orders` must work at 360px, and "mark as refunded" sits behind a two-click confirmation.

## Goals

*   **A test-company purchase opens the course.** A signed-in student who pays on the test company's hosted page gets an active `purchase` entitlement for that course, and every published lesson of it opens at `/learn`, without any admin action.
*   **The price comes only from the server.** The order's amount is `courses.price_agorot` at the moment the order is created, in agorot, currency ILS. Nothing the browser sends changes it.
*   **Access opens only after verification.** The entitlement is created only after `GetLpResult` returns success for that order's `LowProfileId`, with a matching amount, currency and order reference, and a transaction id that has not been used before.
*   **Duplicate, late and forged notices are harmless.** Any webhook call for an order that is already settled returns HTTP 200 and changes nothing. A forged call cannot open anything, because Cardcom's answer decides; it also gets 200, since the site cannot tell it apart from a real one.
*   **Every verified payment reaches Kobi's screen.** A payment that `GetLpResult` reports as paid but that cannot be applied cleanly (amount or currency mismatch, a transaction id already used, a second purchase of a course the buyer already holds, no document number) is stored on the order with `needs_review` and listed first at `/admin/orders`.
*   **One document per paid order.** Cardcom creates one tax document with the charge and emails it to the buyer. Its number is stored on the order and shown at `/account/purchases`.
*   **The buyer sees one of four states.** `/checkout/result` shows "paid", "payment not completed", "still being confirmed" or "payment received, we're checking it", for the signed-in buyer's own order only.
*   **Kobi sees every order.** `/admin/orders` lists orders with buyer, course, amount, status, date and document number, at 360px and on desktop.
*   **Marking a refund ends only the order's entitlement.** "Mark as refunded" ends only the entitlement that this order created. A second click changes nothing.
*   **No second order for a course with active access.** A student with active access to a course is not sent to pay for it again.

## Non-Goals

*   **Refunds through the API** (`Transactions/RefundByTransactionId`) and the credit document that would go with them. Kobi refunds in Cardcom's dashboard. API refunds can be added later; the `order_id` link keeps that path open.
*   **Subscriptions, saved cards and recurring charges.** Sprint 9, full launch only.
*   **A payment form on our own site** (Cardcom's `Do3DSAndSubmit` or an iframe of our own). Card details never touch our servers; the hosted page is required by the plan.
*   **Coupons, discounts, bundles, or more than one course per order.**
*   **Guest checkout.** The plan says the order belongs to the signed-in student, so the buyer registers or signs in first.
*   **Self-service refunds by the student.** The student asks Kobi.
*   **Automatic WhatsApp group membership.** The site only shows the group link; Kobi approves and removes members by hand, as the plan says.
*   **Building our own tax documents.** Cardcom produces and emails them.
*   **Charging on the real terminal in this sprint.** Development and the finish line run on the test company only.

## Open Questions

Values that depend on an answer are marked **[open]** in this document. Each lives in one constant, so a later answer changes a single line.

*   **Access length after purchase** (`decisions.md #14`): Kobi's landing page promises 24 months. Is that the rule for every course, and does it start at payment?
*   **Which tax document** (`decisions.md #13`): a tax invoice and receipt (`TaxInvoiceAndReceipt`) is possible only if Kobi's business is an עוסק מורשה (a VAT-registered business); an עוסק פטור (VAT-exempt, small business) issues a receipt only. Needs Kobi's answer, then a check that the document module is active on both companies.
*   **Business details on the document** (`decisions.md #3`): legal name, business number and address, which Cardcom prints on the document.
*   **Refund policy:** [cardcom.md](../cardcom.md) records 14 days if the course was not opened, minus 5%. Is that Kobi's final policy, and how is "opened" measured? This does not block code: Kobi applies it in Cardcom's dashboard.
*   **Installments and payment methods:** does Kobi allow installments at 97 ₪, and which methods (Bit, Apple Pay, Google Pay) are open on his terminal? Payment methods are a terminal setting. Single payment needs no field; installments, if Kobi wants them, are one more `createLowProfile` field added then.
*   **WhatsApp group link:** one group per course, or one for all buyers?
*   **Cardcom behaviour to check on the first test-company runs**, recorded in `docs/cardcom.md`: the webhook body (the design does not read it); the `GetLpResult` codes for paid, declined, unfinished and expired pages; what a second fetch of the same `LowProfileId` returns; whether a declined card leaves the hosted page open for another try; whether `DocumentUrl` works.

## Risks & Mitigations

| Risk | Mitigation or acceptance |
|---|---|
| A second `GetLpResult` fetch for the same `LowProfileId` returns an error (the skill says Cardcom asks not to fetch a result again once it is marked as fetched) | Only a documented decline code counts as `not_paid`. Any other non-success answer counts as `unfinished`: nothing is written, and the webhook answers 503 so Cardcom retries. If the retries run out, the order reaches the stuck window at `/admin/orders`. `claim_order_check` stops two callers fetching at the same moment |
| Unauthenticated webhook calls or result-page reloads make unlimited calls to Kobi's terminal | `claim_order_check` allows one Cardcom call per order per 10 seconds, and none for an order that is settled or needs review |
| Cardcom is unreachable at checkout: `create_order` succeeds, `createLowProfile` fails | The action shows an error and does not redirect. The order stays `pending` with no `LowProfileId`; nobody can pay it, so it opens nothing |
| `createLowProfile` succeeds but `set_order_low_profile` fails | The same: the action errors before the redirect, so the buyer never reaches the page |
| The site is down for all of Cardcom's 7 webhook retries | The result page confirms on the buyer's return. Otherwise the order shows at `/admin/orders` with a "check with Cardcom" button while it is 30 minutes to 48 hours old |
| Two tabs give two payable pages | `create_order` reuses the buyer's own pending order while its page is under 15 minutes old (Cardcom's page timer is 20). A second payment that still gets through is recorded and flagged `duplicate_purchase` for a refund |
| Kobi revokes a manual grant at `/admin/students` while the student also holds a paid purchase of the course | `revokeAccess` ends only rows with `order_id is null`. Purchase access ends only through "mark as refunded" |
| Kobi refunds in Cardcom but forgets to mark the order | The buyer keeps access. Accepted (Orel); the note next to the button and `docs/admin-setup.md` remind him |
| A chargeback (a dispute started by the card issuer) | The same manual path as a refund: Kobi marks the order refunded |
| The document email fails to send | `GetLpResult` does not report email delivery, so the site cannot detect it. The buyer sees the document number at `/account/purchases`, and Kobi resends from Cardcom's dashboard on request |
| A Cardcom call hangs | Each call has a 15-second timeout, under Netlify's default 26-second function limit (to be checked when deploying) |

### Where test data lives

There is one hosted Supabase project (`gunhdrzojtwhygdovhna`), used by production, Deploy Previews and the integration tests. So test-company orders and entitlements land in the production database, next to real students. They are made only on a draft test course, by test accounts, and deleted after each manual run. After launch, Deploy Previews keep the test company's keys and keep writing test orders to the same database, until a separate test project exists (`decisions.md #28`). Transaction ids from the two Cardcom companies are not guaranteed to differ, so every order stores its terminal number, uniqueness is per terminal, and each deploy confirms only its own terminal's orders.

### Admin-client exception

`confirmPayment` uses the service-role (admin) client, and `/checkout/result` is reachable by any signed-in student. This is a new exception to the admin-client rule in CLAUDE.md, which today allows the admin client only for webhooks, admin assignment, delivery jobs, `apply_video_status` and `/admin/students`. The page calls `confirmPayment` only with an order id it has just read through the user's own session (RLS), and Cardcom's answer, not the user, decides the outcome. CLAUDE.md will be updated to add the Cardcom webhook, this call, and the admin order actions.

### Launch gates

No real charge before all of these are done:

*   **Supabase moved to US East (Ohio)** (`decisions.md #35`): done right before Kobi is told he can launch, while the database holds no real orders.
*   **Supabase Pro** (`decisions.md #24`): backups and no pausing. The free plan pauses a project after a week without activity, which would make webhooks fail, and keeps no backups of payment records.
*   **Email confirmation at sign-up, with our own SMTP** (`decisions.md #20`). Without it, someone can register first with a buyer's email address without owning it. If the buyer later pays on that account, or is given access to it, the stranger holds the password and the course. How it is built is decision #20's scope.
*   **Terms, privacy and refund texts** (`decisions.md #15`) and an accessibility statement, linked from the checkout page.
*   **No test-company orders left in production at go-live.** Delete every test order and its entitlements before the real terminal goes live. Test orders that previews create afterwards are kept apart by `cardcom_terminal` (see [Where test data lives](#where-test-data-lives)).
*   **Kobi's real terminal keys** in the Live app context only.

## Technical Plan (Architecture)

### Flow

```text
 Buyer (signed in)            Our server (Netlify)                    Supabase                 Cardcom
 ─────────────────            ────────────────────                    ────────                 ───────
 /courses/[slug] "לרכישה"
   └─> /checkout/[slug] ─────> checkout action ── create_order() ───>  orders: pending
                                  │                                    (price read in the DB)
                                  └── LowProfile/Create ─────────────────────────────────────>  hosted page URL
   <── redirect to Cardcom page <─┘   (ReturnValue = order id,
                                       WebHookUrl = /api/webhooks/cardcom?order=<id>)
 pays on Cardcom's page ────────────────────────────────────────────────────────────────────>  charge + document
                                                                                               │
                               /api/webhooks/cardcom?order=<id>  <──── webhook (up to 7 tries) ┘
                                  └── confirmPayment(order id)
                                        ├── LowProfile/GetLpResult ──────────────────────────>  the real result
                                        └── confirm_order_payment() ─>  orders: paid +
                                                                        entitlements row,
                                                                        one transaction
 lands on /checkout/result?order=<id>
   └── page reads the order; if still pending, it runs the same confirmPayment(order id)
```

Two entry points, one verification. The webhook and the result page both call one server function, `confirmPayment(orderId)`. It never reads the webhook body or the redirect's query string for payment facts: it loads our order, asks Cardcom with `GetLpResult` for that order's `LowProfileId`, and hands the answer to one database function. So the result page does not have to wait for the webhook, and a buyer who closes the window is still confirmed when the webhook arrives.

### Order states

Three states: `pending`, `paid`, `refunded`.

*   There is no `failed` state. A declined or abandoned payment leaves the order `pending`, which opens nothing. If the buyer then pays on the same hosted page, the order is still `pending` and confirms normally. The result page shows "payment not completed" from Cardcom's live answer, without saving it.
*   `paid` to `refunded` happens only through "mark as refunded".
*   Separately from the state, `needs_review` (boolean) and `review_reasons` (a list) mark an order that Kobi must look at. Only `confirm_order_payment` sets them, and only on a successful `GetLpResult` that cannot be applied cleanly; an unclear or unfinished answer never sets them. Kobi clears them.

### Data model

**`orders`** (new private table):

| Column | Type | Notes |
|---|---|---|
| `id` | uuid, primary key | Sent to Cardcom as `ReturnValue` and in the webhook URL |
| `user_id` | uuid, references `profiles` (`on delete restrict`), not null | The buyer. Orders are tax records and are kept; deleting a buyer's account is handled by hand (a future decision) |
| `course_id` | uuid, references `courses` (`on delete restrict`), not null | |
| `course_title` | text, not null | Snapshot for history, in case the course is renamed |
| `amount_agorot` | integer, not null, > 0 | Copied from `courses.price_agorot` inside `create_order` |
| `currency` | text, not null, check = `'ILS'` | |
| `status` | enum `order_status`: `pending`, `paid`, `refunded` | |
| `cardcom_terminal` | integer, not null | The terminal the order was made on (test company or real) |
| `cardcom_low_profile_id` | text | Set right after `LowProfile/Create`. Unique per terminal |
| `cardcom_page_url`, `page_created_at` | text, timestamptz | The hosted page, kept so a second click returns to it |
| `cardcom_transaction_id` | text | Set when paid. Unique per terminal: one charge cannot settle two orders |
| `document_number` | text | From `GetLpResult`. The document link is added once a test run shows that `DocumentUrl` works (the skill reports it may not) |
| `last_checked_at` | timestamptz | Last call to Cardcom for this order; limits repeat calls |
| `needs_review` | boolean, not null, default false | Set on any anomaly |
| `review_reasons` | text[], not null, default `{}` | Any of `mismatch`, `transaction_reused`, `duplicate_purchase`, `no_document` |
| `created_at`, `updated_at`, `paid_at`, `refunded_at` | timestamptz | `updated_at` kept by the shared trigger, like the other tables |

**`entitlements`** gets one new column: `order_id uuid unique references orders`. A purchase entitlement points at the order that created it, so "mark as refunded" ends exactly that row (`where order_id = $1`) and never a manual grant for the same course (whose `order_id` is null). Purchases write `source = 'order'`. The reverse holds too: revoking a manual grant at `/admin/students` (`revokeAccess`) ends only rows with `order_id is null`, never a paid purchase. Today it ends every active `purchase` row for the user and course, so this is a change to existing code.

Access starts at confirmation (`now()`), not at Cardcom's payment time, so a late confirmation gives the buyer slightly more time. A buyer who also holds a manual grant gets a second row that overlaps it, not an extension.

**`course_groups`** (new private table): `course_id` (primary key), `whatsapp_url`. The group link cannot be a column on `courses`, because every column of a published course is public. RLS lets a user read the row only with `private.has_course_access(course_id)`. Until Kobi decides between one group per course and one for all, rows are added by SQL.

**RLS on `orders`:** the buyer selects their own rows, and admin selects all. Nobody inserts or updates directly: every write goes through the database functions below.

### Database functions (one migration)

All are `security definer`, `set search_path = ''`, like the Sprint 6 helpers. Execute is revoked from `public` and `anon`, and also from `authenticated` for every function marked `service_role` only, because Supabase grants `authenticated` execute on new functions by default. The database is the authoritative check for amount, currency and `LowProfileId`; the TypeScript side checks Cardcom's response codes and the order reference.

*   **`create_order(p_course_id uuid, p_terminal integer) returns table (id uuid, page_url text)`**, executable by `authenticated` only.
    *   Reads `auth.uid()`; checks that the course is published and has a price; refuses if the user already has active access to it (`private.has_course_access`).
    *   Returns the user's own `pending` order for this course and terminal when its page was created less than 15 minutes ago, so checkout can return to the same page.
    *   Otherwise inserts a `pending` order with the price and title read from `courses`. The browser never sends an amount.
*   **`set_order_low_profile(p_order_id uuid, p_low_profile_id text, p_page_url text)`**, executable by `authenticated`. Only the order's owner, only while `pending`, and only once. The page URL must start with `https://secure.cardcom.solutions/`, because checkout later redirects to it. Sets `page_created_at = now()`.
*   **`claim_order_check(p_order_id uuid) returns boolean`**, `service_role` only. One atomic update: it sets `last_checked_at = now()` only if the order is `pending`, has no `needs_review`, and was not checked in the last 10 seconds. It returns whether the caller may call Cardcom.
*   **`confirm_order_payment(p_order_id, p_low_profile_id, p_transaction_id, p_amount_agorot, p_currency, p_document_number, p_access_months) returns text`**, `service_role` only. In one transaction it locks the order row (`for update`) and then:
    *   **The order is not `pending`:** returns its stored status (`'already_paid'` or `'refunded'`) and changes nothing.
    *   **`LowProfileId`, amount or currency differ from the order:** leaves it `pending`, adds `mismatch`, sets `needs_review`, and returns `'mismatch'`.
    *   **Otherwise:** sets `paid`, the transaction id, the document number and `paid_at`, and inserts the `purchase` entitlement (`order_id`, `course_id`, `source = 'order'`, `starts_at = now()`, `ends_at = now() + p_access_months months`). Returns `'paid'`. It also flags, without blocking:
        *   `duplicate_purchase`, when the order's user already had an active `purchase` entitlement for this course from any source, a manual grant included. The lookup uses `orders.user_id` directly, never `private.has_course_access`, which reads `auth.uid()` and is null under `service_role`.
        *   `no_document`, when the document number is empty.
    *   **The transaction id is already used by another order on this terminal:** the function catches the unique violation, adds `transaction_reused`, sets `needs_review`, and returns `'conflict'`.
*   **`mark_order_refunded(p_order_id) returns text`**, `service_role` only, called from an admin-checked server action. It locks the order. If it is `paid`, it sets `refunded` and `refunded_at`, and ends the order's entitlement (`ends_at = now()` where `order_id` matches, if still active). Any other state returns `'not_paid'` and changes nothing, so a second click is harmless.
*   **`clear_order_review(p_order_id)`**, `service_role` only, admin action. Clears `needs_review` once Kobi has dealt with it.

### Server code

*   **`src/lib/cardcom.ts`** (`server-only`). Two calls, each with a 15-second timeout: `createLowProfile` and `getLpResult`. Neither needs the API password, so the app uses only `CARDCOM_TERMINAL` and `CARDCOM_API_NAME`. `CARDCOM_API_PASSWORD` is removed from Netlify; it is needed only if API refunds (Alternative G) are built. The module never logs keys, card data or full Cardcom responses. Amount conversion is in one place: `agorot / 100` with 2 decimals on the way out, `Math.round(amount * 100)` on the way in.
*   **`src/lib/payments.ts`** (`server-only`): `confirmPayment(orderId)`.
    1.  It loads the order with the admin client. If the order is on another terminal, it returns `other_terminal`. If it is `paid` or `refunded`, it returns `already_paid` or `refunded`; if it is `pending` with `needs_review`, it returns `in_review`. None of these calls Cardcom.
    2.  If there is no `LowProfileId`, it returns `unfinished`.
    3.  It calls `claim_order_check`; if the claim fails, it returns `unfinished` without calling Cardcom.
    4.  It calls `getLpResult`. A documented decline code maps to `not_paid`. Any other non-success answer maps to `unfinished`. Neither writes anything. The code list will be written in `docs/cardcom.md` after the first test runs.
    5.  For a success, it checks Cardcom's two `ResponseCode` values, that `ReturnValue` equals the order id and that a transaction id is present, then calls `confirm_order_payment`. It never writes anything for `not_paid` or `unfinished`.
*   **Checkout, `/checkout/[courseSlug]`.** The page shows the course, the price, links to the terms, and one "לתשלום" ("to payment") button (a server action).
    *   The action calls `create_order` with the current terminal.
    *   If the order already has a page, it redirects there.
    *   Otherwise it calls `createLowProfile`, with absolute URLs built from the request's own host (so each Deploy Preview gets its own webhook), and with:
        *   `ReturnValue` = order id;
        *   `SuccessRedirectUrl` and `FailedRedirectUrl` = `/checkout/result?order=<id>`;
        *   `WebHookUrl` = `/api/webhooks/cardcom?order=<id>`;
        *   the `Document` block (the part of the Create request that tells Cardcom which tax document to issue, to whom, and to email it), with the buyer's `profiles.full_name` (or the email when the name is empty) and account email.
    *   Then it calls `set_order_low_profile` and redirects to Cardcom's URL.
    *   `/checkout` is already a guarded path in `src/lib/auth/guard.ts`, so a guest goes to `/login` and comes back.
*   **Result, `/checkout/result?order=<id>`.** It reads the order through the user's session, so RLS shows only the buyer's own order. If it is `pending` and has a `LowProfileId`, it runs `confirmPayment` once and reads the order again. It shows one of four states (the full mapping from each result is in step 11 of the implementation plan):
    *   "paid", with a link to `/learn/[courseSlug]`;
    *   "payment not completed", with a link back to checkout;
    *   "still being confirmed", with a refresh link;
    *   for a `pending` order with `needs_review`: "התשלום התקבל ואנחנו בודקים אותו, קובי ייצור איתך קשר" ("payment received, we're checking it, Kobi will contact you").

    The page never runs inside `"use cache"`. It writes on GET on purpose. Nothing inside the site links to it (only Cardcom's redirect does), so no prefetch triggers it, and `claim_order_check` limits repeats. Its use of the admin client is the exception described under [Admin-client exception](#admin-client-exception).
*   **Webhook, `GET` or `POST /api/webhooks/cardcom?order=<id>`** (both, until a test run shows Cardcom's method). It ignores the body and calls `confirmPayment(order)`.
    *   200 when processing ended: `paid`, `already_paid`, `refunded`, `in_review`, `mismatch`, `conflict`, `not_paid`, `other_terminal`, an unknown order id or a malformed one. Cardcom stops retrying.
    *   503 for `unfinished`, so Cardcom's retry schedule checks the order again later.
    *   500 when Cardcom or Supabase could not be reached, so Cardcom retries.
    *   No shared secret in the URL: a forged call can only make us ask Cardcom about our own order, at most once per 10 seconds, and Cardcom's answer decides.

### Stuck orders

An order with a `LowProfileId` that is still `pending` 30 minutes to 48 hours after its page was created (Cardcom's retries last about a day) shows its age and a "בדיקה מול Cardcom" ("check with Cardcom") button at `/admin/orders`, which runs `confirmPayment` once. Older pending orders are abandoned and show only their age. There is no scheduled job in this sprint (Alternative J).

### Refund

1.  Kobi refunds in Cardcom's dashboard, fully or partly. Cardcom handles the money and the credit document.
2.  At `/admin/orders` he clicks "סמן כהוחזר" ("mark as refunded") on that order, behind a two-click confirmation like the revoke button at `/admin/students`.
3.  `mark_order_refunded` sets `refunded` and ends the order's entitlement. A manual grant for the same course is not touched.

A refund in Cardcom's dashboard does not reach the site by itself: until Kobi marks the order, the buyer keeps access. The screen says so next to the button. A chargeback follows the same path.

### Screens

*   **`/account/purchases`:** the buyer's paid and refunded orders, newest first: course, amount, date, status and document number. Pending orders are not shown: an abandoned payment page would read as a stuck payment. Kobi sees them at `/admin/orders`.
*   **`/admin/orders`** (replaces today's stub): one list, orders that need review first, then newest first, with buyer email, course, amount, status, date, document number and review reasons; a pending order also shows its age. Actions: "mark as refunded", "check with Cardcom" on a pending order inside the stuck window, "סמן כטופל" ("mark as handled") on review rows. Readable at 360px.
*   **`/learn/[courseSlug]`:** shows the WhatsApp group link from `course_groups` when one is set.
*   **The public course page `/courses/[courseSlug]`:** a "לרכישה" ("buy") button to `/checkout/[courseSlug]`.

UI work on these screens goes through `/impeccable`, the project's design skill (`.claude/skills/impeccable`), which CLAUDE.md requires for any UI work.

## Alternatives Considered

### Alternative A: Keep the generic payment link and match payments by hand

Keep today's Isracard Pay360 link (or a Cardcom "payment page" link made in the dashboard, with no API), and let Kobi open access at `/admin/students` after he sees each payment.

*   **Pros**: No code.
*   **Cons**: Every sale waits for Kobi. Nothing links the payment to the site account, so Kobi has to match names or emails by hand, and a typo opens the course to the wrong person. The site has no order history and no refund record. It does not meet the plan's Sprint 7 finish line (a purchase opens the course without an admin action).
*   **Reason for Rejection**: the plan requires automatic access. The manual grant stays only for exceptions.

### Alternative B: Grant access from the webhook body, without GetLpResult

Read the payment result from the body of Cardcom's webhook and open access directly, saving one call to Cardcom.

*   **Pros**: One HTTP call fewer per purchase; slightly simpler code.
*   **Cons**: Cardcom requires a server-side check after the webhook, and its body is undocumented. Anyone who learns the webhook address could post a fake "paid" body and get a course. Protecting against that would need a shared secret and signature that Cardcom does not document.
*   **Reason for Rejection**: it breaks Cardcom's own rule and the plan's rule that the webhook checks event, order, amount and currency against the provider. `GetLpResult` costs one call and makes a forged webhook harmless.

### Alternative C: Open access from the success page redirect

Treat the buyer's arrival at `/checkout/result` (Cardcom's `SuccessRedirectUrl`) as proof of payment, with no webhook.

*   **Pros**: No webhook route; the buyer sees access at once.
*   **Cons**: Anyone can type the success address. A buyer who closes the window before the redirect never gets access. Cardcom says explicitly not to rely on the success page.
*   **Reason for Rejection**: in this design the result page only triggers the same `GetLpResult` check as the webhook; it is a faster path, not a source of truth.

### Alternative D: Write the order and the entitlement from app code, not a database function

Do the payment confirmation in TypeScript: update the order, then insert the entitlement, with two calls from the admin client.

*   **Pros**: Logic stays in one language, easier to unit test with the fake Supabase client.
*   **Cons**: Supabase's client has no multi-statement transaction. If the second call fails, the order is paid without access, or the reverse. Two webhook retries arriving together can both pass a "still pending?" check and create two entitlements; only a row lock inside the database closes that race.
*   **Reason for Rejection**: the plan requires the order and the entitlement to change together and duplicate events to be harmless. A `security definer` function with `select ... for update` gives both.

### Alternative E: Link the entitlement to the order through the existing `source` text column

Write `order:<id>` into `entitlements.source` instead of adding an `order_id` column.

*   **Pros**: No schema change to `entitlements`.
*   **Cons**: Free text has no foreign key and no unique index, so nothing stops two entitlements for one order, and a refund would match on a string. A typo in the format silently breaks refunds.
*   **Reason for Rejection**: a refund must end exactly the entitlement its order created, and a unique foreign key enforces that in the database.

### Alternative F: Our own card form (Cardcom `Do3DSAndSubmit` or a self-built iframe)

Collect the card details on our own page and send them to Cardcom.

*   **Pros**: Full control of the page's look; the buyer never leaves the site.
*   **Cons**: Card details would pass through our page, which adds PCI DSS scope (SAQ A-EP or higher instead of SAQ A). The plan requires a hosted checkout. Cardcom's hosted page can already be styled in its dashboard (the "custom page v5" editor, see [cardcom.md](../cardcom.md)).
*   **Reason for Rejection**: the plan requires hosted checkout, and the hosted page keeps card data off our servers.

### Alternative G: Refund through the API from `/admin/orders`

Kobi clicks "refund" on the site, which calls `Transactions/RefundByTransactionId`, records the refund and ends the entitlement.

*   **Pros**: One place for Kobi; the site always knows about refunds.
*   **Cons**: Needs the API password on the server, a `refund_pending` state and a manual resolution screen for timeouts (a timeout does not say whether the money moved, and a retry could refund twice), plus a separate `CancelDoc` or credit-document call, since `RefundByTransactionId` creates no document. Refund volume is unknown, and Kobi has not confirmed the policy.
*   **Reason for Rejection**: Cardcom's dashboard already does the refund and the document. The site only needs to end the entitlement. API refunds can be added if refunds become frequent.

### Alternative H: Create the order with the service-role client in the checkout action

Let the checkout server action insert the order with the admin client (`src/lib/supabase/admin.ts`), instead of a `create_order` function that runs with the buyer's session.

*   **Pros**: No new database function; the price check stays in TypeScript.
*   **Cons**: The service-role key bypasses RLS. A bug in the action (a wrong user id, a price read from the form) would not be caught by the database.
*   **Reason for Rejection**: `create_order` reads `auth.uid()` and the price inside the database, so the buyer can create only their own order at the real price.

### Alternative I: A new order on every click

Let each "לתשלום" click create a new order and a new Cardcom page.

*   **Pros**: Simpler `create_order`; no page URL to store.
*   **Cons**: Two tabs, or a back-and-retry, give two live payment pages that can both be paid. The duplicate is caught only after the money is taken.
*   **Reason for Rejection**: returning to the same page while it is still open prevents most double charges before they happen; `duplicate_purchase` catches the rest.

### Alternative J: A scheduled reconciliation job

A Netlify scheduled function that runs `confirmPayment` on stuck pending orders every few minutes.

*   **Pros**: No manual click; stuck orders settle on their own.
*   **Cons**: One more deployed job to watch, for a case not seen yet. The webhook retries and the result page already cover the usual paths.
*   **Reason for Rejection**: the "check with Cardcom" button covers it for now. If stuck orders appear in practice, the job runs the same `confirmPayment`.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

Work order: database, then the Cardcom client and the confirmation function with their unit tests, then the routes, then the screens. Each numbered group below is one reviewable step. Values marked **[open]** stay in one constant each until Kobi answers. "Cardcom page" below always means the hosted LowProfile payment page; "result page" means `/checkout/result`.

### Target Files to Create/Modify

#### 1. `supabase/migrations/<ts>_orders_payments.sql` (Create)

*   **Type / Scope**: Postgres migration, created with `pnpm exec supabase migration new orders_payments`.
*   **Proposed Changes**:
    *   Enum `public.order_status` (`pending`, `paid`, `refunded`).
    *   Table `public.orders` with the columns in [Data model](#data-model). Checks: `amount_agorot > 0`, `currency = 'ILS'`, `review_reasons <@ array['mismatch','transaction_reused','duplicate_purchase','no_document']`. Unique indexes on `(cardcom_terminal, cardcom_low_profile_id)` and `(cardcom_terminal, cardcom_transaction_id)`. Index on `(needs_review desc, created_at desc)`. `updated_at` trigger with `public.set_updated_at()`, like the other tables.
    *   `alter table public.entitlements add column order_id uuid unique references public.orders on delete restrict`.
    *   Table `public.course_groups (course_id uuid primary key references courses on delete cascade, whatsapp_url text not null check (whatsapp_url like 'https://chat.whatsapp.com/%'))`.
    *   **Row level security and table grants**, following the repo's explicit-grant convention (`20261129140932`, `20261201155047`):
        *   `alter table public.orders enable row level security`; the same for `public.course_groups`.
        *   `revoke all on public.orders, public.course_groups from anon, authenticated`.
        *   `grant select on public.orders, public.course_groups to authenticated`.
        *   `grant select, insert, update, delete on public.orders, public.course_groups to service_role` (new tables give `service_role` nothing unless granted, `20261129142738`).
        *   Policies: `orders` select for `user_id = auth.uid()` or `private.is_admin()`; no insert, update or delete policies. `course_groups` select for `private.has_course_access(course_id)` or admin; no write policies.
    *   **The six functions** from [Database functions](#database-functions-one-migration), all `security definer set search_path = ''`:
        *   `create_order(p_course_id uuid, p_terminal integer) returns table (id uuid, page_url text)`. Refusals raise `order_course_unavailable` (course not published or has no price) and `order_already_has_access`. `page_url` is set only when a pending order is reused.
        *   `set_order_low_profile(p_order_id uuid, p_low_profile_id text, p_page_url text) returns void`. Raises `order_bad_page_url` unless the URL starts with `https://secure.cardcom.solutions/`.
        *   `claim_order_check(p_order_id uuid) returns boolean`.
        *   `confirm_order_payment(p_order_id uuid, p_low_profile_id text, p_transaction_id text, p_amount_agorot integer, p_currency text, p_document_number text, p_access_months integer) returns text`.
        *   `mark_order_refunded(p_order_id uuid) returns text` (`'refunded'` or `'not_paid'`).
        *   `clear_order_review(p_order_id uuid) returns void`.
    *   **Function grants.** Supabase gives `authenticated` execute on new `public` functions by default, so revoking from `public, anon` alone is not enough (compare `apply_video_status` in `20261201155047:218-221`):
        *   `revoke execute on function claim_order_check, confirm_order_payment, mark_order_refunded, clear_order_review from public, anon, authenticated`; `grant execute ... to service_role`.
        *   `revoke execute on function create_order, set_order_low_profile from public, anon`; `grant execute ... to authenticated`.
*   **Why**: the database enforces the rules that a forged or buggy caller must not skip: the price comes from the course; amount, currency and `LowProfileId` must match the order; one transaction id settles one order per terminal; one entitlement per order; a refund ends only that order's entitlement. Cardcom's response codes and the `ReturnValue` are checked in `payments.ts` (step 5) before the database is called.

#### 2. `src/lib/supabase/database.types.ts` (Modify)

*   **Proposed Changes**: regenerate after the migration is pushed: `pnpm exec supabase gen types typescript --project-id gunhdrzojtwhygdovhna > src/lib/supabase/database.types.ts`.
*   **Why**: CLAUDE.md requires it after every migration.

#### 3. `src/lib/cardcom.ts` (Create)

*   **Type / Scope**: `server-only` TypeScript module.
*   **Proposed Changes**:
    *   `createLowProfile({ orderId, amountAgorot, productName, buyer: { name, email }, urls: { success, failed, webhook } }) => { lowProfileId, url }`. Request body:
        *   `TerminalNumber`, `ApiName`, `Operation: "ChargeOnly"`, `Language: "he"`, `ISOCoinId: 1`, `Amount` (from agorot), `ReturnValue` = order id, `ProductName` = course title cut to 50 characters;
        *   `SuccessRedirectUrl`, `FailedRedirectUrl`, `WebHookUrl`;
        *   `Document`: `Name`, `Email`, `IsSendByEmail: true`, `DocumentTypeToCreate` = `DOCUMENT_TYPE`, and one `Products` line (`Description` = course title, `UnitCost` = amount, `Quantity: 1`), which sums to `Amount`.
        *   The skill marks `WebHookUrl`/`IndicatorUrl` and `DocumentTypeToCreate`/`TypeToCreate` as unverified. The code sends the first of each pair. Test run 1 shows whether the webhook arrives and the document is issued; if not, the name is changed in this one module and recorded in `docs/cardcom.md`.
    *   `getLpResult(lowProfileId) => { outcome: "paid" | "not_paid" | "unfinished", lowProfileId?, transactionId?, amountAgorot?, currency?, returnValue?, documentNumber? }`. `lowProfileId` is Cardcom's echoed value, passed to `confirm_order_payment` so the database check compares Cardcom's answer with the order.
    *   `toOutcome(response)`: `paid` only when the top-level `ResponseCode` and `TranzactionInfo.ResponseCode` are both 0; `not_paid` only for a code in `DECLINE_CODES`; anything else `unfinished`. `DECLINE_CODES` ships as an empty array **[open: filled from test run 2]**, so until then every non-success answer is `unfinished`.
    *   Currency: `TranzactionInfo.CoinId` 1 gives `'ILS'`; any other value is passed as `String(coinId)`, which the database records as `mismatch`.
    *   Shared: POST JSON to `https://secure.cardcom.solutions/api/v11/...` with a 15-second `AbortSignal.timeout`. `cardcomEnv(...names)` mirrors `muxEnv` in `src/lib/mux.ts:45-56` and throws `"<NAME> is not set (server-only, see .env.example)."`. `currentTerminal()` parses `CARDCOM_TERMINAL` as an integer. `toCardcomAmount(agorot)` and `fromCardcomAmount(amount)`.
    *   Constants: `DOCUMENT_TYPE` **[open: document type]**, default `"TaxInvoiceAndReceipt"`.
    *   `cardcom.ts` never logs the API name, card fields or whole responses; its errors log only Cardcom's `ResponseCode` and `Description`.

#### 4. `src/lib/cardcom.test.ts` (Create)

*   **Type / Scope**: Vitest unit test, `// @vitest-environment node`, `vi.mock("server-only", () => ({}))`, `fetch` mocked.
*   **Proposed Changes**:
    *   amount conversion both ways (9700 ↔ 97.00, 1 ↔ 0.01, rounding of 96.99999);
    *   `toOutcome`: both codes 0 gives `paid`; top-level 0 with a non-zero transaction code gives `unfinished`; an unknown code gives `unfinished`; an unfinished page gives `unfinished`;
    *   `CoinId` 1 gives `'ILS'`, 2 gives `'2'`;
    *   the `createLowProfile` body: `Operation`, `Language`, `ISOCoinId` 1, `ReturnValue` = order id, the three URLs, the document recipient, and a `Products` line that sums to `Amount`; a title over 50 characters is cut;
    *   a missing env variable throws an error naming it.

#### 5. `src/lib/payments.ts` (Create)

*   **Type / Scope**: `server-only` TypeScript module.
*   **Proposed Changes**:
    *   `confirmPayment(orderId) => "paid" | "already_paid" | "refunded" | "in_review" | "not_paid" | "unfinished" | "mismatch" | "conflict" | "other_terminal" | "unknown_order"`, following the steps in [Server code](#server-code). Network errors are thrown, so the webhook can answer 500.
    *   `ACCESS_MONTHS = 24` **[open: decisions.md #14]**.
*   **Why**: the webhook, the result page and the admin "check with Cardcom" button share one verification path.

#### 6. `src/lib/payments.test.ts` (Create)

*   **Type / Scope**: Vitest unit test, node environment, `server-only` mocked. The admin client is mocked with the existing pattern from `src/lib/apply-video-status.test.ts`: `const rpc = vi.fn()` and `from` inside `vi.mock("@/lib/supabase/admin", ...)`. `cardcom.ts` is mocked.
*   **Proposed Changes**:
    *   a paid result calls `confirm_order_payment` with the order's id, Cardcom's echoed `LowProfileId`, Cardcom's amount and 24 months;
    *   an order on another terminal returns `other_terminal` without calling Cardcom;
    *   a paid or refunded order returns its status without calling Cardcom;
    *   a pending order with `needs_review` returns `in_review` without calling Cardcom;
    *   a failed claim returns `unfinished` without calling Cardcom;
    *   a wrong `ReturnValue`, a non-zero response code or a missing transaction id never call `confirm_order_payment`;
    *   an unknown error code on a repeat check stays `unfinished` and writes nothing;
    *   `not_paid` writes nothing;
    *   an unknown order returns `unknown_order`;
    *   Cardcom unreachable: `confirmPayment` throws.
    *   Amount and currency mismatches are tested in the integration test, where the authoritative check lives.

#### 7. `src/app/api/webhooks/cardcom/route.ts` (Create)

*   **Type / Scope**: Next.js route handler exporting `GET` and `POST` through one handler, because the skill's examples disagree on Cardcom's method.
*   **Proposed Changes**:
    *   reads `order` from the query string and checks it with `UUID` from `src/lib/mux.ts` (otherwise 200 and nothing done);
    *   only while `CARDCOM_LOG_WEBHOOK_BODY=1`, reads `await request.text()` and logs the body's field names and any `ResponseCode`, never field values, so no card or personal data is logged;
    *   calls `confirmPayment`; status codes as in [Server code](#server-code).
    *   No route segment config: under `cacheComponents` the Next 16 docs say to remove `dynamic`, and a handler that reads the request already runs at request time.

#### 8. `src/app/api/webhooks/cardcom/route.test.ts` (Create)

*   **Type / Scope**: Vitest unit test, node environment, `payments.ts` mocked, in the style of `src/app/api/webhooks/mux/route.test.ts`.
*   **Proposed Changes**: for both `GET` and `POST`: every return value except `unfinished` gives 200; `unfinished` gives 503; a thrown error gives 500; a missing or malformed `order` gives 200 without calling `confirmPayment`.

#### 9. `src/app/(public)/checkout/[courseSlug]/page.tsx` and `actions.ts` (Create)

*   **Type / Scope**: page (server component in `Suspense`, `requireUser`, the `AreaPage`/`AreaPending` shape of `src/app/(public)/account/page.tsx`) and server action.
*   **Proposed Changes**:
    *   Page: reads the course with `courseWithLessons(slug)` from `src/lib/learn.ts` (user session; returns `id`, `slug`, `title`); a missing course calls `notFound()`. Shows course title, price (`formatPrice`), access length, links to `/terms` and `/privacy`, and one submit button "לתשלום" ("to payment"). When `activeAccess(user.id)` has the course, a link to `/learn/[courseSlug]` replaces the button.
    *   Action `startCheckout(courseSlug)`:
        1.  `supabase.auth.getUser()` (not the JWT claims, per the note in `src/lib/auth/session.ts`), then `courseWithLessons(slug)`.
        2.  `create_order` through the user's session with `currentTerminal()`. If it returns a `page_url`, `redirect` to it.
        3.  Otherwise `createLowProfile`. The three URLs are built from the request's own origin (`x-forwarded-proto` and `host` from `headers()`), not from `siteUrl()`, so a Deploy Preview always gets its own webhook even if `NEXT_PUBLIC_SITE_URL` is later set for all contexts (decisions.md #31). The recipient is `profiles.full_name`, or the email when the name is empty.
        4.  `set_order_low_profile`, then `redirect(url)`.
    *   Messages: `order_already_has_access` gives "כבר יש לך גישה לקורס הזה" ("you already have access to this course") with the learn link; `order_course_unavailable` gives "הקורס לא זמין לרכישה כרגע" ("this course can't be bought right now"); any other error gives "לא הצלחנו לפתוח את דף התשלום, נסו שוב" ("we couldn't open the payment page, try again") and `logError("checkout", orderId, error)` from `src/lib/admin-content.ts`. Errors are matched by message name in one helper, like `dbFieldErrors`.

#### 10. `src/app/(public)/checkout/[courseSlug]/actions.test.ts` (Create)

*   **Type / Scope**: Vitest unit test with the server client mocked (`rpc = vi.fn()`, as in step 6).
*   **Proposed Changes**: the action never reads a price from `FormData`; a reused order with a `page_url` redirects without calling Cardcom; each of the two named errors shows its message; a Cardcom failure leaves no redirect and returns the error message; the webhook URL uses the request's host.

#### 11. `src/app/(public)/checkout/result/page.tsx` (Create)

*   **Type / Scope**: page, outside `"use cache"`.
*   **Proposed Changes**: checks `order` with `UUID` and calls `notFound()` otherwise; `requireUser({ next: \`/checkout/result?order=${order}\` })`; reads the order through the user's session (someone else's order is not returned and shows not-found). If `pending` with a `LowProfileId`, it calls `confirmPayment` once (a thrown error counts as `unfinished`) and reads again. The state shown:

| Result or order state | Page state |
|---|---|
| `paid`, `already_paid` | "paid", link to `/learn/[courseSlug]` |
| `not_paid` | "payment not completed", link back to checkout |
| `unfinished`, `other_terminal`, a thrown error, a pending order with no `LowProfileId` | "still being confirmed", refresh link |
| `in_review`, `mismatch`, `conflict` | "התשלום התקבל ואנחנו בודקים אותו, קובי ייצור איתך קשר" ("payment received, we're checking it, Kobi will contact you") |
| `refunded` | "ההזמנה הוחזרה" ("the order was refunded"), no learn link |
| malformed id, another user's order, `unknown_order` | not found |

#### 12. `src/app/(public)/account/purchases/page.tsx` (Create) and `src/app/(public)/account/page.tsx` (Modify)

*   **Proposed Changes**: the buyer's `paid` and `refunded` orders through the user's session, newest first: course title, amount (`formatPrice`), date (`formatDate`, from `src/lib/content.ts`; `paid_at`, else `created_at`), status ("שולם" paid, "הוחזר" refunded) and document number. `pending` orders are filtered out in the query, because an abandoned payment page (a buyer who opened Cardcom and left, or a page Cardcom refused to create) would show forever as "ממתין" and read as a stuck payment; they are visible to Kobi at `/admin/orders`. Decided by Orel on 2026-12-30 after a test order created on localhost showed up as pending. Empty state: "עוד לא רכשת קורס" ("you haven't bought a course yet") with a link to `/courses`. The account page gets a "הרכישות שלי" ("my purchases") link.

#### 13. `src/app/(public)/admin/orders/page.tsx` (Modify), `actions.ts` and `order-actions.tsx` (Create)

*   **Type / Scope**: admin page replacing the stub (`requireAdmin`), admin-checked server actions, client form.
*   **Proposed Changes**:
    *   Page: one list, `needs_review` rows first, then newest first, 50 per page via `?page=`. Columns: buyer email (from `userEmails(service)`, imported from `src/app/(public)/admin/students/students.ts`), course, amount, status, date, document number and review reasons. A pending order shows its age, and the "check with Cardcom" button only inside the stuck window ([Stuck orders](#stuck-orders)). At a 360px viewport rows wrap and the page has no horizontal scroll. A note next to "mark as refunded": refund in Cardcom's dashboard first.
    *   Actions, each starting with `if (!(await isAdmin())) return NOT_ALLOWED;` (`src/lib/auth/admin-action.ts`), returning `{ ok: true, message } | Fail`, and calling `refresh()` after a write:
        *   `markRefunded(orderId)`: `'refunded'` gives "סומן כהוחזר, הגישה נסגרה" ("marked refunded, access closed"); `'not_paid'` gives "ההזמנה לא במצב שולם" ("the order is not paid").
        *   `checkWithCardcom(orderId)`: runs `confirmPayment`; `paid` gives "התשלום אושר והגישה נפתחה" ("payment confirmed, access opened"); `not_paid` gives "Cardcom: התשלום לא הושלם" ("Cardcom: payment not completed"); `unfinished` gives "אין עדיין תשובה סופית, נסו שוב בעוד דקה" ("no final answer yet, try again in a minute"); `in_review`, `mismatch` and `conflict` give "נדרשת בדיקה, ראו סיבות בשורה" ("needs review, see the row's reasons"); a thrown error gives "Cardcom לא זמין כרגע" ("Cardcom is unavailable right now").
        *   `markHandled(orderId)`: calls `clear_order_review`; "סומן כטופל" ("marked as handled").
    *   Forms: two-click confirmation on "mark as refunded", the same pattern as `RevokeButton` in `src/app/(public)/admin/students/access-forms.tsx`.

#### 14. `src/app/(public)/admin/orders/actions.test.ts` (Create)

*   **Proposed Changes**: a non-admin gets `NOT_ALLOWED` and no database or Cardcom call; each action calls the matching function with the order id only and returns the message for each result above.

#### 15. `src/components/course-view.tsx` and `src/app/(public)/courses/[courseSlug]/page.tsx` (Modify)

*   **Proposed Changes**: `CourseView` gets an optional `checkoutHref` prop. When it is set and the course has a price, a "לרכישה" ("buy") `ButtonLink` replaces the disabled "רכישת הקורס" span, and the line "הניסיון בחינם והרכישה יפתחו כאן בקרוב" becomes "הניסיון בחינם ייפתח כאן בקרוב" ("the free trial opens here soon"). The public course page passes `/checkout/[courseSlug]`; the admin preview (`admin/courses/[id]/preview/page.tsx`) passes nothing, so it shows no button and keeps the current text. The public page stays cached: the button is the same for everyone, and the checkout page decides whether the visitor already has access.

#### 16. `src/app/(public)/learn/[courseSlug]/page.tsx` and `src/app/(public)/learn/no-access.tsx` (Modify)

*   **Proposed Changes**: the course page reads `course_groups` through the user's session and shows "לקבוצת הוואטסאפ של הקורס" ("to the course's WhatsApp group") when a row exists. `no-access.tsx` replaces "אם כבר שילמת, כתבו לנו ונפתח לך אותו" with a "לרכישה" link to `/checkout/[courseSlug]`.

#### 17. `src/lib/supabase/rls.integration.test.ts` (Modify)

*   **Type / Scope**: integration test against the hosted project. Fixture: two published test courses (the second for the cross-terminal case), two students and admin.
*   **Proposed Changes**:
    *   student A sees only A's orders; B cannot select A's order by id; a guest sees none;
    *   a student cannot insert or update `orders` directly, and gets a permission error calling `confirm_order_payment`, `claim_order_check`, `mark_order_refunded` or `clear_order_review`;
    *   `create_order` uses the course price, raises `order_course_unavailable` for a draft course and `order_already_has_access` when access is active, and returns the same order with its `page_url` for a second call within 15 minutes of the Cardcom page's creation;
    *   `claim_order_check` returns true on the first call and false on a repeat call within 10 seconds;
    *   `confirm_order_payment`:
        *   called twice with the same transaction gives one entitlement;
        *   a transaction id used by another order on the same terminal returns `conflict` with `transaction_reused`;
        *   the same id on another terminal, on the second course, is accepted;
        *   a wrong amount, currency or `LowProfileId` leaves the order pending with `mismatch`;
        *   a paid order for a course the user holds through a manual grant is paid and flagged `duplicate_purchase`;
        *   an empty document number is flagged `no_document`;
        *   a refunded order returns `'refunded'` and changes nothing;
    *   `mark_order_refunded` ends the order's entitlement, leaves a manual grant for the same course active, and a second call returns `'not_paid'`;
    *   `set_order_low_profile` raises `order_bad_page_url` for a URL outside `https://secure.cardcom.solutions/`;
    *   `course_groups` is readable only with access.
    *   **Cleanup order** (the `on delete restrict` keys block the existing delete-the-user cascade): first unpublish the test courses; then delete `entitlements` whose `order_id` is a test order; then the `orders`; then the auth users; then the lessons and courses.

#### 18. `src/app/(public)/admin/students/` (Modify): `actions.ts`, `actions.test.ts`, `students.ts`, `access-forms.tsx`, `page.tsx`

*   **Type / Scope**: the existing admin screen and its unit test.
*   **Proposed Changes**:
    *   `revokeAccess` adds `.is("order_id", null)` to the update that ends a course's `purchase` rows, so revoking a manual grant never ends a paid purchase. When the selected row itself has an `order_id`, it returns "זו רכישה. ביטול דרך רכישות" ("this is a purchase; cancel it under purchases") and changes nothing.
    *   `loadGrants` selects `order_id`. A row with an `order_id` shows "רכישה" ("purchase") and a link to `/admin/orders` instead of the revoke button.
    *   `grantAccess` keeps refusing while a paid purchase is active: intended, since the student already has access.
    *   The test asserts the filter is sent and that an order row is refused.
*   **Why**: purchase access ends only through "mark as refunded", which records it on the order.

#### 19. `e2e/auth-guard.spec.ts` (Modify) and `src/app/(public)/admin/admin-sections.ts` (Modify)

*   **Proposed Changes**: add `/checkout/x`, `/checkout/result` and `/account/purchases` to the `GUARDED` list (a guest is sent to `/login?next=...`). The "another student's order shows not-found" case is covered by the integration test in step 17 (the e2e suite has no signed-in student). In `admin-sections.ts`, `/admin/orders` gets a `hint` in place of `soon`, and the students hint changes from "opening a course for a student after payment" to "פתיחת קורס ידנית לתלמיד" ("opening a course for a student by hand").

#### 20. `.env.example` (Modify)

*   **Proposed Changes**: add `CARDCOM_TERMINAL`, `CARDCOM_API_NAME` (server only, never `NEXT_PUBLIC_`) and `CARDCOM_LOG_WEBHOOK_BODY`.

#### 21. Docs and comments (Modify)

*   **`docs/decisions.md`**: add the Sprint 7 open questions (installments and payment methods, group link, refund policy) with owner Kobi; update #14, #13 and #3 when he answers; record that refunds are done in Cardcom's dashboard.
*   **`docs/cardcom.md`** and **`.claude/skills/cardcom/SKILL.md`**: record what the first test runs show (the list under Open Questions), including the decline codes for `DECLINE_CODES` and the field names in step 3.
*   **`docs/admin-setup.md`**:
    *   how Kobi refunds (Cardcom dashboard, then "mark as refunded"), handles review rows and stuck orders, resends a document, and adds a group link by SQL;
    *   how the Netlify contexts map to the two Cardcom companies; `CARDCOM_LOG_WEBHOOK_BODY` is set only on Deploy Previews, never in the Live context;
    *   removing `CARDCOM_API_PASSWORD` from Netlify, because refunds are done in the dashboard and no server code calls an endpoint that needs it;
    *   the SQL to delete test orders, in the order of step 17's cleanup, for the launch gate and after each manual run.
*   **`CLAUDE.md`** and the comment at the top of `src/lib/supabase/admin.ts`: the admin-client exceptions (the Cardcom webhook, the result page's `confirmPayment` call on an order read through RLS, and the admin order actions). CLAUDE.md also gets the Sprint 7 status and the route list.

### Accepted risk

A course with the slug `result` could not be bought, because `/checkout/result` is a static route next to `/checkout/[courseSlug]`. Accepted: Kobi chooses slugs, and none is planned.

### Verification Plan

*   **Compilation/Build**: `pnpm exec tsc --noEmit`; `pnpm build`, which `pnpm test:e2e` also runs.
*   **Database first**: `pnpm exec supabase db push --remote --dry-run`, then `pnpm exec supabase db push --remote`, only with Orel's approval; then regenerate the types (step 2). The integration tests run only after this, because `pnpm test` also runs them whenever keys are present.
*   **Unit Tests**: `pnpm test`, including the five new test files (`cardcom.test.ts`, `payments.test.ts`, the webhook `route.test.ts`, the checkout `actions.test.ts`, the admin orders `actions.test.ts`) and the changed `admin/students/actions.test.ts`.
*   **Static Analysis & Linting**: `pnpm exec eslint src`.
*   **Integration**: `pnpm test src/lib/supabase/rls.integration.test.ts`.
*   **E2E**: `pnpm test:e2e e2e/auth-guard.spec.ts` on `mobile-360`, `mobile-390` and `desktop`.
*   **Manual run on the test company (the sprint's finish line)**, on a Deploy Preview, because Cardcom cannot reach `localhost`. A test course published only for the run (checkout refuses drafts; previews share the production database, so it is publicly visible while published: unpublish it right after) and test accounts only; delete the orders and entitlements afterwards with the SQL in `docs/admin-setup.md`. After a paid scenario the account has access, and checkout refuses a buyer who already has it: before the next purchase scenario, press "סמן כהוחזר" on that order at `/admin/orders` (its entitlement ends), or use another test admin account without access.
    1.  Buy with the test company's card: the result page shows paid, `/learn` opens every published lesson, one document arrives by email and its number appears at `/account/purchases`. Record the webhook's method and field names in `docs/cardcom.md`.
    2.  A declined card: the order stays `pending`, the result page shows "still being confirmed" until `DECLINE_CODES` holds the code (then "payment not completed"), no entitlement. Record the code. If the Cardcom page allows another try, pay: the order becomes paid.
    3.  Close the window on the Cardcom page after paying: the webhook alone opens the course.
    4.  Open `/checkout/result` before paying, reload it, then pay: "still being confirmed" before, "paid" after, with no admin action (the order is never put under review).
    5.  Replay the webhook request after success: 200, nothing changes. Fetch `GetLpResult` twice for the same Cardcom page, before and after paying, and record the answers.
    6.  Click "לתשלום" in two tabs: both land on the same Cardcom page.
    7.  Wait past the Cardcom page's timer: record what `GetLpResult` returns for an expired page.
    8.  Refund in the test company's dashboard, then "mark as refunded": the purchase entitlement ends, a manual grant for the same course stays, a second click changes nothing.
    9.  The screens are built with `/impeccable craft` and checked with `/impeccable polish` at 360, 390 and desktop.
*   **Never** on the real terminal: no step above runs with the Live app context's keys.
