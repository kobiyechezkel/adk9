# Goldfish Annotated Review Report: Review Loop Round 1


**Status:** resolved (2026-12-01). 16 fixes applied, design-r1-6 decided (timeline left to right) and recorded, 3 contested, 27 Nits declined.
**Target:** `docs/designs/lesson-video-pipeline.md` (full file)
**Findings source:** [review_loop_round1_report.md](review_loop_round1_report.md). All four reviewers completed. Findings after deduplication: 0 Blocker, 21 Major, 27 Nit.
**Earlier resolution:** [goldfish_review_report_initial.md](goldfish_review_report_initial.md). Proposals it declined are settled findings and are not reopened here.

| Category | Count | Items |
|---|---|---|
| PROPOSE FIX | 16 | design-r1-1, -3, -5, -7, -8; structural-r1-2 (link part); impl-r1-1 to -6; codebase-r1-1 to -5 |
| CONTEST | 3 | design-r1-2, design-r1-4, structural-r1-1 |
| ESCALATE | 1 | design-r1-6 |
| DECLINE | 27 Nits, plus the "weak Alternatives K and G" part of structural-r1-2 | |

**Round 1 is not clean:** 18 unsettled Majors were raised. Under the loop's rules, the loop needs two clean rounds in a row to finish.

## Escalated (needs your knowledge)

