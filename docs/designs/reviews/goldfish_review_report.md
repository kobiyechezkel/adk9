# Goldfish Annotated Review Report: Review Loop Round 4


**Status:** resolved (2026-12-01). 11 fixes applied, design-r4-6 option (a) recorded, 3 contested (settled), 37 Nits declined. Loop stopped by Orel after round 4; design accepted.
**Target:** `docs/designs/lesson-video-pipeline.md` (full file)
**Findings source:** [review_loop_round4_report.md](review_loop_round4_report.md). All four reviewers completed. Findings after deduplication: 0 Blocker, 15 Major, 37 Nit.
**Earlier rounds:** [initial](goldfish_review_report_initial.md), [1](goldfish_review_report_round1.md), [2](goldfish_review_report_round2.md), [3](goldfish_review_report_round3.md). Settled findings are not reopened.

| Category | Count | Items |
|---|---|---|
| PROPOSE FIX | 11 | structural-r4-2, impl-r4-1, impl-r4-3, impl-r4-4, design-r4-2, codebase-r4-1, codebase-r4-2, codebase-r4-3, design-r4-3, design-r4-4, design-r4-5 |
| ESCALATE | 1 | design-r4-6 |
| CONTEST (settled) | 3 | design-r4-1, structural-r4-1, impl-r4-2 |
| DECLINE | 37 Nits | |

**Round 4 is not clean:** 12 unsettled Majors were raised. That's up from 6 in round 3. Most are new detail-level gaps (test setup, config edge cases, manual checks), not design problems. No claim about the code was wrong.

**The synthesizer's `CLAUDE.md` note is wrong again.** I re-checked: `CLAUDE.md:34` says "`cacheComponents: false` in `next.config.ts`, intentionally".

## Escalated (needs your decision)

### [design-r4-6] [`egm-design`]. Severity: Major
*   **Affected Scope:** Lines 253, 646, 685 (server actions, step 9a page-load refresh)
*   **Discrepancy Description:** `refreshVideoStatus` and the page-load refresh call `apply_video_status` through the service-role client. CLAUDE.md and `src/lib/supabase/admin.ts` say to use that client only for webhooks, admin assignment and delivery jobs. The design doesn't state this exception.
*   ***AI Suggestion:*** ESCALATE
*   ***Justification:*** This is Orel's project rule, and only you can grant an exception. There are two options:
    *   **(a) Record the exception.** Admin-checked server code may call `apply_video_status` through the admin client, and nothing else. This is the smallest change.
    *   **(b) Avoid the admin client.** Make `apply_video_status` `security definer` with an internal `private.is_admin()` check, and let `authenticated` execute it. The webhook keeps the service role. This adds an admin check inside the function, and the function becomes callable from the browser for admins.
*   ***Proposed Edit:*** depends on your choice. For (a), add a line in the Technical Plan, "Server actions", and in step 9a. For (b), change step 1 (the function and its grants), step 9a and the step 3 tests.

## Contested (settled in earlier rounds)

