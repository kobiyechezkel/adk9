# Stage 5: Initial Zoom Out Review

*   **Target:** `docs/designs/sprint-7-payments-draft.md` (full file)
*   **Context:** `CLAUDE.md`, `.claude/skills/cardcom/SKILL.md`, `docs/cardcom.md`, `docs/decisions.md`, `supabase/migrations/20261221163248_learn_entitlement_access.sql`, `supabase/migrations/20261221163249_learn_lesson_file_objects.sql`
*   **Date:** 2026-12-28
*   **Reviewers:** egm-zoom-out (standard `zoom-out-standard`), egm-inventive-catalyst (`Mode: REVIEW`)

--------------------------------------------------------------------------------

## Part 1: Zoom Out (egm-zoom-out)

**Context sufficiency: passes.** The core architecture fits the root problem and the CLAUDE.md rules: one `confirmPayment` path driven by `GetLpResult`, the price checked in the database, a row-locked `security definer` function that writes the order and the entitlement together, and `entitlements.order_id` as a unique foreign key. The structure does not need to change. The findings below concern scope and two places where the design contradicts itself.

**Verdict: no Blockers. Revise for the 3 Majors (1 to 3). The Nits are optional.**

### 1. Major: the refund machinery is built before its open questions are answered

*   **Scope:** Overview item 5, Goals (refund), `begin_refund` / `finish_refund`, Refund section, Alternative G, steps 1, 3, 5, 13 and 14, the `refund_pending` / `refunded_agorot` / `refunded_at` / `last_error` columns.
*   **The problem:** the design builds a full state machine for a rare event, while the refund policy is still an open question. That machine includes `refund_pending`, begin and finish functions, a timeout screen with two buttons, `AllowMultipleRefunds`, `PartialSum`, a `refunded_agorot` running total and `ApiPassword` on the server.
    *   **Code that can never run:** once one refund is done, the status is `refunded`, so a second refund cannot happen. That makes `refunded_agorot` (a "sum of refunds") and `AllowMultipleRefunds` useless.
    *   **Incomplete:** `RefundByTransactionId` creates no document, and the design never cancels the invoice or issues a credit document (`CancelDoc`, or the open "95% credit document" question in cardcom.md section 6). After an API refund, the tax invoice would still stand.
*   **Smaller alternative that still meets the plan's finish line:**
    *   Kobi refunds in Cardcom's dashboard, which handles both the money and the document.
    *   Then, at `/admin/orders`, he clicks "mark refunded" (two clicks).
    *   One `service_role` function, `record_refund(order_id)`, sets the order to `refunded` and runs `ends_at = now() where order_id = $1`.
*   **What this removes:** `refundByTransactionId`, `CARDCOM_API_PASSWORD` in the app's environment, `refund_pending`, the timeout screen, Alternative G, `refunded_agorot`, and about half the test cases in steps 4, 6 and 14.
*   The existing `revokeAccess` already ends one entitlement row. API refunds can be built later; the `order_id` link keeps that path open.

### 2. Major: `mark_order_failed` and a final `failed` state can lock out a buyer who paid

*   **Scope:** `mark_order_failed`, the `conflict` branch of `confirm_order_payment`, `payments.ts` (step 5), the order status enum, Verification step 2.
*   **How it happens:**
    1.  `confirm_order_payment` returns `conflict` for any order that is not `pending`, including `failed`.
    2.  Cardcom's hosted page stays open for 20 minutes. If the buyer's card is declined, the result page or a "declined" webhook can mark the order `failed`.
    3.  If the buyer then tries again on the same page and pays, the payment is refused as `conflict`. They paid and have no access.
*   **Unverified assumption:** nothing in the supplied docs says whether one `LowProfileId` allows a retry, so the design should not depend on a final state either way.
*   **Simpler fix:** drop `mark_order_failed` and the `failed` state. An unpaid order stays `pending`, which opens nothing. The result page shows "payment not completed" from the live `GetLpResult` answer, without saving it. If the `failed` state stays, `confirm_order_payment` must at least accept `failed` as well as `pending`.

### 3. Major: the result page uses the service-role key, which the design argues against for checkout

*   **Scope:** Server code (Result), `payments.ts`, Alternative H, step 21.
*   **The contradiction:** Alternative H rejects the admin client in an action a student can reach. But `/checkout/result` is a page a student can reach, and it runs `confirmPayment`, which reads with the admin client and calls `service_role`-only functions.
*   The risk is small: the only input is an order id that the user could already read through RLS, and Cardcom's answer decides the outcome. Still, the design contradicts its own reasoning, and step 21 lists only the webhook and the admin refund action as exceptions.
*   **Fix:** state this exception, and list it in CLAUDE.md, with the rule "`confirmPayment` accepts only an order id that the caller has already read through the user's session."

### 4. Nit: reusing a pending order in `create_order` covers a case that may not happen

A double click creates two `pending` orders. Neither one opens anything, so they do no harm. The reuse only covers orders whose Cardcom call failed. It adds a time window, a lookup and a test for nothing the user sees. Drop it, or mark it with a `shortcut:` comment.

### 5. Nit: the payment checks appear twice and are tested twice

Amount, currency and `LowProfileId` are checked in TypeScript and again in SQL. Say which check is authoritative, and test all the mismatch cases in one layer only.

### 6. Nit: the webhook body has no parser to finalise

The design ignores the body, so the open question "before the parser is final" no longer applies. Logging the body "once per order" would need stored state: instead, log every call while the flag is set. Check the `order` parameter with the existing `UUID` regex in `src/lib/mux.ts`.

