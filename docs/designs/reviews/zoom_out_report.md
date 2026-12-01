# Goldfish Review Report: Initial Zoom Out (Stage 5)

**Target:** `C:\dev\adk9\docs\designs\lesson-video-pipeline.md` (lines 1-541, full file)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |
| `egm-inventive-catalyst` (Mode: REVIEW) | completed |

**Severity breakdown:** 0 Blocker, 5 Major, 9 Nit.

**Overall:** Both reviewers think the core design is sound. The separate `videos` table, the rule that a lesson may point only at a ready video, and forward-only status together solve the replacement problem without trading anything away. The design also fits the brief, decision #22 and CLAUDE.md. The problems are in the migration's grants, which are wider than the design needs, in how a missed status update gets repaired, and in places where the Technical Plan and the Implementation Plan disagree.

**Inventive catalyst result:** It found two false compromises (Findings 1 and 2 below), so the "No false compromise detected" line does not apply.

The synthesizer checked these codebase claims against the files:
- `public.set_updated_at()` exists (`20261129140932_profiles_roles_entitlements.sql:57`).
- A column-level grant precedent exists (same file, line 22).
- The harden migration grants delete to `service_role` (`20261129142738_harden_grants_and_private_is_admin.sql:8`).
- `vitest.config.mts` uses jsdom and `@vitejs/plugin-react`.

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. `videos` grants let a writer skip the rules the design says hold for every writer - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst` (both reviewers found this independently)
* **Affected Scope:** Lines 147-158 (Rules the database enforces), 164-167 (access table), 202, 354 (`videos_status_forward_only`), 362, 446
* **Discrepancy Description:**
  * Line 149 says the rules hold "for every writer". But admin (`authenticated`) and `service_role` both get full insert and update on `videos`, and the forward-only trigger fires only `before update of status`.
  * A writer can therefore insert a row that is already `status = 'ready'` with any `playback_id`. The pointer trigger then accepts that row as the lesson's current video.
  * A writer can also update `pending -> ready` directly and skip `apply_video_status`, so the lesson is never switched to the new video.
  * As a result, "status changes and promotion happen together" depends on writers following convention. That is the same trade-off the design rejects in Alternative D.
  * `created_by` is also supplied by the client.
  * The admin session only ever inserts (line 202), so the update grant goes unused.
* **Rationale & Recommendation:**
  * Give admins insert only, and only on the columns they need. Follow the column-grant precedent at `20261129140932_profiles_roles_entitlements.sql:22`:
    * `grant insert (id, lesson_id, upload_id) on public.videos to authenticated`;
    * no update grant for `authenticated`.
  * Make `status` default to `'pending'`. Either default `created_by` to `auth.uid()`, or set it on the server and leave it out of the client's insert columns.
  * Enforce a clean starting row in one of two ways:
    * extend `videos_status_forward_only` to `before insert`, forcing `pending` and null `playback_id`, `duration_s` and `error`;
    * or add an RLS insert policy `with check (status = 'pending')`.
  * After this, the only way a row reaches `ready` is through `apply_video_status`.
  * Add these step-3 integration cases:
    * "inserting a ready row is rejected";
    * "an admin session cannot update `status`".
  * Fix this before the first `db push`. After that, only another migration can undo it.

### 2. Webhook-versus-polling is a false choice, and a missed event leaves a row stuck in `pending` - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst` (the post-upload refresh point was also raised by `egm-zoom-out`)
* **Affected Scope:** Line 70 (Open Questions, webhook delivery), lines 275-279 (Alternative F), line 465 (step 10, refresh after upload)
* **Discrepancy Description:**
  * Alternative F frames the choice as webhook, polling or a manual button.
  * The one refresh the panel makes after upload (line 465) runs seconds after the upload finishes. Mux is still processing then, so it almost always returns `pending` and adds nothing.
  * A row stays `pending` for good in three cases:
    * whenever the webhook is not live, which covers all of Sprint 4;
    * when Mux retries run out after 24 hours;
    * when the endpoint returns 200 for an id it does not know yet.
  * In those cases a replacement video is never promoted until Kobi notices and acts.
