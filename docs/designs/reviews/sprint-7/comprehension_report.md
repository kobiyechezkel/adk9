# Stage 6: Comprehension Test

*   **Target:** `docs/designs/sprint-7-payments-draft.md`. FeatureRange is lines 1..244; DetailedRange is lines 245..end.
*   **Context:** none. This test checks whether the document stands on its own.
*   **Date:** 2026-12-28
*   **Reviewer:** egm-comprehension

--------------------------------------------------------------------------------

## What this proposes

The document adds one-time course purchases through Cardcom's hosted payment page.

*   **Checkout.** A signed-in student opens `/checkout/[slug]`. A `security definer` database function, `create_order`, creates a `pending` order at the course price stored in the database. The server then creates a Cardcom LowProfile session and sends the buyer to Cardcom.
*   **Confirmation.** Both the Cardcom webhook and the `/checkout/result` page call one function, `confirmPayment(orderId)`. It ignores what the browser or the webhook body claims and asks Cardcom directly through `GetLpResult`. If five conditions pass, it calls `confirm_order_payment`. That function locks the order row and, in one transaction, marks the order paid and inserts a `purchase` entitlement. The entitlement is linked to its order by a new `entitlements.order_id` column.
*   **Refunds.** Kobi (the admin) starts a refund from `/admin/orders`, with a two-click confirmation. The order moves through a `refund_pending` state. On success, only the entitlement that this order created is ended. If the refund call times out, the order stays `refund_pending`, and Kobi resolves it by hand after checking Cardcom. The site never retries a refund.
*   **Other parts.**
    *   Cardcom creates the tax document and emails it.
    *   Buyers see their history at `/account/purchases`.
    *   A per-course WhatsApp link, stored in a new private `course_groups` table, is shown on `/learn`.
*   **Scope.** Everything runs on Cardcom's test company. Before real charges start, the document requires: moving the Supabase region, email confirmation with custom SMTP, legal texts, and the real terminal's keys.

## How the existing system works, per this document

*   **Payments today.** Students pay through a generic Isracard Pay360 link that is not tied to any site account. Kobi notices each payment and grants access by hand at `/admin/students`. The site stores no order, amount, document or refund record.
*   **Access (Sprint 6, branch `feat/sprint6-learn-access`).**
    *   `/learn` shows a course when the student has an active `purchase` entitlement, enforced by RLS.
    *   Entitlements have a free-text `source` column and appear to have `starts_at`/`ends_at`.
    *   The helper functions `private.has_course_access` and `private.is_admin` exist.
*   **Infrastructure.**
    *   `/checkout` is already guarded in `src/lib/auth/guard.ts`.
    *   CLAUDE.md limits the service-role (admin) client to webhooks, admin assignment and delivery jobs.
    *   The public course page is cached with `"use cache"`.
*   **Environments.** Netlify deploy contexts carry the Cardcom keys: test-company keys in Previews and Branches, real keys later in Live. There is one hosted Supabase project, also used by the integration tests.

--------------------------------------------------------------------------------

## Findings

### 1. Major: the result page uses the admin client, and the document doesn't say whether that is allowed

*   **Lines:** 104, 152, 240, 390.
*   **Discrepancy:** `confirmPayment` loads the order with the admin client, and `/checkout/result`, a page any student can reach, calls it. Alternative H rejects using the service-role key in code a student can reach. The CLAUDE.md update lists only the webhook and the admin refund action as exceptions.
*   **What is missing:** say whether this exception is intended, explain why it is safe, and add it to the CLAUDE.md change.

### 2. Major: why `AllowMultipleRefunds` and a sum of refunds, when only one refund is possible?

*   **Lines:** Refund section 157-166, `refunded_agorot` 122, `AllowMultipleRefunds` 162.
*   **Discrepancy:** the state machine allows only one refund per order, and nothing leads out of `refunded`. Yet `refunded_agorot` is a "sum of successful refunds", and the refund call sends `AllowMultipleRefunds: true`.
*   **What is missing:** the document never explains why, so a reader can't tell whether a second refund is in scope.

### 3. Major: which amount is recorded when Kobi resolves a refund by hand?

