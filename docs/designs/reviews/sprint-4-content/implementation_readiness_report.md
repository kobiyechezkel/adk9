# Stage 9: Implementation Readiness Test (round 1)

*   **Target:** `docs/designs/sprint-4-content.md`, DetailedRange lines 263–396
*   **Date:** 2026-12-10
*   **Reviewers:** `egm-implementation-readiness` (implementation-readiness-standard), `egm-codebase-details` (implementation-readiness-standard), `egm-style`. Each ran in a fresh context with GoldfishContext and repo access.
*   **Verdicts:** Readiness FAIL (4 Blocker, 8 Major, 6 Nit). Codebase Details not ready (3 Blocker, 10 Major, 7 Nit). Style: 0 Blocker, 6 Major, 9 Nit.

## Orchestrator checks (Elephant, against the repo and the hosted DB)

*   **Confirmed:** `src/lib/supabase/videos.integration.test.ts` lines 294–300 expect `PERMISSION_DENIED` for a guest on `courses` and `lessons`. The new `anon` select grant breaks this test, and the plan doesn't list the file.
*   **Confirmed:** `soon` is read by `src/app/(public)/admin/page.tsx:32` and `admin-stub.tsx:24`.
*   **Confirmed:** the existing slugs (`test-video-checks`, `test-upload`, `test-replace`) pass the new format check. The one course is a draft, so the price check is safe. The lesson `test-replace` is **published** inside a draft course. A slug-lock backfill would matter only if the lock is kept (Stage 8 A3 proposes dropping it).
*   **Confirmed earlier (Stage 8):** Next 16 revalidation is per instance by default, and the default `use cache` revalidate is 15 minutes.

## Consolidated findings

### 🔴 Blockers

| ID | Finding | Raised by | Fix |
|---|---|---|---|
| R1 | **An existing test breaks and isn't listed.** `videos.integration.test.ts` guest case (confirmed). | Codebase B1 | Add it as Modify. Guest gets no error and `[]` while the course is a draft. |
| R2 | **New rows have no slug source.** `slug` is `not null` and unique and has a format check, but "new course creates a draft with a title". | Readiness B1 | Either the create form asks for the slug, or the server writes `draft-<hex>` and publishing requires replacing it. Apply to all three tables. |
| R3 | **Checkpoint (b) doesn't build alone.** Item 10 uses `CourseView` from item 17 (c). The nav flag is in (c) per item 19 but in (d) per line 265. Items 26–32 have no checkpoint. | Readiness B2, Style M1/M3 | Move `course-view.tsx` to (b). Put `hasArticles` in (d) and fix the "item 25" reference. Assign each of items 26–32 to a checkpoint. Move the articles half of item 15 to (d). |
| R4 | **Migration mechanics are undefined:** service_role grants on new tables (needed for test cleanup), one trigger function serving two different column names, trigger names and order, error message and errcode contract, insert and update column lists, and backfill and pre-check of existing rows. | Readiness B3, Codebase M10 | Add a migration skeleton that names every function, trigger, error message (`check_violation`, named like `video_not_ready`) and grant (including service_role), plus a pre-check query. Most of this shrinks if the slug lock and the file trigger are dropped (Stage 8 A2, A3). |
| R5 | **Storage policies are too narrow.** `remove()` needs `select` + `delete`, and `info()`/`exists()` need `select`. `article-images` has only insert and delete. | Codebase B2 | Add an admin `select` policy on both buckets. |
| R6 | **Cache Components rules on dynamic routes are ignored.** Under `cacheComponents`, an empty `generateStaticParams` is a build error. `params` without it must sit behind `Suspense`. `notFound()` after streaming keeps status 200. `siteUrl()` reads `headers()` and can't run in `generateMetadata` or `"use cache"`. | Codebase B3, Readiness M6 | Give one canonical shape for a cached public read: how params are read, where `notFound()` runs so a real 404 is returned, the canonical base from an env constant or `metadataBase` (not `siteUrl()`), and the empty-catalog behaviour. Apply the same to the sitemap. |
| R7 | **E2e depends on seeding production.** "Seeded published data" has no mechanism. Seeded rows bypass `updateTag`. It conflicts with `e2e/nav.spec.ts` L188–193. Same as Stage 6 #6 and Stage 8 A1. | Readiness B4, Codebase M5/M4, Style M4 | E2e covers empty states, 404s and redirects only. Published visibility moves to the RLS integration test (service-role create and cleanup). Reconcile `nav.spec.ts`. |

### 🟡 Majors

