# Goldfish Review Report (review loop, round 1)

**Target:** `docs/designs/lesson-video-pipeline.md` (lines 1-748, full file)
**Mode:** REVIEW. The reviewers judged the document fresh and did not read earlier reports.

## Reviewer Status

| Reviewer | Standard | Status |
| --- | --- | --- |
| `egm-design` | feature-spec-standard | completed |
| `egm-structural` | feature-spec-standard | completed |
| `egm-implementation-readiness` | implementation-readiness-standard | completed |
| `egm-codebase-details` | implementation-readiness-standard | completed |

## Summary

After deduplication there are **0 Blockers, 21 Major and 27 Nit findings**.

When several reviewers raised the same point, it has one entry. The id belongs to the reviewer with the most specific version, every reviewer who raised it is listed under "Lenses", and the entry keeps the highest severity any of them gave.

The reviewers checked these claims about existing code and found them accurate:
- `cacheComponents: false` (next.config.ts:5);
- jsdom is the default test environment in vitest.config.mts;
- `entitlements.course_id` has no foreign key (migration :76);
- `set_updated_at` is at migration :57;
- the harden migration matches the citations at :1-8 and :8;
- `siteUrl()` is at (auth)/actions.ts:47;
- the guarded prefixes exclude `/api`;
- `public/_headers` sets no CSP;
- `GUARDED` is in e2e/auth-guard.spec.ts;
- every link target exists.

None of the findings is a "contradicts the code" defect. They are internal inconsistencies, decisions still left to the implementer, and edge cases.

Synthesizer spot-checks:
- `siteUrl` is `async` and not exported. Confirmed.
- package.json has `lint`, `typecheck` and `preview` scripts. Confirmed.

---

## Major

### egm-design-r1-1: An abandoned upload leaves the panel stuck on "processing" with no upload button
* **Lenses:** egm-design, egm-implementation-readiness
* **Lines:** 58, 432, 539-541, 635, 651-662
* **Problem:**
    * The `pending` row is inserted before any bytes are sent, and upload `waiting` maps to `pending`.
    * The "uploading" flag exists only on the client. So after a screen lock, a closed tab or a reload (the known limit at 432), the panel shows Processing or Replacing. Neither state has an upload button.
    * Kobi is blocked until the 1-hour timeout passes and a refresh maps `timed_out` to `failed`. That contradicts "Kobi starts again from the panel" (432).
    * Line 58 assumes the server can tell `waiting` from processing. It can't.
* **Fix:**
    * Offer "upload again" in every state.
    * Have `getVideoState` return a sub-state ("waiting for file" or "processing") that is not stored in the database.
    * Optionally cancel the old upload (Mux upload cancel, to confirm) and mark it failed when a new upload starts.
    * State that a new upload supersedes the abandoned row.

### egm-design-r1-2: The latest-upload promotion rule orphans a good video when a newer attempt fails or is abandoned
* **Lenses:** egm-design
* **Lines:** 200, 416-417, 486, 511
* **Problem:**
    * Promotion requires that no other row for the lesson has a later `created_at`. That includes `failed` and abandoned rows.
    * Scenario: A is processing, then B is started and fails or times out, then A becomes `ready`. A is never promoted, and no UI can promote it.
    * Alternative M's "same result" claim doesn't hold in this case.
* **Fix:**
    * Promote when `current_video_id is null or new.created_at > current.created_at`.
    * Lock the lesson row (`for update`) inside `apply_video_status`.
    * Add an integration case: B fails, then the older A becomes ready, so A is promoted.

### egm-design-r1-3: "apply_video_status is the only path to ready/failed" is listed as a database-enforced rule, but the grants don't enforce it
* **Lenses:** egm-design
* **Lines:** 190, 198-202, 211, 488, 493
* **Problem:**
    * `service_role` has `update` on `videos`, and the forward-only trigger allows a direct `pending → ready` update.
    * Any service-role code can therefore set `ready` without promoting the lesson.
    * This is a liveness bug, not a safety bug, but the document claims a guarantee that doesn't exist.
