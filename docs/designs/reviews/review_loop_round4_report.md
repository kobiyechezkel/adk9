# Goldfish Review Report: Review Loop Round 4

**Target:** `C:\dev\adk9\docs\designs\lesson-video-pipeline.md` (lines 1-850, full file)
**Mode:** REVIEW. Each reviewer judged the document fresh against its standard.

## Reviewer Status

| Reviewer | Standard | Status |
| --- | --- | --- |
| `egm-design` | feature-spec-standard.md | completed |
| `egm-structural` | feature-spec-standard.md | completed |
| `egm-implementation-readiness` | implementation-readiness-standard.md | completed |
| `egm-codebase-details` | implementation-readiness-standard.md | completed |

Process note: one `Grep` by `egm-codebase-details` also matched lines in two earlier round reports. The reviewer says it did not use them, and the finding concerned (r4-5, the types regeneration command) rests on `CLAUDE.md` alone.

## Summary

| Severity | Count |
| --- | --- |
| Blocker | 0 |
| Major | 15 |
| Nit | 37 |

The counts are after deduplication. Every reviewer checked the document's claims about current code and found them accurate: migration line citations, `siteUrl()` at `actions.ts:47-52`, `cacheComponents: false` (also confirmed by the synthesizer in `next.config.ts:5`), the guard prefixes, the vitest config, `public/_headers` and `.env.example`. No finding says the document misstates the codebase.

Two severities were changed by the synthesizer:
- `egm-codebase-details-r4-5`: Major to Nit.
- `egm-codebase-details-r4-6`: Major to Nit.

The reasons are given in each entry.

## Prioritized Findings (Blockers -> Major -> Nits)

### Major

#### egm-design-r4-1: No Risks & Mitigations section, and several risks are missing - Severity: Major
* **Reviewer Lens:** `egm-design` (finding 8), `egm-structural` (finding 1)
* **Affected Scope:** Lines 425-444, with risk content scattered across 88-106, 432-438
* **Discrepancy Description**: The feature-spec standard requires failure modes, security implications and scale limits, each paired with a mitigation. Risk material is spread across Open Questions, Non-Functional Requirements, "Known limit" and "Future CSP", and nothing pairs a risk with its mitigation. Several risks are missing entirely:
  * rotation or revocation of `MUX_TOKEN_SECRET`, the signing key or the webhook secret after a leak (a leaked API token can delete every asset);
  * a Mux outage or account suspension (playback stops; upload and refresh fail);
  * storage cost that grows without bound, because replaced and orphaned assets are never deleted (line 434 gives the cost but no limit or owner);
  * scale limits, such as Mux API calls per admin page load and videos per lesson.
* **Rationale & Recommendation**: Add `## Risks & Mitigations` after Alternatives, as a table with columns Risk, Impact, Mitigation and Owner/Trigger. Move the Security, Known limit, CSP and cost-trigger bullets into it. Add a key-rotation procedure to step 15 (`docs/admin-setup.md`).

#### egm-structural-r4-1: Alternatives are rejected by citing an unlinked drafting decision, and K's rationale is circular or unproven - Severity: Major
* **Reviewer Lens:** `egm-structural` (finding 2), `egm-design` (finding 7)
* **Affected Scope:** Lines 108-118, 370, 376, 403, 409, 415
* **Discrepancy Description**: Alternatives F, G, J, K and L end with "(see Decisions Made During Drafting)". Those decisions are attributed only to "Orel, 2026-12-01", with no issue, discussion or PR link, which the Alternatives Rule forbids. "Rejected by author" also conflicts with the decisions being Orel's, since the listed author is someone else.
  * K's rejection reason (line 409) amounts to "v10 was chosen". Its deciding trade-off is that Vidstack needs every Hebrew string supplied. That is unproven: lines 101-104 leave open which Hebrew strings v10 ships, and line 744 already prepares a full label table.
  * Line 113 says the player choice "follows the brief". The brief (`video-provider.md:156`) defers the library choice to Sprint 6, so this pulls the decision forward without saying so.
