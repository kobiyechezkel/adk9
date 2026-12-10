# Stage 6: Comprehension Test

*   **Target:** `docs/designs/sprint-4-content.md`. FeatureRange is lines 1–262, DetailedRange is lines 263–396.
*   **Date:** 2026-12-10
*   **Reviewer:** `egm-comprehension`. Fresh context, no document standard, no GoldfishContext. It read only the target.

## Paraphrase of FeatureRange (lines 1-262)

**What this proposes**
Sprint 4 covers everything the site owner (Kobi) needs to publish content himself from his phone, plus the public pages that show it. The lesson video pipeline is already built and is out of scope. There are three parts:
1. Admin screens for courses and lessons: create, edit, reorder with up/down buttons, preview, and move between draft, published and archived. A lesson also gets plain text and up to two private files.
2. A public catalog at `/courses` and `/courses/[courseSlug]` that shows published courses, each with its price, audience, description and published lesson titles.
3. Articles: an admin editor and public pages, with summaries, Open Graph metadata, a share button and a generated sitemap/robots. The "Articles" nav item appears only once an article is published.

Security model: each table is either "catalog" or "private". On catalog tables (`courses`, `lessons`, `articles`), RLS lets `anon` and `authenticated` read published rows. A lesson is public only if its course is also published. Anything paid or sensitive goes in private, admin-only tables: `lesson_bodies`, `lesson_files`, `videos`. The reason is that students and admin share the `authenticated` Postgres role, so column grants cannot separate them.

New database rules:
- A course needs a price to be published.
- Slugs are restricted to Latin letters, digits and hyphens, and are locked after first publish.
- A trigger allows at most two files per lesson.
- Nothing is deleted. Archiving is an update, so purchase and progress history survives.

Files go to Supabase Storage: a private `lesson-files` bucket and a public `article-images` bucket. The browser uploads directly, between two server actions: one validates the file and returns a path, the other records the row.

Public pages read through a new session-less `anon` client. Because their data does not depend on the user, they can be cached with tags, and admin server actions refresh them with `updateTag`. Admin writes use `requireAdmin()` and then the user-session client. The service-role client is never used. Preview is a separate admin route that renders the same public components. `/courses/puppy-training` becomes a dynamic-route slug, and until that course is published, links point to `/courses`.

**How the existing system works, per this document**
- Courses, lessons and videos are in Postgres (Supabase), but RLS lets only admins read them.
- Courses and lessons can only be created through SQL.
- The only admin screen is a lesson page with a video panel.
- A `content_status` enum (draft/published/archived) already exists.
- An existing "pointer rule" on `lessons.current_video_id` ensures a lesson cannot point to a video that is not ready.
- Foreign keys already use `on delete restrict`.
- An `entitlements` table from Sprint 3 models trial, purchase and subscription for a single `student` role.
- Every public course and article page is a "coming soon" stub, including a hard-coded `/courses/puppy-training`.
- `getPublishedContentFlags()` is a stub.

## Paraphrase of DetailedRange (lines 263-396)

The work ships in four PRs, each followed by `/code-review`:

- **(a) Data layer.** One migration with all the schema, RLS, grants, triggers and buckets. Then regenerated DB types, the new `public.ts` client (which returns null when env vars are missing), RLS integration tests against the hosted project, and pure helpers with unit tests in `content.ts` (price formatting and parsing, slug regex, summary, paragraph split, upload checks).
- **(b) Course and lesson admin.** The course list page, course server actions, the course editor and form, course preview, an extended lesson page with a lesson form, separate lesson server actions (update, status, the two-step file upload, remove, 60-second signed URL), a files panel, and removing the "soon" labels.
- **(c) Public catalog.** `/courses`, the dynamic course page with a shared `CourseView`, deleting the hard-coded puppy page, and puppy links that switch based on whether the course is published.
- **(d) Articles.** Admin list, actions and editor/preview; public list and article page with a shared `ArticleView`; the share button with tests; a `next.config` image pattern; sitemap and robots.