* **Fix:** choose one.
    * (a) Make `apply_video_status` `security definer` with `search_path = ''`, executable only by service_role, and drop `update` on `videos` from service_role.
    * (b) Downgrade the wording to "by convention" and move the rule out of "Rules the database enforces".

### egm-design-r1-4: A 1-hour upload `timeout` risks failing the target workload
* **Lenses:** egm-design
* **Lines:** 96, 284, 529, 637
* **Problem:**
    * A 1-2 GB file on mobile uplink, with a 60-second outage, takes about 15-55 minutes.
    * If `timeout` covers the total upload time (unverified), the core CUJ fails intermittently.
* **Fix:**
    * Set a generous timeout now, within Mux's maximum (to confirm).
    * Pair it with r1-1's re-upload and cancel, so the long timeout never blocks Kobi.
    * Keep the trial-account confirmation of what `timeout` measures.

### egm-design-r1-5: The cost risk has no operational mitigation, and the brief's usage alert was dropped
* **Lenses:** egm-design
* **Lines:** 93-98, 322, 430, 436-437, 710-720, 726
* **Problem:**
    * The ~$2/month estimate depends on the $20 credit, and it is unknown whether that credit is permanent.
    * The brief asks for a usage alert and asks whether going over plan suspends playback. Neither appears here.
    * Replaced, failed and abandoned assets accumulate in storage.
* **Fix:**
    * Add "set a Mux usage or billing alert below $30" to step 15.
    * Add "credit terms and over-plan behaviour" to the trial checklist and to the #22 record.

### egm-design-r1-6: The RTL direction of the timeline is not decided, although the brief requires a deliberate decision
* **Lenses:** egm-design, egm-codebase-details
* **Lines:** 102, 112, 268, 671-677, 740
* **Problem:**
    * Brief video-provider.md:156 asks for a deliberate decision on whether the timeline stays left-to-right.
    * Setting `dir="rtl"` can mirror the seek bar and the meaning of the arrow keys.
* **Fix:**
    * Decide it, for example: RTL control layout, an LTR seek bar, and ArrowRight seeks forward.
    * State the decision in step 10b, and add the expected result to the CUJ 1 playback check.

### egm-design-r1-7: The CUJ 4 manual check conflicts with the 5-minute signature tolerance, and may not be runnable before #21
* **Lenses:** egm-design
* **Lines:** 92, 157, 545, 744
* **Problem:**
    * A later `curl` replay of a captured event gets 401 (stale timestamp), not the expected 200. The tester can't tell whether that is correct.
    * There are no live events before deployment.
* **Fix:**
    * Split the check: a replay within 5 minutes gets 200 and changes nothing; a replay after 5 minutes gets 401.
    * Or re-sign a sample payload with the dev secret.
    * Mark the live-event part as blocked on #21.

### egm-design-r1-8: Trial or development Mux environment limits may invalidate the manual checks (unverified)
* **Lenses:** egm-design
* **Lines:** 90, 93-98, 447, 738-745
* **Problem:**
    * The reviewer recalls, without confirming, that Mux test environments may limit clip length, add a watermark or delete assets automatically.
    * If so, the 1-2 GB test is inconclusive.
    * Deleted assets would also leave `ready` rows pointing at dead playback ids, and `video.asset.deleted` is not handled.
* **Fix:**
    * Add "trial or dev environment limits (duration, retention, watermark)" to the trial checklist.
    * If limits exist, state which checks need a paid environment.

