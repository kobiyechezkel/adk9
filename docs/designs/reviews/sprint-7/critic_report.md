# Stage 7: Critic Review

*   **Target:** `docs/designs/sprint-7-payments-draft.md`, lines 1..280 (FeatureRange, before "## Detailed Implementation Plan")
*   **Context:** `CLAUDE.md`, `CLAUDE-IMPLEMENTATION-PLAN.md`, `.claude/skills/cardcom/SKILL.md`, `docs/cardcom.md`, `docs/decisions.md`, migrations `20261221163248` and `20261221163249` (the style reviewer got CLAUDE.md, cardcom.md and decisions.md only)
*   **Date:** 2026-12-28
*   **Reviewers:** egm-design and egm-structural (standard `feature-spec-standard`), egm-style

**Verdict: no Blockers; needs revision.** All three reviewers agree that the core design holds: one verification path, a row-locked database function, and the unique `order_id` link. The findings concern unhandled flows at the edges, a missing risks section, and claims that go beyond the evidence.

Findings that more than one reviewer raised are merged and marked with their sources (D = design, S = structural, W = style).

--------------------------------------------------------------------------------

## Major

### M1. There is no "Risks & Mitigations" section (D1, S1, S2, S6)
The standard asks the design to state its own constraints, failure modes and mitigations in one place. Today the risk material is spread across The Problem, Stuck orders, Refund, the admin-client exception, "Where test data lives" and "Launch preconditions". The last two sit under Non-Goals, although neither is a non-goal. Some risks have no mitigation anywhere:
*   Cardcom is unreachable during checkout: `create_order` succeeds and `createLowProfile` fails, which leaves a pending order with no `LowProfileId`.
*   Cardcom's 7 webhook retries run out.
*   Netlify function time limits compared with Cardcom's call timeouts.
*   Access stays open when Kobi forgets to mark a refund.

**Fix:** add an H2 that lists each risk with its mitigation or with an explicit acceptance (who accepted it and until when). Move "Where test data lives", "Launch preconditions" and the admin-client exception into it.

### M2. What a second `GetLpResult` fetch returns is not checked (D2)
The design depends on Cardcom answering more than once for the same `LowProfileId`: the result page and the webhook can run at the same time, and a webhook retry can come after a failed write to the database. The skill says Cardcom asks not to fetch a result again once it is marked as fetched. If a second fetch returns an error that gets mapped to `not_paid`, the webhook answers 200, Cardcom stops retrying, and a paid order stays `pending`.

**Fix:** add a test-run check that fetches twice, before and after a success. Never map an error from a repeat fetch to `not_paid`: answer 5xx and flag the order. Say whether the result page waits briefly for the webhook instead of racing it.

### M3. A mismatch loops forever, and the buyer has no matching message (D3)
A mismatch leaves the order `pending`, so every page load, webhook call or check button fetches from Cardcom and writes the flag again. The buyer has paid but sees "still being confirmed" forever.

**Fix:** after a mismatch, `confirmPayment` stops calling Cardcom for that order (for example, a check on `needs_review` before the fetch). Add a fourth message for the buyer: "payment received, we are checking it, Kobi will contact you".

### M4. Unauthenticated calls to Cardcom have no limit (D4)
Every call to the webhook, or every reload of the result page, for a pending order makes one call to Kobi's terminal. A script or a refresh loop can send unlimited calls, and Cardcom's limits are not documented, so throttling could block real confirmations.

**Fix:** a `last_checked_at` column, updated atomically in the database, and no call to Cardcom if the order was checked in the last N seconds. State N in the design.

### M5. Abandoned orders pile up, and two tabs make two payable pages (D5)
Each "לתשלום" click creates an order, and no order ever ends. Two tabs give two live payment pages, and both can be paid. The 30-minute stuck list will fill with abandoned orders.

**Fix:**
*   Reuse the buyer's pending order for the same course while its page is younger than about 20 minutes (Cardcom's page timer), and add this to the alternatives.
*   Limit the stuck list to orders between 30 minutes and 48 hours old.
*   Say how `GetLpResult` answers for an expired page, so it maps to `not_paid` and not to `unfinished` forever.

### M6. Test orders and real orders share one table and one uniqueness rule (D6)
Transaction ids from the test company and from the real terminal are not guaranteed to be unique across the two. A test row left behind could make a real payment fail the unique index, and the buyer would be charged with no access. On production, "check with Cardcom" for a leftover test order would also call the real terminal. And `decisions.md #28` is accepted until launch and concerns integration tests, not payment rows.

**Fix:** store the terminal number on each order, with uniqueness on `(terminal, transaction_id)` and `(terminal, low_profile_id)`, and act only on orders from the current terminal. Add "no test-company rows in production, or a separate test database" to the launch preconditions.

