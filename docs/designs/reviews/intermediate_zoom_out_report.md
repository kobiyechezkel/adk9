# Stage 8: Intermediate Zoom Out

Target: `docs/designs/lesson-video-pipeline.md` (full file). Reviewer: `egm-zoom-out` with `zoom-out-standard`. It audited the Stage 5–7 reports (`zoom_out_report.md`, `comprehension_report.md`, `critic_report.md`).

**Overall:** the core design holds: a separate `videos` table, a pointer that can only reference a ready video, forward-only status, and one SQL function as the only path to `ready`. Stages 5–7 produced about 60 findings, but nearly all the real ones come from four root causes. Several proposed fixes add states, policies, columns or sections the design doesn't need. The smallest fix set is six Major changes plus one editorial pass.

## Findings

### F1. Major: `videos` has more write paths than the design needs (lines 149, 164–167, 202, 354, 362)

Root cause of Stage 5 #1, Critic M2, Comprehension #17, and part of Stage 5 #4.

- **Admin access to `videos`.** `authenticated` (admin) gets `select` and column-limited `insert (id, lesson_id, upload_id)` through an admin insert policy, following `20261129140932_profiles_roles_entitlements.sql:22`. There is no update grant for `authenticated`. `status` defaults to `pending`. The insert does not go through the admin client, because CLAUDE.md limits `admin.ts` to webhooks, admin assignment and delivery jobs.
- **One trigger for every writer.** `videos_status_forward_only` becomes `before insert or update` with no column list.
  - On insert, the status must be `pending`.
  - On update, only `pending → ready|failed` is allowed, and `lesson_id`, `upload_id`, `provider` and `created_at` can't change.
  - This covers every writer, including the service role.
- **One check:** `check (status <> 'ready' or playback_id is not null)`.
- **Parts of M2 to reject:** the `created_by = auth.uid()` policy (drop the column instead, see F5) and a separate immutability mechanism.

### F2. Major: "newer" in the promotion rule is undefined (lines 156, 359)

Root cause of Critic M1 and part of M11.

- **Proposed fixes to reject:** M1's `superseded` state and the lesson-row lock.
- **Fix:** promote only if this video is the lesson's latest attempt, meaning no other `videos` row for that lesson has a later `created_at`. That depends only on immutable data, which F1 protects. The existing `select … for update` on the video row already prevents duplicate calls for the same video from both running.
- **What this covers:** an abandoned upload A followed by a failed replacement B is never promoted. Abandoned `pending` rows do no harm, because the panel shows only the latest attempt.
- **Doc changes:** reword line 156 to "points the lesson at it if it is the lesson's most recent upload", and line 359 to match. Add an integration case: "A ready, B newer and pending: A is not promoted."

### F3. Major: the webhook carries too much of the correctness load (lines 70, 203–215, 388, 465; Alternative F)

Root cause of Stage 5 #2 and #8, Critic M4 and M11, the first risk in M3, and Comprehension #6.

- **Refresh on page load.** When the page loads and the latest attempt is `pending` and older than about 30 seconds, call `getVideoState(upload_id)` and then `apply_video_status`. Use a short timeout, and fall back to the stored status if Mux doesn't answer. Remove the refresh right after upload.
- **What it fixes.** The webhook becomes an optimization, not a requirement. This also repairs:
  - missed events;
  - unknown passthrough values, since refresh uses `upload_id` from the row;
  - abandoned or timed-out uploads, since `timed_out → failed` is already mapped.
- **Fewer events.** Handle only `video.asset.ready`, `video.asset.errored` and `video.upload.errored`.
  - Drop `asset_created` and `upload.cancelled`.
  - `p_status` becomes `ready|failed` only, and the "stay pending, fill `asset_id`" branch goes.
  - `asset_id` is filled on the move to a final state.
- **Proposed fixes to reject:** M4's `asset_id` fallback lookup and "retryable non-2xx for unmatched events". Retrying unmatched events would make Mux retry for 24 hours on events sent from another environment. Log unmatched events at warning level.
- **Alternative F's rejection reason** becomes: "the webhook is the fast path; refresh on page load plus the button repair anything it misses."

### F4. Major: read access for guests and students that nothing uses yet (lines 164–166, 362, 379)

Root cause of Stage 5 #3 and Critic M9.

- **Proposed fixes to reject:** M9's course-status policy, column-level select grants and the entitlement note.
- **Fix:** no `anon` or student read on `courses` or `lessons` in this migration. The catalog design and Sprint 6 add it once they know which columns are public. Update the test at line 379.
- **Nit, optional:** admin insert and update on `courses` and `lessons` can also wait, since test lessons are created with SQL. Keeping them is harmless.

