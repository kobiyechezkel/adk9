# Goldfish Review Report (Review Loop, Round 2)

**Target:** `C:\dev\adk9\docs\designs\lesson-video-pipeline.md` (lines 1-788, full file)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-structural` | completed |
| `egm-implementation-readiness` | completed |
| `egm-codebase-details` | completed |

All four reviewers returned reports on the first attempt. None needed a retry.

**Severity counts (after deduplication):** Blocker 0, Major 11, Nit 25.

**Verified as accurate by several reviewers:** every `file:line` citation (migration lines :19, :57, :58, :76, :87; harden migration :1-8 and :8; `siteUrl` at `actions.ts:47`), `/api` being outside `GUARDED_PREFIXES`, `cacheComponents: false`, jsdom as the vitest default, the `public/_headers` contents, `requireAdmin` behaviour, and the alternatives' facts against the research file. Every reviewer called the database design (forward-only status, ready-only pointer, newest-upload promotion, function restricted to service_role) sound.

## Summary of Blockers and Majors

- design-r2-1 (Major): resume after a real signal loss depends on UpChunk retry defaults that the design doesn't set. The airplane-mode check would pass even if that case fails.
- design-r2-2 (Major): screen lock during a long upload has no mitigation (wake lock), and an abandoned upload shows as "processing".
- design-r2-3 (Major): upload `timeout: 3600` may be too short. Start with a generous value instead of making the test prove the default.
- structural-r2-1 (Major): there is no consolidated Risks & Mitigations section. Several risks have no mitigation, and there is no scalability statement.
- implementation-readiness-r2-1 (Major): the server actions and the page-load refresh logic have no tests.
- implementation-readiness-r2-2 (Major): the design doesn't say how the panel gets the new pending row after an upload (`router.refresh()` or revalidation).
- implementation-readiness-r2-3 (Major): a malformed or partial Mux payload throws or breaks the check constraint, which leads to a 500 and 24 hours of retries.
- codebase-details-r2-1 (Major): the `refreshVideoStatus` signature can't build `lessonPath`, and the not-found, already-final and timeout cases are unspecified.
- codebase-details-r2-2 (Major): the embed column lists and `VideoPanel` props are undefined, so the implementer decides which video fields reach the client.
- codebase-details-r2-3 (Major): `siteUrl()` can't be moved "unchanged". It needs an export, `server-only` and `await`, and the origin comparison rules and the Host fallback are unspecified.
- codebase-details-r2-4 (Major): step 10b (the player) leaves out `/impeccable`, which goes against CLAUDE.md's standing instruction and the brief.

## Prioritized Findings (Blockers -> Major -> Nits)

### Blockers

None.

### Major

#### design-r2-1: UpChunk resume behaviour is unspecified - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 56, 127, 231, 306, 779
* **Discrepancy Description**: The goal and CUJ 1 promise that the upload resumes after about a minute without signal. UpChunk pauses on the browser `offline` event, which airplane mode triggers. Ordinary signal loss often doesn't trigger it, so chunk PUTs fail and the default retries (from the reviewer's memory, about 5 tries 1 s apart, unverified) run out, ending in a fatal `error` event. The manual check uses only airplane mode, so it would pass while the real case fails.
* **Rationale & Recommendation**: In step 10, set the UpChunk `attempts` and `delayBeforeAttempt` options to cover 60-120 s of outage, after confirming the library defaults. Define what the panel does on UpChunk's `error` event (a message plus "upload again"). Add a manual check that cuts data without airplane mode, or list this case as a known limit.

#### design-r2-2: Screen lock during upload has no mitigation, and an abandoned upload reads as "processing" - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 58, 437, 561, 684, 689-691
* **Discrepancy Description**: A 1-2 GB upload over mobile data takes tens of minutes, so auto-lock is the likely case, yet it is only listed as a "known limit". After an abandoned upload the row stays `pending` (upload `waiting` maps to `pending`), so the panel shows "מעבד" for up to the full timeout. That contradicts line 58.
* **Rationale & Recommendation**: Hold a Screen Wake Lock (`navigator.wakeLock.request("screen")`) while uploading and release it at the end. Add a "keep the screen on" hint. Have `getVideoState` keep "waiting for upload" apart from "processing" for display only (not stored), so the panel can show "ההעלאה לא הושלמה" or "waiting for upload".

#### design-r2-3: Upload timeout of one hour is tighter than needed - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 96, 288, 547
* **Discrepancy Description**: The design admits that 3600 s may not cover a 1-2 GB mobile upload and leaves that to an untested assumption. A longer timeout costs nothing except a longer-lived pending row, which design-r2-2 handles. The reviewer believes the Mux maximum is about 7 days (unverified).
* **Rationale & Recommendation**: Start with a generous value (for example 86400, after confirming the Mux maximum). Record the measured requirement after the phone test.

#### structural-r2-1: No consolidated Risks & Mitigations section - Severity: Major
* **Reviewer Lens:** `egm-structural`, `egm-design` (merged)
* **Affected Scope:** Lines 48-52, 88-106, 273, 288, 425-443
* **Discrepancy Description**: The feature-spec standard requires a Risks & Mitigations section. Risks are instead spread across The Problem, Open Questions, NFR and Future Improvements. Several have no mitigation next to them:
  * the upload timeout;
  * the free-credit terms, or going over the plan suspending playback;
  * the trial-account limits;
  * the v10 Hebrew/RTL fallback;
  * unbounded storage of replaced and failed assets;
  * a token expiring mid-session.

  Some risks are never named:
  * Mux as a single point of failure, with no runbook for re-uploading the masters;
  * a signing key or webhook secret leaking, or needing rotation (the code reads one `kid`);
  * the Mux API being down during `createVideoUpload` or the refresh.

  Scalability is not addressed at all.
* **Rationale & Recommendation**: Add an H2 "Risks & Mitigations" table (Risk | Impact | Mitigation or accepted | Owner/Trigger). Pull in the scattered items, add the missing ones, and add a one-line scalability statement (one admin uploader, expected volume, Mux API rate limits on the refresh paths).

#### implementation-readiness-r2-1: Server actions and page-load refresh have no test plan - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 452-453, 626-631, 652-668, 773
* **Discrepancy Description**: `createVideoUpload` and `refreshVideoStatus` sit at a trust boundary: the admin check, the origin allowlist, `checkVideoFile`, insert failure after Mux succeeded, and the "still pending, no write" branch. None of the listed test files covers them. The page-load refresh (30 s threshold, 3 s abort, Hebrew fallback notices) is also untested.
* **Rationale & Recommendation**: Add `src/app/(public)/admin/courses/[id]/lessons/[lessonId]/actions.test.ts` (node env; mock `server-only`, `@/lib/auth/session`, `@/lib/mux`, the Supabase clients and `next/headers`) with these cases:
  * a non-admin gets "אין הרשאה" and Mux is never called;
  * a disallowed origin is rejected;
  * a multi-entry `MUX_UPLOAD_ORIGINS` list with whitespace is accepted;
  * a bad file is rejected before Mux is called;
  * an insert error after `createUpload` returns `ok:false`;
  * a pending refresh makes no RPC call;
  * a ready refresh makes one RPC call plus `revalidatePath`.

  Optionally move the page-refresh decision into a small helper and test it there. Add the new file to line 773 and to phase (c).

#### implementation-readiness-r2-2: Panel state after an upload is not specified - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 664-668, 678-691
* **Discrepancy Description**: The panel's states come from the server props `current` and `latest`, but `createVideoUpload` does no revalidation. The design doesn't say whether "processing" after an upload is client-only state seeded from the returned `videoId` or a server refresh. It also doesn't say how the refresh button gets the new `videoId`, or how "upload again" resets the panel.
* **Rationale & Recommendation**: State that the panel calls `router.refresh()` after UpChunk's `success` event (or that `createVideoUpload` revalidates the path), so `latest` becomes the new pending row from the server. Specify the reset behaviour.

#### implementation-readiness-r2-3: No handling for malformed or partial Mux payloads - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-design` (merged; the design reviewer rated it Nit)
* **Affected Scope:** Lines 264-265, 553-556, 569-574, 598-601
* **Discrepancy Description**: `data.playback_ids[0].id`, `data.errors.messages.join` and `data.error.message` throw or return undefined when the field is missing. A `ready` update without `playback_id` breaks the check constraint. Either way the route returns 500, and Mux retries a message that can't succeed for 24 hours. `getVideoState` has the same gap.
* **Rationale & Recommendation**:
  * Parse defensively, with a fixed Hebrew fallback error text when messages are missing.
  * Return `update: null` and log a warning when a ready asset has no playback id or the JSON doesn't parse, so the route answers 200 and the refresh paths repair the row.
  * Add test cases for these to `mux.test.ts` and `route.test.ts`.