### 7. Nit: `document_url` depends on a field that reportedly does not work

The skill says `DocumentInfo.DocumentUrl` reportedly does not work. Store `document_number` for now, and add the link after the first test-company run.

### 8. Nit: the admin editor for `course_groups` is built before the per-course question is answered

A private table is the right place for the link. Until Kobi decides between one group per course and one for all, add the row with an SQL insert recorded in `docs/admin-setup.md`, and build the editor later. This is a judgment call; the current scope is small.

### Confirmed reuse

*   `/checkout` is guarded (`src/lib/auth/guard.ts`) and accepted as a return destination (`return-to.ts`).
*   `siteUrl()`, `fakeSupabase()`, `requireUser`, `requireAdmin` and `private.has_course_access` exist where the design says.
*   The two-click pattern exists in `admin/students/access-forms.tsx`.
*   `entitlements` has the `ends_at > starts_at` check, and ending at `now()` passes it.

*Not checked:* whether Cardcom allows a retry after a decline on the same `LowProfileId`, and the exact name of the `UUID` export in `src/lib/mux.ts`.

--------------------------------------------------------------------------------

## Part 2: Inventive Catalyst (egm-inventive-catalyst, REVIEW)

**The core of the design has no false compromise:** server-side confirmation through `GetLpResult`, one database transaction with a row lock, the price taken from the database, and a foreign-key link between entitlement and order. The false compromises are at the edges, mainly in failure states. All findings are advisory.

### 1. Major: refunds after a timeout (Blessing in Disguise)

*   **Scope:** Refund, steps 2 and 4; Alternative G.
*   **False compromise:** the design treats "never refund twice" and "no manual step after a timeout" as a trade-off. It creates the conflict itself by sending `AllowMultipleRefunds: true`. The state machine allows only one refund per order, so the flag adds nothing and turns off Cardcom's own protection against a duplicate refund.
*   **Resolution:** send `AllowMultipleRefunds: false`, and `CancelOnly: true` for a full refund before the deposit date. After a timeout, send the same call once more: either it refunds, or Cardcom rejects it as already refunded, which proves the first refund went through. Keep the manual screen only for answers the code does not recognise.
*   **Secondary liabilities:** the "already refunded" response code is not documented and must be found on the test company. This also rules out a later second partial refund.

### 2. Major: the webhook answers 200 for `unfinished` (Blessing in Disguise / Self-Service)

*   **Scope:** the webhook in Server code (and step 7); the `unfinished` path in `payments.ts`.
*   **The problem:** if the webhook arrives before `GetLpResult` shows a final result, answering 200 stops Cardcom's retries. A buyer who closed the window would stay `pending`, having paid without getting access. The same happens if all 7 retries fail, for example during a day-long Netlify or Supabase outage. Nothing ever looks at that order again.
*   **Resolution:**
    *   **(a)** return a non-200 status for `unfinished`, so Cardcom's retry schedule does the retrying for free.
    *   **(b)** a scheduled reconciliation job (a Netlify scheduled function) that runs `confirmPayment` on `pending` orders that have a `LowProfileId` and are older than about 25 minutes.
*   **Secondary liabilities:**
    *   **(a)** an abandoned page produces up to 7 noisy retries.
    *   **(b)** a scheduled job is one more thing to deploy and watch. Cardcom says not to fetch a result that is already marked as fetched, so the job asks only about orders that are still pending.

### 3. Major: `conflict` and `mismatch` are recorded nowhere

*   **Scope:** `confirm_order_payment` (`conflict` and `mismatch`); `mark_order_failed`.
*   **The problem:** both results change nothing and answer 200, and `last_error` is written only by the refund path. A buyer who was charged but got no access never shows up in `/admin/orders`. One example: a declined first attempt sets the order to `failed`, and the buyer then pays on the same page.
*   **Resolution:** `confirm_order_payment` records every anomaly, either in a `payment_anomalies` row or with `last_error` and `needs_review` on the order, together with the transaction id. `/admin/orders` lists these first. Also consider allowing `failed` to move to `paid` once a charge is verified.
*   **Secondary liabilities:** an admin queue that someone has to clear, and a wider state machine.

### 4. Major: a second purchase of the same course is still possible

*   **Scope:** Goals ("No buying what you already have"); `create_order`; `confirm_order_payment`.
*   **The problem:** once an order has a `LowProfileId`, a second click or a second tab creates a new order and a new payment page. The buyer can pay both, and `confirm_order_payment` confirms both.
*   **Resolution:**
    *   `create_order` returns the recent pending order and sends the buyer back to the same payment page within Cardcom's 20-minute timer. This needs the page URL stored on the order.
    *   `confirm_order_payment` still records a payment when an active purchase from another order already exists, but returns `'duplicate_purchase'` and flags the order for a refund.
*   **Secondary liabilities:** a URL column on the order, and handling for an expired page. A duplicate charge can still happen, but it is now visible.

### 5. Nit: `confirmPayment` asks Cardcom again for orders that are already paid

Read the status first. If the order is not `pending`, return the stored result without calling Cardcom. This avoids extra calls, and fetching a result that is already marked as fetched goes against Cardcom's rule. The lock in `confirm_order_payment` still decides the outcome if two calls race.

*Not checked:* Cardcom's Swagger documentation. The "already refunded" response and whether the payment page accepts a retry after a decline are both unverified, and must be checked on the test company.