### F5. Major: columns nobody reads cause half of the other findings (lines 135, 137–138, 143, 353)

- **Columns to drop:**
  - `videos.created_by`. There's one admin, nothing reads it, and its `restrict` foreign key blocks deleting users.
  - `lessons.published_at` and its trigger. Nothing reads them.
  - Optionally `duration_s`.
- **Grants for test cleanup.** Grant `delete` on the three tables to `service_role` only, matching the harden migration, line 8.
- **Cleanup order.** Write out the order: clear the pointer, delete videos, then lessons, courses, and finally the test users.

### F6. Major: the Technical Plan repeats implementation signatures, and the two copies have drifted (lines 193–199, 218, 291 vs 384–394, 472)

- **Technical Plan.** State only what `mux.ts` is responsible for, without signatures: create upload, read state, verify webhook, sign playback, build the playback URL. Step 4 owns the names.
- **Playback URL.** Add `signedPlaybackUrl(playbackId, ttl)` to `mux.ts`, so the page no longer builds `stream.mux.com` itself and `mux.ts` really is the only file that knows Mux.
- **Player props.** Fix the prop count at line 218.
- **`siteUrl()`.** Reuse it from `src/app/(public)/(auth)/actions.ts:47` by moving it to `src/lib`.

### F7. Nit: earlier fixes to drop or shrink

- **Critic M3, a Risks table: reject.** After F2 and F3, most of its rows are gone or already covered. If the template needs the heading, give at most three bullets:
  - the phone screen locking during an upload (narrow the Goal to "network drops while the page stays open");
  - a leaked 2-hour token (the short lifetime is the mitigation);
  - storage from replaced videos (already in Future Improvements).
- **Already covered:** M6 by Verification line 538. M12 mostly too: the only new item is that an empty `file.type` from mobile pickers falls back to the file extension. N2 too: revoke execute on the new trigger functions.
- **Stage 5 #7: reject the `onSourceExpired` callback.** Say that `src`-only is provisional and Sprint 6 owns the token-lifetime decision.
- **M8: no preview for videos that aren't current.** Record the automatic switch as a drafting decision, and remove "preview" from the latest-attempt controls.
- **M10:**
  - Set the upload limit to 2 GB, the tested target, and raise it after the test.
  - Add "what `timeout` measures" to the trial checks.
  - Reword line 226 so it doesn't claim the test has passed.
- **M7:** one line naming the fallback player (native `<video>` plus hls.js, from the brief's Q7), and add iOS Safari full screen to the manual checks.
- **M5:** one bullet in the trial checks.
- **M13 and M14:** editorial.

### F8. Nit: one editorial pass covers the rest

- **Context:** link the brief once and gloss Q2, Q5 and the phone test. Gloss #21 at first mention.
- **Line 219, `cacheComponents`:** fix the claim. `next.config.ts:5` sets it to `false`, and CLAUDE.md is stale.
- **Line 519:** remove "player page token".
- **Alternatives:** put them in letter order.
- **Attribution:** make the Author line and "Orel" consistent.
- **Wording:** fix M16 and M17. Apply Critic N4–N22 in the same pass, or skip them.

## Consolidation

| Root cause | Earlier findings | Fixed by |
|---|---|---|
| Too many write paths to `videos` | Stage 5 #1, Critic M2, Comprehension #17 | F1 |
| "Newer" undefined, so the wrong video can be promoted | Critic M1, part of M11, the M8 scenario | F2 |
| Webhook treated as required | Stage 5 #2 and #8, Critic M4 and M11, M3 risk 1, Comprehension #6, Stage 5 #5 (event count) | F3 |
| Grants and columns added for later designs | Stage 5 #3, #4, #9; Critic M9, N3; `created_by` parts of Stage 5 #1 and M2 | F4, F5 |
| Technical Plan duplicates the Implementation Plan | Stage 5 #5, Comprehension #2, #3 and #4, Stage 5 #13, Critic N19 | F6 |
| Missing glosses and links | Comprehension #1, #5, #7–#16; Critic M13–M17 and N1–N22 | F8 |
| Already covered by the Implementation Plan | Critic M6, most of M12, N2 | none |

**Do not add:** a Risks table, a `superseded` state, an `asset_id` fallback, a course-status RLS policy, column-level select grants, a `created_by` policy, or an `onSourceExpired` prop.

Not checked: Mux facts (what `timeout` measures, event payloads, separate environments) and Video.js v10 facts. F2 holds only if F1 makes `created_at` immutable and it is always set by the server's `default now()`.