#### codebase-details-r2-1: `refreshVideoStatus` signature and edge cases are unspecified - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`, `egm-design` (merged)
* **Affected Scope:** Lines 665-668
* **Discrepancy Description**: `revalidatePath(lessonPath)` needs the course id, but the action receives only `videoId`, and `videos` has no course id. The behaviour is undefined when:
  * the row isn't found (an unknown id, or hidden by RLS);
  * the row is already final (calling Mux is wasted);
  * Mux is slow, because no timeout is given.
* **Rationale & Recommendation**: Use the signature `refreshVideoStatus(courseId, lessonId, videoId)` and require the row to match `lessonId`. Use `` revalidatePath(`/admin/courses/${courseId}/lessons/${lessonId}`) ``. Then:
  * a missing row returns `{ ok: false, message: "הסרטון לא נמצא" }`;
  * a final row returns its stored status without calling Mux;
  * `getVideoState` gets `AbortSignal.timeout(3000)`.

#### codebase-details-r2-2: Embed columns and `VideoPanel` props are undefined - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 621-623, 633
* **Discrepancy Description**: Both embed selects are written as `(...)` and the client component's props are not listed. So the implementer decides which `videos` columns (`upload_id`, `asset_id`, `playback_id`) are serialized to the client. Also, the claim that "the playback id and token go only to `<LessonPlayer>`" can't be literal, because the signed URL passes through `VideoPanel`.
* **Rationale & Recommendation**: List the exact columns. For example, `current:...(id, status, duration_s)` and `attempts:...(id, status, error, created_at, upload_id)`. Define `VideoPanelProps` (`courseId, lessonId, title, current, latest, playbackUrl, notice`). State that `upload_id`, `asset_id` and the raw `playback_id` never reach the client, and reword line 633 to match.

