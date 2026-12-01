# Goldfish Review Report (review loop, round 3)

**Target:** `C:\dev\adk9\docs\designs\lesson-video-pipeline.md` (lines 1-829, full file)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-structural` | completed |
| `egm-implementation-readiness` | completed |
| `egm-codebase-details` | completed |

**Counts after merging duplicates:** 0 Blocker, 9 Major, 23 Nit.

The four reviewers agree that the repo references are accurate. These hold: the migration line refs (:19, :57, :58, :76, :87, harden :1-8), `GUARDED_PREFIXES` excludes `/api`, `requireAdmin` and `safeReturnTo` allow `/admin/...`, `cacheComponents: false` (next.config.ts:5), jsdom is the vitest default, and `public/_headers` holds only the static Cache-Control rule. The only wrong line reference is `siteUrl()`, recorded below.

Synthesizer note (not counted): CLAUDE.md still says `cacheComponents` is enabled, but `next.config.ts:5` sets it to `false`. The design (line 275) is correct, and CLAUDE.md is stale.

## Prioritized Findings (Blockers -> Major -> Nits)

### Blockers

None.

### Majors

#### egm-design-r3-1: An abandoned or superseded upload can strand a ready video and shows the wrong state. Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 58, 203, 498, 561, 630, 668, 715-724, 728-729, 437
* **Discrepancy Description:**
  * **Stranded video.** The `videos` row is inserted when the upload URL is created (line 668). Promotion requires that no later row exists (line 498). Suppose Kobi uploads A, then starts B while A is still processing, and B is abandoned or fails. A becomes `ready`, which is final, but it never becomes current, and nothing can promote it later. Kobi has to upload 1-2 GB again. Line 724 ("an abandoned upload never leaves Kobi stuck") overstates the safety.
  * **Wrong label.** Line 58 says `pending` shows as "processing" only after the upload finishes. But the panel (line 719) shows "מעבד" for any pending latest attempt, including uploads that never completed: an UpChunk error, a backgrounded tab, or a URL created and never used. Upload `waiting` maps to `pending` (line 561), so a refresh doesn't help for up to an hour.
  * **Stale rows.** Superseded rows are never refreshed (line 630), and upload cancelled/timeout events aren't handled (lines 256-260).
* **Rationale & Recommendation:**
  * (a) Keep "upload not received" (upload `waiting`) separate from "processing" (`asset_created` / `preparing`), and show "ההעלאה לא הושלמה" for the first.
  * (b) On UpChunk `error`, or when a new upload starts, cancel the older Mux upload and mark it `failed`.
  * (c) Either promote a ready attempt when every newer attempt is `failed`, or add an explicit "use this video" action. The trigger already allows it.
  * Add an integration case for whichever rule is chosen.

#### egm-design-r3-2: One Supabase project serves both the development and production Mux environments. Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 97, 278, 301, 451-453, 459, 521, 818
* **Discrepancy Description:**
  * The design keeps the development and production Mux environments separate, but there is only one hosted Supabase project and no staging (CLAUDE.md).
  * Test lessons, manual phone checks and integration tests all write `videos` rows there with development Mux keys.
  * Once production keys are deployed, those rows break: `getVideoState` gets an unknown upload id, signed tokens are rejected, and pending rows never resolve.
  * No column records which environment created a row, and there is no cleanup step.
* **Rationale & Recommendation:** Choose one:
  * add `mux_env text not null` on `videos`, filled from config, and skip rows from the other environment on read and refresh;
  * or add a pre-launch purge of development courses, lessons and videos to step 15 (`docs/admin-setup.md`) and to decision #21.

  Either way, the integration test must use random slugs and clean up after itself in the shared project.

#### egm-implementation-readiness-r3-1: Error handling in `syncVideoStatus` and `createVideoUpload` is unspecified. Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 630-634, 660-680, 682-685
* **Discrepancy Description:**
  * supabase-js `.rpc()` returns `{ data, error }` and does not throw. The plan doesn't say that `syncVideoStatus` checks `error`, or whether it returns the RPC result or the Mux status. A failed DB write can therefore be reported as "ready", and step 8's try/catch never fires.
  * `createVideoUpload` doesn't say that it catches a throw from `createUpload` (step 4 throws on non-2xx). The insert-failure message is also unnamed.
* **Rationale & Recommendation:**
  * `syncVideoStatus` throws on an RPC `error` and returns the RPC's `data`.
  * `refreshVideoStatus` maps any throw to "לא ניתן לבדוק סטטוס כעת".
  * `createVideoUpload` wraps `createUpload` and the insert in try/catch, with named Hebrew messages.
  * Add matching cases to step 9c.

#### egm-implementation-readiness-r3-2: Player and Mux details are deferred to install time without a decision rule. Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 101-106, 569, 726, 734-759 (step 10b), 774 (step 12)
* **Discrepancy Description:**
  * Several things are left to a "docs check": the skin import, the translation API, and how the timeline stays left to right in an RTL bar.
  * The fallback trigger ("if v10 can't provide Hebrew labels and RTL") has no pass/fail test and no named decider.
  * `hls.js` is a conditional dependency, which conflicts with the exact write and dependency allowlist the standard requires.
  * Payload paths and UpChunk option names say "confirm" but give no instruction if confirmation fails.
* **Rationale & Recommendation:**
  * Add explicit spikes: at the start of checkpoint (b) for the Mux payloads, and of (c) for Video.js. Write the results back into the doc before coding.
  * Define the fallback criterion as a test, for example "10c's Hebrew-name assertions can't pass, or the timeline can't be forced LTR", with Orel deciding.
  * List `hls.js` as "fallback only, after Orel's approval".

#### egm-implementation-readiness-r3-3: The page's refresh and signing logic and the panel's state logic have no automated tests. Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 618-637 (step 8), 709-732 (step 10), 810-825
* **Discrepancy Description:**
  * Step 8 holds the logic behind the "no webhook dependency" goal: the 30 s staleness rule, the 3 s timeout, the reload after a write, and separate notices for refresh and signing failures.
  * Step 10 holds the six-state table, UpChunk error handling and wake-lock release.
  * Only manual phone checks cover either one.
* **Rationale & Recommendation:**
  * Move the page decision logic into a small server-only helper and the panel's state derivation into a pure function, each with a unit test.
  * Page helper cases: pending older than 30 s triggers a sync; pending younger than 30 s does not; a ready row does not; a sync throw gives the refresh notice; a signing throw gives the signing notice.
  * Panel cases: one per table row.

#### egm-codebase-details-r3-1: The Impeccable surface briefs are missing from the write list. Severity: Major
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 278, 455-808, 711, 736
* **Discrepancy Description:** CLAUDE.md requires `/impeccable` work to read the surface brief in `.impeccable/surfaces/` first. Only `src-app-public-page-tsx.md` and `src-app-public-auth-layout-tsx.md` exist (verified). Steps 10 and 10b build two new surfaces with `/impeccable`, but no step creates their briefs, so those writes fall outside the file allowlist.
* **Rationale & Recommendation:** Add `.impeccable/surfaces/<name>.md` (Create) for `video-panel.tsx` and `lesson-player.tsx`, following the existing naming. Or state why no brief is needed.

#### egm-structural-r3-1: There is no Risks & Mitigations section. Severity: Major
* **Reviewer Lens:** `egm-structural`, `egm-design` (raised as Nit; the higher severity is kept)
* **Affected Scope:** Lines 88-106, 425-437
* **Discrepancy Description:**
  * Risk material is scattered across Open Questions, the NFR security bullets, "Known limit", Components and step 8.
  * These risks have no paired mitigation: a Mux outage or rate limits on page-load reads, a leaked webhook or signing secret and how to rotate it, a Mux credit loss or suspended playback, and scale assumptions (one admin).
* **Rationale & Recommendation:** Add an H2 "Risks & Mitigations" between Alternatives and NFRs, as a table (Risk | Impact | Mitigation | Where enforced). Move "Known limit" into it, and cross-link instead of repeating. Include egm-design-r3-1 and -2.

#### egm-structural-r3-2: Rejection reasons point to unlinked maintainer decisions. Severity: Major
* **Reviewer Lens:** `egm-structural`, `egm-design` (Nit, on Alternative K)
* **Affected Scope:** Lines 108-118, 370, 376, 403, 405-409, 415
* **Discrepancy Description:**
  * The Alternatives Rule forbids attributing a rejection to a maintainer without a linked issue, PR or discussion.
  * Each Decisions entry reads "(Orel, 2026-12-01)" with no link. F, G, J and L reject with "see Decisions Made During Drafting", and K with "was chosen (2026-12-01)".
  * Every entry starts "Rejected by author:".
  * K's case against Vidstack ("we supply every Hebrew string") rests on which strings v10 ships, which line 103 lists as still to confirm.
* **Rationale & Recommendation:** Either link each decision to where it was approved, or rewrite each Reason for Rejection so it states the trade-off by itself, and drop the "Rejected by author:" prefix. Restate K on verified grounds, or mark the difference as unverified.

#### egm-structural-r3-3: Steps are out of order, and `syncVideoStatus` is specified under the wrong file. Severity: Major
* **Reviewer Lens:** `egm-structural`, `egm-implementation-readiness` (Nit)
* **Affected Scope:** Lines 449-453, 654-708
* **Discrepancy Description:**
  * The H4 order is 8, 8b, 8c, 9, 9a, 9c, 9b.
  * Step 9 (`actions.ts`) fully specifies `syncVideoStatus`, then says it lives in 9a. Step 9a only says "as described in step 9".
  * Checkpoint (b) runs 8b-8c before step 8, which is in (c).
* **Rationale & Recommendation:** Renumber the steps in execution order, move the `syncVideoStatus` spec into 9a, and update the checkpoint lists.

### Nits

#### egm-design-r3-3: The UpChunk retry budget doesn't cover the stated minute. Severity: Nit
* **Reviewer Lens:** `egm-design` | **Scope:** Lines 125, 726, 819
* **Description:** 10 attempts × 5 s is about 50 s, but the pass criterion is 60 s of airplane mode.
* **Fix:** Rely explicitly on UpChunk's offline/online pause (and confirm it), or raise the budget, for example to 30 × 5 s.

#### egm-design-r3-4: `timeout: 3600` is tighter than it needs to be. Severity: Nit
* **Reviewer Lens:** `egm-design` | **Scope:** Lines 96, 288, 547
* **Description:** A 1-2 GB mobile upload may not fit in an hour, and a larger timeout costs almost nothing.
* **Fix:** Pick a value of several hours now. Pair it with egm-design-r3-1 (a).

#### egm-design-r3-5: Assumptions missing from the "to confirm" lists. Severity: Nit
* **Reviewer Lens:** `egm-design` | **Scope:** Lines 93-104, 25, 436, 755, 819
* **Description:** These assumptions aren't listed:
  * whether retried webhooks are re-signed with a fresh timestamp (300 s tolerance against 24 h of retries);
  * how `@videojs/hlsjs-video` behaves on iOS Safari;
  * whether the iOS picker re-encodes the video;
  * the host of the direct-upload URL, which may not be `*.mux.com`, so the CSP note could be wrong.
* **Fix:** Add them to the list. Add a resolution comparison to the phone test.

#### egm-design-r3-6: A multi-line PEM in an environment variable is fragile. Severity: Nit
* **Reviewer Lens:** `egm-design` | **Scope:** Lines 302, 769, 795
* **Fix:** Store a single-line base64 PKCS#8 value and decode it in `muxEnv()`.

#### egm-design-r3-7: The admin can move `current_video_id` directly, bypassing the latest-upload rule. Severity: Nit
* **Reviewer Lens:** `egm-design` | **Scope:** Lines 195, 213, 503-505, 715-722
* **Description:** The `lessons` update grant covers every column, and the panel has no "latest ready but not current" state.
* **Fix:** Use a column-level grant that excludes `current_video_id`, or add the panel state on purpose. This ties in with egm-design-r3-1 (c).

#### egm-design-r3-8: The rollback is incomplete. Severity: Nit
* **Reviewer Lens:** `egm-design` | **Scope:** Line 435
* **Fix:** Also list the two enums, the three trigger functions and `apply_video_status`.

#### egm-design-r3-9: The player component test may not run in jsdom. Severity: Nit
* **Reviewer Lens:** `egm-design`, `egm-implementation-readiness`, `egm-codebase-details` | **Scope:** Lines 761-764
* **Description:** jsdom has no MediaSource or media playback, and v10 may render web components.
* **Fix:** State that `@videojs/hlsjs-video` is mocked, or assert the label table instead.

#### egm-structural-r3-4: Broken inline code spans. Severity: Nit
* **Reviewer Lens:** `egm-structural` | **Scope:** Lines 623, 680
* **Description:** Escaped backticks inside single-backtick spans break the rendering.
* **Fix:** Use double-backtick delimiters, as line 567 does.

#### egm-structural-r3-5: Sub-labels are inconsistent across steps. Severity: Nit
* **Reviewer Lens:** `egm-structural` | **Scope:** Lines 457-808
* **Description:** Steps mix "**Cases:**", "**Props:**" and "**Setup:**" with "**Proposed Changes**:", and the colon sits inside the bold in some and outside in others.
* **Fix:** Use one label set, with Cases, Props and States as sub-bullets under Proposed Changes.

#### egm-structural-r3-6: Future Improvements is placed under NFRs. Severity: Nit
* **Reviewer Lens:** `egm-structural` | **Scope:** Lines 439-443
* **Fix:** Make it an H2, or merge it into Non-Goals.

#### egm-structural-r3-7: Horizontal rules are used unevenly. Severity: Nit
* **Reviewer Lens:** `egm-structural` | **Scope:** Lines 7, 423, 445
* **Fix:** Put rules between all H2s, or remove the two inside the document.

#### egm-structural-r3-8: The "CUJ 1b" numbering. Severity: Nit
* **Reviewer Lens:** `egm-structural` | **Scope:** Lines 133, 786, 821
* **Fix:** Renumber the CUJs 1-5 and update the references.

#### egm-structural-r3-9: Heading names differ from the standard. Severity: Nit
* **Reviewer Lens:** `egm-structural` | **Scope:** Lines 36, 162
* **Fix (optional):** Rename to "Problem Statement" and "Proposed Architecture".

#### egm-implementation-readiness-r3-4: Primary-key defaults are missing. Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` | **Scope:** Lines 171-177, 473-477
* **Fix:** Add `default gen_random_uuid()` for `courses.id` and `lessons.id`, and state that `videos.id` has no default.

