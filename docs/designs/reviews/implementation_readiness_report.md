# Goldfish Review Report: Stage 9, Implementation Readiness

**Target:** `C:\dev\adk9\docs\designs\lesson-video-pipeline.md` (lines 338 to end, "## Detailed Implementation Plan")

**Mode:** REVIEW, single pass.

**Excluded:** anything already raised in `intermediate_zoom_out_report.md` (F1-F8).

## Reviewer Status

| Reviewer | Status | Raw verdict |
| --- | --- | --- |
| `egm-implementation-readiness` | completed | Not ready: 2 Blocker, 13 Major, 7 Nit |
| `egm-codebase-details` | completed | Not ready: 0 Blocker, 6 Major, 15 Nit |
| `egm-style` | completed | 0 Blocker, 11 Major, 25 Nit |

**Overall verdict:** Not ready, but close.

- The files and their order are right.
- What remains is a set of gaps where the implementer would have to decide something: where shared code lives, the test setup, error contracts, payload parsing, the panel state model, and the key format.
- None of them needs a new design decision. Each has a concrete fix below.

### Severity calls made during synthesis

- **Tests can't import `server-only` (Major 1), and nowhere to share the upload limit (Major 2).** The readiness reviewer rated both Blocker; codebase-details rated them Major. I set both to **Major**: the plan fails as written, but each has a single, obvious fix that changes no design.
- **Whether component tests are already set up.** The readiness reviewer said component tests might need new devDependencies. Codebase-details and style both checked the repo and found everything is already set up:
  - `vitest.config.mts:8` uses `environment: "jsdom"`;
  - `vitest.config.mts:2,5` wires `@vitejs/plugin-react`;
  - `@testing-library/react` is in `package.json`.

  The verified repo state wins (see Major 9).

---

## Prioritized Findings

### Blockers

None.

### Major

#### 1. Unit tests can't import modules that use `server-only` - Severity: Major
- **Reviewer lens:** `implementation-readiness`, `codebase-details`
- **Affected scope:** lines 384, 396-398, 419-421
- **Problem:**
  - `mux.ts` imports `server-only`.
  - Outside the `react-server` condition, that package resolves to `index.js`, which throws on import (`node_modules/.pnpm/server-only@0.0.1/.../package.json:13-17`).
  - `vitest.config.mts` has no alias or setup file for it.
  - So `mux.test.ts` fails before any case runs, and so does `route.test.ts`, which loads `mux.ts` through `route.ts`.
  - Mocking `@/lib/supabase/admin` (line 421) doesn't help, and no existing test imports a server-only module.
- **Fix:** in steps 5 and 7:
  - put `vi.mock("server-only", () => ({}))` at the top of both test files;
  - set the `MUX_*` variables with `vi.stubEnv`, including `MUX_WEBHOOK_SECRET`, so the route test can sign its payloads.

#### 2. Nowhere to put the shared upload limit and allowed types - Severity: Major
- **Reviewer lens:** `implementation-readiness`, `codebase-details`, `style`
- **Affected scope:** lines 443-445, 464
- **Problem:**
  - `MAX_VIDEO_BYTES` and the type list have to be shared by the server action (445) and the client panel (464).
  - A `"use server"` file may export only async functions, and `mux.ts` is server-only, so neither file can hold them.
  - "5 GB" is also ambiguous: 5×10^9 or 5×2^30 bytes.
- **Fix:**
  - Add `src/lib/video-upload.ts` (Create), with no `server-only` import. This follows the `src/lib/auth/validate.ts` pattern. It exports:
    - `MAX_VIDEO_BYTES = 5 * 1024 ** 3`;
    - `ALLOWED_VIDEO_TYPES`;
    - `validateVideoFile({ size, type, name })`, which returns a Hebrew error or null and falls back to the file extension when `type` is empty.
  - Add `src/lib/video-upload.test.ts`.
  - Steps 9 and 10 import from it. Add both files to the file list.

#### 3. The test environment isn't specified - Severity: Major
- **Reviewer lens:** `codebase-details`, `style`
- **Affected scope:** lines 398, 421
- **Problem:** the config defaults every test to jsdom. Line 398 says "Node environment" but not how to get it. The repo's way is a per-file docblock (`rls.integration.test.ts:1`).
- **Fix:** start `mux.test.ts` and `route.test.ts` with `// @vitest-environment node`.