* **Rationale & Recommendation**: Link each drafting decision to a durable record (a decisions.md entry, an issue or a PR), or rewrite each rejection so it stands on its own technical trade-off. For K, cite the ready-made skin and React 19 support, or mark the choice provisional until the v10 docs check. State that the library choice moved from Sprint 6 to Sprint 4.

#### egm-structural-r4-2: Step numbering and order do not match execution order - Severity: Major
* **Reviewer Lens:** `egm-structural` (finding 3)
* **Affected Scope:** Lines 450-454, 456-829
* **Discrepancy Description**: Steps run 1, 2, 3, 4, 4b, 4c, ... 10, 10b, 10c, 10d, 10e, with no 4a or 10a. The listed order also contradicts the order the work must happen in:
  * Step 10e must run first in checkpoint (c), but it is listed after the steps that depend on it.
  * Step 12 installs `jose` (needed by step 4) and `@videojs/*` (needed by step 10b), but it comes after both.
  * Checkpoint (c) lists step 13, which is "No change".
* **Rationale & Recommendation**: Renumber in execution order within each checkpoint, using whole numbers. Put the dependency install at the start of (b) and the surface brief at the start of (c). Drop step 13 from the file list and from checkpoint (c).

#### egm-implementation-readiness-r4-1: `panelState` contract is undefined, and some reachable states have no row - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (finding 2), `egm-codebase-details` (finding 1)
* **Affected Scope:** Lines 503-507, 713-728, 772-775
* **Discrepancy Description**: The six conditions overlap, with no precedence for Uploading against the rest or for Failed against Ready/Replacing. The return values have no identifiers, yet step 10d tests them. `grant ... update on public.lessons to authenticated` is a whole-table grant, so an admin session (and SQL test setup) can move `current_video_id` itself. That makes these states reachable with no row in the table:
  * "latest ready, current is an older video";
  * "latest ready, current null";
  * "current set, latest null".
* **Rationale & Recommendation**: Give the return type (for example `"none" | "uploading" | "processing" | "ready" | "failed" | "replacing"`), an evaluation order and an explicit fallback. Optionally make the lessons update grant column-level, leaving out `current_video_id`, so only `apply_video_status` moves the pointer, and add an integration case for that.

#### egm-implementation-readiness-r4-2: `pending` hides an abandoned upload behind "processing" - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (finding 3), `egm-design` (finding 4)
* **Affected Scope:** Lines 58, 438, 562, 717-728, 733
* **Discrepancy Description**: Mux upload `waiting` (bytes never fully arrived) and asset `preparing` both map to `pending`, and the "uploading" flag exists only on the client. This can happen after an UpChunk error, a closed browser or a backgrounded iOS tab (the Known limit). After a reload, the panel then shows "מעבד" for up to the 1-hour upload timeout, which contradicts the Goal at line 58.
* **Rationale & Recommendation**: Choose one option and write it down:
  * (a) `getVideoState`/`syncVideoStatus` return the raw upload phase without storing it. The page passes `awaitingUpload` to the panel, which then shows "ההעלאה לא הושלמה" plus "upload again".
  * (b) Accept the mislabel. Reword the Goal and add it to the Known limit.

#### egm-implementation-readiness-r4-3: The native-player fallback cannot pass the design's own Hebrew-label checks - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (finding 4)
* **Affected Scope:** Lines 106, 762-764, 770, 794, 841
* **Discrepancy Description**: The fallback is native `<video controls>` with hls.js, behind "the same props". Native controls take their labels from the browser or OS language, so they fail three checks: step 10c's Hebrew accessible-name assertion, the screen-reader check at line 841 and the Goal at line 65. The fallback's file, test and hls.js wiring steps are also missing. The decision to switch falls mid-phase (c).
* **Rationale & Recommendation**: Choose one: (a) custom Hebrew-labelled buttons over a bare `<video>` with hls.js, with its test assertions stated, or (b) accept browser-language controls and adjust 10c and line 841. Make the v10 docs check a gate before step 10b, and record the decision before coding starts.