### egm-structural-r1-1: No Risks & Mitigations section, and no scalability limits
* **Lenses:** egm-structural, egm-design
* **Lines:** 48-52, 88-104, 421-432 (no such section exists)
* **Problem:**
    * The standard requires failure modes, security implications and scalability limits, each with a mitigation. In this document they are scattered across sections and mostly have no mitigation or owner. Examples:
        * the Mux upload succeeds but the row insert fails (637);
        * a slow page-load refresh (604);
        * no webhook before #21;
        * the ambiguous upload timeout;
        * the credit's permanence;
        * the Video.js Hebrew/RTL fallback has no decision point;
        * `jose` under workerd;
        * webhook secret rotation;
        * storage growth;
        * Mux API rate limits versus the page-load refresh (mentioned only at 365).
* **Fix:**
    * Add a "Risks & Mitigations" H2 with a table: risk, impact, mitigation, trigger or owner.
    * Add one explicit line on scale limits: rate limits, the 2 GB cap and the 2-hour token.

### egm-structural-r1-2: Rejection rationales rest on "decided during drafting", attributed to Orel without a link
* **Lenses:** egm-structural, egm-design
* **Lines:** 108-115, 366, 372, 399, 405, 411
* **Problem:**
    * The Alternatives Rule bars attributing a rejection to a maintainer without a link.
    * Alternative K's rationale ("v10 was chosen") doesn't weigh the trade-offs. It also partly depends on v10 shipping Hebrew, which is still an open question (101).
    * Alternative G is close to circular.
* **Fix:**
    * Link each drafting decision to a durable record, such as a decisions.md entry or a PR.
    * State the deciding trade-off in K and G. Note that K depends on the v10 install check.

### egm-implementation-readiness-r1-1: The predicate of the forward-only trigger is ambiguous
* **Lenses:** egm-implementation-readiness
* **Lines:** 193-197, 476-479, 517
* **Problem:** two cases are undefined.
    * A `pending → pending` update. If it raises, the `updated_at` test on videos (517) can't run.
    * An update to a final row that leaves `status` alone, for example rewriting `playback_id` on a `ready` row. As written it appears to be allowed, which contradicts "final".
* **Fix:**
    * Give the exact PL/pgSQL condition: if `old.status <> 'pending'`, raise on any change except `updated_at`; a pending→pending update is allowed.
    * Say which row the `updated_at` test updates.

### egm-implementation-readiness-r1-2: The SQL shape of grants, revokes and RLS policies is ambiguous
* **Lenses:** egm-implementation-readiness, egm-codebase-details
* **Lines:** 204-215, 489-493
* **Problem:**
    * There is no `revoke all … from anon, authenticated` first, although existing migrations do this (profiles_roles_entitlements.sql:3, 19, 87). If a default table-level insert survives, the column grant does nothing.
    * The "admin" column has no matching Postgres role, and "authenticated (non-admin): none" reads as if `authenticated` gets no grant at all.
    * The policies are not named.
* **Fix:** list the exact statements:
    * revoke all on the three tables from anon and authenticated;
    * `grant select, insert, update on courses, lessons to authenticated`;
    * `grant select, insert (id, lesson_id, upload_id) on videos to authenticated`;
    * one named policy per command, `to authenticated using/with check ((select private.is_admin()))`;
    * the service_role grants.

### egm-implementation-readiness-r1-3: The Video.js v10 integration is unspecified, and the fallback adds an unlisted dependency
* **Lenses:** egm-implementation-readiness, egm-design, egm-codebase-details
* **Lines:** 99-104, 265-268, 300-306, 665-685, 695, 740
* **Problem:**
    * The component names, skin import, translation API and RTL mechanism are all deferred to "read the docs".
    * The fallback needs `hls.js`, which is not in the dependency list.
    * It is not said whether iOS Safari falls back to native HLS.
    * The test at 685 asserts Hebrew names without giving the strings, and v10 may not render in jsdom.
    * Whether the skin's CSS import works under the `*.css` turbopack rule in next.config.ts:7-13 is unverified.