#### 4. The two-way foreign key makes the lesson-page query ambiguous - Severity: Major
- **Reviewer lens:** `codebase-details`, `implementation-readiness`
- **Affected scope:** lines 349-351 (migration), 433 (page)
- **Problem:**
  - Two foreign keys run between the tables: `videos.lesson_id` points to lessons, and `lessons.current_video_id` points to videos.
  - Because of this, PostgREST rejects an unhinted embed with PGRST201.
  - Because the keys are circular, the migration also has to create the tables in a specific order.
- **Fix:**
  - **Step 1:**
    - create `lessons` without the `current_video_id` foreign key, then `videos`;
    - then `alter table lessons add constraint lessons_current_video_id_fkey ...`;
    - name `videos_lesson_id_fkey` too.
  - **Step 8:** use explicit hints:
    - `current_video:videos!lessons_current_video_id_fkey(*)`;
    - `attempts:videos!videos_lesson_id_fkey(*)`, ordered by `created_at desc` with limit 1.

    Or use two separate queries.

#### 5. Column constraints, indexes and trigger reuse are left open - Severity: Major
- **Reviewer lens:** `implementation-readiness`, `codebase-details`
- **Affected scope:** lines 349-355
- **Problem:**
  - Line 349 says "the columns in the Technical Plan", which gives types only. Nothing says what is not null, what the defaults are, or which indexes exist.
  - Line 351 describes a new shared `updated_at` trigger function, but `public.set_updated_at()` already exists (`20261129140932_profiles_roles_entitlements.sql:57-64`).
  - Step 1 doesn't revoke execute on the new trigger functions, as `20261129142738_harden_grants_and_private_is_admin.sql:31` does.
- **Fix:**
  - **Not null:** `title`, `slug`, `sort_order` and `status`.
  - **Defaults:**
    - `status`: `'draft'` on courses and lessons, `'pending'` on videos;
    - `provider`: `'mux'`;
    - `sort_order`: 0;
    - `created_at` and `updated_at`: `now()`;
    - `id`: `gen_random_uuid()`, on courses and lessons only.
  - **Indexes:** `lessons(course_id)` and `videos(lesson_id, created_at desc)`.
  - **Triggers:** reuse `public.set_updated_at()` with three `before update` triggers.
  - **Grants:** revoke execute on each new trigger function from `public, anon, authenticated`.
  - **Enums:** schema-qualify them (`public.video_status`).

#### 6. Error codes for rejected writes and reads are not defined - Severity: Major
- **Reviewer lens:** `implementation-readiness`, `codebase-details`
- **Affected scope:** lines 352, 354, 374-379
- **Problem:** the integration tests have to assert "rejected", but there is no SQLSTATE or result to check against.
- **Fix:**
  - Both triggers use `raise exception '<fixed message>' using errcode = 'check_violation'`, and the tests assert `23514`.
  - Expected read results:
    - a guest selecting `videos` gets `42501`, as in `rls.integration.test.ts:156-161`;
    - a student gets `[]`, because the authenticated grant exists and RLS filters the rows;
    - an admin gets all rows.

#### 7. The Mux status mapping and the webhook payload paths are incomplete - Severity: Major
- **Reviewer lens:** all three
- **Affected scope:** lines 388-392, 404
- **Problem:**
  - The status mapping mixes upload statuses with asset statuses and leaves out the upload status `asset_created`.
  - It has no precedence rule, no error source and no rule for an unknown status.
  - The webhook mapping ("maps the four events") never says where each value sits in Mux's JSON.
- **Fix:**
  - **Two lists:**
    - **Upload:** `waiting` → pending; `asset_created` → read the asset; `errored`, `cancelled`, `timed_out` → failed, with text from `error.message` or a fixed Hebrew string.
    - **Asset:** `preparing` → pending; `ready` → ready; `errored` → failed.
    - An unknown status maps to pending, with a log line. A non-2xx response throws.
  - **Payload paths:**
    - **`videoId`:** `data.passthrough` for asset events, `data.new_asset_settings.passthrough` for upload events.
    - **Asset id:** `data.asset_id`.
    - **Ready:** the playback id is the `data.playback_ids[]` entry with `policy === "signed"`. If there is none, the attempt fails. The duration comes from `data.duration`.
    - **Asset errored:** `data.errors.messages.join("; ")`.
    - **Upload errored:** `data.error.message`.
  - Mark all of this as to be confirmed in the trial account (Open Questions).