*   **Lines:** Refund step 4 (164); `resolveRefund` (293, 340).
*   **Discrepancy:** `finish_refund` needs `p_refunded_agorot`, but `resolveRefund` takes no amount, and `orders` has no column for the amount that is pending. `begin_refund` receives the amount, but the document never says where it is kept.

### 4. Major: "definitely failed" is not defined, and a conflict reaches nobody

*   **Lines:** 144, 150, 275, 140.
*   **Discrepancy:**
    *   The document never says which Cardcom answers count as "definitely failed" and which as "unfinished".
    *   `confirm_order_payment` returns `conflict` for an order already marked `failed`. If a buyer is declined and then pays on the same hosted page, money is taken and no access opens.
    *   A conflict is "for the admin to look at", but no screen or field shows it. `last_error` is written only by refunds.

### 5. Major: which database do the test-company runs use?

*   **Lines:** 36, 61, 267, 364-374, 397-408.
*   **Discrepancy:** the document separates the Cardcom test company from the real terminal carefully, but says nothing about the database. There seems to be one hosted Supabase project, used for `db push`, for the integration tests and presumably by Deploy Previews.
*   **What is missing:** one sentence saying whether test orders land in the production database next to real students.

### 6. Major: no mechanism records a failed tax document

*   **Lines:** Verification step 6 (405); the goal "One document per paid order" (46).
*   **Discrepancy:** the plan says a failed document "shows on `/admin/orders`", but nothing records a document error or a missing document.

### 7. Major: does a forged webhook get an error or 200?

*   **Lines:** Goals (45) vs 153-155 and 304.
*   **Discrepancy:**
    *   The goals say a forged webhook may get an error. The technical plan answers 200 for every finished result and has no way to recognise a forged call.
    *   `mismatch` is missing from the explicit list of 200 results.

### 8. Major: the existing `entitlements` schema is never shown

*   **Lines:** 25, 42, 142, 126.
*   **Discrepancy:** a reader can't tell whether `purchase` is a value of a kind column or of the free-text `source` column. It is also unclear what `confirm_order_payment` writes into `source`, and how a manual grant differs from a purchase row. The refund guarantee depends on that distinction.

### 9. Nit: pending orders are never closed

*   **Lines:** 101, 152, 261.
*   **Discrepancy:** an abandoned order with a `LowProfileId` stays `pending` forever, and each new attempt adds another row. The document doesn't say what happens when a second checkout is paid while the first is still pending.

### 10. Nit: `/impeccable` is never defined

*   **Lines:** 175, 407.
*   **Discrepancy:** it is used but never explained or linked.

### 11. Nit: `CLAUDE-IMPLEMENTATION-PLAN.md` and CLAUDE.md are cited but not linked

*   **Lines:** 12, 55, 57, 184, 193, 209, 224, 240.
*   **Discrepancy:** they are the authority for several requirements, but there are no links and their rules are paraphrased only in part.

### 12. Nit: Sprint 5 is never described

*   **Lines:** 388.
*   **Discrepancy:** a reader can't tell whether this design relies on anything Sprint 5 would have delivered.

### 13. Nit: the installments question is not tied to code

*   **Lines:** 75 vs 247.
*   **Discrepancy:** line 247 lists the open questions that block **[open]** values, but leaves out installments and payment methods. No constant or `createLowProfile` parameter is marked for that answer.

### 14. Nit: Hebrew strings and Israeli tax terms are not translated

*   **Lines:** 29, 73, 86, 151, 317, 333, 357.
*   **Discrepancy:** UI strings such as "אין לך כרגע גישה", "לרכישה" and "לתשלום" have no translation, and עוסק מורשה and עוסק פטור are not explained, although the document-type decision depends on them.

### 15. Nit: some Cardcom and Netlify concepts have no explanation

*   **Lines:** 224, 151, 61, 68.
*   **Discrepancy:** "custom page v5", "the `Document` block" and "Live app context" are named without a definition or a link.

*The reviewer did not open cardcom.md, decisions.md or the code. Findings 4 and 8 may already be answered there; if so, a link or one sentence is enough.*