* **Rationale & Recommendation:**
  * Have the page repair status when Kobi opens it. In `page.tsx` (step 8), when the latest attempt is `pending` and older than about 30 seconds, call `getVideoState` and then `apply_video_status` before rendering.
    * Mux is called only when Kobi views a lesson that is actually waiting.
    * It needs no public URL.
    * It repairs any missed webhook.
  * Wrap the Mux call in a short timeout and fall back to the stored status, so a Mux outage cannot break the page.
  * Keep the webhook as the fast path and the button as a manual override.
  * Remove the immediate refresh in step 10 (line 465).
  * Update Alternative F to describe this option.

### 3. Guests and students can read `courses` and `lessons` before anything in this design needs it - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 164-166 (access table), line 362 (step 1 RLS), line 379 (step 3 test case)
* **Discrepancy Description:**
  * Every screen in this design is admin-only. Catalog pages and student playback are deferred (lines 22, 59), so the guest and student select grant is speculative.
  * It is also risky: a full-row grant on `lessons` will expose any column added later through PostgREST. That would include lesson body text or file references on paid lessons, which goes against CLAUDE.md's private-content rule.
  * Line 169 already defers how students read the playback id. Table read access is the same kind of decision.
* **Rationale & Recommendation:**
  * In this migration, grant `courses` and `lessons` only to admin (through RLS) and to `service_role`.
  * Let the catalog design and Sprint 6 add guest and student read access, through column-level grants or a view, once they know which columns are public.
  * Update the test case at line 379 to match.

### 4. Test cleanup needs deletes the design never grants, and the foreign keys block it - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 143 and 169 ("no delete grants"), line 373 (step 3 cleanup), the data model's `created_by` foreign key to `profiles`
* **Discrepancy Description:**
  * `service_role` has only the rights it is granted. The harden migration (`20261129142738_harden_grants_and_private_is_admin.sql:8`) exists because a missing grant once failed silently, and it grants delete. This design grants `service_role` no delete, so the `afterAll` cleanup in step 3 cannot run.
  * `lessons.current_video_id` and `videos.lesson_id` reference each other, both `on delete restrict`. Neither row can be deleted until the pointer is cleared.
  * `videos.created_by -> profiles` with restrict blocks deleting the throwaway admin user. It also means a real admin who has ever uploaded a video can never be deleted.
* **Rationale & Recommendation:**
  * Grant `delete` on the three tables to `service_role` only, matching the harden migration. Clients still get no delete.
  * Spell out the cleanup order:
    1. set `lessons.current_video_id` to null;
    2. delete videos, then lessons, then courses;
    3. delete the test users.
  * Decide on purpose whether `created_by` should be `on delete set null`.

### 5. The Technical Plan and the Implementation Plan contradict each other - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 193-199 vs 384-394; 218 vs 472; 203 vs 205-210 and 388; 193 vs 219 and 435
* **Discrepancy Description:** The two sections give conflicting details:
  * Function names and signatures differ:

    | Technical Plan | Implementation Plan |
    |---|---|
    | `createUpload(videoId)` | `createUpload(videoId, corsOrigin)` |
    | `getUploadAndAsset` | `getVideoState` |
    | `verifyWebhook` | `parseWebhook` |

  * Line 193 says "four functions", but step 4 defines five plus a constant.
  * The player takes "a single prop, `src`" at line 218, but `{ src, title }` at line 472.
  * "It handles four events" (line 203) is followed by five event types.
  * `timed_out` is mapped for refresh (line 388) but not for the webhook.
  * Line 193 says `mux.ts` is "the only file that knows about Mux", but the page builds `https://stream.mux.com/...` itself (lines 219, 435).
* **Rationale & Recommendation:**
  * In the Technical Plan, describe what `mux.ts` is responsible for without signatures, and let step 4 own the names.
  * Move HLS URL building into `mux.ts`, for example `signedPlaybackUrl(playbackId, ttl)`, so the boundary claim is true.
  * Fix the event count and the prop count.

### 6. The new `updated_at` trigger function would duplicate an existing one - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Line 351 (step 1, `updated_at`)
* **Discrepancy Description:** `public.set_updated_at()` already exists (`20261129140932_profiles_roles_entitlements.sql:57`), and its execute right is already revoked (`20261129142738_harden_grants_and_private_is_admin.sql:31`).
* **Rationale & Recommendation:** Attach the existing function to the three new tables instead of creating a new one.