#### codebase-details-r2-3: Moving `siteUrl()` "unchanged" doesn't work as written, and the origin check is under-specified - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`, `egm-design` (merged)
* **Affected Scope:** Lines 289, 660, 670-673
* **Discrepancy Description**: In `actions.ts:47-52`, `siteUrl()` is async, not exported, and calls `headers()`. Moving it needs an `export`, and the step doesn't say whether the new module imports `server-only`. Line 660 doesn't `await` it. When `NEXT_PUBLIC_SITE_URL` is unset, the fallback builds the URL from `x-forwarded-proto` (default `http`) and the client-supplied `Host`. Behind a proxy this can wrongly reject real uploads, or it trusts the Host header.
* **Rationale & Recommendation**: `src/lib/site-url.ts` starts with `import "server-only"` and exports the same async body. In step 9, build `allowed = [await siteUrl(), ...MUX_UPLOAD_ORIGINS split/trim/filter]` and compare the `Origin` after stripping a trailing `/`. Then either require `NEXT_PUBLIC_SITE_URL` in production for this check, or compare only the host, and state that the Host fallback is acceptable.

#### codebase-details-r2-4: The player step leaves out `/impeccable` - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 694-719, 762-768
* **Discrepancy Description**: CLAUDE.md:14 tells developers to use `/impeccable` for any UI work, including building a component, and to record visual changes in DESIGN.md. The brief says the same (`video-provider.md:156`, `:250`). Step 10 names `/impeccable` for the panel, but step 10b (the player) does not, and step 16 records only the panel's states.
* **Rationale & Recommendation**: Add "Built with `/impeccable`, using the ready-made skin unchanged" to step 10b. Add the player's control layout and the left-to-right timeline decision to the step 16 DESIGN.md entry.

### Nits

#### implementation-readiness-r2-4: Rollback list is incomplete - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-design`, `egm-codebase-details` (merged)
* **Affected Scope:** Line 435
* **Discrepancy Description**: The rollback names only the three tables and the entitlements foreign key.
* **Rationale & Recommendation**: Also list the `content_status` and `video_status` enums, `apply_video_status` and the two trigger functions.