#### 8. Bad webhook input causes a 24-hour retry loop - Severity: Major
- **Reviewer lens:** `implementation-readiness`, `codebase-details`
- **Affected scope:** lines 391, 413-415, 422-426
- **Problem:**
  - A passthrough that isn't a UUID makes the `uuid` cast fail with 22P02. The route then returns 500, and Mux retries for 24 hours. Events from another environment trigger exactly this.
  - Nothing defines what happens to a body with a valid signature that is malformed.
- **Fix:**
  - `parseWebhook` sets `videoId` only when it matches a UUID regex, otherwise null. A null `videoId` returns 200 and a warning log.
  - A valid signature with a body that isn't JSON or has no `type` returns 400 and a log line.
  - Add these route test cases:
    - a missing or non-UUID `videoId`;
    - the rpc returns null, giving 200;
    - a malformed body;
    - the log line contains neither the body nor the secret.

#### 9. The component test is optional, but verification always runs it - Severity: Major
- **Reviewer lens:** all three (conflict resolved; see the severity calls above)
- **Affected scope:** lines 479-482, 526
- **Problem:** "only if the project's Vitest setup supports React components" is out of date, because the setup already supports them. Line 526 runs the file with no condition.
- **Fix:**
  - Make step 10c unconditional and remove the "Otherwise" sentence.
  - State that jsdom has no MediaSource, so the test asserts only the accessible Hebrew names of the controls, not playback.

#### 10. The server action contracts are inconsistent - Severity: Major
- **Reviewer lens:** all three
- **Affected scope:** lines 443-451
- **Problem:**
  - `{ error: "forbidden" }` is English, but line 451 says the errors Kobi sees are in Hebrew.
  - No result type is defined.
  - Nothing says what happens when `createUpload` throws.
  - `refreshVideoStatus(videoId)` doesn't define:
    - what happens when the row is not found;
    - whether a final row still calls Mux;
    - how it gets `courseId` and `lessonId` for the revalidate path.
  - "`revalidatePath` (or the Next 16 equivalent)" leaves a choice open.
- **Fix:**
  - Follow the `(auth)/actions.ts:18-27` convention: a result type whose `error` holds a Hebrew string, including the forbidden case.
  - Validate `lessonId` and `videoId` as UUIDs.
  - Wrap Mux calls in try/catch and return a Hebrew error.
  - In refresh:
    - if the row is not found, return an error;
    - if the row is final, return it without calling Mux;
    - after the update, call `refresh()` from `next/cache`, which is valid in server actions per `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/refresh.md`.

#### 11. The lesson page's edge cases are undefined - Severity: Major
- **Reviewer lens:** `codebase-details`, `implementation-readiness`
- **Affected scope:** lines 428-437
- **Problem:**
  - The repo has no dynamic-segment page yet, so there is no pattern to copy for awaiting `params`.
  - A non-UUID `id` or `lessonId` gives 22P02 and a 500 instead of `notFound()`.
  - A bare `requireAdmin()` sends Kobi to `/admin` after login (`session.ts:42`).
  - If signing throws, the whole page crashes.
- **Fix:**
  - **Props:** type them as `{ params: Promise<{ id: string; lessonId: string }> }` and await them.
  - **Ids:** call `notFound()` on a non-UUID id, before any query.
  - **Login:** call `requireAdmin(<lesson path>)`, as `admin-stub.tsx:21` does.
  - **Layout:** reuse `AreaPage` and `AreaPending` from `src/components/area-page.tsx`, with the admin check inside `<Suspense>`.
  - **Signing errors:** if signing fails, show the panel without the player, with the Hebrew notice "התצוגה המקדימה אינה זמינה" and a server log.
  - **Metadata:** give the literal object, following `admin/courses/page.tsx:4`.

#### 12. The video panel has no refresh button and its states are incomplete - Severity: Major
- **Reviewer lens:** `implementation-readiness`, `style`
- **Affected scope:** lines 457-466
- **Problem:**
  - The goal (line 50) and the Technical Plan (line 220) require a manual refresh button, but step 10 doesn't have one.
  - The five states blur the current video and the latest attempt. The plan describes only the case of a ready video with a pending replacement. It doesn't cover:
    - a failed replacement over a ready video;
    - no current video with an attempt that is pending or failed.
  - It doesn't say what to do when UpChunk raises `error` after its retries run out.
  - `VideoPanelProps` is not defined.