#### egm-implementation-readiness-r4-4: `courses.id` and `lessons.id` have no stated default - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness` (finding 1)
* **Affected Scope:** Lines 171-172, 471-478
* **Discrepancy Description**: The Defaults list looks complete but leaves out both ids. `videos.id` is deliberately made by the app (line 188). For courses and lessons it is unclear whether they get `default gen_random_uuid()`, as `entitlements.id` does. The later editor and catalog designs depend on the answer.
* **Rationale & Recommendation**: Add: "`courses.id` and `lessons.id` default to `gen_random_uuid()`; `videos.id` has no default."

#### egm-design-r4-2: The UpChunk retry budget is shorter than the outage the design tests - Severity: Major
* **Reviewer Lens:** `egm-design` (finding 3), `egm-implementation-readiness` (finding 16, raised as Nit)
* **Affected Scope:** Lines 56, 127, 730, 733, 840
* **Discrepancy Description**: `attempts: 10` with `delayBeforeAttempt: 5` gives about 50 s, but the manual pass condition is 60 s of airplane mode "without restarting". When the attempts run out, the `error` handler drops the upload, and "upload again" starts from zero. The resume Goal therefore fails at exactly the outage being tested, unless UpChunk's offline/online pause applies, which is unconfirmed.
* **Rationale & Recommendation**: Raise the budget well past the target (for example 30+ attempts, or backoff covering several minutes). Alternatively, state that the design relies on UpChunk's offline/online handling and add that to Open Questions.

#### egm-codebase-details-r4-1: `muxEnv()` scope, and the route's behaviour when config is missing, are unspecified - Severity: Major
* **Reviewer Lens:** `egm-codebase-details` (finding 3), `egm-implementation-readiness` (finding 6, raised as Nit)
* **Affected Scope:** Lines 545, 567-580, 612-632
* **Discrepancy Description**: `muxEnv()` "reads the required MUX_* variables", and `parseWebhook` takes no secret argument. It is unclear whether verifying a webhook needs all five variables. If it does, a missing signing key breaks webhooks. Step 6 does not say what status the route returns when `muxEnv` throws, and step 7 does not say which env vars the test sets.
* **Rationale & Recommendation**: Have each function read only its own variables. State that a config error in the route is logged and returns 500, add a route test case for it, and list the env vars the route test sets.

#### egm-codebase-details-r4-2: The `video-panel.test.ts` import chain pulls in `server-only` modules - Severity: Major
* **Reviewer Lens:** `egm-codebase-details` (finding 2)
* **Affected Scope:** Lines 655-657, 713-717, 772-775
* **Discrepancy Description**: Step 10d imports `panelState` from `video-panel.tsx`. That file imports `./actions`, which in turn imports `@/lib/mux`, `sync-video-status` and `@/lib/site-url`, each beginning with `import "server-only"`. It also pulls in `@mux/upchunk` and `@videojs/react` through `<LessonPlayer>`. Under Vitest (jsdom, without the react-server condition), `server-only` throws on import, and the step lists no mocks.
* **Rationale & Recommendation**: Put `panelState` in its own plain module (for example `.../[lessonId]/panel-state.ts`) and test that. Otherwise, list the required mocks.