#### egm-implementation-readiness-r3-5: The type-regeneration command is missing. Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details` | **Scope:** Line 517
* **Description:** CLAUDE.md gives no command.
* **Fix:** Write out `pnpm exec supabase gen types typescript --linked` (or `--project-id gunhdrzojtwhygdovhna`) `> src/lib/supabase/database.types.ts`.

#### egm-implementation-readiness-r3-6: Integration-test expected results aren't stated, and some differ from what the plan implies. Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details` | **Scope:** Lines 525-538
* **Description:**
  * An admin-session insert of `ready` fails with 42501 (no column grant), not `video_status_final`.
  * A guest select gives 42501, but a student select gives `[]`.
  * The `updated_at` case doesn't name a table.
* **Fix:** State the expected code or result for each case.

#### egm-implementation-readiness-r3-7: Unit-test gaps. Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` | **Scope:** Lines 581-594, 610-616, 690-700
* **Description:** These cases are missing:
  * a `createUpload` body test (signed policy, passthrough, timeout) and its non-2xx throw;
  * the webhook's null RPC result (200 plus a warning);
  * an origin accepted through `MUX_UPLOAD_ORIGINS`.
* **Fix:** Add the three cases.

#### egm-implementation-readiness-r3-8: The `apply_video_status` invalid-status error is unnamed. Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` | **Scope:** Line 494
* **Fix:** Name the SQLSTATE and message, for example 22023 / `invalid_status`.

