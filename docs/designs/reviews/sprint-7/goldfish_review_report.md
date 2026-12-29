# Goldfish Annotated Review Report

**Status: resolved** (2026-12-28): all 24 proposed fixes applied by auto accept; M8 applied after Orel confirmed Cardcom; N11 declined.

**Target:** `docs/designs/sprint-7-payments-draft.md` (lines 1..280, FeatureRange)
**Findings source:** [critic_report.md](critic_report.md)

Summary: 24 PROPOSE FIX, 1 ESCALATE (M8, the payment provider), 1 DECLINE (N11). No CONTEST.

## Prioritized Findings & AI Suggestions

### [M8, part] [`egm-design`, `egm-structural`] - Severity: Major
*   **Discrepancy:** `decisions.md #12` (payment provider + test terminal) is still "Open", while the design assumes Cardcom; no alternative compares Cardcom with another provider.
*   ***AI Suggestion:*** ESCALATE
*   ***Justification:*** the choice was made outside every file the reviewers could read. In this session, Orel and Kobi talked with Cardcom, received documentation, and Orel created an API key in Cardcom's test company ("חברת בדיקות - אלפא דוג"). That is a decision, but it is not recorded. The fix is to record it, not to argue it in this design.
*   ***Proposed Edit:*** the design cites `decisions.md #12` as decided: "Cardcom, chosen by Orel and Kobi on 2026-12-28 (test company set up; the real terminal at launch)". Close #12 in decisions.md with the same text when implementation starts (step 20). Needs Orel's confirmation of the wording and the date.

### [M1] [`egm-design`, `egm-structural`] - Severity: Major
*   **Discrepancy:** there is no Risks & Mitigations section; risk material is spread out, and two subsections sit under Non-Goals.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** a new H2, `## Risks & Mitigations`, after Open Questions. It holds a table (risk, mitigation or acceptance, owner) and takes in "Where test data lives", "Launch preconditions" (as `### Launch gates`) and the admin-client exception (as `### Admin-client exception`). New rows:
    *   Cardcom unreachable at checkout: the action shows an error, the buyer is not redirected, and the order stays `pending` with no `LowProfileId`. Nobody can pay it, so it opens nothing.
    *   Cardcom's 7 webhook retries run out: the stuck list and the "check with Cardcom" button.
    *   Kobi refunds in Cardcom but forgets to mark the order: the buyer keeps access. Accepted by Orel; the button note and `docs/admin-setup.md` remind him.
    *   Netlify function time: each Cardcom call has a 15-second timeout, below Netlify's default 26-second function limit (to be checked).
    *   Chargebacks (N15): the same manual path as refunds.

### [M2] [`egm-design`] - Severity: Major
*   **Discrepancy:** nothing says what a second `GetLpResult` fetch returns; an error read as `not_paid` would stop the webhook retries.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** in `confirmPayment` step 3: only a documented decline code (listed in `docs/cardcom.md` after the test runs) maps to `not_paid`. Any other non-success answer counts as `unfinished` (webhook 503, so Cardcom retries), and on a repeat fetch it also sets `needs_review` with `repeat_fetch`. The result page does not wait for the webhook. Add to the test-run list: fetch the same `LowProfileId` twice, before and after a success, and record what Cardcom returns.

### [M3] [`egm-design`] - Severity: Major
*   **Discrepancy:** a mismatch loops forever, and the buyer has no matching message.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** `confirmPayment` step 1 also returns early, without calling Cardcom, when `needs_review` is set. The result page gets a fourth state, "התשלום התקבל ואנחנו בודקים אותו, קובי ייצור איתך קשר" ("payment received, we're checking it, Kobi will contact you"), shown for a `pending` order with `needs_review`.

### [M4] [`egm-design`] - Severity: Major
*   **Discrepancy:** unauthenticated calls to Cardcom have no limit.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** a new column, `last_checked_at`, and a new `service_role` function, `claim_order_check(p_order_id) returns boolean`. It runs one atomic `update ... set last_checked_at = now() where id = $1 and status = 'pending' and not needs_review and (last_checked_at is null or last_checked_at < now() - interval '10 seconds') returning true`. `confirmPayment` calls Cardcom only when the claim succeeds; otherwise it returns `unfinished`. This also stops the result page and the webhook from fetching at the same moment (which helps M2).