* **Fix:**
    * Make the v10 check a gated first step of phase (c), with a written pass/fail rule.
    * List `hls.js` as a conditional dependency, with the fallback's file layout.
    * List the exact Hebrew label strings.
    * Add iOS native HLS and the CSS import to the install checklist.

### egm-implementation-readiness-r1-4: Error handling for Mux failures on page load and in the refresh action is undefined
* **Lenses:** egm-implementation-readiness
* **Lines:** 532, 604-605, 640
* **Problem:**
    * Any of these failures crashes the admin page:
        * `getVideoState` returns a non-2xx;
        * `muxEnv()` throws because keys are missing;
        * the RPC errors;
        * `signedPlaybackUrl` throws.
    * `getVideoState` has no `signal` parameter for the 3-second timeout.
* **Fix:**
    * On the page, catch the error, log it and keep the stored status. If signing fails, render no player and show a Hebrew error.
    * Have `refreshVideoStatus` return `{ ok: false, message }`.
    * Add `signal?: AbortSignal` to `getVideoState`, and pass `AbortSignal.timeout(3000)`.

### egm-implementation-readiness-r1-5: The CUJ 3 manual check can't be run in Sprint 4
* **Lenses:** egm-implementation-readiness, egm-design, egm-structural
* **Lines:** 146-151, 743
* **Problem:** "Students keep the old video" needs student playback, which is Sprint 6 (75-80).
* **Fix:** restate it as a check that can be observed now:
    * while B is pending, `current_video_id` stays on A and the admin player plays A;
    * after B is ready, the pointer is B;
    * after B fails, the pointer stays on A.

### egm-implementation-readiness-r1-6: The refresh path doesn't say where the `error` text comes from
* **Lenses:** egm-implementation-readiness
* **Lines:** 532-543 compared with 549-551
* **Problem:**
    * The webhook path gives exact payload fields for the error text. `getVideoState` doesn't give any.
    * `cancelled` and `timed_out` have no Mux message.
* **Fix:**
    * Give the source for each failed row: upload `error.message`, asset `errors.messages.join("; ")`, and Hebrew text for cancelled and timed_out.
    * Add these rows to the mapping test in step 5.

### egm-codebase-details-r1-1: The page-load refresh calls `apply_video_status` with `pending`, so the page throws
* **Lenses:** egm-codebase-details, egm-design
* **Lines:** 482, 604, 640
* **Problem:**
    * Step 8 always calls `apply_video_status` after `getVideoState`.
    * The function raises for any status other than ready or failed, and pending is a common result.
    * Step 9 has the guard; step 8 doesn't.
* **Fix:**
    * Skip the call when the mapped status is still pending.
    * Consider one shared helper used by both the page and the action.

### egm-codebase-details-r1-2: Column nullability and defaults are unspecified, so `videos.provider` would end up NULL
* **Lenses:** egm-codebase-details, egm-implementation-readiness, egm-design
* **Lines:** 165-180, 466-470, 491
* **Problem:**
    * The admin column grant leaves out `provider`, and no default is given. NULL passes `check (provider = 'mux')`.
    * Not null and defaults are also undecided for the columns of `courses` and `lessons` (ids, `status default 'draft'`, `sort_order`, timestamps) and for `videos.lesson_id` and `upload_id`.
    * It is not said whether "error null unless failed" is a check constraint.
    * There are no indexes on `videos (lesson_id, created_at desc)` or `lessons (current_video_id)`.
* **Fix:**
    * Give the full column spec (type, null, default) for all three tables. Include `provider text not null default 'mux'`.
    * Add both indexes.
    * Also run the performance advisor.

### egm-codebase-details-r1-3: The trigger functions have no `search_path` or security mode, so the advisor gate would fail
* **Lenses:** egm-codebase-details
* **Lines:** 472-480, 735
* **Problem:**
    * Only `apply_video_status` sets `search_path = ''`.
    * The two trigger functions read `public.videos`, and the advisor flags them (`function_search_path_mutable`).
    * That breaks the "no new advisor warnings" check at line 735.
