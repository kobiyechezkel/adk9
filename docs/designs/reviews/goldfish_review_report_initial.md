# Goldfish Annotated Review Report

**Status:** resolved (2026-12-01). 18 proposed fixes applied, E1 confirmed and recorded, E2 fixed in CLAUDE.md, 6 declined.

**Target:** `docs/designs/lesson-video-pipeline.md` (full file)
**Findings source:** [consolidated_review_report.md](consolidated_review_report.md), items 1–19, plus the rejected proposals and the stale-record finding.

Summary:

| Category | Count | Items |
|---|---|---|
| PROPOSE FIX | 18 | 1–13, 15–19 |
| ESCALATE | 2 | E1 (part of item 14), E2 (stale `CLAUDE.md`) |
| DECLINE | 6 | the rejected proposals from Stage 8 |
| CONTEST | 0 | |

Item 14 is split: its state-model fix is PROPOSE FIX, and its product decision is E1.

## Escalated (needs your knowledge)

### [E1] [`egm-design` / `egm-zoom-out`]. Severity: Major
*   **Affected Scope:** [Lines 107-111](../lesson-video-pipeline.md#L107-L111) (CUJ 3) and [Lines 147-158](../lesson-video-pipeline.md#L147-L158) (Rules)
*   **Discrepancy Description:** When a replacement becomes ready, students get it automatically. Kobi can't watch it before it goes live (Critic M8; Stage 8 F7).
*   **Rationale:** Kobi might publish a wrong or badly cut file to every student without seeing it first.
*   ***AI Suggestion:*** ESCALATE
*   ***Justification:*** This is a product choice for Kobi and Orel. Neither the plan nor the brief settles it. Stage 8 recommends keeping the automatic switch and recording it as a drafting decision, rather than building a preview-before-publish step. I won't record a decision on your behalf.
*   ***Proposed Edit (only if you confirm the automatic switch):***
    *   Location: "Decisions Made During Drafting".
    *   Change: add "**A ready replacement goes live automatically** (Orel, 2026-12-01). Kobi can't preview a replacement before students see it. To check a file first, he uploads it to a draft lesson."

### [E2] [`egm-design`]. Severity: Nit (record, outside target)
*   **Affected Scope:** `CLAUDE.md` (Stack & layout) vs `next.config.ts:5`
*   **Discrepancy Description:** `CLAUDE.md` says `cacheComponents` is enabled, but `next.config.ts:5` sets `cacheComponents: false`.
*   ***AI Suggestion:*** ESCALATE
*   ***Justification:*** Only you know which one is intended. The file isn't part of the design. The design's line 219 is fixed either way (item 19).
*   ***Proposed Edit:*** none in the design. If you say which is right, I'll make a one-line change to `CLAUDE.md` or to the config.

## Prioritized Findings & AI Suggestions

### [Issue 1] [`egm-zoom-out` / `egm-inventive-catalyst` / `egm-design`]. Severity: Major
*   **Affected Scope:** [Lines 147-167](../lesson-video-pipeline.md#L147-L167) (Rules, Access) and [Lines 344-363](../lesson-video-pipeline.md#L344-L363) (step 1)
*   **Discrepancy Description:** Admin `update` on `videos`, and a forward-only trigger that fires only on updates to `status`, let a writer insert a `ready` row or set `ready` directly, which bypasses `apply_video_status`.
*   **Rationale:** The design claims its rules hold for every writer. They don't.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid. Line 354 scopes the trigger to `status`, and the access table grants admin `update`.
*   ***Proposed Edit:***
    *   **Rule 2 (line 150):** "A trigger on `videos` (before insert or update, no column list) requires `pending` on insert and allows only `pending → ready` and `pending → failed` on update. It also blocks changes to `lesson_id`, `upload_id`, `provider` and `created_at`. A check requires `playback_id` on every `ready` row."
    *   **Access table, `videos` row:** admin gets "select; insert of `id`, `lesson_id`, `upload_id` only". `service_role` keeps "select, insert, update".
    *   **Step 1:** replace the `videos_status_forward_only` bullet to match. Add `status default 'pending'` and `check (status <> 'ready' or playback_id is not null)`.
    *   **Step 3:** add the cases "an admin insert with `status = 'ready'` is rejected" and "an admin update of `status` is rejected".

### [Issue 2] [`egm-design`]. Severity: Major
*   **Affected Scope:** [Line 156](../lesson-video-pipeline.md#L156), [Line 359](../lesson-video-pipeline.md#L359)
*   **Discrepancy Description:** "Unless the lesson already points at a newer video" never defines "newer", so an abandoned upload can go live.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Valid. Stage 8's rule is the smallest fix and needs no new state.
*   ***Proposed Edit:***
    *   **Lines 156 and 359:** "points the lesson at it only if no other `videos` row for the same lesson has a later `created_at` (it is the lesson's most recent upload)". `created_at` is set by `default now()` and can't change (Issue 1).
    *   **Step 3:** add the case "A ready, B newer and pending: A is not promoted".

### [Issue 3] [`egm-zoom-out` / `egm-design`]. Severity: Major
*   **Affected Scope:** [Line 166](../lesson-video-pipeline.md#L166), step 1 RLS bullet, step 3 test list
*   **Discrepancy Description:** Guests and students get read access to `courses` and `lessons` before anything needs it. Any column added later would leak.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   **Access table:** `courses`, `lessons` → anon/authenticated "none (added by the catalog design and Sprint 6)".
    *   **Step 1:** remove "`anon` gets select on `courses` and `lessons` only".
    *   **Step 3:** the test becomes "guests and students can't select from any of the three tables; an admin can".

### [Issue 4] [`egm-zoom-out`]. Severity: Major
*   **Affected Scope:** [Lines 121-145](../lesson-video-pipeline.md#L121-L145) (diagram), [Line 353](../lesson-video-pipeline.md#L353), [Line 446](../lesson-video-pipeline.md#L446)
*   **Discrepancy Description:** Nothing reads `videos.created_by` or `lessons.published_at`, and `created_by`'s `restrict` foreign key blocks deleting users.
*   ***AI Suggestion:*** PROPOSE FIX (keep `duration_s`. The brief lists it, and the Sprint 6 player can show it.)
*   ***Proposed Edit:***
    *   Remove `created_by` and `published_at` from the diagram.
    *   Delete the `lessons_published_at` trigger bullet.
    *   Remove `created_by` from the insert at line 446.

### [Issue 5] [`egm-zoom-out` / `egm-codebase-details`]. Severity: Major
*   **Affected Scope:** Access table, step 3 cleanup
*   **Discrepancy Description:** Without a `service_role` delete grant, and with the `lessons`↔`videos` restrict keys, the test cleanup can't run.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   **Access table:** `service_role` gets "select, insert, update, delete (tests only)". This follows `20261129142738_harden_grants_and_private_is_admin.sql:8`.
    *   **Step 3:** "Cleanup order: set `lessons.current_video_id = null`, delete videos, lessons, courses, then the test users."

### [Issue 6] [`egm-codebase-details`]. Severity: Major
*   **Affected Scope:** Step 1, [Lines 428-438](../lesson-video-pipeline.md#L428-L438) (step 8)
*   **Discrepancy Description:** `lessons` and `videos` reference each other, so an unhinted PostgREST embed is ambiguous. The trigger functions are left executable.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   **Step 1:** "Create `lessons` without `current_video_id`, then `videos` with `videos_lesson_id_fkey`, then add `lessons.current_video_id` with `lessons_current_video_id_fkey`. Revoke execute on the trigger functions from `public`, `anon` and `authenticated`."
    *   **Step 8:** "Embed with explicit hints: `current:videos!lessons_current_video_id_fkey(...)` and `attempts:videos!videos_lesson_id_fkey(...)`, the latter ordered by `created_at desc` with limit 1."

### [Issue 7] [`egm-zoom-out` / `egm-design` / `egm-comprehension`]. Severity: Major
*   **Affected Scope:** [Lines 203-215](../lesson-video-pipeline.md#L203-L215) (webhook), step 4 `parseWebhook`, step 8, step 10, [Lines 275-279](../lesson-video-pipeline.md#L275-L279) (Alternative F), Open Questions
*   **Discrepancy Description:** Correctness depends on the webhook, which has no public URL before #21. The refresh right after upload mostly returns `pending`.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   **Step 8:** "If the latest attempt has been `pending` for more than 30 s, call `getVideoState` with a 3 s timeout, then `apply_video_status`. If Mux doesn't answer, keep the stored status."
    *   **Step 10:** remove the call after upload.
    *   **Event table:** keep `video.asset.ready`, `video.asset.errored` and `video.upload.errored`. Remove `asset_created` and `upload.cancelled`.
    *   **`apply_video_status`:** `p_status` is `ready` or `failed` only, and it sets `asset_id` on the move to a final state.
    *   **Logging:** log unmatched events with `console.warn`.
    *   **Alternative F's rejection reason:** "the webhook is the fast path; refreshing on page load and the button repair anything it misses."

### [Issue 8] [`egm-codebase-details`]. Severity: Major
*   **Affected Scope:** Step 6 (webhook route)
*   **Discrepancy Description:** A passthrough value that isn't a UUID causes Postgres error `22P02` and a 500, so Mux retries for 24 hours.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** in step 6, "If `videoId` is missing or isn't a UUID, log a warning and return 200 without calling the RPC." Add a case for this to step 7.

### [Issue 9] [`egm-codebase-details`]. Severity: Major
*   **Affected Scope:** [Line 387](../lesson-video-pipeline.md#L387), [Line 446](../lesson-video-pipeline.md#L446)
*   **Discrepancy Description:** `cors_origin` comes from `NEXT_PUBLIC_SITE_URL`, which is localhost in development, so the upload from a phone is blocked.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** in step 9, "Read `origin` from the request headers. Accept it only if it equals `siteUrl()` or is on the allowed list in `MUX_UPLOAD_ORIGINS` (comma-separated, optional, for LAN or tunnel testing). Otherwise return an error." Add `MUX_UPLOAD_ORIGINS` to `.env.example`.

### [Issue 10] [`egm-implementation-readiness` / `egm-design`]. Severity: Major
*   **Affected Scope:** [Lines 222-227](../lesson-video-pipeline.md#L222-L227), steps 9 and 10
*   **Discrepancy Description:** The limit and allowed types have no module both the client and the server can import. The 5 GB limit is untested. An empty `file.type` from a mobile picker isn't handled.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   New step **8b `src/lib/video-upload.ts`** (plain module): `MAX_VIDEO_BYTES = 2 GB`, `ALLOWED_VIDEO_TYPES`, and `checkVideoFile({ name, size, type })`, which falls back to the `.mp4` or `.mov` extension when `type` is empty. Step **8c** is its test.
    *   **Line 225:** "starts at 2 GB, the size the phone test targets, and is raised only after that test passes."
    *   **Line 226:** "The phone test must confirm this; it hasn't run yet."

### [Issue 11] [`egm-codebase-details`]. Severity: Major
*   **Affected Scope:** Steps 5, 7 and 10c
*   **Discrepancy Description:** `server-only` throws on import under Vitest. The config default is jsdom.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** in steps 5 and 7, "Start with `// @vitest-environment node` and `vi.mock("server-only", () => ({}))`." Step 10c becomes unconditional, since `vitest.config.mts` already uses jsdom and the React plugin.

### [Issue 12] [`egm-zoom-out` / `egm-comprehension`]. Severity: Major
*   **Affected Scope:** [Lines 193-199](../lesson-video-pipeline.md#L193-L199), [Line 218](../lesson-video-pipeline.md#L218), [Line 291](../lesson-video-pipeline.md#L291), step 4, step 8
*   **Discrepancy Description:** The Technical Plan and step 4 give different `mux.ts` names. The page builds `stream.mux.com` URLs itself. The player props conflict.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   **Lines 193–199:** list what `mux.ts` is responsible for, without signatures: create upload, read state, verify webhook, build signed playback URL. Add "names in step 4".
    *   **Step 4:** add `signedPlaybackUrl(playbackId, ttlSeconds)`, which returns the full `stream.mux.com` URL.
    *   **Step 8:** use it.
    *   **Line 218:** "takes `src` (signed HLS URL) and `title`. The `src`-only contract is provisional, and Sprint 6 owns the token-lifetime decision."
    *   **Line 291:** "a few small functions".
    *   **New step 9b:** move `siteUrl()` from `src/app/(public)/(auth)/actions.ts` into `src/lib/site-url.ts` and import it in both places.

### [Issue 13] [`egm-implementation-readiness`]. Severity: Major
*   **Affected Scope:** Steps 1, 4, 6, 8 and 9
*   **Discrepancy Description:** Several contracts are undefined: trigger errors, the Mux status mapping and payload paths, action result shapes (English `"forbidden"`, though Kobi's errors are meant to be in Hebrew), and page edge cases.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   **Step 1:** triggers raise `check_violation` (23514) with messages `video_not_ready`, `video_wrong_lesson` and `video_status_final`.
    *   **Step 4:** add a mapping table.
        *   Upload `waiting`, `asset_created` → pending. `errored`, `cancelled`, `timed_out` → failed.
        *   Asset `preparing` → pending. `ready` → ready. `errored` → failed.
        *   Webhook fields: `data.passthrough`, `data.id` (asset), `data.playback_ids[0].id`, `data.duration` and `data.errors.messages`. Payload paths are to be confirmed in the trial account.
    *   **Step 9:** actions return `{ ok: true, ... } | { ok: false, message: string }` with Hebrew messages.
    *   **Step 8:** `params` is awaited. A non-UUID `id` or `lessonId` → `notFound()`. Use `requireAdmin(currentPath)` so login returns Kobi to the lesson.

### [Issue 14] [`egm-implementation-readiness` / `egm-comprehension` / `egm-design`]. Severity: Major
*   **Affected Scope:** [Lines 220](../lesson-video-pipeline.md#L220), step 10
*   **Discrepancy Description:** The panel's states aren't defined, and the panel lacks the "refresh status" button. The latest-attempt controls include "preview", which contradicts line 219.
*   ***AI Suggestion:*** PROPOSE FIX (the product part is E1)
*   ***Proposed Edit:***
    *   **Step 10:** add a state table derived from `{current, latest}`:
        *   no video;
        *   uploading (client-only);
        *   processing (latest pending), shown as "מעבד" ("processing"), which is how `pending` appears;
        *   ready (current = latest);
        *   failed (latest failed, current kept);
        *   replacing (current ready, latest pending).
    *   **Refresh button:** shown in the processing and replacing states.
    *   **Line 220:** remove "preview" from the latest-attempt controls.

### [Issue 15] [`egm-implementation-readiness`]. Severity: Major
*   **Affected Scope:** [Line 340](../lesson-video-pipeline.md#L340), Verification Plan
*   **Discrepancy Description:** The plan isn't split into phases, and the manual checks have no pass criteria.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   **Line 340:** three checkpoints.
        *   (a) Steps 1–3: Orel reviews the SQL before `db push`, and the integration tests pass.
        *   (b) Steps 4–7 and 11–12: unit tests pass.
        *   (c) Steps 8–10c and 13–16, then the manual checks.
    *   **Verification:** each manual check gets a pass line, for example "CUJ 1 passes when the upload completes after airplane mode is on for 60 s and the panel shows 'ready' within 5 minutes."

### [Issue 16] [`egm-implementation-readiness`]. Severity: Major
*   **Affected Scope:** Step 3
*   **Discrepancy Description:** No integration tests exist for the pointer trigger blocking changes, the shared `updated_at` trigger, or the `entitlements` foreign key.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** in step 3, add the cases:
    *   setting the pointer to a video of another lesson is rejected;
    *   `updated_at` changes on update;
    *   an `entitlements` row with an unknown `course_id` is rejected.

### [Issue 17] [`egm-design`]. Severity: Major
*   **Affected Scope:** Open Questions, Verification
*   **Discrepancy Description:** Video.js v10's Hebrew and RTL support is unverified, and the design names no fallback.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   **Open Questions:** "If Video.js v10 can't give Hebrew labels and RTL, the fallback is native `<video controls>` with hls.js (brief, Q7), behind the same `<LessonPlayer>` props."
    *   **Verification:** add "full screen on iOS Safari".

### [Issue 18] [`egm-design` / `egm-zoom-out`]. Severity: Major
*   **Affected Scope:** [Lines 66-75](../lesson-video-pipeline.md#L66-L75), [Line 519](../lesson-video-pipeline.md#L519)
*   **Discrepancy Description:** Some trial-account checks are missing: separate environments, what `timeout` measures, payload paths and the key's base64 format.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   **Open Questions:** add the four checks to the Mux bullet.
    *   **Line 519:** replace "the player page token" with "separate environments, `timeout` meaning, payload paths".

### [Issue 19] [`egm-comprehension` / `egm-style` / `egm-structural`]. Severity: Nit
*   **Affected Scope:** Whole document
*   **Discrepancy Description:** Missing links and glosses, and wording fixes (consolidated item 19).
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** These help a human reader, not only a zero-context reviewer. Kobi and future sessions read this file without the brief open.
*   ***Proposed Edit:***
    *   **Context:**
        *   Link `[the brief](./video-provider.md)` once in the Overview, with one-line glosses of Q2 (Kobi keeps masters), Q5 (data model) and the phone test.
        *   Gloss #21 at first mention.
        *   Gloss "Orel (developer)", `/impeccable` (the project's UI design skill) and "notice-board" (the visual style in `DESIGN.md`).
        *   Gloss "token route" as "the Sprint 6 route that signs student playback tokens".
    *   **Line 219:** "rendered per request because it reads the session cookie; the signed URL is never put in a cache".
    *   **Alternatives:** re-letter in order (I before J).
    *   **Commands:** use the full `pnpm exec supabase db push --remote`.
    *   **"Including for drafts":** reword to "drafts get a preview URL too, still only after the admin check".
    *   **Links:** link `CLAUDE.md`, `AGENTS.md`, `PRODUCT.md`, `DESIGN.md` and the plan.

## Declined (rejected by the Stage 8 audit)

| Proposal | Source | Reason |
|---|---|---|
| Risks & Mitigations table | Critic M3 | Its rows are covered by Issues 2, 7, 10 and 17, Open Questions and Alternative A. The template doesn't block on it. |
| `superseded` state, lesson-row lock | Critic M1 | Issue 2's latest-attempt rule needs neither. |
| `asset_id` fallback, retrying unmatched events | Critic M4 | Issue 7 makes refresh independent of passthrough. Retrying would loop for 24 hours on events from other environments. |
| Course-status RLS policy, column-level select grants | Critic M9 | Issue 3 removes the read access these were meant to limit. |
| `created_by = auth.uid()` policy | Critic M2 | Issue 4 drops the column. |
| `onSourceExpired` player prop | Stage 5 #7 | YAGNI. Issue 12 marks the contract provisional for Sprint 6. |