*   **design-r4-1 (no Risks section):** the fifth time. Settled in the initial resolution and in rounds 1–3.
*   **structural-r4-1 (no links on rejections, K's reasoning, the player moving to Sprint 4):**
    *   All five rejections link to [Decisions Made During Drafting](#decisions-made-during-drafting). K was linked in round 3.
    *   The move of the player into Sprint 4 is recorded there as "One shared player, built in Sprint 4".
    *   This is the same as structural-r3-2, which is settled.
*   **impl-r4-2 (an abandoned upload shows "processing"):** the same as design-r2-2 part 2 and design-r3-1, which are settled. "Upload again" is always available.

## Prioritized Findings & AI Suggestions

### [structural-r4-2] [`egm-structural`]. Severity: Major
*   **Discrepancy Description:** The step order doesn't match the order the work runs in. Step 10e and step 12 come too late, and step 13 makes no change.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Add one line under the checkpoints: "The checkpoints set the order of work. Step numbers are labels."
    *   Checkpoint (b) starts with step 12 (install dependencies).
    *   Checkpoint (c) already starts with step 10e.
    *   Delete step 13. The "no CSP" fact is already in Non-Functional Requirements.

### [impl-r4-1] [`egm-implementation-readiness` / `egm-codebase-details`]. Severity: Major
*   **Discrepancy Description:** `panelState` has no precedence and no return type. The admin's update grant on `lessons` makes states reachable that no table row covers, for example a lesson pointing at an older ready video.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** step 10. `panelState` returns `"none" | "uploading" | "processing" | "ready" | "failed" | "replacing"`. Precedence, first match wins:
    1.  uploading, then `uploading`;
    2.  latest `failed`, then `failed`;
    3.  latest `pending` with a current video, then `replacing`;
    4.  latest `pending` without one, then `processing`;
    5.  a current video, then `ready` (this covers current ≠ latest);
    6.  otherwise `none`.

### [impl-r4-3] [`egm-implementation-readiness`]. Severity: Major
*   **Discrepancy Description:** The native `<video controls>` fallback can't meet the Hebrew-label test, the screen-reader check or the goal.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Step 10b, Fallback: "With native controls, labels follow the browser's language, so they're Hebrew on a Hebrew-language phone and not otherwise. Choosing the fallback relaxes the Hebrew-label goal, step 10c's test and the screen-reader check to 'controls follow the phone's language'. Record this in decision #22."
    *   Step 10c applies only to the Video.js path.

### [impl-r4-4] [`egm-implementation-readiness`]. Severity: Major
*   **Discrepancy Description:** The defaults for `courses.id` and `lessons.id` are not given.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** step 1, Defaults: "`courses.id` and `lessons.id` default to `gen_random_uuid()`. `videos.id` has no default, because the app sets it."

### [design-r4-2] [`egm-design`]. Severity: Major
*   **Discrepancy Description:** UpChunk's retries (10 × 5 s, about 50 s) are shorter than the 60 s airplane-mode test.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** step 10, UpChunk: `attempts: 30` and `delayBeforeAttempt: 5`, which gives about 2.5 minutes of retries.

### [codebase-r4-1] [`egm-codebase-details`]. Severity: Major
*   **Discrepancy Description:** The document doesn't say which variables `muxEnv()` requires, or what the webhook route returns when configuration is missing.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Step 4: `muxEnv()` requires `MUX_TOKEN_ID`, `MUX_TOKEN_SECRET`, `MUX_WEBHOOK_SECRET`, `MUX_SIGNING_KEY_ID` and `MUX_SIGNING_PRIVATE_KEY`. `MUX_UPLOAD_ORIGINS` is optional.
    *   Step 6: a missing variable is logged as an error and the route returns 500, so Mux retries once the configuration is fixed.

### [codebase-r4-2] [`egm-codebase-details`]. Severity: Major
*   **Discrepancy Description:** Step 10d's test imports `video-panel.tsx`, which pulls in server-only modules, so the test fails under Vitest.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** `panelState` lives in a plain module, `panel-state.ts`, next to the panel. The panel imports it, and step 10d tests `panel-state.ts` (`panel-state.test.ts`).

### [codebase-r4-3] [`egm-codebase-details`]. Severity: Major
*   **Discrepancy Description:** The integration test doesn't cover an admin inserting a video row, and the expected errors are ambiguous.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** step 3.
    *   Add the case "an admin inserts `{ id, lesson_id, upload_id }` and gets a `pending` row".
    *   State the expected results:
        *   a missing grant gives error code `42501`;
        *   a trigger or check gives `23514`;
        *   rows hidden by RLS on select give zero rows and no error.

### [design-r4-3] [`egm-design`]. Severity: Major
*   **Discrepancy Description:** The webhook is only tested with payloads signed by its own code.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** Verification: "Once a deployment or tunnel exists (#21), point the development Mux webhook at it, upload one video, and confirm that the real `video.asset.ready` event is accepted (200) and sets the row to `ready`. Until then, signed sample payloads cover the logic."

### [design-r4-4] [`egm-design`]. Severity: Major
*   **Discrepancy Description:** Nothing verifies that playback without a token returns 403, or that an expired token is rejected.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** Verification, manual:
    *   "`curl` the `.m3u8` URL without `token` gives 403."
    *   "A token signed with `exp` in the past gives 403."

### [design-r4-5] [`egm-design`]. Severity: Major
*   **Discrepancy Description:** There's no plan for integration tests and development data once the one shared database holds real data after launch.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** Non-Functional Requirements, Development data before launch: "After launch, the integration tests (which create and delete users and rows) must not run against the production project. They move to a separate Supabase project or branch before launch. Record this in the launch checklist, alongside #21."

## Declined

All 37 Nits are recorded in [review_loop_round4_report.md](review_loop_round4_report.md) and not applied.

## Settled list (carried across rounds)

*   **Initial:** Risks table, `superseded` state or lesson lock, `asset_id` fallback or retrying unmatched events, course-status RLS or column-level select grants, `created_by` policy, `onSourceExpired` prop.
*   **Round 1:** design-r1-2 (promote only the latest upload), design-r1-4 (the timeout is open), structural-r1-1 (Risks).
*   **Round 2:** design-r2-3, structural-r2-1, design-r2-2 part 2 (the "processing" label).
*   **Round 3:** design-r3-1, structural-r3-1, structural-r3-2.
*   **Round 4:** design-r4-1, structural-r4-1, impl-r4-2.
