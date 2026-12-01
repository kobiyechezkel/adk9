# Goldfish Annotated Review Report: Review Loop Round 3


**Status:** resolved (2026-12-01). 6 fixes and the Alternative K link applied, 3 contested (settled), 23 Nits declined.
**Target:** `docs/designs/lesson-video-pipeline.md` (full file)
**Findings source:** [review_loop_round3_report.md](review_loop_round3_report.md). All four reviewers completed. Findings after deduplication: 0 Blocker, 9 Major, 23 Nit.
**Earlier rounds:** [initial](goldfish_review_report_initial.md), [round 1](goldfish_review_report_round1.md), [round 2](goldfish_review_report_round2.md). Their settled findings are not reopened.

| Category | Count | Items |
|---|---|---|
| PROPOSE FIX | 6 | design-r3-2, impl-r3-1, impl-r3-2 (rule and decider part), impl-r3-3, codebase-r3-1, structural-r3-3 |
| CONTEST (settled) | 2 | design-r3-1, structural-r3-1 |
| CONTEST / small fix | 1 | structural-r3-2 |
| DECLINE | 23 Nits | |

**Round 3 is not clean:** 6 unsettled Majors were raised, down from 8 in round 2 and 18 in round 1. Every repo fact behind the Majors checked out.

**The synthesizer's note about `CLAUDE.md` is wrong.** I checked: `CLAUDE.md:34` already says "`cacheComponents: false` in `next.config.ts`, intentionally" (fixed in the initial resolution).

## Contested

### [design-r3-1] [`egm-design`]. Severity: Major
*   **Discrepancy Description:** An older upload that finishes after a newer one failed or was abandoned is never made current. An unfinished upload shows "processing" for up to an hour, and replaced pending rows stay pending forever.
*   ***AI Suggestion:*** CONTEST (settled)
*   ***Justification:***
    *   **Older upload never made current:** this is the same issue and scope as design-r1-2, contested in round 1. The design states it in Rules item 3 and Alternative M.
    *   **"Processing" label:** settled in round 2, part 2 of design-r2-2. "Upload again" is always available (step 10).
    *   **Replaced pending rows:** these do no harm. Only the latest attempt is shown or promoted.

### [structural-r3-1] [`egm-structural` / `egm-design`]. Severity: Major
*   **Discrepancy Description:** There is no Risks & Mitigations section.
*   ***AI Suggestion:*** CONTEST (settled)
*   ***Justification:*** This is the fourth time it has been raised. It was declined in the initial resolution and settled in rounds 1 and 2.

