# Stage 8: Intermediate Zoom Out Review

*   **Target:** `docs/designs/sprint-7-payments-draft.md` (full file, 496 lines)
*   **Compared with:** [zoom_out_report.md](zoom_out_report.md), [critic_report.md](critic_report.md), [goldfish_review_report.md](goldfish_review_report.md)
*   **Context:** `CLAUDE.md`, `CLAUDE-IMPLEMENTATION-PLAN.md` (Sprint 7), `.claude/skills/cardcom/SKILL.md`, `docs/cardcom.md`, `docs/decisions.md`, migrations `20261221163248` and `20261221163249`; reuse claims checked against the code
*   **Date:** 2026-12-29
*   **Reviewer:** egm-zoom-out (standard `zoom-out-standard`)

**Context sufficiency: passes.**

**Verdict: no Blockers. Revise for 2 Majors; the Nits are optional.** The core design is unchanged and has not grown: one `confirmPayment` path, verification through `GetLpResult`, a row-locked `security definer` write, and a unique `entitlements.order_id`. Most of what the revision added is justified by money safety: the terminal column, the 10-second claim, reuse of a pending order's page, the risks table and the launch gates. The problems come from two fixes made in response to different reviews that clash with each other, and one place where the design meets existing code.

## Status of the stage 5 findings

*   **Resolved:** Major 1 (refunds through the dashboard plus "mark as refunded"), Major 2 (`failed` removed), Major 3 (the admin-client exception is stated), and Nits 5, 6, 7 and 8.
*   **Reversed on purpose:** Nit 4 (drop the reuse of a pending order). The critic's M5 (two tabs make two payable pages) is the stronger argument, and Alternative I records the choice. The reversal is accepted.

## Findings

### 1. Major: `repeat_fetch` and `flag_order` clash with the 503 retry and the `needs_review` early exit, and repeat what the stuck list already does

*   **Affected scope:** `confirmPayment` steps 1 and 4; `flag_order`; the first row of Risks & Mitigations; `review_reasons`; the webhook status codes; implementation steps 1, 5 and 6.
*   **How three fixes combine into a failure none of them meant:**
    1.  `unfinished` answers 503 so that Cardcom retries.
    2.  Any non-success answer on an order already checked calls `flag_order(repeat_fetch)`, which sets `needs_review`.
    3.  `needs_review` stops all further calls to Cardcom.
*   **The sequence that strands a paying buyer:** a webhook or the result page finds the page not yet paid, which returns `unfinished`. The next retry or page load is a repeat fetch, still not paid, so the order is flagged. From then on the order is frozen: when the buyer does pay, the webhook returns "the stored result" without asking Cardcom. The buyer sees "payment received, we're checking it" and needs Kobi to act, which breaks the first goal ("without any admin action"). Verification step 4 ("return to `/checkout/result` before paying"), followed by paying, is exactly this sequence.
*   **The text contradicts itself:** the risks row says "a repeat fetch that fails", while Server code says "any other non-success answer", which includes an unfinished page.
*   **A gap in the result types:** for a `pending` order with `needs_review`, `confirmPayment` has nothing to return. No member of the result type covers it, and neither does the webhook status list.
*   **Simpler fix:**
    *   Delete `repeat_fetch` and `flag_order`, which brings the functions from seven to six.
    *   An unknown answer stays `unfinished`, and the webhook answers 503.
    *   If Cardcom's retries run out, the stuck list and the "check with Cardcom" button already catch the order.
    *   Keep `needs_review` only for anomalies on a successful `GetLpResult` (`mismatch`, `transaction_reused`, `duplicate_purchase`, `no_document`), and return a named value such as `in_review` (webhook 200).

### 2. Major: `revokeAccess` at `/admin/students` still ends purchase entitlements, so the refund isolation works in one direction only

*   **Affected scope:** Goals ("Marking a refund ends only the order's entitlement"), The Problem ("A refund must not take away more than it should"), the `entitlements.order_id` paragraph, Refund, the list of files to change.
*   **The problem:** the design makes sure "mark as refunded" never ends a manual grant, but not the reverse. In `src/app/(public)/admin/students/actions.ts` (lines 103-111, checked), revoking any row with `kind = 'purchase'` and a `course_id` ends every active purchase row for that user and course. That includes the new rows created by orders, because manual grants also write `kind = 'purchase'`. So when Kobi revokes a gift, he silently ends a paid purchase: the order still shows `paid`, and nothing at `/admin/orders` says that access was lost.
*   **Fix:** `revokeAccess` ends only rows `where order_id is null`, and purchase access ends only through "mark as refunded". Add `actions.ts` and its test to the list of files.

### 3. Nit: the launch gate "No test-company orders left in production" does not hold after launch

Deploy Previews keep the test company's keys and keep writing to the one production database after launch, until a separate test project exists (`decisions.md #28`). Say so: "delete the test orders before go-live; after that, previews stay on the test terminal, and `cardcom_terminal` keeps their rows apart until #28's test project exists". Or tie the gate to #28.

### 4. Nit: `/admin/orders` has four groups for a site with no sales

Review rows, the stuck list, all orders, and a collapsed "abandoned" list: four groups on a 360px screen. **Simpler:** one list, with `needs_review` rows first. A pending order shows its age, and shows the "check with Cardcom" button only when that age is inside the stuck window.

### 5. Nit: the email-confirmation launch gate goes into decision #20's details

Brevo, SPF and DKIM, and the confirmation route belong to `decisions.md #20`, not to this design. Keep the one-sentence threat and cite #20.

### 6. Nit: `set_order_low_profile` does not check its inputs

The function is granted to `authenticated`, so a buyer can call it directly with any `p_page_url`. Checkout then redirects to it, which is an open redirect that only affects the buyer themselves; the `ReturnValue` check prevents any money impact. **Fix:** a one-line check that the URL starts with `https://secure.cardcom.solutions/`.

### 7. Nit: the data model table and the migration disagree

Step 1 adds an `updated_at` trigger, but the table has no `updated_at` column. Add the column or drop the trigger.

### 8. Nit: `confirm_order_payment` handles a non-pending order imprecisely

Only "already paid with the same transaction id" is named. A paid order with a different id would fall into "otherwise" and fail on the unique `order_id`, which would label it `transaction_reused`, the wrong reason. A refunded order is not covered at all. **Fix:** one rule: "any non-pending order returns its stored status and changes nothing".

### 9. Nit: `MAX_PAYMENTS` is a constant for a feature nobody has decided on

A default of 1 is the same as not sending the field. Leave it out until Kobi answers; adding it later is one field.

## Confirmed reuse

*   `UUID` is exported from `src/lib/mux.ts:43`.
*   `siteUrl()` is in `src/lib/site-url.ts`, `fakeSupabase()` in `src/lib/test-utils/fake-supabase.ts`, and `ButtonLink` in `src/components/ui/button-link.tsx`.
*   `/checkout` is guarded (`src/lib/auth/guard.ts`) and accepted as a return destination (`return-to.ts`).
*   The two-click pattern exists in `admin/students/access-forms.tsx`.
*   The `/admin/orders` stub exists.
*   `private.has_course_access` reads `auth.uid()`, so the design is right to use `orders.user_id` for the duplicate check.

*Not checked:* Cardcom's actual answers to a repeat fetch or an unfinished page (Finding 1 assumes the worst case the design allows), and whether any other caller relies on `revokeAccess` ending every purchase row.
