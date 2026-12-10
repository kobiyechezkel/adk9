# Stage 5: Initial Zoom Out Review

*   **Target:** `docs/designs/sprint-4-content.md` (full file)
*   **Date:** 2026-12-10
*   **Reviewers:** `egm-zoom-out` (zoom-out-standard), `egm-inventive-catalyst` (Mode: REVIEW). Both ran in fresh contexts.
*   **GoldfishContext:** `CLAUDE.md`, `CLAUDE-IMPLEMENTATION-PLAN.md`, `docs/decisions.md`, `supabase/migrations/20261201155047_courses_lessons_videos.sql`, `supabase/migrations/20261201165554_lessons_pointer_grant_and_promotion_ties.sql`, `src/config/site.ts`, `docs/designs/lesson-video-pipeline.md` (linked from the target).

## Verdicts

*   **Zoom Out:** pass with changes. The design addresses the root problem (Kobi can't publish, guests can't see a catalog). The core choices fit the codebase: RLS on the tables, private tables apart, session-less cached reads with `updateTag`, preview on its own admin route, no service role. The findings target extra machinery and a few gaps.
*   **Inventive Catalyst:** 4 advisory findings (2 Major, 2 Nit). Splitting catalog and private tables, enforcing G4 in RLS, and rejecting views and RPCs are not false compromises.

## Overlaps between the two reviewers

| Topic | Zoom Out | Catalyst | Combined view |
|---|---|---|---|
| Upload flow (§5) | #6 Nit: use `createSignedUploadUrl` / `uploadToSignedUrl`; drop the admin insert policy and the object-exists check | #1 Major: the server inserts a `pending` row and issues a signed upload URL first (the videos pattern); removal deletes the object first | Both reviewers point to server-signed upload URLs, which is also the plan's wording ("העלאה חתומה מהשרת"). They differ on whether to add a pending row. |
| Slug lock (§2) | #2 Major: contradicts "visible and reversible"; drop it, or lock only courses and articles with an escape hatch | #3 Nit: same contradiction; a `slug_redirects` table, or a slug suggestion plus a confirmation at first publish | Both reviewers say the permanent lock is too strict for a non-technical user typing on a phone. |
| Archived course and buyers (§4) | #4 Major: Sprint 6 also needs an entitlement select policy on `courses` and `lessons` | #4 Nit: same | Both reviewers report the same gap. The Sprint 6 note is incomplete. |

## Zoom Out findings

1.  **Major: the two-files limit is a misreading of the plan** (§2 trigger, §5, items 1, 4, 13, 14). "בהזנה הראשונית כלולים עד שני קבצים לשיעור" describes the size of the initial content load, not a product rule. The design enforces the limit four times (trigger, server action, UI, RLS test), and the count-in-trigger has a race. Proposal: drop the trigger, the count check and the test. If a cap is wanted, keep one check in the server action.
2.  **Major: the slug lock contradicts "visible and reversible"** (§2, item 1). With no delete, a published typo can only be fixed in SQL. Lesson slugs aren't public links in Sprint 4. Proposal: (a) no database lock, only a warning in the editor; or (b) lock only courses and articles, and allow the change while the row is not currently published.
3.  **Major: replace the puppy special case with the existing TODO** (§7, item 19). `src/content/home.ts` already has `TODO(S4): load published courses from the DB`. The home courses section should use the same cached published-courses query as `/courses`. The nav "קורס גורים" link points at `/courses` (or is dropped) until the course exists. This removes the special-case check and makes G6 hold on its own.
4.  **Major: the Sprint 6 note is incomplete** (§4, §1). Archived courses and their lessons are hidden from everyone but admin, including buyers, who need the `courses` and `lessons` rows for `/learn`. State that Sprint 6 adds an entitlement select policy on `courses` and `lessons`.
5.  **Major: a DB query in `src/config/site.ts` will break unit tests** (§7, item 19). `site.ts` is imported by `nav-menu.test.tsx`, `site.test.ts` and client constants. Importing the `server-only` public client there throws outside react-server. Put the cached flags query in a server data module. `site-header.tsx` imports it from there, and `site.ts` stays pure.
6.  **Nit: the upload flow** (§5, items 13, 14, 20). Use `createSignedUploadUrl` (server) and `uploadToSignedUrl` (browser), which matches the plan's "signed upload from the server" and pins the path. Save `cover_path` through `updateArticle` instead of three cover actions.
7.  **Nit: item 5 is too detailed and a grab-bag.** `formatPriceAgorot` is `Intl.NumberFormat('he-IL', {style:'currency', currency:'ILS'})`. File checks should follow `src/lib/video-upload.ts` (`checkVideoFile` returning `{ok, message}`, shared by client and server). List responsibilities, not signatures.
8.  **Nit: G3 contradicts §6.** G3 promises a lesson preview "the way a guest or student would"; §6 defers that to Sprint 6. Narrow G3.
9.  **Nit: `sort_order` swap is a no-op.** Every row defaults to 0. Create actions set `max + 1`, or the move action renumbers.
10. **Nit: item 32 says Create**, but the file exists. Drop the item or mark it Modify.

## Inventive Catalyst findings

1.  **Major: rows and objects can drift apart in the upload flow** (§5, items 13, 14, 20, Future Improvements). An object without a row is called harmless, and `removeLessonFile` deletes the row before the object. The videos pipeline already resolves this: the server inserts a `pending` row and creates the upload URL before any bytes move. Proposal: insert a `pending` `lesson_files` row and return a `createSignedUploadUrl` token for that path; flip to ready after the object check; failures show as "upload incomplete, retry or remove"; removal deletes the object first. *Secondary liabilities:* a status column and a new "row without object" state, and pending rows interacting with any count limit.
2.  **Major: cache freshness relies on every action naming the right tags** (§7, NFR, §3). Unpublish or archive stays visible to guests if an action misses a tag. The puppy flag and the sitemap have no tag, and SQL or test cleanup fires none. Proposal: one helper (`revalidatePublicContent()`) that calls `updateTag` on one coarse `catalog` tag (and `articles`), applied to every public read including nav flags and sitemap, plus an explicit short `cacheLife` so out-of-band changes heal within a known bound, plus an e2e test that unpublishing removes a course from `/courses`. *Secondary liabilities:* every admin write empties the whole public cache, which costs nothing at this size. Bounded staleness is still staleness.
3.  **Nit: the slug lock is a false compromise** (§2, Alternatives). The "extra lookup on every 404" cost is overstated: it is only the `notFound` path of two routes. Proposal: a `slug_redirects` table written by a trigger, or, cheaper, an auto-suggested slug and a URL confirmation at first publish.
4.  **Nit: one predicate for "listed" and "readable"** (§3, §4). Same gap as Zoom Out #4. State now that Sprint 6 adds a separate additive policy on `courses` and `lessons` for entitled users (any status except draft).

**False compromise check:** findings 1–3 are false compromises that the Catalyst says can be resolved. Finding 4 is a gap, not a trade-off.

## Reviewer limits (as reported)

*   Zoom Out did not read `lesson-video-pipeline.md` in full, did not check Next 16 `"use cache"` / `updateTag` docs, and did not check Supabase Storage free-plan limits.
*   Catalyst read `decisions.md` and the pipeline design only partly (grep), and did not check the default `"use cache"` lifetime in this Next version. The staleness bound in its finding 2 depends on that default.

## Failed Reviewers

None.
