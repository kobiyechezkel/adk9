# Goldfish Annotated Review Report

**Status:** resolved (auto accept, 2026-12-10): 39 fixes applied to `docs/designs/sprint-4-content.md`; contests [14], [15] and declines [39], [42 (sweep)], [44], [45], [46] not applied.

**Target:** `docs/designs/sprint-4-content.md` (full file)
**Sources:** `zoom_out_report.md` (S5), `comprehension_report.md` (S6), `critic_report.md` (S7, IDs C*), `intermediate_zoom_out_report.md` (S8, IDs A*/B*), `implementation_readiness_report.md` (S9, IDs R*).
**Method:** duplicate findings are merged into one issue, and the source IDs are listed. Where reviewers conflict, the S8 ruling is used unless evidence says otherwise.

Legend: **PF** = PROPOSE FIX, **CT** = CONTEST, **ES** = ESCALATE, **DC** = DECLINE.
Issues marked ⚖️ change behaviour or scope. Orel should look at each one before accepting.

---

## Blockers

### [1] ⚖️ Sprint acceptance requires publishing on the only (production) database. Severity: Blocker (raised as Major in S7/S8, Blocker in S9)
*   **Sources:** C1, A1, R7, S6#6, Readiness B4, Codebase M5, Style M4 (S9)
*   **Scope:** L17, L30, L54, L104 (exit condition, placeholders, price check); item 26–27 (e2e seeding)
*   **Discrepancy:** The exit condition needs a published, priced course on the single hosted project, which production uses. The price (#4) is open. E2e "seeded published data" has no mechanism, bypasses `updateTag`, would be visible to real guests, and conflicts with `e2e/nav.spec.ts` L188–193.
*   **AI Suggestion:** PF
*   **Proposed Edit:**
    *   Add a short **"Acceptance path"** paragraph under Non-Functional Requirements. Sprint 4 sign-off uses one test course (slug `test-catalog`, title prefixed "בדיקה –" ("test –"), price 1 ₪) and one test article, published **only with Orel's approval**, checked by Orel and Kobi, then archived the same day. Real content waits for Kobi's approval and #4.
    *   E2e (items 26–27): guest checks only for the empty state, unknown-slug 404s, the admin redirect and the CTA link on a static page. No seeding.
    *   Published-row visibility moves to the RLS integration test (item 4). It creates rows through the service role and cleans them up, as the existing tests do.
    *   Add `e2e/nav.spec.ts` (Modify) to reconcile the articles-nav assertion and drop `/courses/puppy-training` from `PUBLIC_ROUTES`.

### [2] An existing integration test breaks and is not listed. Severity: Blocker
*   **Sources:** R1 (Codebase B1), verified by the orchestrator
*   **Scope:** item 4; Verification Plan
*   **Discrepancy:** `src/lib/supabase/videos.integration.test.ts` L294–300 expects `PERMISSION_DENIED` for a guest on `courses` and `lessons`.
*   **AI Suggestion:** PF
*   **Proposed Edit:** New item: `src/lib/supabase/videos.integration.test.ts` (Modify). The guest case expects no error on `courses` and `lessons` and an empty result while the test course is a draft. It still expects `PERMISSION_DENIED` on `videos`.

### [3] ⚖️ A new row has no slug source. Severity: Blocker
*   **Sources:** R2 (Readiness B1)
*   **Scope:** §5 L141; items 7, 13, 20
*   **Discrepancy:** `slug` is `not null` and unique and has a format check, but "new course creates a draft with a title".
*   **AI Suggestion:** PF (one of two options; Orel can switch to the other)
*   **Proposed Edit:** The "new course / lesson / article" form asks for **title and slug** together, and the slug field shows the rule and an example (`puppy-training`). Server validation returns a Hebrew field error on format or uniqueness. Alternative not chosen: the server writes `draft-<6 hex>` and publishing requires replacing it.

### [4] Checkpoint (b) does not build on its own, and checkpoint assignment is inconsistent. Severity: Blocker
*   **Sources:** R3 (Readiness B2), Style M1/M3 (S9), S6#7
*   **Scope:** L265, item 10, item 15, item 17, item 19, items 26–32
*   **AI Suggestion:** PF
*   **Proposed Edit:**
    *   `src/components/course-view.tsx` moves to checkpoint (b), with the admin preview. Item 17 in (c) reuses it.
    *   The `hasArticles` flag goes in (d), and the "(item 25)" cross-reference is removed.
    *   The articles half of item 15 moves to (d).
    *   Each of items 26–32 gets a checkpoint: catalog e2e and nav.spec in (c); articles e2e in (d); surface briefs and DESIGN.md with each screen; CLAUDE.md and the plan at the end of (d).

### [5] Migration mechanics are undefined. Severity: Blocker
*   **Sources:** R4 (Readiness B3, Codebase M10), C7, C19, Design Nits 7–8
*   **Scope:** §2, §3, item 1
*   **Discrepancy:** The migration doesn't specify service_role grants on the new tables (needed for test cleanup), insert and update column lists, trigger names and error messages, a pre-check of existing rows, or a single trigger function that must serve two column names.
*   **AI Suggestion:** PF (much smaller once [7] and [8] remove the slug lock and the file trigger)
*   **Proposed Edit:** Item 1 is split into sub-bullets and gets a skeleton:
    *   **Pre-check SQL:** existing slugs match the format, and no course is published (verified 2026-12-10: 1 draft course, slugs `test-video-checks`, `test-upload`, `test-replace`).
    *   **Grants:** `select` to `anon` on `courses`, `lessons`, `articles`. Admin `update` column lists: courses add `description, audience, price_agorot`; articles `slug, title, summary, body, cover_path, status`. `published_at`, `updated_at` and `created_at` are never in an update grant. `lesson_bodies`: admin insert and update `(lesson_id, body)`. `lesson_files`: admin insert, select and delete. service_role gets `select, insert, update, delete` on the three new tables, for tests only.
    *   **Triggers:** `articles_set_published_at` (sets `published_at` when status first becomes published) and `set_updated_at` triggers named to follow the existing name-order convention.
    *   **Error contract:** constraint names `courses_published_needs_price` and `*_slug_format`, mapped to Hebrew field errors in the actions.
    *   **Storage:** the first step of checkpoint (a) is a `db push` that confirms the migration can create `storage.objects` policies on the hosted project. The fallback is creating the bucket policies in the dashboard by SQL, recorded in `docs/admin-setup.md`.

### [6] Storage policies are too narrow. Severity: Blocker
*   **Sources:** R5 (Codebase B2)
*   **Scope:** §3 L119, item 1
*   **AI Suggestion:** PF
*   **Proposed Edit:** Admin policies on `storage.objects` for **both** buckets: `insert`, `select` and `delete`. `remove()` needs `select` and `delete`, `info()` needs `select`, and `createSignedUploadUrl` needs `insert`.

### [7] Next 16 Cache Components rules for dynamic public routes are not covered. Severity: Blocker
*   **Sources:** R6 (Codebase B3, Readiness M6), C2, A6, B4, S6#12
*   **Scope:** §7, items 17, 22, 25
*   **Discrepancy:** Under `cacheComponents`, an empty `generateStaticParams` breaks the build, `params` needs `Suspense` otherwise, `notFound()` after streaming starts returns 200, and `siteUrl()` reads `headers()`. Revalidation is per instance by default (verified in the Next docs).
*   **AI Suggestion:** PF
*   **Proposed Edit:** §7 gets one canonical shape:
    *   **Reads:** a cached read function (`"use cache"`, `cacheTag('content')`, default 15-minute life) takes the slug and returns the row or `null`. The page reads `params` inside a `Suspense` boundary, as the lesson page does, and calls `notFound()` before rendering any content inside that boundary. No `generateStaticParams`.
    *   **Base URL:** the canonical base for metadata and the sitemap comes from `NEXT_PUBLIC_SITE_URL` through `metadataBase` in the root layout, falling back to relative URLs, not `siteUrl()`. Setting `NEXT_PUBLIC_SITE_URL` in Netlify is added to the S10 checklist.
    *   **One tag:** every public read, the nav flag and the sitemap use the single tag `content`. Every admin write calls `updateTag('content')`. Per-slug tags are dropped.
    *   **Risk:** a new risk bullet says invalidation may be per instance on Netlify, so the worst case is a 15-minute delay. It is checked on the Netlify preview by archiving the test course and reloading as a guest.
    *   **E2e:** checks the 404 status; if streaming keeps it at 200, the route moves `notFound()` before the boundary.

---

## Majors

### [8] ⚖️ The slug lock contradicts "visible and reversible". Severity: Major
*   **Sources:** ZO#2, Cat#3, C6, A3, B3, S6#8, S6#9
*   **Scope:** §2 L109–110, Alternatives L240–244
*   **AI Suggestion:** PF (the S8 ruling)
*   **Proposed Edit:** Drop the database slug lock, `first_published_at` and both trigger functions. The editor shows a warning when the slug of a published row is changed: "קישורים ששותפו יפסיקו לעבוד" ("shared links will stop working"). The Alternatives entry becomes "slug lock in the database: rejected (a typo would need SQL)". `slug_redirects` is recorded under Future Improvements.

### [9] ⚖️ The two-files limit is enforced four times, but the plan doesn't require it as a rule. Severity: Major
*   **Sources:** ZO#1, A2, B2, C18
*   **Scope:** §2 L107, items 1, 4, 13, 14
*   **AI Suggestion:** PF
*   **Proposed Edit:** Drop the trigger and its test case. `prepareLessonFile` refuses a third file, and the files panel hides the upload button at two. The text explains that the plan's "up to two files" describes the initial content load. The cap of 2 is kept as a simple app rule that Kobi can raise later.

### [10] Storage quota and cost are missing. Severity: Major
*   **Sources:** C3, B2
*   **Scope:** §3 L119, NFR
*   **AI Suggestion:** PF
*   **Proposed Edit:** `lesson-files` `file_size_limit` becomes **20 MB**. NFR gets a capacity note: 2 × 20 MB × 60 lessons = up to 2.4 GB, above the Free 1 GB (third-party figures, see decisions.md #23). The full content load therefore depends on #24 (Supabase Pro). Egress starts in Sprint 6 and is re-checked there.

### [11] "Lesson without video" is already decided. Severity: Major
*   **Sources:** C4, A8 (verified: `lesson-video-pipeline.md` L110)
*   **AI Suggestion:** PF
*   **Proposed Edit:** Remove it from Open Questions. Add to Decided: "a lesson can be published without a video (Orel, 2026-12-01, [lesson-video-pipeline.md](lesson-video-pipeline.md))". Add to §4 app rules and §5: the editor warns when a lesson with no video is published.

### [12] The puppy special case and a DB query in `site.ts`. Severity: Major
*   **Sources:** ZO#3, ZO#5, A4, B4, C5, R13, S6#3, Codebase M1/M3, Readiness M4
*   **AI Suggestion:** PF
*   **Proposed Edit:**
    *   The home-page courses section reads the same cached published-courses query as `/courses` (resolves the `home.ts` TODO). `homeCourses` is removed, and `src/app/(public)/page.tsx` (Modify) renders the query result or an empty state.
    *   The nav "קורס גורים" (puppy course) link is removed. "כל הקורסים" (all courses) remains.
    *   The flags query moves to a new server-only module, `src/lib/content-flags.ts`, imported by `site-header.tsx`. `site.ts` stays pure, so `site.test.ts` and `nav-menu.test.tsx` need only the removed puppy link in their expectations.
    *   G6 is reworded: "`/courses/puppy-training` serves the puppy course once Kobi publishes a course with that slug. Until then it is a 404."
    *   Files added: `page.tsx`, `site.test.ts`, `nav-menu.test.tsx`, `nav.spec.ts`, `content-flags.ts`.

### [13] Upload flow: use server-signed upload URLs. Severity: Major
*   **Sources:** ZO#6, Cat#1, C14, B1, R14, S6#11, Codebase N1/N3, Readiness M5
*   **AI Suggestion:** PF
*   **Proposed Edit:**
    *   `prepareLessonFile` checks type, size and count, builds the path `lessons/<lessonId>/<uuid>.<ext>` on the server, and returns `createSignedUploadUrl` for that path.
    *   The browser calls `uploadToSignedUrl` and shows "מעלה…" ("uploading…") with no percentage (supabase-js reports no progress, and no new dependency is added).
    *   `recordLessonFile(lessonId, path, fileName)` rejects a path that doesn't start with `lessons/<lessonId>/`, reads size and type with `info()`, and inserts the row.
    *   Removal deletes the object, then the row.
    *   Covers use the same flow with the path `articles/<articleId>/<uuid>.<ext>`. `updateArticle` saves `cover_path` and removes the previous object. There are no separate cover actions (A7).
    *   `next.config.ts` `remotePatterns` is derived from `NEXT_PUBLIC_SUPABASE_URL` with pathname `/storage/v1/object/public/article-images/**`.
    *   §5 quotes the plan exactly ("העלאה חתומה מהשרת", a signed upload from the server).

### [14] The pending `lesson_files` row (Catalyst #1). Severity: Major
*   **Sources:** Cat#1 (the pending-row part)
*   **AI Suggestion:** CT
*   **Justification:** Videos need a pending row because Mux processes files asynchronously and reports back by webhook (`lesson-video-pipeline.md`). A lesson file has no processing step: once `uploadToSignedUrl` finishes, the object is final. With [13], the server pins the path and records the row right after upload. The only gap left is "upload succeeded, record failed", which leaves a private object that only the admin can read. That is listed under Future Improvements (orphan cleanup).

### [15] Dropping the admin insert policy (Zoom Out #6). Severity: Nit
*   **Sources:** ZO#6 (the policy clause)
*   **AI Suggestion:** CT
*   **Justification:** `@supabase/storage-js` 2.119.2 documents that `createSignedUploadUrl` needs `insert` on `storage.objects` for the calling session (cited by the S8 reviewer and by Codebase B2). Without that policy the call fails, or it needs the service role, which breaks §3.

### [16] Server action contract and admin check. Severity: Major
*   **Sources:** R8, R9, R10 (Readiness M1, Codebase M6/M7)
*   **AI Suggestion:** PF
*   **Proposed Edit:**
    *   One `AdminFormState = { ok: boolean; message?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> }`.
    *   Form actions are `(id, prev, formData)`, bound with `.bind(null, id)`.
    *   The auth check reuses the existing `isAdmin()` and `{ ok:false, message:"אין הרשאה" }` ("no permission") pattern from the lesson `actions.ts`, moved to `src/lib/auth/admin-action.ts`.
    *   Status actions enforce this transition table: draft→published, published→draft, draft→archived, published→archived, archived→draft. Anything else returns an error.
    *   The state diagram in §4 is redrawn to match (C12).

### [17] Ordering when every row has `sort_order` 0. Severity: Major
*   **Sources:** R11, ZO#9, A8
*   **AI Suggestion:** PF
*   **Proposed Edit:**
    *   Create sets `sort_order = max + 1` within the scope (all courses, or the course's lessons).
    *   The migration renumbers existing rows once, by `created_at`.
    *   Neighbours are non-archived rows.
    *   Move swaps two rows with two updates through the session client and then re-reads. A rare partial swap only affects order and is fixed by the next move.
    *   Display order is `sort_order, created_at`.

### [18] Item 15 breaks the admin home and stub. Severity: Major
*   **Sources:** R12 (verified)
*   **AI Suggestion:** PF
*   **Proposed Edit:** Make `soon` optional in `admin-sections.ts`. Courses gets `hint: "יצירה, עריכה ופרסום של קורסים ושיעורים"` ("create, edit and publish courses and lessons"), and articles gets the same in (d). `admin/page.tsx` renders `s.hint ?? s.soon`. Add `admin/page.tsx` and `admin-stub.tsx` as Modify.

### [19] Unit tests and helper contracts for server logic are missing. Severity: Major
*   **Sources:** R15, ZO#7, A5, Codebase N2
*   **AI Suggestion:** PF
*   **Proposed Edit:**
    *   Item 5 lists responsibilities, not signatures.
    *   `formatPriceAgorot` uses `Intl.NumberFormat('he-IL', {style:'currency', currency:'ILS'})`.
    *   `shekelsToAgorot` accepts digits with an optional `.` or `,` and at most 2 decimals, and rejects anything else.
    *   File checks live in `src/lib/lesson-file-upload.ts` and copy `checkVideoFile` (`{ok, message}`, with an extension fallback for `application/octet-stream`).
    *   New test files: `src/app/(public)/admin/courses/actions.test.ts`, `src/app/(public)/admin/courses/[id]/lessons/[lessonId]/lesson-actions.test.ts`, `src/app/(public)/admin/articles/actions.test.ts`. They cover auth rejection, DB error → Hebrew field error, `updateTag('content')` called, move at the edge is a no-op, third file refused, and a foreign path rejected. `public.test.ts` covers `null` without env.

### [20] The lesson preview link contradicts §6, and G3 overpromises. Severity: Major
*   **Sources:** R16, C15, ZO#8, S6#2, Style M4 (S7)
*   **AI Suggestion:** PF
*   **Proposed Edit:** G3 becomes "Kobi previews a draft course page and a draft article as a guest would see them. A lesson's video and text are visible in its editor. A student-view lesson preview is Sprint 6." Remove the lesson preview link from §5 and item 12.

### [21] Missed reuse of the form components. Severity: Major
*   **Sources:** R17 (Codebase M8)
*   **AI Suggestion:** PF
*   **Proposed Edit:** Items 9, 12 and 21 use `Field`, `FieldError`, `SubmitButton`, `useFocusFirstInvalid` and `FormMessage` from `src/components/auth/form-parts.tsx`. A `multiline` prop is added to `Field` for the textareas.

### [22] Sprint 6 access for buyers of an archived course. Severity: Major
*   **Sources:** ZO#4, Cat#4, B5
*   **AI Suggestion:** PF
*   **Proposed Edit:** §4's note becomes: "Sprint 6 adds additive select policies on `courses` and `lessons` (and on the private tables) for a student with a valid entitlement to the course, for any status except draft. Without them, buyers of an archived course lose their `/learn` rows."

### [23] Option B is misstated. Severity: Major
*   **Sources:** C11
*   **AI Suggestion:** PF
*   **Proposed Edit:** Option B's cons become: "A `security_invoker` view respects RLS but still needs base-table select grants on `authenticated`, which students and admin share, so it falls back to option A's column problem. A definer view bypasses RLS." Option C gets its own reason: functions drift from the tables, and Sprint 6 can't extend them with RLS. Line 207 names both: the `anon` grant, and `authenticated` column grants that can't separate students from admin.

### [24] There is no Risks section. Severity: Major
*   **Sources:** C8, B7
*   **AI Suggestion:** PF (S8 ruling: bullets in NFR, not a new H2)
*   **Proposed Edit:** NFR "Risks" bullets:
    *   a stale public page for up to 15 minutes after archive, if invalidation is per instance ([7]);
    *   a future migration adds a sensitive column to a catalog table (mitigated by the header comment and the `CLAUDE.md` rule, and checked in `/code-review`);
    *   draft article covers sit in a public bucket and can be fetched by anyone with the UUID path (accepted);
    *   storage policy ownership on the hosted project ([5]);
    *   an orphan object after a failed record step (Future Improvements).

### [25] "Decided during drafting" sits under Open Questions. Severity: Major
*   **Sources:** C9
*   **AI Suggestion:** PF
*   **Proposed Edit:** Promote it to the H2 "Decisions Made During Drafting" after Open Questions, matching the sibling design.

### [26] Rejections are not linked, and decision numbers are ambiguous. Severity: Major
*   **Sources:** C10, C23, S6#4, Style N2/N3 (S7)
*   **AI Suggestion:** PF
*   **Proposed Edit:** Use one label throughout: "Rejected (Orel, 2026-12-10)". Write every decision reference as `decisions.md #N`, and link [decisions.md](../decisions.md) once in the Overview.

### [27] The diagrams are broken. Severity: Major
*   **Sources:** C12 (Structural M5/M6)
*   **AI Suggestion:** PF
*   **Proposed Edit:** Redraw the boundary diagram with equal-width boxes and readable cardinality. Redraw the state diagram to match the transition table in [16].

### [28] Student stories are classified three ways. Severity: Major
*   **Sources:** C13
*   **AI Suggestion:** PF
*   **Proposed Edit:** Keep only the Non-Goal: "Student stories: waits for approved stories (decisions.md #7)." Remove the Open Question and the Future Improvement.

### [29] Claims that the document itself contradicts. Severity: Major
*   **Sources:** C16, C17, S6#13, C20, Style M1/M2/M5–M8 (S7)
*   **AI Suggestion:** PF
*   **Proposed Edit:**
    *   G4: "A published lesson is not public while its course is unpublished (RLS)."
    *   G5 and the Non-Goal: "The catalog page shows lesson title and order. The API returns every column of a published `lessons` row, none of which is private."
    *   §4: "Courses, lessons and articles are never deleted."
    *   Markdown: "existing text renders mostly unchanged; lines starting with `#`, `*`, `-`, `>` or `1.` need review."
    *   Rollback: "a rollback migration drops the new tables, columns, policies and buckets. Buckets must be emptied first, and lesson text, file records and articles entered since deploy are lost. Export first."
    *   Remove "unchanged columns" (no longer relevant after [8]).

### [30] "Pointer rule", `/impeccable` and the admin mechanism are undefined. Severity: Major
*   **Sources:** S6#1, S6#5, S6#10, Style N13 (S7)
*   **AI Suggestion:** PF
*   **Proposed Edit:**
    *   One line in §4: "pointer rule: a trigger on `lessons.current_video_id` that only accepts a `ready` video of the same lesson ([lesson-video-pipeline.md](lesson-video-pipeline.md))".
    *   One line in §3: "admin = `profiles.role = 'admin'`, checked by `private.is_admin()` in RLS and `isAdmin()` in actions".
    *   One line in the build order: "`/impeccable` and `/code-review` are the project's UI and review skills (`CLAUDE.md`)".

### [31] The "two students" claim, and checks that can't be measured. Severity: Major
*   **Sources:** R18, R19, S6#14, Style M2/M5/M6 (S9)
*   **AI Suggestion:** PF
*   **Proposed Edit:**
    *   Item 4 adds: "two students: each reads only their own `entitlements` rows, and neither reads private tables".
    *   Accessibility: "WCAG 2.2 AA contrast (4.5:1 for text)". Covers get an alt-text field (`cover_alt`, required when there is a cover).
    *   Link preview: "paste the article URL into WhatsApp; title, summary and cover appear".
    *   Entitlements clause: "run `select count(*) from entitlements where course_id = <test course>` before and after archive; it is unchanged".

### [32] Supabase Pro sits in Open Questions. Severity: Nit
*   **Sources:** C21
*   **AI Suggestion:** PF
*   **Proposed Edit:** Remove it from Open Questions. It is already decisions.md #24 and is referenced from the capacity note ([10]).

---

## Nits

### [33] Author line. Sources: C22, S6#16. **PF:** "Author: Orel (developer), drafted with Claude; Owner: Kobi."
### [34] Item 32 says Create. Sources: ZO#10, all S9 reviewers. **PF:** drop item 32 (the document is the design itself).
### [35] Abbreviated paths and the surface-brief glob. Sources: Readiness N1/N2, Style N7. **PF:** write out the full paths. List the briefs: `admin-courses`, `admin-course-editor`, `admin-lesson-editor`, `admin-articles`, `admin-article-editor`, `courses`, `course`, `articles`, `article`.
### [36] Item 3/8/11 details. Source: Codebase N4. **PF:** `auth: { persistSession: false }`. Item 8 reuses the `UUID` regex from `@/lib/mux`. Item 11: only a back link is new.
### [37] Commands. Source: Codebase N5. **PF:** `pnpm typecheck`, `pnpm lint`. Type generation: `pnpm exec supabase gen types typescript --project-id gunhdrzojtwhygdovhna > src/lib/supabase/database.types.ts`.
### [38] RLS test structure and cleanup order. Source: Readiness N4. **PF:** a new `describe("RLS: catalog and private content")` with its own users. Cleanup order: `lesson_files`, `lesson_bodies`, `videos`, `lessons`, `courses`, `articles`.
### [39] `lessons.course_id` is admin-updatable. Source: Readiness N5. **DC:** keep it. With one coarse tag ([7]), moving a lesson between courses refreshes everything.
### [40] `get_advisors`. Source: Readiness N6. **PF:** "through the read-only Supabase MCP; compare with the output before the migration".
### [41] Line 273 paragraph and informal wording. Source: Style N1–N9 (S9). **PF:** covered by the split in [5]. "after Orel approves the migration". "(tests only)" added to the service-role cleanup.
### [42] Wording calibration. Source: C27, Style N6–N13 (S7). **PF** only where a statement is factually wrong: "reveals nothing" becomes "an opaque id; `videos` stays unreadable"; "harmless" becomes "readable only by admin; uses quota until cleanup". **DC** the rest of the vagueness sweep.
### [43] Hebrew strings without a gloss. Source: S6#15. **PF:** add a short English gloss in parentheses.
### [44] The CUJ section. Source: C25. **DC:** the manual walkthrough in the Verification Plan covers the journeys (S8 ruling).
### [45] Option A as an Alternatives entry, and mixed field sets. Source: C24. **DC:** it would duplicate the Technical Plan (S8 ruling). Field sets are aligned only where an entry is already being edited.
### [46] Cross-reference anchors. Source: C26. **DC.**

---

## Counts

*   PROPOSE FIX: 39 (⚖️ behaviour or scope changes: [1], [3], [8], [9])
*   CONTEST: 2 ([14], [15])
*   ESCALATE: 0
*   DECLINE: 5 ([39], [44], [45], [46], and the vagueness sweep part of [42])
