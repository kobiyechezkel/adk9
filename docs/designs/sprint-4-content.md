# Sprint 4 Content: Course and Lesson Admin, Public Catalog, Articles

*   **Author:** Orel (developer), drafted with Claude
*   **Owner:** Kobi (site owner)
*   **Status:** Proposed (reviewed with EGM, 2026-12-10; fixes applied)
*   **Date:** 2026-12-10

--------------------------------------------------------------------------------

## Overview

Sprint 4 of `CLAUDE-IMPLEMENTATION-PLAN.md` ("ניהול תוכן ופרסום הקטלוג", content management and catalog publishing) asks for the tools Kobi uses to put content on the site, and the public pages that show it. The lesson video pipeline is already built and merged (PRs #3 and #4, design [lesson-video-pipeline.md](lesson-video-pipeline.md)). Open decisions and materials are numbered in [decisions.md](../decisions.md) and cited here as `decisions.md #N`. This design covers the rest of the sprint in one document:

1.  **Course and lesson admin.** `/admin/courses` (list), `/admin/courses/[id]` (course editor) and the lesson editor at `/admin/courses/[id]/lessons/[lessonId]`, which today holds only the video panel. Create, save as draft, preview, reorder, publish and archive, without losing purchase or progress history. A lesson has a video (built), text, and up to two private files (PDF, slides).
2.  **Public catalog.** `/courses` and `/courses/[courseSlug]` show each published course with its audience, price and the list of its published lessons.
3.  **Articles.** An editor at `/admin/articles` and public pages at `/articles` and `/articles/[slug]`, with title, image, content and a link to the training-assessment form. Each article gets a summary and a share link. Public content goes into a sitemap.

The sprint ends when Kobi publishes a lesson and an article from his phone, and a guest sees both in the catalog and the articles section, while drafts and the lesson's private materials are not readable by guests or students through the app or the API. How this is shown without publishing unapproved content is in [Acceptance path](#acceptance-path).

## The Problem

Today the database holds courses, lessons and videos, but only an admin can read them, and the only screen is a lesson page with a video panel. Courses and lessons can only be created by SQL. There is no place for a price, an audience, a description, lesson text, lesson files or articles. Every public course and article page is a "coming soon" stub, including the hard-coded `/courses/puppy-training`.

So Kobi cannot publish anything himself, and a visitor cannot see what a course contains or what it costs. That blocks the next sprints: the free trial (Sprint 6) needs published lessons to pick from, and checkout (Sprint 7) needs a published course with a server-side price.

The constraints that make this harder than a plain CRUD screen:

*   **Kobi works from his phone and is not technical** (PRODUCT.md). Every admin action must work at 360px with one thumb, and a mistake (publishing too early, archiving the wrong lesson, a typo in a slug) must be visible and reversible.
*   **Visibility is a security boundary.** Guests and students must see published courses and lessons, but never drafts, archived items, video playback ids or private files. Today RLS gives them no access at all, so opening read access is the riskiest change in this design.
*   **History must survive.** Archiving a course or lesson must keep the purchases, entitlements and progress that point at it (plan rule; the existing foreign keys already use `on delete restrict`).
*   **Real content needs Kobi's approval**, and most of it is missing: prices (decisions.md #4), a sample lesson (#5), student stories (#7). The design has to work with placeholder content and must not publish it as real.
*   **There is one database.** The hosted Supabase project serves production (`adk9.netlify.app`) and every preview; there is no local or staging database (`CLAUDE.md`). Anything published for a test is visible to real guests.

## Goals

*   **G1. Kobi manages courses from his phone.** He can create a course, edit its title, slug, description, audience and price, reorder courses, and move a course between draft, published and archived.
*   **G2. Kobi manages lessons from his phone.** Inside a course he can create a lesson, edit its title, slug and text, reorder lessons, attach up to two private files, and move the lesson between draft, published and archived. The existing video panel stays on the same page.
*   **G3. Kobi previews before publishing.** He can see a draft course page and a draft article the way a guest would, before anyone else can. A lesson's video and text are visible in its editor. A student-view lesson preview is Sprint 6.
*   **G4. Publishing rules are enforced by the database, not only the UI.** A lesson's current video is always a ready one (the existing pointer rule, [§4](#4-publishing-and-archiving)). A published lesson is not public while its course is unpublished (RLS). Courses, lessons and articles are never deleted.
*   **G5. Guests see only published content.** `/courses` and `/courses/[courseSlug]` list published courses, their price and audience, and their published lessons. The catalog page shows lesson title and order; the API returns every column of a published `lessons` row, none of which is private. Drafts, archived items, lesson text, playback ids and file paths are not readable by guests or students, even by calling the Supabase API directly.
*   **G6. `/courses/puppy-training` serves the puppy course once Kobi publishes a course with that slug.** Until then it is a 404, and no link on the site points at it.
*   **G7. Kobi writes and publishes articles.** Title, slug, cover image with alt text, content, a call-to-action link to `/training-assessment`, draft/published/archived. Guests can read published articles at `/articles/[slug]` and see the list at `/articles`.
*   **G8. Articles are shareable and listed for search engines.** Each article has a summary (written by Kobi or taken from the start of the text), Open Graph metadata for link previews, a share action, and an entry in a generated `sitemap.xml` with the other public pages.
*   **G9. The "Articles" nav item appears only once at least one article is published** (plan rule, PRODUCT.md).
*   **G10. Acceptance as the plan defines it:** 360px, 390px and desktop; keyboard navigation; RTL; tested as a guest, as two students and as admin.

## Non-Goals

*   **Student lesson playback and the lesson page for students** (`/learn/...`). That is Sprint 6, which adds the entitlement check before signing a video or file URL. In this design the catalog shows lesson titles and order only.
*   **Signed URLs for lesson files for students.** Kobi can upload and open his own files here; serving them to entitled students is Sprint 6.
*   **Prices as checkout input.** This design stores the price (agorot, ILS) and shows it. Creating orders from it is Sprint 7.
*   **Quizzes and the four-course content load.** Sprint 8.
*   **Student stories.** The plan's line "use the same approved stories on the home page and the stories page" waits for approved stories (decisions.md #7).
*   **Formatted text.** Lesson text and article content are plain text (decided); no Markdown or visual editor in Sprint 4.
*   **Article comments, tags, categories, search, or scheduled publishing.**
*   **Publishing real content.** Placeholder courses and articles stay drafts until Kobi approves them.

## Open Questions

*   **What does a guest see for a lesson?** Title only, or also duration and a short description? Duration comes from the video row, which guests can't read. Owner: Kobi, before checkpoint (c). Default if unanswered: title only.

## Decisions Made During Drafting

All by Orel on 2026-12-10 unless noted.

*   **One design document** for course/lesson admin, catalog and articles.
*   **Guests see the catalog, content stays locked.** A guest (not logged in) sees course name, description, audience, price and lesson titles. Video, text and files open only with an entitlement (Sprint 6). There is one `student` role; trial, purchase and subscription are entitlements, not user types (Sprint 3 model).
*   **Public read through RLS on the tables, private content in separate tables** ([§1](#1-the-visibility-boundary)).
*   **Plain text** for lesson text and article content.
*   **Supabase Storage** for lesson files (private bucket) and article covers (public bucket) (decisions.md #23). Supabase Pro is a separate decision for Kobi (decisions.md #24).
*   **A lesson can be published without a video** (Orel, 2026-12-01, [lesson-video-pipeline.md](lesson-video-pipeline.md)). The editor warns when a lesson with no video is published.
*   **Review outcome (EGM, 2026-12-10):** no database slug lock (the editor warns instead); the two-file cap is an app rule, not a trigger; server-signed upload URLs; one cache tag for all public content; no special case for the puppy URL; no e2e data seeding on the shared database.

--------------------------------------------------------------------------------

## Technical Plan (Architecture)

### 1. The visibility boundary

Every table is either **catalog** (anyone may read published rows) or **private** (admin only now; Sprint 6 adds entitlement policies). No table mixes the two, because Postgres column grants apply to a role, and students and admin share the `authenticated` role.

Admin means `profiles.role = 'admin'` (Sprint 3), checked by `private.is_admin()` in RLS and by `isAdmin()` in server actions.

```text
 CATALOG: anon + authenticated read published rows; admin reads and writes all

 ┌────────────────┐ 1     n ┌────────────────┐      ┌────────────────┐
 │ courses        │────────▶│ lessons        │      │ articles       │
 │ + description  │         │ (no text)      │      │ + body         │
 │ + audience     │         │                │      │ + summary      │
 │ + price_agorot │         │                │      │ + cover_path   │
 └────────────────┘         └───────┬────────┘      └────────────────┘
                                    │ 1
 ───────────────────────────────────┼──────────────────────────────────
 PRIVATE: admin only; Sprint 6 adds "has entitlement" policies
                                    │
            ┌───────────────────────┼───────────────────────┐
            ▼ 1:1                   ▼ 1:n                   ▼ 1:n
   ┌────────────────┐      ┌────────────────┐      ┌────────────────┐
   │ lesson_bodies  │      │ lesson_files   │      │ videos         │
   │ body           │      │ storage_path   │      │ playback_id    │
   └────────────────┘      └───────┬────────┘      └────────────────┘
                                   ▼
                     bucket `lesson-files` (private)

 bucket `article-images` (public read, admin write) ◀── articles.cover_path
```

An article body is public once the article is published; a lesson body never is.

**Rule for later changes:** a new column on `courses`, `lessons` or `articles` is public once its row is published. Anything a guest must not see goes into a private table. This rule goes into a comment at the top of the migration and into `CLAUDE.md`.

### 2. Data model changes (one migration)

*   `courses`: add `description text not null default ''`, `audience text not null default ''`, `price_agorot integer` (null while unknown, `check (price_agorot >= 0)`), and constraint `courses_published_needs_price check (status <> 'published' or price_agorot is not null)`. Price is in agorot, the unit Sprint 7 charges in; ILS is the only currency, so no currency column.
*   `lessons`: no new columns. `current_video_id` stays; it is an opaque id, and `videos` stays unreadable to guests and students.
*   `lesson_bodies`: `lesson_id uuid primary key references lessons on delete restrict`, `body text not null default ''`, `updated_at`. One row per lesson, created on first save.
*   `lesson_files`: `id uuid pk default gen_random_uuid()`, `lesson_id uuid references lessons on delete restrict`, `storage_path text not null unique`, `file_name text not null` (shown to the student), `mime_type text not null`, `size_bytes bigint not null`, `sort_order int not null default 0`, `created_at`. Removing a file deletes the row, then the storage object (changed 2026-12-13, so a failure in between leaves an unlisted object rather than a listed file with no bytes); files are lesson material, not purchase history.
*   `articles`: `id uuid pk default gen_random_uuid()`, `slug text unique not null`, `title text not null`, `summary text not null default ''`, `body text not null default ''`, `cover_path text` (path in `article-images`), `cover_alt text not null default ''` (required by the editor when there is a cover), `status content_status not null default 'draft'`, `published_at timestamptz` (set by trigger the first time status becomes published; used for sort order and the sitemap, so articles need no `sort_order`), `created_at`, `updated_at`.
*   **Slugs:** lowercase Latin, digits and hyphens, constraint `<table>_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')` on all three tables, because Hebrew in URLs becomes long percent-encoded strings when shared. The "new course / lesson / article" form asks for title and slug together; the slug field shows the rule and an example (`puppy-training`). The editor does not generate a slug. **Changed 2026-12-13 for lessons (decisions.md #25):** a new lesson gets `lesson-<n>` automatically and the form asks only for a title; the slug stays editable in the lesson editor under "הגדרות מתקדמות".
*   **Changing a published slug is allowed.** The editor warns before saving: "קישורים ששותפו יפסיקו לעבוד" ("shared links will stop working"). There is no database lock, so a typo can be fixed without SQL.

### 3. RLS and grants

*   `courses`: add `courses_select_published` for `anon, authenticated` using `status = 'published'`. Grant `select` to `anon`. Admin policies stay. The admin column grant for update adds `description, audience, price_agorot`.
*   `lessons`: add `lessons_select_published` for `anon, authenticated` using `status = 'published' and exists (select 1 from courses c where c.id = course_id and c.status = 'published')`. A published lesson inside a draft or archived course is not public, so G4 holds without a trigger. Grant `select` to `anon`.
*   `lesson_bodies`: admin select, insert and update `(lesson_id, body)`. `lesson_files`: admin select, insert and delete. No grants to `anon`.
*   `videos`: unchanged (admin only).
*   `articles`: `articles_select_published` for `anon, authenticated` using `status = 'published'`; admin select, insert and update policies; admin column grant for update is `(slug, title, summary, body, cover_path, cover_alt, status)`. `published_at`, `created_at` and `updated_at` are never in an update grant.
*   `service_role`: `select, insert, update, delete` on `lesson_bodies`, `lesson_files`, `articles`, for integration-test cleanup only (the same reason as on the existing tables).
*   **Storage:** bucket `lesson-files` (private; `allowed_mime_types` PDF, PPTX, PPT; `file_size_limit` 20 MB) and bucket `article-images` (public read; JPEG, PNG, WebP; 5 MB). On `storage.objects`, admin policies for `insert`, `select` and `delete` on each bucket: `createSignedUploadUrl` needs `insert`, `info()` needs `select`, `remove()` needs `select` and `delete`. Buckets and policies are created in the migration. The first step of checkpoint (a) confirms with `db push` that a migration may create `storage.objects` policies on the hosted project; if it may not, the bucket policies are applied as SQL in the dashboard and recorded in `docs/admin-setup.md`.
*   All admin writes go through server actions that check `isAdmin()` and then use the **user-session** Supabase client, so RLS applies a second time. The service-role client is not used by the app anywhere in this design.

### 4. Publishing and archiving

**Pointer rule** (existing, [lesson-video-pipeline.md](lesson-video-pipeline.md)): a trigger on `lessons.current_video_id` accepts only a `ready` video of the same lesson. While a newer upload is processing, the pointer stays on the older ready video.

```text
                 publish
       ┌──────────────────────────┐
       │                          ▼
   ┌───────┐    unpublish    ┌───────────┐
   │ draft │◀────────────────│ published │
   └───────┘                 └───────────┘
     │   ▲                         │
     │   │ restore                 │ archive
     │   │                         ▼
     │   │                   ┌──────────┐
     │   └───────────────────│ archived │
     │        archive        └──────────┘
     └──────────────────────────────▲
```

| From | To | Action | Server check |
|---|---|---|---|
| draft | published | publish | course: price set (DB constraint) |
| published | draft | unpublish | none |
| draft | archived | archive | none |
| published | archived | archive | none |
| archived | draft | restore | none |

Any other transition is rejected by the status action. The same table applies to courses, lessons and articles (`content_status`, already exists).

*   **Database rules:** a course needs a price to be published (constraint). A lesson's video, if any, is ready (pointer rule). A lesson is public only if its course is (RLS). Courses, lessons and articles are never deleted (no delete grant).
*   **Archiving keeps history.** Foreign keys from `entitlements`, `videos`, `lesson_files` and (Sprint 6) progress use `on delete restrict`, and archive is an update, so purchases and progress keep pointing at the row. Archive removes the item from the catalog.
*   **Note for Sprint 6:** Sprint 6 adds additive select policies on `courses` and `lessons` (and on the private tables) for a student with a valid entitlement to the course, for any status except draft. Without them, buyers of an archived course lose their `/learn` rows.
*   **App rules (UI, not security):** publish is disabled with a reason when a course has no price, or when a lesson's latest upload is still processing (so Kobi doesn't publish the old video by mistake). Publishing a lesson with no video shows a warning, and Kobi can continue. Archive asks for confirmation in an inline panel (not a browser `confirm()` dialog).

### 5. Admin screens

All under the existing admin layout, built with `/impeccable` (the project's UI design skill, `CLAUDE.md`) from `PRODUCT.md`, `DESIGN.md` and a surface brief per screen. Mobile first, 360px.

*   **`/admin/courses`**: list of courses with status badge, lesson count and price. "New course" asks for title and slug, creates a draft and opens its editor. Reorder with "up / down" buttons (operable by keyboard, announced by screen readers, usable with one thumb; no drag and drop). Archived courses are in a collapsed section at the end.
*   **`/admin/courses/[id]`**: form for title, slug, description, audience, price (entered in shekels, stored in agorot), status actions, and a "preview" link. Below it, the lesson list with the same up/down ordering, status badges, a "has video / processing / no video" marker, and "New lesson" (title and slug).
*   **`/admin/courses/[id]/lessons/[lessonId]`**: the existing page grows: lesson title, slug, text (a plain `<textarea>`), files (up to two, upload, open, remove), status actions, then the existing video panel unchanged.
*   **`/admin/articles`** and **`/admin/articles/[id]`**: list with status, then an editor for title, slug, summary (optional, with a counter), cover image and its alt text, body (`<textarea>`), status actions, preview link.
*   Each form saves with one "save" button through a server action, shows field errors from server validation in Hebrew, and keeps the user's input on error. It reuses the auth forms' parts in `src/components/auth/form-parts.tsx` (`Field`, `FieldError`, `SubmitButton`, `useFocusFirstInvalid`, `FormMessage`), with a `multiline` prop added to `Field` for textareas.
*   **Ordering.** Create sets `sort_order` to one more than the largest in its scope (all courses, or the course's lessons). Neighbours are non-archived rows. Display order is `sort_order, created_at`. "Up / down" swaps the two rows' `sort_order` with two updates and re-reads the list; a rare partial swap only affects order and the next move fixes it.

**Uploads.** The plan asks for "העלאה חתומה מהשרת" (a signed upload from the server), so the server picks the path and signs it, and the bytes go from the browser to Supabase Storage, not through our server:

1.  `prepareLessonFile` checks type, size and the two-file cap, builds the path `lessons/<lessonId>/<uuid>.<ext>`, and returns a `createSignedUploadUrl` token for that path.
2.  The browser calls `uploadToSignedUrl` and shows "מעלה…" ("uploading…"). supabase-js reports no upload progress, so no percentage is shown.
3.  `recordLessonFile` rejects a path that doesn't start with `lessons/<lessonId>/`, reads the real size and type with `info()`, and inserts the row.

A cover uses the same three steps with the path `articles/<articleId>/<uuid>.<ext>`; `updateArticle` saves `cover_path` and removes the previous object. If step 3 fails after a successful upload, a private object without a row is left: readable only by admin, using quota until cleanup (Future Improvements).

### 6. Preview

Kobi's preview is a separate admin route that renders the **same public components** with data read through his admin session, so drafts show: `/admin/courses/[id]/preview` and `/admin/articles/[id]/preview`, with a fixed "תצוגה מקדימה, לא פורסם" ("preview, not published") banner. The public routes never show drafts, even to an admin, because they read through a session-less client ([§7](#7-public-pages-and-caching)). A student-view lesson preview is Sprint 6, when the student lesson page exists.

### 7. Public pages and caching

*   **Reading.** Public pages use a new session-less server client (`createSupabasePublicClient()` in `src/lib/supabase/public.ts`, publishable key, no cookies). It reads as `anon`, so RLS returns published rows only. This lets the reads sit inside `"use cache"`: they depend on no user, which matches the rule in `CLAUDE.md` (no entitlement-dependent data in the cache).
*   **One cache tag.** Every public read (catalog, course page, articles, nav flag, sitemap, home-page courses) is a `"use cache"` function with `cacheTag('content')` and the default life (15 minutes server-side in Next 16). Every admin server action that changes a course, lesson or article calls `updateTag('content')`, so Kobi sees his change at once on the public page. At 4 courses and up to 60 lessons, refreshing everything on each write costs a few reads.
*   **Dynamic routes under Cache Components.** `/courses/[courseSlug]` and `/articles/[slug]` have no `generateStaticParams` (an empty list fails the build when nothing is published). The page reads `params` inside a `Suspense` boundary, as the lesson admin page does, calls the cached read with the slug, and calls `notFound()` before rendering any content inside that boundary. The status stays 200 (the prerendered shell starts the response); the not-found screen and `noindex` show instead (decisions.md #26).
*   **Canonical URL.** Metadata and the sitemap use `metadataBase` from `NEXT_PUBLIC_SITE_URL` in the root layout, not `siteUrl()`, which reads request headers and cannot run in cached code. When the variable is unset (today), canonical and `og:url` are left out (a relative URL without `metadataBase` is an error), and the sitemap and robots take the request host through `siteUrl()`, which makes those two handlers request-time while their content read stays cached (changed 2026-12-13, checkpoints c and d). Setting `NEXT_PUBLIC_SITE_URL` on Netlify is a Sprint 10 launch step.
*   **`/courses`**: published courses in display order, with title, audience, price (formatted with `Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS' })`) and lesson count. Empty state when nothing is published.
*   **Home page courses section**: reads the same cached published-courses query (resolves the `TODO(S4)` in `src/content/home.ts`). The static `homeCourses` card is removed.
*   **`/courses/[courseSlug]`**: course title, description, audience, price, and the ordered list of published lesson titles. No lesson links yet (the student lesson page is Sprint 6); trial and purchase buttons are placeholders until Sprints 6–7. `generateMetadata` gives title and description for link previews.
*   **`/courses/puppy-training`**: the hard-coded page is deleted. The dynamic route serves it once a course with that slug is published. The nav link "קורס גורים" ("puppy course") is removed; "כל הקורסים" ("all courses") remains.
*   **`/articles`**: published articles by `published_at` desc, with cover, title and summary. **`/articles/[slug]`**: cover, title, date, body (paragraphs split on blank lines, line breaks kept, rendered as React text so nothing is interpreted as HTML), a share button, and a call-to-action block: a lead line over the two equal tear-off tabs, `/training-assessment` and `/courses` (DESIGN.md equal-pair rule; the article is one taped sheet on the wall, Orel 2026-12-13).
*   **Summary.** `articles.summary` if Kobi wrote one, otherwise the first 160 characters of the body cut at a word boundary. Used in the list, `<meta name="description">` and Open Graph.
*   **Share.** A small client component: `navigator.share()` where available, otherwise copy the URL to the clipboard with a visible "הקישור הועתק" ("link copied") message.
*   **Open Graph.** `generateMetadata` on course and article pages: title, summary, canonical URL, and the article cover as `og:image`.
*   **Sitemap.** `src/app/sitemap.ts` lists the static public routes (`/`, `/about`, `/courses`, `/articles` when one is published, `/free`, `/contact`, `/training-assessment`, `/privacy`, `/terms`, `/plans`) plus published courses (`/courses/<slug>`, `lastModified` = `updated_at`) and articles (`/articles/<slug>`, `lastModified` = `updated_at`). `src/app/robots.ts` points to it and disallows `/admin`, `/learn`, `/account`, `/checkout`.
*   **Nav flag.** A new server-only module, `src/lib/content-flags.ts`, runs the cached count of published articles; `site-header.tsx` imports it. `src/config/site.ts` stays a pure module (it is imported by client components and unit tests), and its stub `getPublishedContentFlags()` moves to the new module. Stories stay `false`.

### 8. Request flow examples

```text
Guest opens /courses/puppy-training
  page: params inside Suspense ─▶ cached read (tag 'content')
    └─ public client (anon) ─▶ courses where slug=… ─ RLS: status=published ─▶ row or notFound()
                             ─▶ lessons where course_id=… ─ RLS: published + course published ─▶ titles
  (lesson_bodies / lesson_files / videos: anon has no grant → never readable)

Kobi taps "פרסם" ("publish") on a lesson
  server action ─ isAdmin() ─▶ session client: update lessons set status='published'
     ├─ RLS admin policy passes; pointer rule already guarantees no unready video
     └─ updateTag('content') ─▶ next public request re-reads
```

## Alternatives Considered

### Public read: views over admin-only tables (option B)

*   **Mechanism**: `public_courses` and `public_lessons` views filter `status = 'published'` and pick columns; the base tables stay admin-only.
*   **Pros**: A new column is hidden unless someone adds it to the view.
*   **Cons**: A `security_invoker` view respects RLS but still needs base-table select grants on `authenticated`, which students and admin share, so it falls back to option A's column problem. A definer view bypasses RLS, so no RLS backs the view's filter, and the Supabase advisor flags it.
*   **Reason for Rejection**: Rejected (Orel, 2026-12-10): option A keeps the boundary in RLS, the pattern the project already uses for `entitlements`, and lets Sprint 6 add one entitlement policy per table.

### Public read: security-definer RPC functions (option C)

*   **Mechanism**: `get_catalog()` and `get_course(slug)` return only public fields; `anon` may execute them.
*   **Pros**: A narrow, explicit public interface.
*   **Cons**: More SQL, hand-written return types, and every new catalog field needs a function change. The functions can drift from the tables and no check detects it. Sprint 6 entitlement access could not be added as an RLS policy; it would need more functions.
*   **Reason for Rejection**: Rejected (Orel, 2026-12-10): drift risk and no RLS path for Sprint 6.

### Public read: service-role client in public pages

*   **Mechanism**: Public pages read through `createSupabaseAdminClient()` and filter published rows in code.
*   **Cons**: Bypasses RLS; one missing filter exposes drafts. `CLAUDE.md` limits the service role to webhooks, admin assignment and delivery jobs.
*   **Reason for Rejection**: Rejected (drafting): breaks a project rule and removes the database as a second check.

### Lesson text as a column on `lessons`

*   **Pros**: One table, one query in the editor.
*   **Cons**: `lessons` becomes readable for published rows. A guest would read the text through the new `anon` select grant, and a student through `authenticated`, which already has select on every column because admin needs it; column grants can't separate students from admin.
*   **Reason for Rejection**: Rejected (drafting): it breaks G5. The text lives in `lesson_bodies`.

### Text format: Markdown with a toolbar, or a WYSIWYG editor

*   **Pros**: Headings, lists and links; breed articles (Sprint 5) would read better.
*   **Cons**: Markdown adds a renderer dependency and shows symbols while editing. A WYSIWYG editor is the heaviest dependency, and such editors have reported cursor and typing problems with Hebrew and mixed RTL text on phone keyboards, where Kobi works.
*   **Reason for Rejection**: Rejected (Orel, 2026-12-10): plain text. A later move to Markdown keeps most text unchanged; lines that start with `#`, `*`, `-`, `>` or `1.` need review.

### File storage: Cloudflare R2, Cloudinary, MongoDB

*   **R2**: no download fees and higher size limits, but a new account and SDK, and access checks only in app code.
*   **Cloudinary**: image resizing and a CDN, partly covered already by `next/image`; a second account, and its free-plan limit for non-image files was not checked.
*   **MongoDB**: a database, not file storage; adds a second database cut off from RLS and `entitlements`.
*   **Reason for Rejection**: Rejected (Orel, 2026-12-10, decisions.md #23): Supabase Storage for everything, one service, access through the same RLS model.

### Two student user types (free and paying)

*   **Mechanism**: A `free` and a `paid` student role.
*   **Cons**: One student can hold trial picks in one course and a purchase of another at the same time; a role can't express that. The plan requires "role ≠ entitlement".
*   **Reason for Rejection**: Rejected (drafting): the Sprint 3 `entitlements` table (trial, purchase, subscription) already models this.

### Drafts visible on public routes when the viewer is an admin

*   **Mechanism**: `/courses/[slug]` shows drafts if the session is an admin.
*   **Cons**: Public pages would depend on the session, so they could not be cached, and a cache mistake could show a draft to a guest.
*   **Reason for Rejection**: Rejected (drafting): preview is a separate admin route that renders the same components.

### Drag-and-drop ordering

*   **Cons**: Hard with one thumb at 360px, hard to make keyboard and screen-reader accessible, and needs a library.
*   **Reason for Rejection**: Rejected (drafting): "up / down" buttons.

### Slug lock in the database (and redirects for old slugs)

*   **Mechanism**: A trigger rejects slug changes after first publish; optionally a `slug_redirects` table.
*   **Cons**: A typo in a published slug could only be fixed with SQL, against the "visible and reversible" constraint. It needs a column, a trigger and an error mapping; redirects add a table.
*   **Reason for Rejection**: Rejected (EGM review, 2026-12-10): the editor warns before a published slug changes. Redirects are a Future Improvement.

### A database trigger for the two-file cap

*   **Cons**: The plan's "up to two files per lesson in the initial load" describes the size of the first content load, not a product rule. A count in a trigger needs a lock to be correct, and raising the cap would need a migration.
*   **Reason for Rejection**: Rejected (EGM review, 2026-12-10): one check in `prepareLessonFile`; Kobi can ask to raise it.

### A pending row per lesson file

*   **Mechanism**: Insert a `pending` `lesson_files` row before upload, as videos do.
*   **Cons**: Videos need it because Mux processes asynchronously and reports by webhook. A lesson file is final when the upload ends, so a status column would add a state with no use.
*   **Reason for Rejection**: Rejected (EGM review, 2026-12-10): the server pins the path and records the row right after upload.

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Security & privacy.** The visibility boundary ([§1](#1-the-visibility-boundary)) is the main risk. It is tested against the hosted project as guest, two students and admin ([Verification Plan](#verification-plan)). The app uses no service role. Uploads are validated on the server (type, size, count, path) and again by bucket limits. Plain text is rendered as React text, never as HTML.
*   **Performance.** Public reads are cached and refreshed on admin writes. A guest request reads the database only after a cache miss: after `updateTag`, after the 15-minute default life, or on a new server instance. No pagination at 4 courses and up to 60 lessons.
*   **Capacity and cost.** `lesson-files` allows 20 MB per file: 2 files × 20 MB × 60 lessons is up to 2.4 GB, above the Free plan's 1 GB (third-party figures, decisions.md #23). The full content load therefore depends on Supabase Pro (decisions.md #24). Download traffic starts in Sprint 6 and is checked there.
*   **Risks.**
    *   *Stale public page after archive or unpublish.* Next 16 revalidation is local to each server instance by default; if Netlify does not share it, another instance can serve the old page for up to 15 minutes. Checked on the Netlify preview: archive the test course, reload as a guest from another device.
    *   *A future migration adds a sensitive column to a catalog table.* Mitigated by the header comment, the `CLAUDE.md` rule and `/code-review`.
    *   *Draft article covers sit in a public bucket.* Anyone with the random path can fetch one before publication. Accepted.
    *   *Storage policies may not be creatable by a migration on the hosted project.* Checked first in checkpoint (a), with a dashboard fallback.
    *   *An orphan object after a failed record step.* Future Improvements.
*   **Rollout & rollback.** One forward migration. A rollback migration drops the new tables, columns, policies and buckets; buckets must be emptied first, and lesson text, file records and articles entered since deploy are lost, so export them first. Nothing real is published until Kobi approves it.

### Acceptance path

Sprint 4 sign-off uses one test course (slug `test-catalog`, title starting with "בדיקה –" ("test –"), price 1 ₪) with one lesson, and one test article. They are published **only with Orel's approval**, checked by Orel and Kobi on the Netlify preview and on the phone, then archived the same day. Real content waits for Kobi's approval and the prices (decisions.md #4). Automated tests never publish rows that the running site could cache: published-row visibility is checked by the RLS integration test, which creates and removes its rows through the service role.

### Future Improvements

*   **Markdown** for articles if Kobi needs headings (breed articles, Sprint 5).
*   **Orphan cleanup** for storage objects whose row was never recorded.
*   **Redirects for changed slugs** (`slug_redirects`), if shared links start breaking.
*   **Lesson duration in the catalog**, if Kobi wants it: a public `duration_s` copy on `lessons`, set by `apply_video_status`.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

Build order, one PR per checkpoint, `/code-review` (the project's review skill, `CLAUDE.md`) after each:

*   **(a)** migration, types, public client, shared helpers, integration tests.
*   **(b)** course and lesson admin, files, `CourseView` and course preview.
*   **(c)** public catalog, home-page courses, nav and puppy-link cleanup, catalog e2e.
*   **(d)** articles admin and pages, share button, sitemap, robots, articles nav flag, articles e2e, docs.

Every screen in (b)–(d) is built with `/impeccable`, after reading `PRODUCT.md`, `DESIGN.md` and the screen's surface brief. Every checkpoint ends with `pnpm typecheck`, `pnpm lint` and `pnpm test` green.

### Target Files to Create/Modify

#### Checkpoint (a): database and data access

1.  **`supabase/migrations/<ts>_catalog_articles_files.sql`** (Create, via `pnpm exec supabase migration new catalog_articles_files`)
    *   **Scope**: SQL migration. [§2](#2-data-model-changes-one-migration)–[§3](#3-rls-and-grants) are the authoritative list; this item gives the order.
    *   **Changes**:
        *   *Header comment*: the catalog-vs-private rule.
        *   *Pre-check*: a `do` block that raises if any course is published or any existing slug fails the format (verified 2026-12-10: one draft course `test-video-checks`, lessons `test-upload` and `test-replace`).
        *   *Columns and constraints*: `courses` columns, `courses_published_needs_price`, `courses_slug_format`, `lessons_slug_format`.
        *   *Ordering*: renumber existing `courses.sort_order` and each course's `lessons.sort_order` by `created_at`.
        *   *Tables*: `lesson_bodies`, `lesson_files`, `articles` (with `articles_slug_format`), each with the existing `set_updated_at()` trigger.
        *   *Trigger*: `articles_set_published_at()` (sets `published_at` when status first becomes `published`), trigger `articles_published_at` named to fire before `articles_updated_at`, following the existing name-order convention.
        *   *RLS and grants*: enable RLS; policies and grants exactly as [§3](#3-rls-and-grants), including `service_role`.
        *   *Storage*: insert both buckets into `storage.buckets`; admin `insert`, `select`, `delete` policies on `storage.objects` per bucket.
    *   Pushed with `pnpm exec supabase db push --remote` after Orel approves the migration.

2.  **`src/lib/supabase/database.types.ts`** (Modify)
    *   **Changes**: Regenerated after the migration with `pnpm exec supabase gen types typescript --project-id gunhdrzojtwhygdovhna > src/lib/supabase/database.types.ts` (`CLAUDE.md` rule).

3.  **`src/lib/supabase/public.ts`** (Create) and **`src/lib/supabase/public.test.ts`** (Create)
    *   **Scope**: Server-only module.
    *   **Changes**: `createSupabasePublicClient()`: `createClient<Database>` with the publishable key and `auth: { persistSession: false, autoRefreshToken: false }` (as in `admin.ts`), no cookies. Returns `null` when the public env is unset (`readSupabasePublicEnv`), so the site runs without keys and public pages show their empty state. Test: returns `null` without env.

4.  **`src/lib/supabase/rls.integration.test.ts`** (Modify)
    *   **Changes**: A new `describe("RLS: catalog and private content")` with its own users (guest, student A, student B, admin), run against the hosted project. Rows are created and removed through the service role (tests only); cleanup order is `lesson_files`, `lesson_bodies`, `videos`, `lessons`, `courses`, `articles`. Cases:
        *   guest and both students read a published course and its published lessons;
        *   none of them reads a draft course, an archived course, a published lesson of a draft course, any `lesson_bodies`, `lesson_files` or `videos` row, or a draft article;
        *   none of them can insert or update these tables;
        *   each student reads only their own `entitlements` rows;
        *   admin reads and writes all;
        *   publishing a course without a price fails with `courses_published_needs_price`;
        *   a bad slug fails with `<table>_slug_format`;
        *   `articles.published_at` is set on first publish and not changed by a second publish;
        *   guest can't read an object in `lesson-files` and can read one in `article-images`.

5.  **`src/lib/supabase/videos.integration.test.ts`** (Modify)
    *   **Changes**: The guest case (lines 294–300) expects no error and an empty result on `courses` and `lessons` while the test course is a draft, and still expects `PERMISSION_DENIED` on `videos`.

6.  **`src/lib/content.ts`** (Create) and **`src/lib/content.test.ts`** (Create)
    *   **Scope**: Pure helpers shared by client and server.
    *   **Changes**: price formatting with `Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS' })` on agorot ÷ 100; parsing shekel input (digits with optional `.` or `,` and at most two decimals, else invalid) into agorot; the slug pattern (same regex as the migration); the article summary (summary if set, else the first 160 characters cut at a word boundary); splitting plain text into paragraphs on blank lines. Tests cover Hebrew text, an empty body, a body shorter than the limit, and each invalid price form.

7.  **`src/lib/lesson-file-upload.ts`** (Create) and **`src/lib/lesson-file-upload.test.ts`** (Create)
    *   **Changes**: Copies the `checkVideoFile` pattern in `src/lib/video-upload.ts`: allowed types and limits for lesson files (PDF, PPT, PPTX, 20 MB) and covers (JPEG, PNG, WebP, 5 MB), returning `{ ok: true } | { ok: false; message }` in Hebrew, with the extension fallback for empty or `application/octet-stream` types that phone pickers send.

8.  **`src/lib/auth/admin-action.ts`** (Create)
    *   **Changes**: Moves `isAdmin()`, the `Fail` type and the `"אין הרשאה"` ("no permission") result out of `src/app/(public)/admin/courses/[id]/lessons/[lessonId]/actions.ts`, which imports them instead. Defines `AdminFormState = { ok: boolean; message?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> }`.

#### Checkpoint (b): course and lesson admin

9.  **`src/app/(public)/admin/courses/page.tsx`** (Modify)
    *   **Changes**: Replace the stub with the course list ([§5](#5-admin-screens)): status, lesson count, price, up/down ordering, "new course" (title and slug), archived section. Reads with the session client after `requireAdmin()` (page access), behind `Suspense` as in `src/app/(public)/admin/courses/[id]/lessons/[lessonId]/page.tsx`.

10. **`src/app/(public)/admin/courses/actions.ts`** (Create) and **`src/app/(public)/admin/courses/actions.test.ts`** (Create)
    *   **Scope**: Server actions.
    *   **Changes**:
        *   Form actions with the `useActionState` shape, the id bound with `.bind(null, id)`: `createCourse(prev, formData)`, `updateCourse(id, prev, formData)`, `createLesson(courseId, prev, formData)`, all returning `AdminFormState`.
        *   Plain actions: `setCourseStatus(id, to)`, `moveCourse(id, direction)`, `moveLesson(id, direction)`.
        *   Each checks `isAdmin()`, validates on the server (title required, slug pattern, price parse), enforces the transition table in [§4](#4-publishing-and-archiving), writes with the session client, maps database errors (unique slug, `*_slug_format`, `courses_published_needs_price`) to Hebrew field errors, and calls `updateTag('content')`. Create sets `sort_order` to max + 1.
        *   Tests (mocking `getCurrentUser` and the Supabase client, as the existing lesson `actions.test.ts` does): non-admin rejected; each database error mapped; `updateTag('content')` called; a rejected transition; a move at the edge is a no-op.

11. **`src/app/(public)/admin/courses/[id]/page.tsx`** (Create)
    *   **Changes**: Course editor and lesson list ([§5](#5-admin-screens)). `notFound()` when `id` fails the `UUID` regex from `@/lib/mux` (as the lesson page does) or the course doesn't exist.

12. **`src/app/(public)/admin/courses/[id]/course-form.tsx`** (Create)
    *   **Scope**: Client component.
    *   **Changes**: `useActionState` form built from `form-parts.tsx`; status buttons; publish disabled with a reason when there is no price; the slug-change warning when the course has been published; inline archive confirmation (Escape closes it and returns focus).

13. **`src/components/auth/form-parts.tsx`** (Modify)
    *   **Changes**: `Field` gets a `multiline` prop that renders a `<textarea>` with the same label, hint and error wiring.

14. **`src/components/course-view.tsx`** (Create)
    *   **Changes**: Server component shared by the admin preview and the public course page: title, audience, price (or "מחיר טרם נקבע" ("price not set") for a draft without one), description paragraphs, ordered lesson titles, placeholder trial and purchase actions.

15. **`src/app/(public)/admin/courses/[id]/preview/page.tsx`** (Create)
    *   **Changes**: Renders `CourseView` with data from the admin session, including drafts, plus the preview banner. `robots: { index: false }`.

16. **`src/app/(public)/admin/courses/[id]/lessons/[lessonId]/page.tsx`** (Modify)
    *   **Changes**: Also load lesson fields, `lesson_bodies.body` and `lesson_files`; render the lesson form and the files panel above the existing `VideoPanel`, which is unchanged. Add a link back to the course (the heading is already the lesson title).

17. **`src/app/(public)/admin/courses/[id]/lessons/[lessonId]/lesson-form.tsx`** (Create)
    *   **Scope**: Client component.
    *   **Changes**: Title, slug, text (`Field multiline`), status buttons. Publish disabled with a reason while the latest video attempt is pending; a warning when publishing with no video; the slug-change warning when the lesson has been published.

18. **`src/app/(public)/admin/courses/[id]/lessons/[lessonId]/lesson-actions.ts`** and **`src/app/(public)/admin/courses/[id]/lessons/[lessonId]/lesson-actions.test.ts`** (Create)
    *   **Scope**: Server actions, kept apart from the existing video `actions.ts`.
    *   **Changes**:
        *   `updateLesson(id, prev, formData)` updates the lesson columns and upserts `lesson_bodies`, returning `AdminFormState`.
        *   `setLessonStatus(id, to)` enforces the transition table.
        *   `prepareLessonFile(lessonId, fileName, type, size)` checks `lesson-file-upload.ts` and the two-file cap, builds the path, and returns `{ ok: true, path, token } | Fail` from `createSignedUploadUrl`.
        *   `recordLessonFile(lessonId, path, fileName)` checks the path prefix, reads size and type with `info()`, and inserts the row.
        *   `removeLessonFile(fileId)` removes the object, then the row.
        *   `lessonFileUrl(fileId)` returns a 60-second signed URL so Kobi can open his own file.
        *   Each checks `isAdmin()` and calls `updateTag('content')` when the catalog can change.
        *   Tests: non-admin rejected; a third file refused; a foreign path rejected; a database error mapped.

19. **`src/app/(public)/admin/courses/[id]/lessons/[lessonId]/files-panel.tsx`** (Create)
    *   **Scope**: Client component.
    *   **Changes**: Lists up to two files with open and remove; the upload button is hidden at two files; it calls `prepareLessonFile`, then `uploadToSignedUrl` with the browser client (`createSupabaseBrowserClient`), then `recordLessonFile`. It shows "מעלה…" ("uploading…") during upload, errors in Hebrew, and the size and type rule.

20. **`src/app/(public)/admin/admin-sections.ts`**, **`src/app/(public)/admin/page.tsx`**, **`src/app/(public)/admin/admin-stub.tsx`** (Modify)
    *   **Changes**: `soon` becomes optional and a `hint` field is added. Courses gets `hint: "יצירה, עריכה ופרסום של קורסים ושיעורים"` ("create, edit and publish courses and lessons") in (b); articles gets its hint in (d). `admin/page.tsx` renders `s.hint ?? s.soon`; `admin-stub.tsx` reads `soon` only for sections that still have it.

#### Checkpoint (c): public catalog

21. **`src/lib/catalog.ts`** (Create)
    *   **Scope**: Server-only module.
    *   **Changes**: Cached reads through the public client, each `"use cache"` with `cacheTag('content')`: published courses with lesson counts, one published course by slug with its published lesson titles, and (in (d)) published articles and one article by slug. Each returns `null` or an empty list when the client is `null`.

22. **`src/app/(public)/courses/page.tsx`** (Modify)
    *   **Changes**: The published-courses list ([§7](#7-public-pages-and-caching)) with the empty state.

23. **`src/app/(public)/courses/[courseSlug]/page.tsx`** (Create)
    *   **Changes**: `params` read inside `Suspense`, the cached read, `notFound()` before content, `generateMetadata` (title, description, canonical), and `CourseView`.

24. **`src/app/(public)/courses/puppy-training/page.tsx`** (Delete)
    *   **Changes**: Replaced by the dynamic route.

25. **`src/app/(public)/page.tsx`** and **`src/content/home.ts`** (Modify)
    *   **Changes**: The home courses section renders the cached published-courses list or an empty state; `homeCourses` and its `TODO(S4)` are removed from `home.ts`.

26. **`src/config/site.ts`**, **`src/config/site.test.ts`**, **`src/components/nav-menu.test.tsx`** (Modify)
    *   **Changes**: Remove the "קורס גורים" ("puppy course") link from the courses group, and update both tests' expectations. `getPublishedContentFlags()` moves out of `site.ts` (item 33).

27. **`src/app/layout.tsx`** (Modify)
    *   **Changes**: `metadata.metadataBase` from `NEXT_PUBLIC_SITE_URL` when it is set.

28. **`e2e/catalog.spec.ts`** (Create) and **`e2e/nav.spec.ts`** (Modify)
    *   **Changes**: As a guest at 360px, 390px and desktop: `/courses` renders (the empty state while nothing is published); `/courses/unknown-slug` (and an invalid slug) shows the not-found screen with `noindex` at status 200 (decisions.md #26); `/admin/courses` redirects a guest to login (in `auth-guard.spec.ts`). The puppy-training check was dropped: it depends on whether Orel has published that course. `nav.spec.ts`: drop `/courses/puppy-training` from `PUBLIC_ROUTES` and the drawer's puppy link check. No test publishes data.

#### Checkpoint (d): articles

29. **`src/app/(public)/admin/articles/page.tsx`** (Modify), **`src/app/(public)/admin/articles/actions.ts`** (Create), **`src/app/(public)/admin/articles/actions.test.ts`** (Create)
    *   **Changes**:
        *   The page shows the list ([§5](#5-admin-screens)) with "new article" (title and slug).
        *   Actions: `createArticle(prev, formData)`, `updateArticle(id, prev, formData)` (also saves `cover_path` and `cover_alt`, removes the previous cover object, and requires alt text when there is a cover), `setArticleStatus(id, to)`, `prepareCoverUpload(articleId, fileName, type, size)`, returning `AdminFormState` or `{ ok: true, path, token } | Fail`.
        *   Each action checks `isAdmin()` and calls `updateTag('content')`.
        *   Tests as in item 10, plus: a cover without alt text is rejected.

30. **`src/app/(public)/admin/articles/[id]/page.tsx`**, **`src/app/(public)/admin/articles/[id]/article-form.tsx`**, **`src/app/(public)/admin/articles/[id]/cover-upload.tsx`**, **`src/app/(public)/admin/articles/[id]/preview/page.tsx`** (Create)
    *   **Changes**:
        *   The page loads the article; `notFound()` on a bad id.
        *   The form has title, slug (with the published warning), summary with a counter, cover alt, body, and status actions.
        *   The cover upload is a client component with the same three steps as lesson files.
        *   The preview renders `ArticleView` (item 31) with the banner.

31. **`src/app/(public)/articles/page.tsx`** (Modify), **`src/app/(public)/articles/[slug]/page.tsx`** (Create), **`src/components/article-view.tsx`** (Create)
    *   **Changes**: The list and the article page use the cached reads in `src/lib/catalog.ts`, with the dynamic-route shape from item 23, and `generateMetadata` (summary, canonical, cover as `og:image`). `ArticleView` renders the cover (`next/image`, `alt` from `cover_alt`), title, date, paragraphs, the share button, and the call-to-action lead line over the door pair (`/training-assessment` and `/courses`).

32. **`src/components/share-button.tsx`** (Create) and **`src/components/share-button.test.tsx`** (Create)
    *   **Changes**: Client component: `navigator.share` when present, else clipboard copy with "הקישור הועתק" ("link copied") in an `aria-live` region. Tests cover both paths.

33. **`src/lib/content-flags.ts`** (Create) and **`src/components/site-header.tsx`** (Modify)
    *   **Changes**: `getPublishedContentFlags()` moves here, server-only, with a cached count of published articles (`cacheTag('content')`); stories stay `false`. `site-header.tsx` imports it from here.

34. **`next.config.ts`** (Modify)
    *   **Changes**: `images.remotePatterns` entry built from the host of `NEXT_PUBLIC_SUPABASE_URL` with pathname `/storage/v1/object/public/article-images/**`; no entry when the variable is unset.

35. **`src/app/sitemap.ts`** and **`src/app/robots.ts`** (Create)
    *   **Changes**: The sitemap lists the static routes from [§7](#7-public-pages-and-caching) plus published courses and articles from the cached reads, with absolute URLs from `metadataBase` when set. Robots allows public routes, disallows `/admin`, `/learn`, `/account`, `/checkout`, and links the sitemap.

36. **`e2e/articles.spec.ts`** (Create)
    *   **Changes**: As a guest: `/articles` renders; `/articles/unknown-slug` shows the not-found screen with `noindex` (status 200, decisions.md #26); the "Articles" nav item appears exactly when the list shows a published article; `/sitemap.xml` has absolute URLs; `/robots.txt` disallows `/admin`. No test publishes data.

#### Docs (by checkpoint)

37. **`.impeccable/surfaces/`** (Create, one brief per screen, in the checkpoint that builds it): `admin-courses.md`, `admin-course-editor.md`, `admin-lesson-editor.md` (b); `courses.md`, `course.md` (c); `admin-articles.md`, `admin-article-editor.md`, `articles.md`, `article.md` (d). Written by `/impeccable` before each screen is built.

38. **`DESIGN.md`** (Modify, each of (b)–(d))
    *   **Changes**: Record the new components and visual decisions (Orel's standing instruction).

39. **`CLAUDE.md`** (Modify, end of (d))
    *   **Changes**: Sprint 4 progress line; add `src/lib/supabase/public.ts`, `src/lib/catalog.ts` and `src/lib/content-flags.ts` to Stack & layout; add the catalog-vs-private table rule under Architectural rules.

40. **`CLAUDE-IMPLEMENTATION-PLAN.md`**, **`docs/decisions.md`** and **`docs/admin-setup.md`** (Modify, end of (d))
    *   **Changes**: Tick Sprint 4 items as they are verified; record Kobi's answer on what a guest sees per lesson; record the storage-policy fallback in `admin-setup.md` if it was needed.

### Verification Plan

*   **Build**: `pnpm build` (also run by `pnpm test:e2e`).
*   **Static analysis**: `pnpm typecheck` and `pnpm lint`.
*   **Unit tests**: `pnpm test`. New: `content.test.ts`, `lesson-file-upload.test.ts`, `public.test.ts`, the three `actions.test.ts` / `lesson-actions.test.ts` files, `share-button.test.tsx`. All existing tests stay green, including the updated `site.test.ts`, `nav-menu.test.tsx` and `videos.integration.test.ts`.
*   **RLS integration**: `pnpm test src/lib/supabase/rls.integration.test.ts src/lib/supabase/videos.integration.test.ts` against the hosted project after `db push`, as guest, two students and admin (item 4).
*   **E2E**: `pnpm test:e2e` on mobile-360, mobile-390 and desktop.
*   **Supabase advisors**: run the security advisors through the read-only Supabase MCP before and after the migration; no new warnings.
*   **Manual, on the Netlify preview, on Kobi's phone or an equivalent mobile device** (the [Acceptance path](#acceptance-path)):
    *   create the test course with a price, add a lesson with text, a ready video and a PDF, and publish both;
    *   open the course as a guest in a private window and see the lesson title but no text, file or video;
    *   request `/rest/v1/lesson_bodies` with the publishable key and get no rows;
    *   write and publish the test article with a cover and alt text;
    *   share it, paste the URL into WhatsApp, and see the title, summary and cover in the preview;
    *   check that "Articles" appears in the nav;
    *   archive the course, reload as a guest on another device, and see it leave the catalog within 15 minutes;
    *   run `select count(*) from entitlements where course_id = '<test course id>'` before and after the archive and see the same number;
    *   archive the test article.
*   **Accessibility**: keyboard through each admin form and the up/down controls; Escape closes the archive confirmation and returns focus; WCAG 2.2 AA contrast (4.5:1 for text); every cover has alt text.

--------------------------------------------------------------------------------

*Drafted with EGM*