### [M5] [`egm-design`] - Severity: Major
*   **Discrepancy:** abandoned orders pile up, and two tabs give two payable pages.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   New columns: `cardcom_page_url` and `page_created_at`. `create_order` returns the buyer's own `pending` order for the same course when its page was created less than 15 minutes ago (Cardcom's page timer is 20). Checkout then redirects to the stored URL without calling Cardcom.
    *   The stuck list covers only orders that are 30 minutes to 48 hours old; older pending orders show in a collapsed "abandoned" list.
    *   Add to the test-run list: what `GetLpResult` returns for an expired page.
    *   A new alternative: "a new order on every click".

### [M6] [`egm-design`] - Severity: Major
*   **Discrepancy:** test orders and real orders share one table and one uniqueness rule.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   A new column, `cardcom_terminal` (integer, not null), set by `create_order` from a parameter the server passes (`CARDCOM_TERMINAL`). Uniqueness moves to `(cardcom_terminal, cardcom_transaction_id)` and `(cardcom_terminal, cardcom_low_profile_id)`.
    *   `confirmPayment` acts only on orders of the terminal it runs with; others return `other_terminal` (webhook 200).
    *   Launch gate: "delete every test-company order and its entitlements before the real terminal goes live". Correct the `#28` wording: #28 covers integration tests, not payment rows.

### [M7] [`egm-design`, `egm-style`, `egm-structural`] - Severity: Major
*   **Discrepancy:** (a) a transaction id used twice rolls back with nothing recorded; (b) the duplicate check can't use `has_course_access` under `service_role`; (c) one `review_reason` field; (d) an unreachable branch and a label that does not fit.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   (a) `confirm_order_payment` catches `unique_violation`, sets `needs_review` with `transaction_reused`, and returns `'conflict'` (webhook 200).
    *   (b) The duplicate check is spelled out: an active `purchase` entitlement for `orders.user_id` and this course, from any source (a manual grant included), looked up directly, never through `has_course_access`.
    *   (c) `review_reasons text[]` replaces `review_reason`.
    *   (d) Remove the `refunded` / "another transaction id" branch and `paid_after_refund`: step 1 never passes a non-pending order on. Payment after a refund cannot reach the function, and `transaction_reused` covers the real case.

