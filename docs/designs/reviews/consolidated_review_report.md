# Consolidated Review: Lesson Video Pipeline

*   **Target:** [docs/designs/lesson-video-pipeline.md](../lesson-video-pipeline.md)
*   **Date:** 2026-12-01
*   **Mode:** consolidated (Stages 5 → 9, run without stopping)
*   **Context given to reviewers:** CLAUDE.md, `supabase/migrations/`, `src/lib/`, `docs/research/video-providers-2026-11.md`, `docs/decisions.md`, `docs/designs/video-provider.md`
*   **Stage reports:**
    *   [zoom_out_report.md](zoom_out_report.md) (5)
    *   [comprehension_report.md](comprehension_report.md) (6)
    *   [critic_report.md](critic_report.md) (7)
    *   [intermediate_zoom_out_report.md](intermediate_zoom_out_report.md) (8)
    *   [implementation_readiness_report.md](implementation_readiness_report.md) (9)

## Verdict

**Not ready to implement, but the design itself holds.** No reviewer found a Blocker. Every lens that judged the design kept the core of it:

*   a separate `videos` table;
*   a lesson pointer that can only reference a ready video;
*   forward-only status;
*   one SQL function as the only path to `ready`;
*   one shared player.

Raw count: about 100 findings across five stages. Most come from a handful of root causes (Stage 8). Once those are fixed and the remaining items applied, there are 6 🔴, 12 🟡 and one 🟢 editorial pass.

**How the 🔴 items were ranked:** reviewers rated these Major, not Blocker. They are marked 🔴 here because they change the migration. Once it is pushed to the hosted project, only another migration can undo them. Apply them before the first `db push`.

## 🔴 Fix before the first `db push`

1.  **Close the extra write paths to `videos`.**
    *   Admin (`authenticated`) gets `select` and `insert (id, lesson_id, upload_id)` only, with no update.
    *   `status` defaults to `pending`.
    *   `videos_status_forward_only` becomes `before insert or update` with no column list. On insert it requires `pending`. On update it allows only `pending → ready|failed` and blocks changes to `lesson_id`, `upload_id`, `provider` and `created_at`.
    *   Add `check (status <> 'ready' or playback_id is not null)`.
    *   Add integration cases for inserting a `ready` row and for an admin updating a row to `ready`.
2.  **Define "newer" for moving the lesson to a new video.** Promote only if no other `videos` row for the same lesson has a later `created_at`.
    *   Do not add a `superseded` state or a lesson-row lock.
    *   Add the integration case "A ready, B newer and pending: A is not promoted".
    *   This relies on item 1 making `created_at` unchangeable.
3.  **No guest or student reads in this migration.** `courses` and `lessons` get admin and `service_role` grants only. The catalog design and Sprint 6 add public read access later. Update the test case at line 379.
4.  **Drop columns nobody reads.** Remove `videos.created_by` and `lessons.published_at` with its trigger. `duration_s` is optional.
5.  **Make test cleanup possible.**
    *   Grant `delete` to `service_role` only, matching the harden migration's line 8.
    *   Write out the cleanup order: clear the pointer, delete videos, then lessons, courses, and finally the test users.
6.  **Name the foreign-key constraints.** `lessons` and `videos` reference each other, so name both constraints and create them in a defined order. The lesson page's PostgREST query must then use explicit hints, because an unhinted embed is ambiguous. Also revoke execute on the new trigger functions.

## 🟡 Major: fix before implementation starts

7.  **Make the webhook optional for correctness.**
    *   When the page loads and the latest attempt has been `pending` for more than about 30 seconds, refresh it from Mux, with a short timeout.
    *   Remove the refresh right after upload.
    *   Handle only `video.asset.ready`, `video.asset.errored` and `video.upload.errored`.
    *   `p_status` becomes `ready|failed`.
    *   Log unmatched events at warning level.
    *   Rewrite Alternative F's rejection reason to match.
8.  **Validate passthrough in the webhook.** A passthrough value that isn't a UUID must get a 200 response, not a 500 from Postgres `22P02`. Otherwise Mux retries for 24 hours.
9.  **`cors_origin` from the request.** Take it from the request's `Origin` header, checked against an allowed list, instead of `NEXT_PUBLIC_SITE_URL`. That variable is localhost in development, so the phone test would be blocked.
10. **A shared module for the upload limit.** Put the size limit and allowed types in a plain module, `src/lib/video-upload.ts`, with a test. They can't live in a `"use server"` file or in server-only `mux.ts`. Start the limit at 2 GB (the tested target) instead of 5 GB. When a mobile file picker gives an empty `file.type`, fall back to the file extension.
11. **Make the tests runnable.** Add `vi.mock("server-only")` and `// @vitest-environment node` to `mux.test.ts` and `route.test.ts`. The player test is unconditional, since jsdom and Testing Library are already set up.
12. **One description of `mux.ts`, not two.**
    *   The Technical Plan states only what the module is responsible for. Step 4 owns the names.
    *   Add `signedPlaybackUrl()`, so the page doesn't build `stream.mux.com` URLs itself.
    *   Fix the player props, which are `src` and `title`.
    *   Move `siteUrl()` from the auth actions into `src/lib`.