#### implementation-readiness-r2-5: Guest and student select assertions are vague - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details` (merged)
* **Affected Scope:** Line 537
* **Discrepancy Description**: Guests get 42501 (no grant). Students get `[]` (they have the grant, but no policy matches). "Can't select" leaves the assertion open.
* **Rationale & Recommendation**: State "guest: 42501; students: `data` equals `[]`; admin: rows returned", as `rls.integration.test.ts:156-162` does.

#### implementation-readiness-r2-6: Player test has no expected strings or jsdom note - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness` (with a related note from `egm-codebase-details`)
* **Affected Scope:** Lines 700-714, 721-724
* **Discrepancy Description**: The step doesn't say whether the test asserts the exact table values or any Hebrew text, since Video.js may ship its own labels. jsdom has no MediaSource.
* **Rationale & Recommendation**: Specify the assertion, and note that the media element may be mocked.

#### implementation-readiness-r2-7: Status-mapping precedence is not stated - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 557-565
* **Discrepancy Description**: The table doesn't say which status wins when the upload is `asset_created`.
* **Rationale & Recommendation**: Add: "when an asset exists, the asset status decides."

#### implementation-readiness-r2-8: Trigger functions' security mode is not stated - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 483-492
* **Discrepancy Description**: The step doesn't say whether the triggers run as invoker or definer. Under an admin session, an invoker trigger reads `videos` under RLS.
* **Rationale & Recommendation**: State "security invoker (default)" explicitly.