### [M8, rest] [`egm-design`, `egm-structural`] - Severity: Major
*   **Discrepancy:** #24, #13 and #3 are missing; document email failure and the document recipient are not stated.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Launch gates: "Supabase Pro (`decisions.md #24`): backups and no pausing, before real payments".
    *   Open Questions cite `#13` on the document question, and add `#3` (Kobi's business details, which the document needs).
    *   State that `GetLpResult` reports no email delivery (per the skill and cardcom.md), so a failed send cannot be detected. The buyer sees the document number at `/account/purchases`, and Kobi resends from Cardcom's dashboard on request. Add this to the risks table.
    *   The `Document` recipient: `profiles.full_name` and the account email.

### [M9] [`egm-style`, `egm-structural`] - Severity: Major
*   **Discrepancy:** claims about CLAUDE.md that are not true today.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** the exception paragraph (moved under Risks) reads: "This is a new exception to the admin-client rule in CLAUDE.md, which today allows it only for webhooks, admin assignment, delivery jobs, `apply_video_status` and `/admin/students`. CLAUDE.md will be updated to add: the Cardcom webhook, the result page's `confirmPayment` call on an order read through RLS, and the admin order actions." Drop "narrow and stated", and "Alternative H rejects that key in a student-reachable path".

### [M10] [`egm-style`] - Severity: Major
*   **Discrepancy:** absolute guarantees the design does not fully back.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** rename the goal "No paid buyer is lost" to "Every verified payment reaches Kobi's screen", scoped to payments that `GetLpResult` reports as paid. "Always sees where they stand" becomes "sees one of four states". The `set_order_low_profile` failure case goes in the risks table: the buyer is not redirected, so cannot pay. "Is listed" becomes "will be listed after the first test runs".

### [M11] [`egm-style`] - Severity: Major
*   **Discrepancy:** unclear or hyperbolic language.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   The email-confirmation threat as one sequence: "someone registers first with a buyer's email address, without owning it; the buyer later pays on that account's checkout or is given access to it; the stranger holds the password and the course".
    *   Brevo moves to "an option for #20 (Brevo, free SMTP relay)".
    *   Drop "angry buyers"; "does not scale past a handful of sales" becomes "every sale waits for a manual grant by Kobi, with no limit on the delay".
    *   Alternative A Pros: "No code."

### [N1] [`egm-style`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** "correctly" is dropped; "a rare event" becomes "refund volume is unknown"; "duties a small site should not carry" becomes "adds PCI DSS scope (SAQ A-EP or higher instead of SAQ A)"; drop "unsafe and unreliable".

### [N2] [`egm-style`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** cite the cardcom skill (`SKILL.md`, the GetLpResult section) for "don't fetch a result again once it is marked as fetched".

### [N3] [`egm-style`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** add two rows to `docs/decisions.md` now (Orel: Sprint 7 before Sprint 5; Supabase to Ohio right before launch) and cite them by number. "Moving after real orders exist is harder" becomes "moving after real orders exist means copying payment records and pausing payments during the move".

### [N4] [`egm-style`, `egm-structural`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** the status line becomes "Draft (reviews in `docs/designs/reviews/sprint-7/`)"; drop "(after review stage 5)"; "no longer blocks" becomes "does not block".

### [N5] [`egm-style`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** "hard to trigger by mistake" becomes "behind a two-click confirmation".

### [N6] [`egm-style`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** "`CARDCOM_API_PASSWORD` is removed from Netlify; it is needed only if API refunds (Alternative G) are built."

### [N7] [`egm-style`, `egm-structural`, `egm-design`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** drop the "Rejected by author:" prefix. Add Alternative I ("a new order on every click") and Alternative J ("a scheduled reconciliation job"; rejected for now: one more deployed job for a case not yet seen; the manual button covers it).

### [N8] [`egm-style`, `egm-structural`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** "is on branch `feat/sprint6-learn-access`, not yet merged to `main`"; a short heading "Launch gates" under Risks; define **[open]** in Open Questions; drop "never a catalog table"; split the `confirm_order_payment` bullet into sub-bullets.

### [N9] [`egm-style`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** the goal headings become "Marking a refund ends only the order's entitlement" and "No second order for a course with active access".

### [N10] [`egm-structural`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** the unique-index sentence becomes its own sub-bullet. It is rewritten anyway by M7(a).

### [N11] [`egm-structural`] - Severity: Nit
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** file paths in inline code are the convention in the other designs in `docs/designs/`, and links to source files go stale when files move.

### [N12] [`egm-design`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** "Access starts at confirmation (`now()`), not at Cardcom's payment time; a late confirmation gives the buyer slightly more. A buyer who also holds a manual grant gets a second row that overlaps it, not an extension."

### [N13] [`egm-design`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** `user_id ... on delete restrict`, with the note: "orders are tax records and are kept; deleting a buyer's account is handled by hand (a future decision)".

### [N14] [`egm-design`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** a line in Result: "The page writes on GET on purpose. Nothing links to it inside the site (only Cardcom's redirect does), so no prefetch triggers it, and `claim_order_check` limits repeats."

### [N15] [`egm-design`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** covered by the risks row in M1: "A chargeback follows the refund path: Kobi marks the order refunded."

---

## Stage 9 resolution (2026-12-29)

**Status: resolved.** Orel asked for every finding in [implementation_readiness_report.md](implementation_readiness_report.md) to be applied. All 3 Blockers, 16 Majors and 13 Nits were applied to the Detailed Implementation Plan (steps 1-21, Accepted risk, Verification Plan). Matching lines were also updated in the Technical Plan: the `create_order` return type, the function grants, the webhook method, the origin of the Cardcom URLs and the name fallback.

*   **B1:** the service-role functions are revoked from `public, anon, authenticated` and granted to `service_role`, and an integration test checks that a student is refused.
*   **B2:** RLS is enabled, there are explicit table grants, and the functions' parameter and return types are given.
*   **B3:** the cleanup order is written in step 17 and, as SQL, in `docs/admin-setup.md`.
*   **Left open on purpose:** `DECLINE_CODES` (filled in from test run 2), the Cardcom field-name pairs (checked on test run 1), `DOCUMENT_TYPE` and `ACCESS_MONTHS`.

Applied as recommended without a re-audit. The review is concluded.