13. **Define the contracts.**
    *   The trigger error codes and messages.
    *   The Mux status mapping and where each value sits in the webhook JSON.
    *   Server action result shapes, with Hebrew messages.
    *   Page edge cases: non-UUID ids, awaiting `params`, and where `requireAdmin` returns Kobi after login.
14. **Video panel state model.** Write it down and include the manual "refresh status" button. Remove "preview" from the latest-attempt controls. Record that the lesson switches to the new video automatically as a drafting decision. There is no preview of a ready video before it goes live.
15. **Phase the plan.**
    *   Add checkpoints: (a) migration and integration tests, (b) `mux.ts` and webhook, (c) page, panel and player.
    *   Push the migration only after Orel reviews the SQL.
    *   Give every manual check a pass criterion.
16. **Integration tests for the remaining rules:** the trigger that blocks pointer changes, the shared `updated_at` trigger, and the `entitlements` foreign key.
17. **Video.js fallback.** If Video.js v10's Hebrew or RTL support falls short, the fallback is native `<video>` with hls.js (brief, Q7). Add iOS Safari full screen to the manual checks.
18. **Trial-account checks.** Add these to the list:
    *   whether the Mux environments are separate;
    *   what the upload `timeout` measures;
    *   the webhook payload paths;
    *   the signing key's base64 format.

    Reword line 226 so it doesn't claim the phone test has already passed.

## 🟢 Editorial pass (one sitting)

19. Make these changes in one sitting:
    *   Link the brief once and gloss Q2, Q5 and the phone test.
    *   Gloss #21 at first mention.
    *   Fix the `cacheComponents` claim at line 219. `next.config.ts:5` sets it to `false`. Say how the page is kept dynamic.
    *   Remove "player page token" (line 519).
    *   Put the alternatives in letter order.
    *   Credit decisions to "Orel (developer)".
    *   Gloss `/impeccable`, "notice-board", "token route" and "processing" vs `pending`.
    *   Link the project docs.
    *   Use the full `pnpm exec supabase db push --remote`.
    *   Reword "including for drafts".
    *   Apply the style nits (Critic N4–N22, Stage 9 style).

## Rejected proposals (Stage 8 audit)

Do **not** add:

*   a Risks & Mitigations table (Critic M3). If the template requires the heading, use at most three bullets: the screen locking during an upload, a leaked 2-hour token, and storage growth.
*   a `superseded` state or a lesson-row lock (Critic M1);
*   an `asset_id` fallback lookup, or retryable responses for unmatched events (Critic M4);
*   a course-status RLS policy or column-level select grants (Critic M9);
*   a `created_by = auth.uid()` policy (Critic M2);
*   an `onSourceExpired` player prop (Stage 5 #7). Say instead that the `src`-only interface is provisional and Sprint 6 owns the token-lifetime decision.

## Separate finding: stale project record

`CLAUDE.md` says `cacheComponents` is enabled, but `next.config.ts:5` sets it to `false`. This isn't part of the design. CLAUDE.md needs a one-line correction, or the setting needs restoring, whichever Orel intends.

## Traceability Matrix

| Action item | Stage 5 | Stage 6 | Stage 7 | Stage 8 | Stage 9 |
|---|---|---|---|---|---|
| 1 Write paths to `videos` | #1 | #17 | M2 | F1 | – |
| 2 Define "newer" | – | – | M1, M11 (part) | F2 | – |
| 3 No guest or student reads | #3 | – | M9 | F4 | – |
| 4 Drop unread columns | #4 (part), #9 | – | N3, M2 (part) | F5 | – |
| 5 Test cleanup | #4 | – | – | F5 | test cleanup order |
| 6 Named foreign keys, hints, revoke execute | – | – | N2 | F7 | ambiguous embed |
| 7 Webhook optional, three events | #2, #8, #5 (part) | #6 | M4, M11, M3 (risk 1) | F3 | – |
| 8 Passthrough check | – | – | M4 (part) | – | 22P02 retry |
| 9 `cors_origin` from request | – | #14 | M12 (part) | F7 | `cors_origin` |
| 10 Shared limit module, 2 GB | – | – | M10, M12 | F7 | shared limit |
| 11 Runnable tests | – | – | – | – | `server-only`, jsdom |
| 12 One description of `mux.ts` | #5, #11, #13 | #2, #3, #4 | N19 | F6 | – |
| 13 Contracts | – | – | – | – | errors, mapping, results, edge cases |
| 14 Panel state model | – | #11 | M8 | F7 | panel states, refresh button |
| 15 Phasing and pass criteria | – | – | – | – | phasing, criteria |
| 16 Extra integration tests | – | – | – | – | missing tests |
| 17 Video.js fallback | – | – | M7 | F7 | – |
| 18 Trial-account checks | #13 | #4 | M5, M6, M10 | F7 | Mux facts |
| 19 Editorial pass | #14 | #1, #5, #7–#16, #18 | M13–M17, N1, N4–N22 | F8 | style |

## Not verified

*   **Mux and Video.js facts:** status names, payload paths, what `timeout` measures, whether environments are separate, the key format, and Video.js v10's Hebrew and RTL support. Reviewers had only the research file and their own memory. Check these in the trial account and at install.
*   **Postgres error codes:** not tested against the live project.
*   **Single run:** each reviewer ran once.