#### egm-codebase-details-r4-3: The integration test misses the admin insert path, and the expected errors are ambiguous - Severity: Major
* **Reviewer Lens:** `egm-codebase-details` (finding 4), `egm-implementation-readiness` (finding 15, raised as Nit)
* **Affected Scope:** Lines 520-539
* **Discrepancy Description**: The admin-session insert path is untested:
  * No case checks that an admin session can insert `{ id, lesson_id, upload_id }` under the column grant and RLS. `createVideoUpload` depends on this.
  * No case checks that an admin insert naming `status`, `asset_id` or `playback_id` is denied.

  Several expected results are ambiguous:
  * Line 531: the admin-session variant fails with 42501 (no column grant) before the trigger runs, while the service-role variant fails with 23514 `video_status_final`.
  * Line 538: "can't select" does not say whether to expect error 42501 (anon) or zero rows (student, filtered by policy).
  * Line 535: it does not say how the `ready`-without-`playback_id` row is produced.
* **Rationale & Recommendation**: Add the admin happy-path insert and the denied-column insert. Give the expected SQLSTATE or result for each client and role, and the method for line 535.

#### egm-design-r4-3: The webhook is only tested against its own signing code - Severity: Major
* **Reviewer Lens:** `egm-design` (finding 1)
* **Affected Scope:** Lines 92, 94-95, 289, 570-576, 817, 820, 845
* **Discrepancy Description**: The HMAC check is hand-written, and the payload paths are unconfirmed. The only checks use payloads signed locally by the same code, so neither the signature format nor the paths are ever exercised against Mux. Yet the design already plans a tunnel (`MUX_UPLOAD_ORIGINS`), which could receive live events before #21 is decided.
* **Rationale & Recommendation**: In the manual phase, point the development Mux webhook at the tunnel URL. Require one real `video.asset.ready` and one real `video.asset.errored` to arrive and update the row.

#### egm-design-r4-4: Two security claims have no verification - Severity: Major
* **Reviewer Lens:** `egm-design` (finding 2)
* **Affected Scope:** Lines 427-433, 839-847
* **Discrepancy Description**: "Every Mux asset uses a signed playback policy" and "a leaked playback URL works for at most 2 hours" have no checks. The brief lists both as acceptance checks (`video-provider.md:248`), and this design builds the first signing path.
* **Rationale & Recommendation**: Add two manual checks. First, `https://stream.mux.com/{id}.m3u8` with no token returns 403. Second, a token signed with a short TTL (for example 60 s) is rejected after it expires.

#### egm-design-r4-5: No plan for tests and development data once the single database holds real data - Severity: Major
* **Reviewer Lens:** `egm-design` (finding 5)
* **Affected Scope:** Lines 213-214, 436, 507, 520-539, 835
* **Discrepancy Description**: There is one hosted project and no staging. The integration test creates and deletes rows and users with the service role, and `delete` is granted for test cleanup. The design covers the cleanup before launch but not what happens after it. From then on, tests and local development would run against production data with development Mux keys. Development playback ids can't be signed with the production key, and a failed cleanup leaves junk in the real catalog.
* **Rationale & Recommendation**: Add a launch-checklist rule. Either a separate Supabase project exists by launch, or integration tests and local development stop targeting production once real lessons exist. In both cases, revoke `delete` on these tables from `service_role` in production.

#### egm-design-r4-6: Service-role use goes beyond the project rule and the exception is not stated - Severity: Major
* **Reviewer Lens:** `egm-design` (finding 6)
* **Affected Scope:** Lines 253, 646, 685
* **Discrepancy Description**: `CLAUDE.md` and the `src/lib/supabase/admin.ts` comment limit the service-role client to webhooks, admin assignment and delivery jobs. The design also uses it from two server actions and from a server-component render (the page-load refresh writes during render). Step 16 does not update the rule.
* **Rationale & Recommendation**: State the exception and why it is safe: the admin check runs first, and the ids come from a row read under RLS. Update CLAUDE.md and the admin.ts comment in step 16. Alternatively, list a security-definer RPC that checks `private.is_admin()` as an Alternative.

### Nit