### M7. Gaps in exception handling (D7, W2, S12)
*   **(a)** A transaction id already used by another order rolls back the whole transaction. Nothing is recorded, the webhook answers 500, and after 7 retries the payment is lost. **Fix:** catch the unique violation, flag the order and return `conflict`.
*   **(b)** The duplicate-purchase check must look up `order.user_id` directly. Under `service_role`, `private.has_course_access` uses `auth.uid()`, which is null, so it always returns false. It must also count a manual grant. **Fix:** check for an active `purchase` entitlement for this user and course, from any source.
*   **(c)** `review_reason` is one field, so `duplicate_purchase` and `no_document` overwrite each other. **Fix:** use an array, or define a priority order.
*   **(d)** Step 1 of `confirmPayment` returns early whenever the order is not `pending`, so the `refunded` / "another transaction id" branch and `paid_after_refund` can never be reached through the described flow. The `paid_after_refund` label also does not fit the "another transaction id" case. **Fix:** say which caller reaches this branch, or remove it.

### M8. Launch preconditions and open questions that the plan ties to Sprint 7 are missing (D8, S3, S4)
*   **`decisions.md #24` (Supabase Pro: backups, no pausing)** is due "before S7". On the free plan, financial records have no backups, and the project pauses after a week without activity, which would make webhooks fail.
*   **`#12` (the payment provider)** is still "Open" in decisions.md, while the design assumes Cardcom. No alternative compares Cardcom with another provider's API, and the design does not link to where the choice was made.
*   **`#13` (document type)** is not cited in the Open Questions, and **`#3` (business details for the documents)** is missing.
*   **A document email that fails to send** is part of the plan's finish line. The design detects only a missing document number. **Fix:** say whether a failed send can be detected; if not, say that Kobi resends from Cardcom.
*   **The `Document` block's recipient:** where the name and email come from (the profile, or the Cardcom page) is not stated.

### M9. Claims about CLAUDE.md that are not true today (W1, S5)
Line 185 says "CLAUDE.md lists it": today CLAUDE.md allows the admin client only for `apply_video_status` and `/admin/students`. "Alternative H rejects that key in a student-reachable path" stretches Alternative H, which is about order creation only. "Narrow and stated" is the document grading itself. **Fix:** "will be added to CLAUDE.md" plus a matching item in the implementation plan, without the self-description.

### M10. Absolute guarantees the design does not fully back (W3)
"No paid buyer is lost" and "the buyer always sees where they stand" go further than the design does: an order whose `set_order_low_profile` call failed never reaches the stuck list, and the response-code mapping is still undocumented. Line 180 says the mapping "is listed" although it does not exist yet. **Fix:** limit each guarantee to the cases the design covers, and write "will be listed after the first test runs".

### M11. Unclear or hyperbolic language (W4, W5)
*   The email-confirmation threat does not describe a concrete sequence: who registers first, who pays, and who ends up with access.
*   "Brevo is the likely choice" is a guess with no decision behind it.
*   "Queue of angry buyers", "does not scale past a handful", "already works for a few sales a month" are unmeasured.

**Fix:** describe the threat as one concrete sequence; move Brevo to `#20` as an option; drop "angry buyers"; replace the volume words with a measurable effect.

--------------------------------------------------------------------------------

## Nits

*   **N1 (W6):** "correctly", "a rare event", "duties a small site should not carry" and "unsafe and unreliable" are unsupported judgments. Tone them down or drop them.
*   **N2 (W7):** "Cardcom asks not to fetch a result again" has no source. Cite SKILL.md or the article number.
*   **N3 (W8):** Orel's two decisions (Sprint 7 before Sprint 5; moving to Ohio before launch) belong in decisions.md and should be cited by number. "Moving after real orders exist is harder" does not say why.
*   **N4 (W9, S8):** remove the mentions of review stages, or link to `docs/designs/reviews/sprint-7/`. Change "no longer blocks" to "does not block".
*   **N5 (W10):** "hard to trigger by mistake": write "two-click confirmation".
*   **N6 (W11):** say what happens to `CARDCOM_API_PASSWORD`: it is removed from Netlify, and is needed only if Alternative G is ever built.
*   **N7 (W12, S9, D12):** drop the repeated "Rejected by author:". Add two missing alternatives: reusing a pending order versus a new order per click, and a scheduled job versus a manual button.
*   **N8 (W13, S10):** reword "in `main`'s next merge"; shorten the "Launch preconditions" heading; define **[open]** where it is first used; drop "never a catalog table"; split the long bullet in `confirm_order_payment` into sub-bullets.
*   **N9 (W14):** use formal goal headings: "Marking a refund ends only the order's entitlement", "No second order for a course with active access".
*   **N10 (S7):** the sentence "A transaction id already used..." is attached to the wrong bullet in Markdown. Add a blank line or make it its own bullet.
*   **N11 (S11):** link repository files consistently (`guard.ts`, `admin.ts`, `.claude/skills/impeccable`).
*   **N12 (D9):** say whether access starts at payment time or at confirmation, and that a manual grant plus a purchase gives two overlapping rows, not an extension.
*   **N13 (D10):** `orders.user_id` needs `on delete restrict` and one line on keeping tax records.
*   **N14 (D11):** the result page writes on a GET request. Check that a prefetch (`partialPrefetching`) does not trigger it, and say in the text that this side effect is intended.
*   **N15 (D13):** chargebacks: one sentence saying they follow the same manual path as refunds.

--------------------------------------------------------------------------------

*Not checked:* the Detailed Implementation Plan (from line 281), and Cardcom facts beyond SKILL.md and cardcom.md.