* **Fix:**
    * Make both functions plpgsql and security invoker, with `set search_path = ''` and schema-qualified names, following `set_updated_at` (:57-64).
    * State that they run as `before` triggers.

### egm-codebase-details-r1-4: The passthrough path for upload events is likely wrong (from Mux API knowledge, unverified)
* **Lenses:** egm-codebase-details, egm-design
* **Lines:** 94, 257, 547-552
* **Problem:**
    * Upload objects most likely carry the value at `data.new_asset_settings.passthrough`, not `data.passthrough`.
    * If so, every `video.upload.errored` event would be ignored.
* **Fix:**
    * For upload events, read `new_asset_settings.passthrough` and fall back to `data.passthrough`.
    * Add a test fixture with the upload-event shape.
    * Keep the trial confirmation.

### egm-codebase-details-r1-5: Decisions are left to the implementer inside the steps
* **Lenses:** egm-codebase-details, egm-implementation-readiness
* **Lines:** 547, 641, 679-680, 695, 697-700, 718
* **Problem:** these are left open:
    * "check the Next 16 docs" for revalidation;
    * payload paths "to confirm";
    * the player fallback "if v10 can't";
    * "confirm optional peers";
    * `_headers` "only if needed", although there is no CSP today;
    * the Mux CLI command "to confirm".
* **Fix:**
    * Name the API (for example `revalidatePath` on the lesson path).
    * Give each spike a pass/fail check and the exact alternative, for example "if pnpm warns about unmet required peers, stop and report".
    * Drop `_headers` from the file list and keep the CSP note as a comment.

---

## Nit

### egm-design-r1-9: The server-side file check is advisory only
* **Lenses:** egm-design, egm-codebase-details
* **Lines:** 43, 278-282, 616, 631-632
* **Problem:** the server checks only the name, size and type the client declares, because the bytes go straight to Mux.
* **Fix:** say so, and name Mux processing as the real gate.

### egm-design-r1-10: The CSP note assumes the upload host is `*.mux.com` (unverified)
* **Lenses:** egm-design
* **Line:** 700
* **Problem:** direct-upload URLs may point at a cloud-storage host instead.
* **Fix:** record the real upload and segment hosts from the trial account.

### egm-structural-r1-3: Broken inline code span
* **Lenses:** egm-structural
* **Line:** 598
* **Problem:** the backslash-escaped backticks inside a single-backtick span break rendering.
* **Fix:** use double-backtick delimiters.

### egm-structural-r1-4: Step numbering doesn't match the phase order
* **Lenses:** egm-structural
* **Lines:** 444-448, 452-728
* **Problem:** 8b and 8c belong to phase (b) but come after step 8, which is phase (c). Step 12 installs the player packages in phase (b).
* **Fix:** renumber so that each phase is a contiguous range.

### egm-structural-r1-5: Field labels are inconsistent across the target-file entries
* **Lenses:** egm-structural
* **Lines:** 501-520, 585-591, 622-623, 650-663, 680
* **Problem:** some entries use "Setup", "Cases" or "States" and have no "Proposed Changes".
* **Fix:** use "Type / Scope" plus "Proposed Changes" everywhere, with the rest as sub-bullets.

### egm-structural-r1-6: Some entries bundle several files
* **Lenses:** egm-structural
* **Lines:** 643, 692, 722
* **Problem:** these entries each cover more than one file; every other entry covers one.
* **Fix:** split them, or say in the intro that bundling is intended.

### egm-structural-r1-7: Pros/Cons use two different shapes across the Alternatives
* **Lenses:** egm-structural
* **Lines:** 339, 348-349, 370-371, 403-404, 409-410, 415-416
* **Problem:** some alternatives put Pros and Cons inline as sentences; the others use nested bullets.
* **Fix:** use nested bullets throughout.