- **Fix:**
  - **Two display areas:**
    - **Current video:** none, or the player plus "replace video".
    - **Latest attempt:** shown only when it is not the current video. It is uploading, processing (`pending`), or failed (Mux's message plus "upload again").
  - **Refresh:** add a "רענון סטטוס" button that is shown while the latest attempt is pending.
  - **UpChunk errors:** on `error`, show a Hebrew error and "upload again".
  - **UpChunk options and events:** list the options and the events used: `progress`, `success`, `error`, `offline`, `online`.
  - **Props:** define them as `courseId`, `lessonId`, `lessonTitle`, `signedUrl`, `current` and `latestAttempt`.
  - **Player call:** render `<LessonPlayer src={signedUrl} title={lessonTitle}>`. Line 461 leaves out the required `title`.

#### 13. `cors_origin` taken from env breaks the manual phone test - Severity: Major
- **Reviewer lens:** `codebase-details`
- **Affected scope:** lines 446-447, 532
- **Problem:**
  - `NEXT_PUBLIC_SITE_URL` is `http://localhost:3000` (`.env.example:4`).
  - A phone that reaches the dev server through a LAN IP or a tunnel has a different origin.
  - So the browser blocks UpChunk's PUT to Mux.
- **Fix:** take `cors_origin` from `(await headers()).get("origin")`, which Next checks for server actions. Fall back to `siteUrl()` only when it is missing.

#### 14. The signing-key env format is unclear - Severity: Major
- **Reviewer lens:** all three
- **Affected scope:** lines 386, 393, 487, 510
- **Problem:**
  - `importPKCS8` needs a multi-line PEM, which `.env` files and Workers secrets handle poorly.
  - Mux returns the key base64-encoded (unverified).
  - `muxEnv()` requiring all five variables means a missing signing key also breaks the upload and webhook paths.
- **Fix:**
  - Store the key as the base64 of the PKCS#8 PEM on one line, and decode it with `atob` in `mux.ts`.
  - Document this in steps 11 and 15, and add a unit case for the decode.
  - Each function reads only the variables it needs, with an error that names the missing variable.

#### 15. Integration test gaps - Severity: Major
- **Reviewer lens:** `implementation-readiness`
- **Affected scope:** lines 373-380
- **Problem:** several migration rules in line 354 have no test.
- **Fix:** add one `it` for each of these:
  - blocked changes to `lesson_id`, `upload_id` and `provider`;
  - `updated_at` being set;
  - the `entitlements.course_id` foreign key;
  - `check (provider = 'mux')`;
  - `apply_video_status` setting `asset_id` while the row stays pending;
  - an admin session inserting a pending `videos` row;
  - an admin delete being refused.

#### 16. No phases, checkpoints or push gate - Severity: Major
- **Reviewer lens:** `implementation-readiness`, `style`
- **Affected scope:** lines 340-346, the whole step list
- **Problem:**
  - "Steps 4 onward need a Mux development environment" is too broad: most code and unit tests can be written without one.
  - The hidden dependencies are not stated:
    - step 12 (dependencies) has to come before 4, 10 and 10b;
    - step 2 (types) has to come before 3, 6 and 9;
    - 10b has to come before 8 and 10.
  - Line 346 pushes to the only hosted project with no review gate.
  - The numbering "10b" and "10c" is awkward.
- **Fix:**
  - Renumber the items 1-N.
  - Add phases, each ending in a green build and tests:
    - **A:** migration, types, integration tests, security advisor.
    - **B:** dependencies, env, `mux.ts` and its tests, `video-upload.ts`.
    - **C:** webhook route and its tests.
    - **D:** player, player test, page, actions, panel, e2e.
    - **E:** docs and manual checks.
  - State that only items needing a live upload or webhook require the Mux environment.
  - State that `db push` runs only after Orel reviews the SQL.

#### 17. The verification steps are hard to apply - Severity: Major
- **Reviewer lens:** `style`, `implementation-readiness`
- **Affected scope:** lines 502, 532-537
- **Problem:**
  - Line 502's guest check of `/admin/courses/x/lessons/y` proves nothing, because the guest is redirected and the page has no video. It still claims to cover CUJ 1b.
  - The manual checks have no pass criteria.
- **Fix:**
  - Remove the "(CUJ 1b)" label from line 502 and state that CUJ 1b is checked manually.
  - Add pass criteria:
    - **CUJ 1:** the upload resumes without restarting, and the panel moves from processing to ready.
    - **CUJ 2:** the panel shows failed with Mux's message, and the current video is unchanged.
    - **CUJ 3:** the old video plays while the new one is pending, and the new one plays once it is ready.
    - **CUJ 4:** a bad signature gets 401; a replay gets 200 and the row is unchanged.
    - **360/390px:** no horizontal scroll, and every control can be reached by touch.

### Nit

| # | Lines | Reviewer | Fix |
| --- | --- | --- | --- |
| N1 | 346 | style | Give the full command: `pnpm exec supabase db push`. |
| N2 | 349 | style | Drop "widened if a second provider is ever added". |
| N3 | 350 | style | Replace "can't fail ... check this" with "expected empty; confirm with `select count(*) from entitlements` before pushing". |
| N4 | 352, 355 | style | Write "raises an exception" and "`security invoker` (the default)". |
| N5 | 360 | style | Write "existing status for a final row; null for an unknown id". |
| N6 | 368 | all | Name the method: Supabase MCP `generate_typescript_types` (the header of `database.types.ts:1`). |
| N7 | 372 | style | Write "skipped when <var names> are unset". |
| N8 | 377 | style | Write "does not move the pointer to it". |
| N9 | 386, 406 | style | Write "an error naming the missing variable" instead of "a clear error". |
| N10 | 387 | style | Write "a non-2xx response throws an error whose message contains Mux's error text". |
| N11 | 390 | codebase, style | For the constant-time compare: hex-decode `v1`, import the secret as an HMAC key, and use `crypto.subtle.verify("HMAC", ...)`. |
| N12 | 392, 403 | style | Write "each event in the table" instead of "the four events" (the table has five names). |
| N13 | 405 | style | Write "`sub` equal to the playback id; `kid` equal to `MUX_SIGNING_KEY_ID`", and pass the TTL explicitly. |
| N14 | 414, 449 | codebase | The refresh action uses the service-role client outside the scope documented in `CLAUDE.md:37` and `admin.ts:6-8`. Update that line in step 16 to add "video status refresh, via `apply_video_status` only". |
| N15 | 416 | style | Say when to use `console.error` (401, 500) and when `console.info`. Pick one term: "status change" or "resulting status". |
| N16 | 433-434 | style | Write "calls `notFound()`" and "if the lesson has a current video". |
| N17 | 436 | readiness, style | Write "passes the signed URL only to `<VideoPanel>` as `signedUrl`, which passes it only to `<LessonPlayer>`; never logged or put in metadata." |
| N18 | 459, 464, 466 | style | Name UpChunk `progress`, `pause()` and `resume()`. Write "before calling `createVideoUpload`" and "no horizontal scroll at 360px". |
| N19 | 474-476 | style | Captions are a non-goal: write "plus any other control the skin shows". Split error handling into its own "Errors:" bullet. |
| N20 | 492 | all | Pin the versions (`@videojs/react@10.7.1`, line 72). Say what to do if pnpm requires the other `@videojs/*` peers. |
| N21 | 494-497 | codebase, style | `public/_headers` has no CSP, so step 13 does nothing. Drop it from the file list and move the CSP note to Future Improvements. |
| N22 | 511-512, 536 | style, codebase | Write "copy its signing secret into `MUX_WEBHOOK_SECRET`". `mux webhooks listen` needs the Mux CLI, which isn't installed: say how to install it, or add it to the trial-account checks. |
| N23 | 520 | style | Write "update the Progress paragraph for Sprint 4". |
| N24 | 528-529 | style, codebase | Say how the security advisor runs (Supabase MCP `get_advisors`) and what counts as a pass. Write `pnpm lint` and `pnpm typecheck`. |
| N25 | 538 | codebase, style | Use `pnpm preview`, which builds first, and say where the Workers preview reads `MUX_*` (`.dev.vars` has only `NEXTJS_ENV`). |
| N26 | 433, 435, 463 | style | Define "attempt" (a `videos` row for the lesson) once, and drop "latest video row" and "pending attempt". |

---

## Unverified (confirm in the Mux trial account)

None of the reviewers had network access, so these Mux facts come from memory, not from Mux docs:

- the status names;
- the payload paths in Major 7;
- the base64 format of the signing key;
- `playback_policies`, `video_quality: "basic"`, `new_asset_settings.passthrough`, `cors_origin`, `timeout`, and the JWT `aud: "v"`;
- the `mux-signature` format `t=...,v1=...`;
- the `mux webhooks listen` subcommand.

The PostgREST and Postgres error codes (PGRST201, 22P02, 23514, 42501) come from documented behavior. They were not tested against the live project.
