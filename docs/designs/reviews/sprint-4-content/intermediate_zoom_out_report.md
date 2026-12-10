# Stage 8: Intermediate Zoom Out Review

*   **Target:** `docs/designs/sprint-4-content.md` (full file, not edited since Stage 5)
*   **Date:** 2026-12-10
*   **Reviewer:** `egm-zoom-out` (zoom-out-standard), fresh context, with GoldfishContext and the Stage 5–7 reports.
*   **Verdict:** pass with changes.

## Orchestrator checks (Elephant)

*   **Confirmed:** the Next 16.4.6 docs (`use-cache.md` line 354) say the default `use cache` profile revalidates after **15 minutes** on the server.
*   **Confirmed:** `how-revalidation-works.md`, "Multi-Instance Considerations", says revalidation events are **local to each instance by default**. Whether Netlify's cache handler shares them is unverified.

## Part 1: the target itself

The target still goes after the root problem: Kobi can't publish, and a guest can't see a catalog with prices. Sprints 6 and 7 are blocked on that. The core architecture is the simplest safe option and fits the codebase. One root-level gap remains (A1), plus a few mechanisms that can be removed.

| ID | Sev | Finding | Fix |
|---|---|---|---|
| A1 | 🟡 | The exit condition needs a published, priced course on the only database, which is also production. The price (#4) is open, and item 26's seeded published data would show on the real catalog. | One paragraph on the acceptance path: with Orel's OK, publish a clearly labelled test course and article, verify, then archive them. Remove seeded published data from e2e (the RLS tests already cover published visibility with service-role cleanup). E2e checks the empty state, 404s and redirects. No new test environment. |
| A2 | 🟡 | The two-file limit is enforced four times, and the plan doesn't require it as a rule. | One check in `prepareLessonFile`, plus the upload button hidden at two files. Drop the trigger, its RLS test case, and the race fix. |
| A3 | 🟡 | The slug lock adds a column, a trigger, an error mapping and a test, and contradicts "visible and reversible". | Drop the database lock. The editor warns when the slug of a published row is edited. This removes `first_published_at`. Articles keep `published_at`, which stays out of the update grant (the existing migration grants update by an explicit column list). |
| A4 | 🟡 | The puppy special case, and a database query in `site.ts`, which six modules and a test import. | The home courses section reads the same cached published-courses query (`home.ts:82` TODO). The nav puppy link points at `/courses`. The flags query moves to a server data module that `site-header.tsx` imports, and `site.ts` stays pure. Reword G6. |
| A5 | 🟡 | Item 5 is below design altitude and reinvents existing code. | List responsibilities only. Use `Intl.NumberFormat('he-IL', {style:'currency', currency:'ILS'})`, and copy the `checkVideoFile` pattern in `src/lib/video-upload.ts`. |
| A6 | 🟢 | The per-slug cache tags are finer than needed, and the sitemap and nav have no tag. | One tag for every public read (for example `content`). Every admin write calls `updateTag('content')`. |
| A7 | 🟢 | There are three cover actions. | Save `cover_path` through `updateArticle`. |
| A8 | 🟢 | Small fixes that shorten the document. | Set `sort_order` to max + 1 on create. Item 32 becomes Modify. Narrow G3. Reword G4. Move "lesson without video" to decided, with the editor warning. |

## Part 2: ruling on the Stage 5–7 proposals

Applied as written, the reports would roughly double the document. About two-thirds of the proposals are cheap edits that shorten it or make it accurate. Keep those and drop the rest. The design then ends up smaller than today, with about six new sentences.

| Cluster | Keep | Drop |
|---|---|---|
| **B1. Upload** (ZO#6, Cat#1, C14, C19, S6#11) | `createSignedUploadUrl` (server) and `uploadToSignedUrl` (browser): same number of steps, path pinned. Remove deletes the object first, then the row. Size and type come from storage metadata. One check in checkpoint (a) that the migration can create `storage.objects` policies. One sentence on the cover path. | ZO#6's "drop the admin insert policy": per `storage-js` 2.119.2, `createSignedUploadUrl` requires `insert` on `storage.objects` for the calling session. Cat#1's pending file row: no async processing step, so it is not worth a status column and a new state. |
| **B2. Limit and quota** (ZO#1, C18, C3) | ZO#1 (as A2). C3 is a plan requirement: 2 × 50 MB × 60 = 6 GB, against 1 GB Free. Lower `file_size_limit` (for example to 20 MB) or tie the content load to #24. One sentence in NFR. | C18 (it hardens a trigger that is removed). |
| **B3. Slug** (ZO#2, Cat#3, C6, C7, S6#8/#9) | ZO#2(a) (as A3). C7 and S6#9 shrink to one sentence. | `slug_redirects`. Confirmation at first publish. S6#8 becomes moot. |
| **B4. Cache and puppy** (Cat#2, C2, C5, ZO#3, ZO#5, S6#3/#12) | ZO#3 and ZO#5 (as A4). One coarse tag (as A6). C2 as a verification step on the Netlify preview plus one risk sentence (the 15-minute default bounds the worst case). S6#12: the sitemap uses the same tag and `updated_at` for courses. | The C5 coming-soon fallback. Tagging the puppy check. The `revalidatePublicContent()` wrapper. An explicit short `cacheLife` (the 15-minute default is enough). The e2e unpublish test (it needs published data on production; the manual check covers it). |
| **B5. Sprint 6 access** (ZO#4, Cat#4) | One merged sentence: Sprint 6 adds an additive entitlement select policy on `courses` and `lessons` (any status except draft). | — |
| **B6. Accuracy** (C11, C17, C20, S6#13) | C11 (option B reason: `security_invoker` respects RLS; the real reason is column grants on the shared `authenticated` role). C17 (absolute claims). One rollback sentence covering the buckets and the loss of content. | — |
| **B7. Document growth** (C8, C25, C9, C10, C12, C24, C26, C27, C13, C21, C22, C23, S6#1/#4/#5/#10/#14/#15) | C9 (promote Decided to an H2). C10, C23 and S6#4 (link decisions.md, write "decisions.md #N"). C12 (fix the diagrams in place). C13 (one classification for stories). C21 (move Pro out). C22 (author). S6#1 (define the pointer rule in one line). S6#5 (point at CLAUDE.md for `/impeccable`, `/code-review`). S6#10 (name `private.is_admin()`). S6#14 (why two students). S6#15 (Hebrew glosses). From C26/C27, only the factually wrong wording ("harmless", "reveals nothing"). | C8 as a new risks H2 (add the 2–3 remaining risks as NFR bullets instead). C25, the CUJ section (it duplicates the manual walkthrough). C24 (it duplicates the Technical Plan). The general vagueness sweep. |

## Conflicts between proposals (resolved)

1.  C18 vs ZO#1: resolved for ZO#1.
2.  ZO#6 "drop the insert policy" vs how `createSignedUploadUrl` works: ZO#6's clause is wrong.
3.  Cat#1 pending row vs no pending row: no pending row.
4.  C5 fallback vs ZO#3: ZO#3.
5.  S6#3 tag the puppy check vs ZO#3: moot.
6.  Cat#3 `slug_redirects` vs ZO#2: ZO#2. C7's grant hardening applies only if the lock survives.
7.  Cat#2 e2e unpublish vs C1 and S6#6: the manual check.
8.  The C3 quota arithmetic follows the ZO#1 server-side cap.
9.  The C8 risks table duplicates the NFR and describes risks that B1–B4 remove.

## Remaining unverified risks

*   Whether Netlify shares tag invalidation across instances.
*   Whether a migration can create `storage.objects` policies on the hosted project.
*   The Free plan limits (1 GB storage, 50 MB per file), which come only from third-party sources (decisions.md #23).