### 7. The shared player's `src`-only interface fixes a token-lifetime trade-off for Sprint 6 - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Line 218 (Components, shared player), lines 472 and 476 (step 10b)
* **Discrepancy Description:** The token lasts 2 hours, and when it expires the player shows "reload page". That is fine for an admin preview. But fixing the shared interface now forces Sprint 6 to choose between a long token, which means more exposure, and expiry partway through a lesson. Severity depends on whether Mux enforces `exp` on segment requests or only on the manifest, which is not verified.
* **Rationale & Recommendation:** Do one of these:
  * add an optional `onSourceExpired` callback that returns a fresh signed URL;
  * or state that the `src`-only interface is provisional and Sprint 6 owns the decision.

  Also add "does Mux check token expiry per segment?" to the trial-account checks.

### 8. The `video.upload.asset_created` and `upload.cancelled` handlers are probably unnecessary - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Line 207, lines 156-157, lines 357-358
* **Discrepancy Description:**
  * `asset_created` exists only to fill `asset_id` early, and supporting it forces a "stay pending, only fill `asset_id`" branch into `apply_video_status`.
  * The refresh path already gets the asset id from the upload.
  * Nothing in the app cancels uploads, so `upload.cancelled` can never fire.
  * It is not verified that ready and errored payloads carry the asset id.
* **Rationale & Recommendation:** Add "ready and errored payloads include the asset id" to the trial-account checks (line 71). If that is confirmed:
  * drop both handlers;
  * `p_status` becomes only `ready` or `failed`, so the function loses a branch.

### 9. `published_at` and its trigger break the design's own deferral rule - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Line 135 (data model), line 353 (`lessons_published_at`)
* **Discrepancy Description:** Nothing in this design reads `published_at`. Line 144 defers similar catalog columns as later additions. `duration_s` is a weaker case of the same thing.
* **Rationale & Recommendation:** Remove the column and its trigger, and let the catalog or editor design add them.

### 10. The conditional player test is already settled - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Line 481 (step 10c), line 526
* **Discrepancy Description:** `vitest.config.mts` already uses jsdom and `@vitejs/plugin-react`. The verification command also runs the file unconditionally.
* **Rationale & Recommendation:** Remove the "only if" condition.

### 11. Site-origin logic already exists - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Line 446 (step 9, `NEXT_PUBLIC_SITE_URL origin`)
* **Discrepancy Description:** `siteUrl()` in `src/app/(public)/(auth)/actions.ts:47-52` already reads the variable, trims the trailing slash, and falls back to request headers.
* **Rationale & Recommendation:** Move `siteUrl()` to a shared `src/lib` helper and reuse it for `cors_origin`.

### 12. The project records are not updated for the player moving into Sprint 4 - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Line 82, lines 515-521 (step 16)
* **Discrepancy Description:** The brief (Q7, `video-provider.md:156`) says the player library is chosen in Sprint 6. This design builds it in Sprint 4, but step 16 does not record that the brief's plan is superseded.
* **Rationale & Recommendation:** In step 16, record in decisions.md #22 that the player is Video.js v10, chosen in Sprint 4, and that this replaces the brief's Q7 staging.

### 13. Leftover from rejected Alternative J - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Line 519
* **Discrepancy Description:** Step 16 lists "the player page token" among the findings to record. Mux's hosted player page was rejected in Alternative J, so there is no such token.
* **Rationale & Recommendation:** Remove that item.

### 14. Alternatives are lettered out of order - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 287-315 (H, J, K, L, then I)
* **Discrepancy Description:** Alternative I comes after L.
* **Rationale & Recommendation:** Re-letter the alternatives in order, or move Alternative I before J.

## Not checked by the reviewers

- `CLAUDE-IMPLEMENTATION-PLAN.md` and `.env.example` were not read in full.
- Mux facts were not verified: event payloads, whether `passthrough` comes back on events, the signing key format, and whether token expiry is checked per segment.
- Video.js v10 facts were not verified: the 10.7.1 release, peer dependencies, which Hebrew strings ship, and how RTL works.
- The inventive catalyst only skimmed `src/lib`, `decisions.md` and the research doc.