### egm-structural-r1-8: CUJ 1b is a separate journey with a different actor
* **Lenses:** egm-structural
* **Lines:** 130, 707, 741
* **Problem:** the "1b" suffix suggests a variant of CUJ 1, but it is a different journey.
* **Fix:** renumber the CUJs 1-5 and update the references.

### egm-structural-r1-9: "Future Improvements" sits under Non-Functional Requirements
* **Lenses:** egm-structural
* **Lines:** 434-438
* **Problem:** it is an H3 under the NFR H2, but it isn't an NFR.
* **Fix:** promote it to its own H2.

### egm-structural-r1-10: Horizontal rules are used inconsistently
* **Lenses:** egm-structural
* **Lines:** 7, 419, 440
* **Problem:** rules appear at some H2 boundaries and not others.
* **Fix:** put one between every H2, or keep only the rule after the metadata.

### egm-structural-r1-11: Scope is stated twice, and steps are referenced before they are defined
* **Lenses:** egm-structural
* **Lines:** 34, 72-86, 95, 239
* **Problem:** line 34 repeats the Non-Goals, and "step 4" is cited before the reader learns what "steps" are.
* **Fix:** trim line 34 down to the no-reshape constraint, and at first use write "step 4 (Target Files, `src/lib/mux.ts`)".

### egm-implementation-readiness-r1-7: No command is given for generating types
* **Lenses:** egm-implementation-readiness, egm-codebase-details
* **Line:** 499
* **Problem:** neither CLAUDE.md nor the repo has a gen-types command.
* **Fix:** give the command, for example `pnpm exec supabase gen types typescript --linked > src/lib/supabase/database.types.ts`.

### egm-implementation-readiness-r1-8: Trigger creation order
* **Lenses:** egm-implementation-readiness
* **Lines:** 459-473
* **Problem:** the order in which the lesson trigger is created relative to the `current_video_id` column is not stated.
* **Fix:** create `lessons_current_video_check` after the `alter table … add column current_video_id` step.

### egm-implementation-readiness-r1-9: No shared UUID helper
* **Lenses:** egm-implementation-readiness
* **Lines:** 548, 597
* **Problem:** UUID checks are needed in three places, and no shared helper exists.
* **Fix:** name one, for example an `isUuid` export, and add its file to the scope.

### egm-implementation-readiness-r1-10: `createVideoUpload` calls Mux before validating `lessonId`
* **Lenses:** egm-implementation-readiness, egm-design
* **Lines:** 631-637
* **Problem:** a bad id creates a Mux upload and then fails at the foreign-key insert.
* **Fix:** check that `lessonId` is a UUID, that the lesson exists, and (a decision to make) that it is not archived, before calling `createUpload`.

### egm-implementation-readiness-r1-11: How the signing key is stored in env is unspecified
* **Lenses:** egm-implementation-readiness
* **Lines:** 291-298, 716
* **Problem:** multiline PEM, escaped `\n` and base64 behave differently in `.env.local` and in Workers secrets. It is also unclear whether `muxEnv()` requires all five variables for every caller.
* **Fix:** pick base64 of the PKCS#8 PEM, decoded in `muxEnv()`, and say whether every caller needs all five variables.

### egm-implementation-readiness-r1-12: The embed queries are not spelled out
* **Lenses:** egm-implementation-readiness
* **Lines:** 599-601
* **Problem:** the embed column lists are `(...)`.
* **Fix:** give the exact columns, plus the `referencedTable` order and limit call.

### egm-implementation-readiness-r1-13: No route refresh after an upload
* **Lenses:** egm-implementation-readiness
* **Lines:** 641, 662
* **Problem:** the panel needs fresh server props to show the new attempt.
* **Fix:** state when `router.refresh()` is called, after the upload and after the refresh button.