### [structural-r3-2] [`egm-structural` / `egm-design`]. Severity: Major
*   **Discrepancy Description:** Alternatives F, G, J, K and L cite Orel's decisions with no link. K also rests on an unconfirmed claim about Hebrew strings.
*   ***AI Suggestion:*** CONTEST, with one small fix.
*   ***Justification:***
    *   F, G, J and L already link to [Decisions Made During Drafting](#decisions-made-during-drafting) (round 1 fix). That section is the record of Orel's decisions.
    *   K's reason doesn't link there. That's worth fixing.
    *   K's claim is about Vidstack ("needs us to supply every Hebrew string"), not about Video.js. Video.js's strings are already an install-time check in Open Questions.
*   ***Proposed Edit:*** in K's reason, change "was chosen (2026-12-01)" to "was chosen (see [Decisions Made During Drafting](#decisions-made-during-drafting))".

## Prioritized Findings & AI Suggestions

### [design-r3-2] [`egm-design`]. Severity: Major
*   **Discrepancy Description:** One hosted Supabase project serves both the development and production Mux environments. Rows created with development keys break once production keys are live, and nothing cleans them up.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** This is valid and new. The project has one hosted Supabase project (CLAUDE.md) and no staging. A launch step is enough: until launch, every course, lesson and video is test data. A `mux_env` column would add state for a one-time switch.
*   ***Proposed Edit:***
    *   Non-Functional Requirements, Rollout: "Before production Mux keys are set, delete all development `videos`, `lessons` and `courses` rows. Every row before launch is test data, and the archive-only rule starts at launch. Record this in the launch checklist."
    *   Step 15 (`docs/admin-setup.md`): add "Switching to production Mux: delete development rows, then replace the keys".

### [impl-r3-1] [`egm-implementation-readiness`]. Severity: Major
*   **Discrepancy Description:** `syncVideoStatus` never says to check the `error` that `.rpc()` returns, since it doesn't throw. `createVideoUpload` doesn't say it catches a `createUpload` failure.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Step 9, `syncVideoStatus`: "It checks the `{ data, error }` that `.rpc()` returns and throws on `error`. Callers catch it."
    *   `createVideoUpload`: "A `createUpload` failure is caught, logged, and returned as `{ ok: false, message: "לא ניתן להתחיל העלאה כעת" }` ("can't start an upload right now"). No row is inserted."
    *   Step 9c: add a case for an rpc error.

### [impl-r3-2] [`egm-implementation-readiness`]. Severity: Major
*   **Discrepancy Description:** There's no rule for switching to the fallback player and no named person who decides. Mux payload paths and UpChunk option names are left to install time.
*   ***AI Suggestion:*** PROPOSE FIX for the rule and the decider. The install-time checks stay. They are confirmations that need the installed version or a Mux account, which no design can supply in advance.
*   ***Proposed Edit:*** step 10b, Fallback: "Switch to the fallback if, with the installed v10, any label in the table can't be set in Hebrew, or the control bar can't follow the RTL page. Orel decides after the docs check, and the decision is recorded in decision #22."

### [impl-r3-3] [`egm-implementation-readiness`]. Severity: Major
*   **Discrepancy Description:** Nothing automated tests the page's status refresh and URL-signing logic or the panel's six states.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:***
    *   Refresh is already tested through `syncVideoStatus` (step 9c), and signing through `signedPlaybackUrl` (step 5).
    *   The panel's state logic isn't tested. It's cheap to make it a pure function and test that.
*   ***Proposed Edit:***
    *   Step 10: "The state comes from an exported pure function `panelState(current, latest, uploading)`."
    *   New step **10d `video-panel.test.ts`**: one case per row of the state table, plus "failed with a current video keeps the player".

### [codebase-r3-1] [`egm-codebase-details`]. Severity: Major
*   **Discrepancy Description:** The plan doesn't create `.impeccable/surfaces/` briefs for the video panel and the player, which CLAUDE.md requires for `/impeccable` work.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** I checked: only `src-app-public-auth-layout-tsx.md` and `src-app-public-page-tsx.md` exist.
*   ***Proposed Edit:*** new step **10e `.impeccable/surfaces/src-app-public-admin-courses-id-lessons-lessonid-page-tsx.md`** (Create, through `/impeccable`). The primary target is the lesson page, and the related targets are `video-panel.tsx` and `src/components/lesson-player.tsx`. It's written before steps 10 and 10b are built.

### [structural-r3-3] [`egm-structural` / `egm-implementation-readiness`]. Severity: Major
*   **Discrepancy Description:** The steps are out of order: 9c comes before 9b, and checkpoint (b) runs 8b–8c before step 8. `syncVideoStatus` is specified in step 9 but lives in step 9a's file.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Rename 8b and 8c to **4b and 4c** (`video-upload.ts` and its test belong with the library work in checkpoint b).
    *   Move the full `syncVideoStatus` spec into step 9a, leaving step 9 with a reference to it.
    *   Put the sections in the order 9, 9a, 9b, 9c, 10, 10b, 10c, 10d, 10e.
    *   Update the checkpoint lists to match.

## Declined

All 23 Nits are recorded in [review_loop_round3_report.md](review_loop_round3_report.md) and not applied. That includes the off-by-one `siteUrl()` line citation, which will be corrected as part of the step 9b edit.

## Settled list (carried across rounds)

*   **Initial:** Risks table, `superseded` state or lesson lock, `asset_id` fallback or retrying unmatched events, course-status RLS or column-level select grants, `created_by` policy, `onSourceExpired` prop.
*   **Round 1:** design-r1-2 (promote only the latest upload), design-r1-4 (the timeout is an open question), structural-r1-1 (Risks).
*   **Round 2:** design-r2-3, structural-r2-1, design-r2-2 part 2 (the "processing" label).
*   **Round 3:** design-r3-1 (same as design-r1-2 and design-r2-2), structural-r3-1 (Risks), structural-r3-2 (links already present; K fixed).