#### egm-implementation-readiness-r3-9: The panel receives only one notice. Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` | **Scope:** Lines 632-635, 712
* **Description:** If the refresh and the signing both fail, one notice is lost.
* **Fix:** Use `notice: string[]`, or state which notice wins.

#### egm-codebase-details-r3-2: The `siteUrl()` line range is wrong, and an import is left unused. Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness` | **Scope:** Line 706
* **Description:** The function is at `src/app/(public)/(auth)/actions.ts:47-52`, with its doc comment on 46 (verified). After the move, `import { headers } from "next/headers"` (line 4) is unused.
* **Fix:** Cite 46-52, and remove the import.

#### egm-codebase-details-r3-3: Attributions to the brief go beyond what it says. Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` | **Scope:** Lines 22-24, 106, 113, 188, 570, 758
* **Description:**
  * Brief Q7 leaves the library choice open and doesn't name native `<video>` with hls.js as a fallback.
  * Q5 matches webhooks by asset id, while the design matches by passthrough, without flagging the change.
* **Fix:** List both as deviations under Decisions Made During Drafting.

#### egm-codebase-details-r3-4: The "existing pattern" claim for server actions is inaccurate. Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` | **Scope:** Lines 251-252
* **Description:**
  * The auth actions use the `useActionState` `(prev, formData)` shape, so the new actions share only their location.
  * `session.ts:41` documents `requireAdmin` as being for pages and actions.
* **Fix:** Say "co-located, different signature on purpose", and note the `requireAdmin` comment.

#### egm-codebase-details-r3-5: Lint and typecheck commands aren't named. Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` | **Scope:** Line 816
* **Fix:** Give the exact `pnpm` script names from package.json.

## Dropped on verification

None.