#### egm-structural-r4-3: The problem heading does not use the standard's name - Severity: Nit
* **Reviewer Lens:** `egm-structural` (finding 4)
* **Affected Scope:** Line 36
* **Discrepancy Description**: The heading is "The Problem"; the standard's name is "Problem Statement".
* **Rationale & Recommendation**: Rename it to `## Problem Statement`.

#### egm-structural-r4-4: Future Improvements is nested under Non-Functional Requirements - Severity: Nit
* **Reviewer Lens:** `egm-structural` (finding 5)
* **Affected Scope:** Line 440
* **Discrepancy Description**: Future work is not a non-functional requirement.
* **Rationale & Recommendation**: Make it its own H2, or move it next to Non-Goals.

#### egm-structural-r4-5: Verification Plan is an H3 under the implementation plan - Severity: Nit
* **Reviewer Lens:** `egm-structural` (finding 6)
* **Affected Scope:** Line 831
* **Discrepancy Description**: It is a peer of the implementation plan, not one of its parts.
* **Rationale & Recommendation**: Promote it to `##`.

#### egm-structural-r4-6: Open Questions and Decisions refer to terms defined later - Severity: Nit
* **Reviewer Lens:** `egm-structural` (finding 7)
* **Affected Scope:** Lines 88-118
* **Discrepancy Description**: These sections refer to "step 4", `status_at` and the player contract before any of them is introduced.
* **Rationale & Recommendation**: Move both sections after Alternatives, or just before the implementation plan.

#### egm-structural-r4-7: A non-question item is in the brief's question list - Severity: Nit
* **Reviewer Lens:** `egm-structural` (finding 8)
* **Affected Scope:** Lines 20-25
* **Discrepancy Description**: "The phone upload test" has no Q number.
* **Rationale & Recommendation**: Move it to a separate sentence.

#### egm-structural-r4-8: The data model block is inconsistent - Severity: Nit
* **Reviewer Lens:** `egm-structural` (finding 9)
* **Affected Scope:** Lines 168-183
* **Discrepancy Description**: Some tables put timestamps on separate lines and others combine them. `pending|ready|failed` appears as a literal, but the legend defines only `content_status`.
* **Rationale & Recommendation**: Use one line per column, and add `video_status` to the legend.

#### egm-structural-r4-9: A "No change" entry sits in the file list and is written in the first person - Severity: Nit
* **Reviewer Lens:** `egm-structural` (finding 10)
* **Affected Scope:** Lines 796-799
* **Discrepancy Description**: Step 13 makes no change, and it says "I checked on 2026-12-01", unlike the rest of the document.
* **Rationale & Recommendation**: Remove step 13 and keep the CSP note in the NFR or Risks section.

#### egm-structural-r4-10: Repo paths are formatted two ways - Severity: Nit
* **Reviewer Lens:** `egm-structural` (finding 11)
* **Affected Scope:** For example lines 32, 38, 81, 209, 243, 809
* **Discrepancy Description**: Some documents are Markdown links, while other files are bare code spans.
* **Rationale & Recommendation**: Pick one rule and apply it everywhere.

#### egm-implementation-readiness-r4-5: `parseWebhook` return shape is ambiguous - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 5)
* **Affected Scope:** Lines 567-576
* **Discrepancy Description**: It is unclear whether `malformed` belongs inside `event` or beside it, and what `type`, `id` and `videoId` hold when the JSON is invalid. The route logs those fields.
* **Rationale & Recommendation**: Write the TypeScript union type.