#### implementation-readiness-r2-9: No approver or criterion for the v10 fallback - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** Lines 101-106, 718, 734
* **Discrepancy Description**: The implementer could switch to native `<video>` plus hls.js, which adds a dependency, without sign-off.
* **Rationale & Recommendation**: Name Orel as the approver and give a pass/fail test (for example, the installed version can't set the language or override labels).

#### design-r2-4: Server file check is advisory - Severity: Nit
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 43, 282-286, 664
* **Discrepancy Description**: The server checks only metadata the client reports, and the upload URL doesn't enforce the size.
* **Rationale & Recommendation**: Say that the server check trusts the admin and that Mux is the real gate.

#### design-r2-5: `createVideoUpload` doesn't check the lesson before calling Mux - Severity: Nit
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 658-664
* **Discrepancy Description**: A bad or archived lesson id is caught only by the foreign key, after Mux has created an upload.
* **Rationale & Recommendation**: Load the lesson with RLS first, and reject a missing or archived lesson.

#### design-r2-6: The guest e2e content check can't fail - Severity: Nit
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 745-746
* **Discrepancy Description**: The proxy redirects guests before the page renders, so "no `stream.mux.com`" proves nothing. The meaningful student case is checked only by hand (line 781).
* **Rationale & Recommendation**: Add an automated student case, or note the limitation.

#### structural-r2-2: Rejection reasons rest on unlinked drafting decisions - Severity: Nit
* **Reviewer Lens:** `egm-structural`, `egm-design` (merged)
* **Affected Scope:** Lines 110-118, 370, 376, 403, 409, 415
* **Discrepancy Description**: Alternatives F, G, J, K and L defer to decisions credited to Orel, with no link. The standard forbids crediting a maintainer with a rejection without a link.
* **Rationale & Recommendation**: Lead each rejection with its concrete trade-off (for K: Vidstack needs every Hebrew string, and Media Chrome needs a hand-built control bar and SSR care). Link each decision, or drop the attribution.

#### structural-r2-3: Step numbering is irregular and out of checkpoint order - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 449-453, 455-768
* **Discrepancy Description**: The steps run 8, 8b, 8c, 9, 9b, 10, 10b, 10c. Steps 8b and 8c belong to checkpoint (b) but come after step 8, which belongs to (c). Step 9b covers two files.
* **Rationale & Recommendation**: Renumber in checkpoint order with one file per step, and update the references (lines 94, 242, 734, 757).

#### structural-r2-4: Field labels differ between steps - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 519-538, 605-613, 647-650, 675-692
* **Discrepancy Description**: Some steps use "Setup:", "Cases:", "States:" or "Docs check" instead of "Proposed Changes".
* **Rationale & Recommendation**: Give every step "Type / Scope" and "Proposed Changes", with the other labels as sub-bullets.

#### structural-r2-5: Future Improvements sits under Non-Functional Requirements - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 439-443
* **Discrepancy Description**: The H3 lists deferred features, not non-functional requirements.
* **Rationale & Recommendation**: Make it its own H2, or fold it into the new Risks section.

#### structural-r2-6: CUJ numbering is irregular - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 122, 133 (references at 746, 781)
* **Discrepancy Description**: The CUJs are numbered 1, 1b, 2, 3, 4. CUJ 1b is a separate security journey, not part of CUJ 1.
* **Rationale & Recommendation**: Number them 1-5 and update the references.

#### structural-r2-7: Horizontal rules are placed inconsistently - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 7, 423, 445
* **Discrepancy Description**: Rules separate only some H2s.
* **Rationale & Recommendation**: Drop the inner rules, or use them only at part boundaries.

#### structural-r2-8: Pros and cons formatting is mixed - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 316-421
* **Discrepancy Description**: Some alternatives use bullets (A, B, F, H, I, J) and others inline sentences (C, D, E, G, K, L, M).
* **Rationale & Recommendation**: Use one style throughout.

#### structural-r2-9: Phone upload test listed under "question number" - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Line 25
* **Discrepancy Description**: The item sits in a list introduced as cited by question number, but it has no Q number.
* **Rationale & Recommendation**: Give it the brief's identifier, or move it out of that list.

#### structural-r2-10: Metadata has no approver - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 3-5, 32
* **Discrepancy Description**: Orel is named as the approver only in the Overview prose.
* **Rationale & Recommendation**: Add an "Approver/Reviewers:" line to the metadata.

#### codebase-details-r2-5: Two deviations from the brief are undeclared - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 20, 112-113
* **Discrepancy Description**: The design matches webhooks by `passthrough`, while the brief matches by asset id (`video-provider.md:120`). It also picks the player library in Sprint 4, while the brief says Sprint 6 (`video-provider.md:156`). Line 113 says "This follows the brief".
* **Rationale & Recommendation**: Add both as "differs from the brief" decisions, as the `status_at` decision does.

#### codebase-details-r2-6: Integration test setup reuse is unstated - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 522-523
* **Discrepancy Description**: The step doesn't say whether to copy the user setup from `rls.integration.test.ts:37-71` or extract a helper. It also doesn't say that ready and failed rows must be created as pending and then passed through `apply_video_status`.
* **Rationale & Recommendation**: State both: copy the setup (no shared helper), and create final rows through the RPC with the service role.

#### codebase-details-r2-7: `route.test.ts` setup is incomplete - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 605-613
* **Discrepancy Description**: The test needs `MUX_WEBHOOK_SECRET` and a signing helper, and neither is specified.
* **Rationale & Recommendation**: Use `vi.stubEnv`, and sign the test bodies with WebCrypto HMAC in the `t=…,v1=…` format.

#### codebase-details-r2-8: Env format for the PEM key is unstated - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 298, 302
* **Discrepancy Description**: The design doesn't say how a multi-line PEM is written in `.env.local` or Workers secrets.
* **Rationale & Recommendation**: Store it with `\n` escapes, and have `muxEnv()` normalise them with `.replace(/\\n/g, "\n")`.

#### codebase-details-r2-9: Verification commands are vague - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Lines 776, 786
* **Discrepancy Description**: The repo has `pnpm lint`, `pnpm typecheck` and `pnpm preview` (`package.json:9-14`). Running `opennextjs-cloudflare preview` directly doesn't build first, and the Workers preview needs the `MUX_*` secrets.
* **Rationale & Recommendation**: Name the scripts, and note where the Mux variables come from for the preview.

#### codebase-details-r2-10: Page metadata is not specified - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Line 635
* **Discrepancy Description**: The existing admin pages use `{ title: "<section> | ניהול", robots: { index: false } }`.
* **Rationale & Recommendation**: Specify `generateMetadata` returning `` `${lesson.title} | ניהול` `` with `robots: { index: false }`.

#### codebase-details-r2-11: Wrong reason given for not using `requireAdmin` - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** Line 252
* **Discrepancy Description**: `session.ts:41` documents `requireAdmin` as being "for admin pages and actions". The existing auth actions use a `(prev, formData)` style, so "match the existing pattern" holds only for where the file lives.
* **Rationale & Recommendation**: Reword: a redirect or `notFound()` doesn't fit an action that returns a result to a client upload flow.