### [design-r1-6] [`egm-design`]. Severity: Major
*   **Affected Scope:** [Lines 99-104](../lesson-video-pipeline.md#L99-L104) (Open Questions), step 10b
*   **Discrepancy Description:** The design never decides whether the player's timeline and controls run left to right inside the RTL page. The brief (Q7) says to decide this on purpose.
*   ***AI Suggestion:*** ESCALATE
*   ***Justification:*** This is a product choice that no file settles. Your earlier instruction said "Hebrew and RTL", which could mean either Hebrew labels in an RTL page or a mirrored timeline. The usual convention, YouTube in Hebrew included, keeps the progress bar and seeking left to right, with Hebrew labels and the control layout following the page.
*   ***Proposed Edit (once you choose):*** Decisions Made During Drafting: "**The timeline runs left to right; labels are Hebrew and the control bar follows the RTL page**" or "**The whole player is mirrored, including the timeline**". Step 10b changes to match.

## Contested

### [design-r1-2] [`egm-design`]. Severity: Major
*   **Affected Scope:** Lines 200, 416-417, 486
*   **Discrepancy Description:** If a newer attempt failed or was abandoned, an older good video is never promoted.
*   ***AI Suggestion:*** CONTEST
*   ***Justification:*** This is intended and already written down in the document.
    *   Rules, item 3: "An older upload that finishes late never replaces a newer one."
    *   Alternative M rejects tracking more state to handle it.
    *   The newest upload is what Kobi meant to publish. When it fails, the panel shows the failure with "upload again" (step 10, Failed state).
    *   Promoting an older upload Kobi had already replaced would put a video live that he didn't choose.

### [design-r1-4] [`egm-design`]. Severity: Major
*   **Affected Scope:** Lines 96, 284, 529
*   **Discrepancy Description:** A 1-hour upload timeout may be too short for a 1–2 GB file on mobile data.
*   ***AI Suggestion:*** CONTEST
*   ***Justification:*** The document already treats this as open and says how to settle it.
    *   Open Questions lists "what the upload `timeout` measures".
    *   Validation and limits says "The phone upload test has to confirm it, and it hasn't run yet."
    *   The limit stays at 2 GB until then.

### [structural-r1-1] [`egm-structural`]. Severity: Major
*   **Affected Scope:** Lines 48-52, 88-104, 421-432
*   **Discrepancy Description:** There is no Risks & Mitigations section and no scalability limits.
*   ***AI Suggestion:*** CONTEST (settled)
*   ***Justification:*** This was declined in the earlier resolution (Stage 8 audit, Critic M3). Its risks are covered elsewhere: Open Questions, Non-Functional Requirements (Security, Cost, Known limit) and Alternative A (the fallback provider). On scale, the design serves one admin. Its volume and cost limits are in Non-Functional Requirements (Cost) and in decision #22.

## Prioritized Findings & AI Suggestions

### [design-r1-1] [`egm-design`]. Severity: Major
*   **Affected Scope:** Lines 58, 432, 539-541, 651-662
*   **Discrepancy Description:** An abandoned upload stays `pending`. The Processing and Replacing states have no upload button, so Kobi is stuck until the 1-hour timeout.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid. A new upload is always a new row and always the latest, so allowing it is safe.
*   ***Proposed Edit:*** step 10 table: Processing and Replacing also show "upload again". The note under the table says a new upload makes any older pending attempt irrelevant, because only the latest attempt is shown and can be promoted.

### [design-r1-3] [`egm-design`]. Severity: Major
*   **Affected Scope:** Lines 190, 198-202, 211
*   **Discrepancy Description:** The document calls `apply_video_status` the "only path" to ready or failed, but `service_role` has update on `videos`.
*   ***AI Suggestion:*** PROPOSE FIX (wording)
*   ***Justification:*** The function runs as the service role, so the service role needs update. What the database enforces for every writer is the forward-only trigger, the playback-id check and the pointer trigger. "Only path" is a rule for the app code.
*   ***Proposed Edit:*** Rule 3: "the only path the app uses to reach ready or failed. The service role keeps update so the function can run. The triggers and checks above still hold for any direct write."

### [design-r1-5] [`egm-design`]. Severity: Major
*   **Affected Scope:** Lines 322, 430, 710-720
*   **Discrepancy Description:** There is no usage alert, and over-plan behavior and credit terms aren't on the trial checklist.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Open Questions, Mux bullet: add "the $20/month credit terms, and whether going over the plan suspends playback or only adds to the bill".
    *   Step 15: add "set a Mux usage or billing alert at $30/month".

### [design-r1-7] [`egm-design`]. Severity: Major
*   **Affected Scope:** Lines 157, 545, 744
*   **Discrepancy Description:** The CUJ 4 replay check conflicts with the 5-minute tolerance and needs live events, which don't exist before #21.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** Verification, CUJ 4: "Passes when a request with a bad signature gets 401 and changes no row, and the same correctly signed test payload, signed locally with the development webhook secret, sent twice within 5 minutes, gets 200 both times and changes the row only once."

### [design-r1-8] [`egm-design`]. Severity: Major
*   **Affected Scope:** Lines 90, 93-98, 738-745
*   **Discrepancy Description:** Limits on the Mux trial account may make the manual checks inconclusive (unverified).
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** Open Questions, Mux bullet: add "the trial account's limits (number of assets, video length, watermark, retention). If they affect a check, run that check on the real account."

### [structural-r1-2] [`egm-structural`]. Severity: Major (link part); the "weak K and G" part is a Nit
*   **Affected Scope:** Lines 108-115, 366-411
*   **Discrepancy Description:** Rejections cite "decided during drafting" with no link. The reviewer also judged Alternatives K and G weak.
*   ***AI Suggestion:*** PROPOSE FIX for the link; DECLINE the rest. K and G record decisions Orel has already made.
*   ***Proposed Edit:*** replace "(decided during drafting, 2026-12-01)" with "(see [Decisions Made During Drafting](#decisions-made-during-drafting))".

### [impl-r1-1] [`egm-implementation-readiness`]. Severity: Major
*   **Affected Scope:** Lines 193-197, 476-479, 517
*   **Discrepancy Description:** The forward-only trigger's condition is ambiguous for pending-to-pending updates and for edits to final rows.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** in step 1, state the trigger as exact rules.
    *   If `old.status` is `ready` or `failed`, raise `video_status_final` on any update.
    *   If `old.status` is `pending`, `new.status` may be `pending`, `ready` or `failed`.
    *   `lesson_id`, `upload_id`, `provider` and `created_at` must not change, or it raises `video_immutable`.
    *   On insert, `status` must be `pending`.

### [impl-r1-2] [`egm-implementation-readiness`]. Severity: Major
*   **Affected Scope:** Lines 204-215, 489-493
*   **Discrepancy Description:** The revoke, grant and policy SQL is ambiguous, and there is no `revoke all` first.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** The existing migration does `revoke all … from anon, authenticated` before granting (`20261129140932_profiles_roles_entitlements.sql:19, 87`).
*   ***Proposed Edit:*** step 1 RLS bullet, as an exact list:
    *   `revoke all on courses, lessons, videos from anon, authenticated`
    *   `grant select, insert, update on courses, lessons to authenticated`
    *   `grant select on videos to authenticated`
    *   `grant insert (id, lesson_id, upload_id) on videos to authenticated`
    *   `grant select, insert, update, delete on all three to service_role`
    *   Policies: for each table, admin-only `select`, `insert` and `update` (only `select` and `insert` on `videos`), each `using` or `with check ((select private.is_admin()))`.

### [impl-r1-3] [`egm-implementation-readiness`]. Severity: Major
*   **Affected Scope:** Lines 99-104, 665-685, 695
*   **Discrepancy Description:** The Video.js v10 integration is unspecified. `hls.js` isn't in the dependencies for the fallback. iOS behavior and the Hebrew strings aren't given.
*   ***AI Suggestion:*** PROPOSE FIX (partial). The exact v10 API stays a docs check at install, because the installed version's docs are the authority.
*   ***Proposed Edit:*** step 10b:
    *   Add a Hebrew label table:

        | Control | Label |
        |---|---|
        | play | נגן |
        | pause | השהה |
        | mute | השתק |
        | unmute | בטל השתקה |
        | seek | חיפוש |
        | current time | זמן נוכחי |
        | duration | משך |
        | full screen | מסך מלא |
        | exit full screen | יציאה ממסך מלא |
        | playback speed | מהירות הפעלה |
        | captions | כתוביות |
    *   Note that iOS Safari plays HLS natively and uses its own full-screen player.
    *   Step 12: "`hls.js` is added only if the fallback is used."

### [impl-r1-4] [`egm-implementation-readiness`]. Severity: Major
*   **Affected Scope:** Lines 532, 604-605, 640
*   **Discrepancy Description:** Mux, env or signing failures crash the admin page, and `getVideoState` has no timeout signal.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Step 4: `getVideoState(uploadId, signal?: AbortSignal)`, and the page passes `AbortSignal.timeout(3000)`.
    *   Step 8: the page-load refresh and the signing are each wrapped in try/catch. A failure is logged, and the panel shows the stored status plus a Hebrew notice. Refresh failure shows "לא ניתן לבדוק סטטוס כעת" ("can't check status right now"). Signing failure shows "לא ניתן להציג את הסרטון כעת" ("can't show the video right now"). The page itself never crashes.

### [impl-r1-5] [`egm-implementation-readiness`]. Severity: Major
*   **Affected Scope:** Lines 146-151, 743
*   **Discrepancy Description:** The CUJ 3 manual check needs student playback, which is Sprint 6.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** Verification, CUJ 3: "Passes when, on a published lesson, `lessons.current_video_id` and the admin player keep the old video while the replacement is pending, and switch to the new one only after it is ready. Student playback of the switch is re-checked in Sprint 6."

### [impl-r1-6] [`egm-implementation-readiness`]. Severity: Major
*   **Affected Scope:** Lines 532-543
*   **Discrepancy Description:** The refresh path doesn't say where the failure text comes from.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** step 4, `getVideoState`: "`error` is `asset.errors.messages` joined with "; " for an errored asset, `upload.error.message` for an errored upload, and a fixed Hebrew text for `cancelled` and `timed_out` ("ההעלאה לא הושלמה", "the upload wasn't completed")."

### [codebase-r1-1] [`egm-codebase-details`]. Severity: Major
*   **Affected Scope:** Lines 482, 604
*   **Discrepancy Description:** The page-load refresh calls `apply_video_status` even when the status is still `pending`. The function raises on `pending`, so the page throws.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** step 8: "If `getVideoState` returns `pending`, nothing is written. Only `ready` or `failed` calls `apply_video_status`." Step 9 already says this, so state it in both places.

### [codebase-r1-2] [`egm-codebase-details`]. Severity: Major
*   **Affected Scope:** Lines 165-180, 466-470, 491
*   **Discrepancy Description:** Column nullability and defaults are unspecified. A NULL `provider` would pass the check. Indexes are missing.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** step 1, Columns:
    *   `not null` on every column except `lessons.current_video_id`, `videos.asset_id`, `videos.playback_id`, `videos.error` and `videos.duration_s`.
    *   `videos.provider` defaults to `'mux'`, and `sort_order` defaults to 0.
    *   `status` defaults: courses and lessons `draft`, videos `pending`.
    *   Indexes on `lessons (course_id)` and `videos (lesson_id, created_at desc)`. The unique constraints already index the other lookups.

### [codebase-r1-3] [`egm-codebase-details`]. Severity: Major
*   **Affected Scope:** Lines 472-480, 735
*   **Discrepancy Description:** The trigger functions don't set `search_path`, so the advisor check would fail.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** step 1: "Every new function, including the trigger functions, uses `set search_path = ''` with schema-qualified names, as `public.set_updated_at()` does (`20261129140932_profiles_roles_entitlements.sql:58`)."

### [codebase-r1-4] [`egm-codebase-details`]. Severity: Major
*   **Affected Scope:** Lines 94, 547-552
*   **Discrepancy Description:** For upload events, passthrough is likely at `data.new_asset_settings.passthrough` (unverified).
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** step 4 payload paths: "for `video.upload.errored`, `videoId` comes from `data.new_asset_settings.passthrough`; for asset events, from `data.passthrough`". Both are still to confirm in the trial account.

### [codebase-r1-5] [`egm-codebase-details`]. Severity: Major
*   **Affected Scope:** Lines 547, 641, 679-700, 718
*   **Discrepancy Description:** Several decisions are left inside the steps: the revalidation API, the optional peers, `_headers`, and the CLI command.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** I checked `public/_headers`. It holds only a `Cache-Control` rule for `/_next/static/*` and no CSP. The optional-peers point stays an install-time check, since it depends on the version installed.
*   ***Proposed Edit:***
    *   Step 9: use `revalidatePath(lessonPath)` from `next/cache`.
    *   Step 13: becomes "no change: `public/_headers` sets no CSP (checked 2026-12-01)", with the future-CSP note moved to Non-Functional Requirements.
    *   Step 15: replace the CLI command with "local webhook testing uses locally signed sample payloads (step 7, CUJ 4); live delivery waits for a deployment".

## Declined

All 27 Nits are recorded in [review_loop_round1_report.md](review_loop_round1_report.md) and not applied. The "weak Alternatives K and G" part of structural-r1-2 is also declined.

## Settled list (carried across rounds)

*   **From the earlier resolution:** a Risks table; a `superseded` state or lesson-row lock; an `asset_id` fallback or retrying unmatched events; a course-status RLS policy or column-level select grants; a `created_by` policy; an `onSourceExpired` prop.
*   **Round 1:** design-r1-2 (promote only the latest upload, intended), design-r1-4 (the timeout is an open question settled by the phone test), structural-r1-1 (Risks section).