| ID | Finding | Raised by | Fix |
|---|---|---|---|
| R8 | **The action contract doesn't match `useActionState`.** `(id, formData)` doesn't fit `(prev, formData)`. No state type is defined. | Readiness M1, Codebase M6 | Define one `AdminFormState`. Bind the id with `.bind(null, id)` to get `(id, prev, formData)`. Give every exported signature, including item 20's. |
| R9 | **The admin check breaks convention.** `requireAdmin()` redirects or calls `notFound()`, while the existing actions in this route tree use `isAdmin()` and return `{ok:false, message:"אין הרשאה"}`. | Readiness M1, Codebase M7 | Reuse `isAdmin`/`Fail`, moved to a shared module. |
| R10 | **Status transitions aren't enforced on the server.** The diagram is ambiguous (Stage 7 C12). | Readiness M1 | A transition table that the actions enforce. |
| R11 | **Ordering with all rows at 0.** Create numbering, neighbours, atomicity of the swap and tie-break are undefined. | Readiness M2, Codebase M9, Stage 5 ZO#9 | Create sets max+1. The migration renumbers once. Neighbours are non-archived rows. The swap runs in one statement or RPC, or two updates with the order re-read. Ties break by `created_at`. |
| R12 | **Item 15 breaks admin home and stub** (confirmed). | Readiness M3, Codebase M2 | List `admin/page.tsx` and `admin-stub.tsx`. Make `soon` optional with replacement text. |
| R13 | **The item 19 mechanism and affected files are missing:** `NavOptions` field, cache tag, label, `home.ts` as static data read by `page.tsx`, and `site.test.ts`/`nav-menu.test.tsx` importing `server-only`. Same as Stage 5 ZO#3/#5 and Stage 8 A4. | Readiness M4, Codebase M1/M3 | Apply Stage 8 A4: the home page reads the published-courses query, the nav puppy link points at `/courses`, and the flags query goes into a server-only module. List `page.tsx`, `site.test.ts`, `nav-menu.test.tsx`, `nav.spec.ts`. |
| R14 | **Upload details are undecided:** path-prefix check, existence check, metadata re-read, progress (supabase-js `upload()` reports no progress), cover path and replacement, cover client component, `remotePatterns`. Same as Stage 7 C14 and Stage 8 B1. | Readiness M5, Codebase N1/N3 | `createSignedUploadUrl` + `uploadToSignedUrl`. The server builds the path. `info()` re-reads size and type. Show "uploading…" without a percentage (no new dependency), or use TUS. Cover path `articles/<id>/<uuid>.<ext>`, with the old object removed on replace. `remotePatterns` derived from `NEXT_PUBLIC_SUPABASE_URL` with the path `/storage/v1/object/public/article-images/**`. |
| R15 | **Unit tests for server logic are missing:** auth rejection, DB-error mapping, `updateTag` tags, move at the edge, the file limit, path prefix, `createSupabasePublicClient` returning null. Helper contracts are open. | Readiness M7, Codebase N2 | List the test files and cases. Copy `checkVideoFile` (`{ok, message}`, extension fallback for `application/octet-stream`). Pin `shekelsToAgorot` input rules and `formatPriceAgorot` (`Intl.NumberFormat('he-IL', ILS)`). |
| R16 | **The lesson "preview link" contradicts §6.** Same as Stage 7 C15. | Readiness M8 | Remove it from §5 and item 12. |
| R17 | **Missed reuse of the form components.** `src/components/auth/form-parts.tsx` has `Field`, `FieldError`, `SubmitButton`, `useFocusFirstInvalid`, `FormMessage`. | Codebase M8 | Name them, and say whether `Field` gets a textarea variant. |
| R18 | **The "two students" claim isn't in item 4.** | Style M2, Stage 6 #14 | List the second-student case (cannot see the other's entitlement rows), or drop the claim. |
| R19 | **Accessibility and manual checks aren't measurable:** contrast threshold, cover alt text (the editor has no alt field), link-preview pass criteria, observing entitlements. | Style M5, M6 | WCAG 2.2 AA 4.5:1. Either a cover alt field or `alt=""` with a reason. Name the observation for each check, or drop it. |
| R20 | **Per-slug cache tags need slug lookups in lesson actions; no `cacheLife`.** | Codebase N7, Stage 8 A6 | One coarse tag (Stage 8 A6) removes the lookups. The default 15-minute life is enough. |

### 🟢 Nits

*   Abbreviated paths (`.../[id]/...`) and the `.impeccable/surfaces/*.md` glob: write out the paths. (Readiness N1, N2; Style N7)
*   Item 32 should be Modify. (all three)
*   Item 3: `persistSession` goes under `auth: {}`. Item 11: the heading is already the lesson title. Item 8: reuse the `UUID` regex from `@/lib/mux`. (Codebase N4)
*   Use the `pnpm typecheck` / `pnpm lint` scripts, and write out the type-generation command. (Codebase N5)
*   RLS test structure and cleanup order (`lesson_bodies` and `lesson_files` before `lessons`). (Readiness N4)
*   `lessons.course_id` is admin-updatable: keep it or remove it. (Readiness N5)
*   `get_advisors` runs through the read-only Supabase MCP, with the pre-migration output as the baseline. (Readiness N6)
*   Line 273 is a 200-word paragraph: split it into sub-bullets. Replace "after Orel's OK" with "after Orel approves the migration". Specify the non-whole price format. Name the files that are referenced vaguely. Add "(tests only)" to the service-role cleanup. (Style N1–N9)

## Relation to earlier stages

Many Stage 9 findings shrink or disappear if the Stage 8 simplifications are applied first:
*   **A2** (drop the file trigger) removes the race and the error contract for the third file.
*   **A3** (drop the slug lock) removes `first_published_at`, the shared trigger function problem and the backfill.
*   **A4** (no puppy special case, flags in a server module) removes R13's mechanism questions.
*   **A6** (one coarse tag) removes R20.
*   **A1** (no seeding) settles R7.

## Failed Reviewers

None.