#### egm-implementation-readiness-r4-6: Signing key storage format is unstated - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 7)
* **Affected Scope:** Lines 302, 789, 815
* **Discrepancy Description**: A multi-line PEM can sit in `.env.local` and Workers secrets in several forms, and the plan does not choose one.
* **Rationale & Recommendation**: Choose one form (for example base64 of the PKCS#8 PEM, decoded in code) and update steps 11 and 15 to match.

#### egm-implementation-readiness-r4-7: The RPC argument mapping is not given - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 8)
* **Affected Scope:** Lines 619, 685
* **Discrepancy Description**: The calls pass `rpc("apply_video_status", …)` without saying how the update maps to the `p_*` parameters.
* **Rationale & Recommendation**: Write out the `{ p_video_id, p_status, p_asset_id, p_playback_id, p_duration_s, p_error }` mapping.

#### egm-implementation-readiness-r4-8: `apply_video_status` signature is incomplete - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 9)
* **Affected Scope:** Line 495
* **Discrepancy Description**: The parameter types, the return type and the error raised for `p_status = 'pending'` are not stated.
* **Rationale & Recommendation**: Give the full `create function` signature and the error (for example 22023 `invalid_status`).

#### egm-implementation-readiness-r4-9: `getVideoState` does not give the asset-ready field paths - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 10)
* **Affected Scope:** Lines 554-566
* **Discrepancy Description**: The source fields for `playbackId` and `durationS` are given for the webhook but not for this function.
* **Rationale & Recommendation**: Add `asset.playback_ids[0].id` and `asset.duration`.

#### egm-implementation-readiness-r4-10: Wrong step reference - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 11)
* **Affected Scope:** Line 646
* **Discrepancy Description**: The line says `syncVideoStatus` is "from step 9", but it is defined in step 9a.
* **Rationale & Recommendation**: Change the reference to "step 9a".

#### egm-implementation-readiness-r4-11: Client-supplied ids are not validated before use - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 12), `egm-codebase-details` (finding 8), `egm-design` (finding 13)
* **Affected Scope:** Lines 43, 282-286, 661-674
* **Discrepancy Description**:
  * A non-UUID `videoId` in `refreshVideoStatus` produces a 22P02 error, not "not found".
  * `createVideoUpload` calls Mux before checking that `lessonId` is a valid, existing lesson, so a bad id leaves an orphan upload.
  * The server-side file check only validates what the client declares, so it is a consistency check rather than a security boundary.
* **Rationale & Recommendation**: Validate both ids as UUIDs, and select the lesson before calling `createUpload`. Map query errors to "הסרטון לא נמצא". Add one line saying the server file check is for consistency.

#### egm-implementation-readiness-r4-12: Notice priority is undefined - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 13)
* **Affected Scope:** Lines 651, 716
* **Discrepancy Description**: When both the refresh and the signing fail, the single `notice` prop can hold only one message, and the plan does not say which.
* **Rationale & Recommendation**: State the priority, or change the prop to `notices: string[]`.

#### egm-implementation-readiness-r4-13: `updated_at` trigger names and test target are unspecified - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 14)
* **Affected Scope:** Lines 483, 536
* **Discrepancy Description**: The triggers are not named, and the test does not say which table it updates. Final `videos` rows cannot be updated at all.
* **Rationale & Recommendation**: Name the triggers, and test on `lessons` plus a pending `videos` row.

#### egm-implementation-readiness-r4-14: Dependency versions are not pinned - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 17)
* **Affected Scope:** Lines 101, 794
* **Discrepancy Description**: `pnpm add` has no version ranges, even though line 101 names `@videojs/react` 10.7.1.
* **Rationale & Recommendation**: Pin `@videojs/react@^10.7.1` and the matching `@videojs/hlsjs-video`.

#### egm-implementation-readiness-r4-15: Some Hebrew copy is unassigned - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 18)
* **Affected Scope:** Lines 721-726, 761
* **Discrepancy Description**: These strings are neither given nor assigned to anyone: the player's load-error message and reload link, the upload-again, replace and refresh buttons, and the no-video warning.
* **Rationale & Recommendation**: Say that `/impeccable` owns this copy, or supply the strings.

#### egm-implementation-readiness-r4-16: Lint and typecheck commands are vague - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 19), `egm-codebase-details` (finding 12)
* **Affected Scope:** Line 837
* **Discrepancy Description**: "The project's lint and typecheck scripts" does not name them.
* **Rationale & Recommendation**: Write `pnpm lint` and `pnpm typecheck`, which exist in `package.json`.

#### egm-implementation-readiness-r4-17: "To confirm" items have no fallback action - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (finding 20)
* **Affected Scope:** Lines 93-104, 570
* **Discrepancy Description**: Most items do not say what changes in code if the confirmation fails, for example if passthrough is missing on upload events.
* **Rationale & Recommendation**: Add one line per item, or say that step 4's tables get updated and step 16 records the change.

#### egm-codebase-details-r4-4: The guest e2e leak assertion cannot fail - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` (finding 9)
* **Affected Scope:** Lines 801-806
* **Discrepancy Description**: The proxy returns a 307 to guests before the page renders (`src/lib/supabase/proxy.ts:43-48`), so the response can never contain `stream.mux.com` or `token=`.
* **Rationale & Recommendation**: Keep the `GUARDED` entry. Note that the real leak check is the signed-in student 404 (line 842), or add a student-session e2e test.

#### egm-codebase-details-r4-5: No types regeneration command is given - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` (finding 5; downgraded from Major by the synthesizer, because the command is standard Supabase CLI usage and getting it wrong is caught at once by typecheck)
* **Affected Scope:** Lines 515-518
* **Discrepancy Description**: CLAUDE.md requires regeneration but gives no command.
* **Rationale & Recommendation**: Write the exact `supabase gen types` command against the linked project, redirecting to `src/lib/supabase/database.types.ts`.

#### egm-codebase-details-r4-6: Page metadata value is unspecified - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` (finding 6; downgraded from Major by the synthesizer, because it is a cosmetic string with an existing pattern to copy)
* **Affected Scope:** Line 653
* **Discrepancy Description**: The existing admin pages use, for example, `{ title: "קורסים | ניהול", robots: { index: false } }` (`admin/courses/page.tsx:4`). This page's title is not given.
* **Rationale & Recommendation**: Give the literal metadata, or use `generateMetadata` with the lesson title.

#### egm-codebase-details-r4-7: An unused import is left after moving `siteUrl` - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` (finding 7)
* **Affected Scope:** Lines 689-694
* **Discrepancy Description**: `import { headers } from "next/headers"` in `(auth)/actions.ts:4` becomes unused once `siteUrl` moves out.
* **Rationale & Recommendation**: Say to remove the import.

#### egm-codebase-details-r4-8: The rollback list is incomplete - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` (finding 10)
* **Affected Scope:** Line 435
* **Discrepancy Description**: The list leaves out the two enums, the trigger functions and `apply_video_status`.
* **Rationale & Recommendation**: List them, or say "drop everything the migration created".

#### egm-codebase-details-r4-9: The Workers preview command skips the build - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` (finding 11)
* **Affected Scope:** Line 847
* **Discrepancy Description**: `opennextjs-cloudflare preview` on its own runs without building first.
* **Rationale & Recommendation**: Use `pnpm preview`, which builds first.

#### egm-codebase-details-r4-10: Unflagged departures from the brief - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` (finding 13)
* **Affected Scope:** Lines 20, 22, 254
* **Discrepancy Description**:
  * The brief suggests `/api/webhooks/video` (line 166) and asset-id matching (line 120). The design uses `/api/webhooks/mux` and passthrough matching.
  * Line 22 attributes "Mux can't return the exact upload" to Q2. The brief says it in its main risks (line 16), not in Q2.
  * The player-timing departure is covered under egm-structural-r4-1.
* **Rationale & Recommendation**: Flag these as drafting decisions, and correct the citation.

#### egm-codebase-details-r4-11: The `getCurrentUser()` staleness is not acknowledged - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` (finding 14)
* **Affected Scope:** Lines 252, 660
* **Discrepancy Description**: `session.ts:19-20` notes that the JWT is trusted for up to an hour after sign-out elsewhere. The plan relies on `getCurrentUser()` for actions without mentioning this. Only Mux upload creation is exposed, because the insert itself goes through RLS.
* **Rationale & Recommendation**: Add one sentence accepting the shortcut, or use `getUser()` in `createVideoUpload`.

#### egm-codebase-details-r4-12: The CSP claim about the UpChunk upload domain is unsupported - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` (finding 15)
* **Affected Scope:** Line 437
* **Discrepancy Description**: The domain of Mux direct-upload URLs is not recorded anywhere, so `https://*.mux.com` may not cover it.
* **Rationale & Recommendation**: Add it to the trial-account confirm list.

#### egm-codebase-details-r4-13: Webhook timestamp units are unstated - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details` (finding 16)
* **Affected Scope:** Lines 567-568
* **Discrepancy Description**: `Date.now()` is in milliseconds, while `t=` and the 300-second tolerance are in seconds.
* **Rationale & Recommendation**: State the conversion, `Math.floor(now / 1000)`.

#### egm-design-r4-7: A good upload can be stranded behind a newer failed one - Severity: Nit
* **Reviewer Lens:** `egm-design` (finding 9)
* **Affected Scope:** Lines 203, 499, 728
* **Discrepancy Description**: Suppose B is pending and Kobi starts C, which fails or is abandoned. When B becomes ready, it is not promoted because C is newer. B is lost and must be uploaded again, so "never leaves Kobi stuck" (line 728) overstates the design.
* **Rationale & Recommendation**: Promote the newest ready row once a newer row fails, or accept and state the limit.

#### egm-design-r4-8: The webhook retry claim depends on fresh signature timestamps - Severity: Nit
* **Reviewer Lens:** `egm-design` (finding 10)
* **Affected Scope:** Lines 254, 265, 568
* **Discrepancy Description**: If Mux redeliveries reuse the original `t=`, every retry after 5 minutes gets 401, so the 24-hour retry window would not work.
* **Rationale & Recommendation**: Add "redeliveries carry a fresh timestamp" to the confirm list.

#### egm-design-r4-9: Mux's raw English error text is shown to Kobi - Severity: Nit
* **Reviewer Lens:** `egm-design` (finding 11)
* **Affected Scope:** Lines 58, 144, 555, 573, 725
* **Discrepancy Description**: This conflicts with "UI copy is in Hebrew" and with "a reason Kobi can read".
* **Rationale & Recommendation**: Show a fixed Hebrew message, with Mux's text as a secondary detail.

#### egm-design-r4-10: The upload timeout waits on a test it does not need to wait for - Severity: Nit
* **Reviewer Lens:** `egm-design` (finding 12)
* **Affected Scope:** Lines 288, 548, 671
* **Discrepancy Description**: Line 671 says an unused upload costs nothing, so a longer timeout carries no cost.
* **Rationale & Recommendation**: Confirm Mux's maximum and set several hours now. Add the maximum to Open Questions.

#### egm-design-r4-11: The player component test may not run under jsdom - Severity: Nit
* **Reviewer Lens:** `egm-design` (finding 14)
* **Affected Scope:** Lines 767-770
* **Discrepancy Description**: jsdom has no MediaSource and no real media elements, so the HLS element may fail on import or render. This is unverified.
* **Rationale & Recommendation**: Mock the HLS element, or plan for this check to move to Playwright.

#### egm-design-r4-12: The render-time write and the webhook body size are unaddressed - Severity: Nit
* **Reviewer Lens:** `egm-design` (finding 15)
* **Affected Scope:** Lines 254-267, 646
* **Discrepancy Description**: The page-load refresh writes to the database during render, and the webhook computes the HMAC with no limit on body size.
* **Rationale & Recommendation**: Note that render-time writes are idempotent and run only after `requireAdmin`. Reject bodies over 1 MB with 413.