Then e2e specs for catalog and articles, surface briefs, and updates to DESIGN.md, CLAUDE.md and the plan/decision docs. Verification is: build, `tsc`, `eslint`, unit tests, RLS integration tests as guest, two students and admin, e2e at 360px, 390px and desktop, Supabase security advisors, a manual phone walkthrough on the Netlify preview, and keyboard/accessibility checks.

## Findings

1.  **Major: "pointer rule" is used but never defined** (G4, §4, §8, Open Questions). The reader guesses it is a constraint on `lessons.current_video_id` that allows only a ready video, but cannot tell its form, what "ready" means, or how it relates to "latest upload still processing". Line 135 hints that the pointer can stay on an older ready video while a newer one is pending, but does not explain it. Fix: one sentence defining it, or a link to the section in `lesson-video-pipeline.md`.
2.  **Major: G3 contradicts §6** (lesson preview). G3 promises a draft lesson preview "the way a guest or student would" see it, but §6 defers that to Sprint 6. Only course and article previews exist. Fix: narrow G3 or state the limitation.
3.  **Major: G6 holds only conditionally, and the puppy check has no cache tag** (G6, §7, item 19). The route returns 404 until a `puppy-training` course is published, which may not happen in Sprint 4. Item 19's "cached check in the nav flags function" has no tag, so publishing the course may not flip the links. Fix: state the tag and reword G6.
4.  **Major: decision numbers (#4, #5, #7, #23, #24) have no source.** A new reader cannot look them up. Fix: say "`docs/decisions.md` #23", with a link.
5.  **Major: `/impeccable`, "surface brief" and `/code-review` are undefined** (line 139, line 265, item 28). They are required steps for every screen and PR. Fix: one line each, or a link.
6.  **Major: e2e "seeded published data" has no mechanism** (item 26). Published test data in the hosted project would show on the real catalog, which conflicts with "placeholders stay drafts" and "must not publish it as real". Fix: say where e2e data comes from and how the conflict is avoided.
7.  **Nit: wrong cross-reference** in item 19 ("item 25" is sitemap/robots).
8.  **Nit: the slug-lock rationale doesn't cover lessons.** Lessons have no public URL and are not in the sitemap. State the forward reason (Sprint 6 `/learn` URLs) or exclude lessons.
9.  **Nit: existing columns and grants are assumed but not listed.** It is not stated whether `first_published_at` is kept out of the admin update grant (for articles, `published_at` is excluded explicitly).
10. **Nit: how "admin" is determined is not described.** Add one sentence on the existing mechanism.
11. **Nit: the cover-image path format and upload flow are implied, not stated.**
12. **Nit: the sitemap is missing details.** No `lastModified` for courses, and no statement on how the sitemap is cached and refreshed.
13. **Nit: rollback is incomplete.** It omits the new `courses` columns and checks, the triggers, `first_published_at`, and the buckets and their objects.
14. **Nit: "two students" vs "guest and student".** Item 4 tests one student. Say why two are needed (isolation) and what the second adds before entitlement policies exist.
15. **Nit: untranslated Hebrew strings** (sprint title, preview banner, "link copied", "publish"). Add a short gloss.
16. **Nit: the author line and item 32.** "kobi yechezkel (git user; Orel is the developer)" mixes up author and owner. Item 32 creates a document that already exists.

No section was impossible to paraphrase, so there are no Blockers. The reviewer found the architecture coherent and the catalog/private boundary clearly explained.

**Reviewer limit:** it read only the persona and the target, so it could not verify any claim about the existing system.

## Cross-check against Stage 5

*   Findings 2 (G3 vs §6) and 16 (item 32) repeat Zoom Out #8 and #10.
*   Finding 3 adds a point that was not in Stage 5: the puppy check has no cache tag. It overlaps Catalyst #2 (fine-grained tags) and Zoom Out #3 (drop the puppy special case).
*   Finding 8 strengthens Zoom Out #2 (slug lock on lessons has no reason).
*   Finding 6 (e2e seed data on the hosted project) is new. It is a real risk because the hosted project is the only environment (`CLAUDE.md`: no Docker, no local Supabase).

## Failed Reviewers

None.