### egm-implementation-readiness-r1-14: Test expectations name the wrong error source
* **Lenses:** egm-implementation-readiness, egm-design, egm-codebase-details
* **Lines:** 512, 519-520
* **Problem:**
    * An admin-session insert with `status = 'ready'` fails with 42501 (column grant), not with the trigger's error.
    * Guests get 42501, while students get empty rows.
* **Fix:** give the expected result for each path.

### egm-implementation-readiness-r1-15: The page title and tie-break are unspecified
* **Lenses:** egm-implementation-readiness
* **Lines:** 486, 608
* **Problem:** the title text isn't given, and ties on `created_at` in the latest-upload rule have no tie-break.
* **Fix:** use the existing `"<section> | ניהול"` title with `robots: { index: false }`, and break ties with `created_at desc, id desc`.

### egm-implementation-readiness-r1-16: The `/impeccable` surface brief path is missing
* **Lenses:** egm-implementation-readiness
* **Lines:** 650, 722-728
* **Problem:** `/impeccable` may write a brief under `.impeccable/surfaces/`, and that path is not in the file list.
* **Fix:** list the path, or say it is out of scope.

### egm-codebase-details-r1-6: Deviations from the brief are not flagged
* **Lenses:** egm-codebase-details, egm-design
* **Lines:** 24, 104, 111, 185
* **Problem:** only the `status_at` deviation is flagged. These are not:
    * the brief (video-provider.md:156) defers the player library choice to Sprint 6;
    * the brief presents native video with hls.js as an alternative, not a fallback;
    * the brief (:120) matches webhooks by asset id, not by passthrough.
* **Fix:** list these as drafting decisions with the approver.

### egm-codebase-details-r1-7: `siteUrl()` is async and unexported (confirmed)
* **Lenses:** egm-codebase-details
* **Lines:** 633, 646
* **Problem:** step 9 compares against it without `await`, and the move is described as "unchanged", although the function gains an export.
* **Fix:** write `export async function siteUrl`, add `import "server-only"`, and use `await siteUrl()`.

### egm-codebase-details-r1-8: Two statements about the action pattern don't match the code
* **Lenses:** egm-codebase-details
* **Lines:** 248-249
* **Problem:**
    * The (auth) actions use `(prev, formData)` and return `AuthFormState`, not `{ ok }`.
    * The comment at session.ts:41 says `requireAdmin` is "for admin pages and actions".
* **Fix:** say the shape differs on purpose. Give the real reason for not using `requireAdmin`: a redirect or 404 gives the panel no result it can show.

### egm-codebase-details-r1-9: Use the existing scripts (confirmed)
* **Lenses:** egm-codebase-details
* **Lines:** 736, 746
* **Problem:** the bare `opennextjs-cloudflare preview` would serve a stale build, and the lint and typecheck commands are not named.
* **Fix:** use `pnpm preview` (build and preview), `pnpm lint` and `pnpm typecheck`.

### egm-codebase-details-r1-10: The e2e body check needs its own test
* **Lenses:** egm-codebase-details
* **Lines:** 704-708
* **Problem:** the `GUARDED` loop checks only the redirect, not the response body.
* **Fix:** add a test that requests with `maxRedirects: 0` and asserts the body contains no `stream.mux.com` and no `token=`.

### egm-codebase-details-r1-11: Smaller gaps
* **Lenses:** egm-codebase-details
* **Lines:** 210, 583-591
* **Problem:**
    * Admin update on `lessons` lets an admin point the lesson back at an older ready video or clear it. It isn't said whether that is intended.
    * `route.test.ts` needs `MUX_WEBHOOK_SECRET` set, or the mux module mocked.
* **Fix:** state both.

---

## Not verified
* The synthesizer did not check findings that rely on reviewer memory of external APIs: egm-design-r1-4, r1-8 and r1-10, and egm-codebase-details-r1-4. Confirm them in the Mux trial account and against the Video.js docs.
* The implementation-readiness and structural reviewers did not read the brief or the research doc. The design and codebase-details reviewers did.
