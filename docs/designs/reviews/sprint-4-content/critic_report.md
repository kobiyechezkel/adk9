# Stage 7: Critic Review (round 1)

*   **Target:** `docs/designs/sprint-4-content.md`, FeatureRange lines 1–262
*   **Date:** 2026-12-10
*   **Reviewers:** `egm-design` (feature-spec-standard), `egm-structural` (feature-spec-standard), `egm-style` (persona rules). Each ran in a fresh context with the GoldfishContext.
*   **Verdicts:** Design is not ready (0 Blocker, 6 Major, 9 Nit). Structural needs revision (0 Blocker, 7 Major, 6 Nit). Style has 0 Blocker, 8 Major and 13 Nit.

## Orchestrator checks (Elephant, against the repo)

*   **Design #4 confirmed.** `lesson-video-pipeline.md` line 110 records "A lesson can be published without a video (Orel, 2026-12-01). The editor warns when a lesson with no video is published." The draft reopened a decided question and dropped the warning.
*   **Design #13 resolved.** The hosted `courses` table holds one row, status `draft`. The new price check won't fail on existing data.
*   **Structural Major 2 confirmed.** The sibling design uses an H2 "Decisions Made During Drafting" and an H2 "Critical User Journeys (CUJs)".

## Consolidated findings (deduplicated across reviewers)

| ID | Sev | Finding | Raised by | Scope |
|---|---|---|---|---|
| C1 | 🟡 | **The sprint can't finish without publishing to production.** The exit condition needs a published lesson. That needs a published course, which needs a price (#4 is open). There is one hosted database, shared by production. Say how acceptance is reached: a labelled test course with Kobi's OK that is published and then archived, or block completion on #4. | Design 1 | L17, L30, L54, L104, L133 |
| C2 | 🟡 | **Cache invalidation across server instances is unverified.** `updateTag` and the "hits no database" claim assume a shared cache handler on Netlify. If entries are per instance, an archived course can stay visible. Verify Netlify's support, add a short `cacheLife` fallback, and list it as a risk. Same theme as Stage 5 Catalyst #2 (one coarse tag). | Design 2 | L155-156, L165, L251 |
| C3 | 🟡 | **Storage quota and cost are missing.** The plan requires quotas and cost "without assuming unlimited". 2 files × 50 MB × 60 lessons = 6 GB, which exceeds the 1 GB Free plan. Egress from Sprint 6 is not mentioned. Add a capacity note, lower `file_size_limit`, or tie the content load to #24. | Design 3 | L61, L119, L221, L251 |
| C4 | 🟡 | **"Lesson without video" is already decided** (video design, 2026-12-01). Move it to decided with a link, and add the editor's no-video warning to §4 and §5. | Design 4 (confirmed) | L58, L135 |
| C5 | 🟡 | **G6 is not met in Sprint 4, and the link switch is undefined.** `/courses/puppy-training` becomes a 404 instead of "coming soon". It is unclear whether the nav and home links switch through a code edit or at runtime. Keep a coming-soon fallback or reword G6, and name the mechanism. Same as Stage 5 Zoom Out #3 and Stage 6 #3. | Design 5, Structural Nit 6, Style N4 | L39, L159 |
| C6 | 🟡 | **The slug lock contradicts "visible and reversible".** A non-technical user types the slug by hand, the slug locks forever, and there is no redirect. Add a recovery path or a slug suggestion. Same as Stage 5 Zoom Out #2 and Catalyst #3. | Design 6, Style N11 | L27, L109-110, L240-244 |
| C7 | 🟡 | **The column list contradicts the slug lock.** "`lessons`: unchanged columns", but `first_published_at` is added to both tables and missing from the diagram. Also keep `first_published_at`, `published_at` and `updated_at` out of the admin update grants, or the lock can be bypassed. | Structural M4, Style M1, Design Nits 7-8 | L104-105, L110, L114, L118 |
| C8 | 🟡 | **There is no Risks & Mitigations section.** Risks are spread out. Add an H2 with one row per risk (risk, effect, mitigation, test): stale cache after archive, a future column leak, upload orphans, draft covers in a public bucket, storage policy ownership, slug typo. | Structural M1, Design 2/6/15 | whole spec |
| C9 | 🟡 | **"Decided during drafting" sits under Open Questions.** Promote it to its own H2, as in the sibling design. | Structural M2 | L63 |
| C10 | 🟡 | **Rejections are attributed but not linked**, and option C's reason only points back to option B. Link `../decisions.md`, or drop the attribution and state each trade-off. | Structural M3, Style N2 | L189-244 |
| C11 | 🟡 | **Option B is misstated.** A `security_invoker = true` view respects RLS. The real reason to reject it is that it still needs base-table grants on the shared `authenticated` role (the same column problem). L207 should also name the student (`authenticated`) column-grant problem, not only `anon`. | Design Nit 14 | L188, L196, L207 |
| C12 | 🟡 | **The diagrams are broken.** The courses box border drifts, and its cardinality labels can't be read. The state diagram draws published→archived twice and doesn't say whether draft→archived is allowed. Fix them, or add a transition table. | Structural M5, M6, Design Nit 15 | L81-86, L124-130 |
| C13 | 🟡 | **Student stories are classified three ways** (Non-Goal, Open Question, Future Improvement). Pick one (a Non-Goal that depends on #7). | Structural M7 | L51, L60, L258 |
| C14 | 🟡 | **The upload flow misquotes the plan.** The plan says "העלאה חתומה מהשרת" (a server-signed upload). Use `createSignedUploadUrl` / `uploadToSignedUrl`. Take size and type from storage metadata, not from the client. Covers need their own path. Same as Stage 5 Zoom Out #6 and Catalyst #1. | Structural M7, Design Nit 10 | L147 |
| C15 | 🟡 | **G3 promises a student-view lesson preview, but §6 defers it.** Narrow G3. Same as Stage 5 Zoom Out #8 and Stage 6 #2. | Style M4, Design Nit 15 | L36, L151 |
| C16 | 🟡 | **G4 is hard to parse and contradicts §3.** Change it to "A published lesson is not public while its course is unpublished (RLS)". | Style M3 | L37 |
| C17 | 🟡 | **Some claims are absolute but contradicted elsewhere in the document:** "title and order only" (the API exposes all lesson columns of published rows, none private); "links never break" (unpublish gives a 404); "nothing is ever deleted" (`lesson_files` rows are deleted); "needs no conversion" (lines starting with Markdown symbols render differently); "existing data untouched" (rollback loses new content). | Style M2, M5, M6, M7, M8 | L38, L47, L110, L133, L214, L252, L256 |
| C18 | 🟢 | **The two-file trigger has a race.** Lock the lesson row before counting. Stage 5 Zoom Out #1 questions the limit itself. | Design Nit 9 | L107 |
| C19 | 🟢 | **Creating `storage.objects` policies in a migration is unverified on the hosted project** (table ownership). Verify early in checkpoint (a), or name a fallback. | Design Nit 11 | L119 |
| C20 | 🟢 | **Rollback is incomplete.** It ignores the buckets (a bucket with objects can't be dropped) and the loss of content. | Design Nit 12, Style M8 | L252 |
| C21 | 🟢 | **Supabase Pro is out of scope** for the Open Questions. Move it to decisions.md (it is already #24). Open questions have no owner or date. | Structural Nit 4, Style N5 | L61 |
| C22 | 🟢 | **The Author field is unclear.** | Structural Nit 5, Style N1 | L3 |
| C23 | 🟢 | **"#4" is ambiguous** (PR #4 vs decision #4). Write "decisions.md #4" and link it. | Style N3 | L11, L30 |
| C24 | 🟢 | **The Alternatives entries have mixed field sets.** The chosen option A is not listed. | Structural Nit 1 | L182-244 |
| C25 | 🟢 | **There is no Critical User Journeys section** (a house convention). | Structural Nit 2 | — |
| C26 | 🟢 | **Cross-references have no anchors** ("Verification Plan", "§1"). | Structural Nit 3 | L151, L250 |
| C27 | 🟢 | **Wording calibration:** "reveals nothing" (L105), "harmless" (L147, uses quota), "(most phones)" (L162), "known cursor problems" (L213), "(to verify)" in a rationale (L219), "rare case" (L243), rhetorical phrasing (L188, L195), and small vague terms (L13, L17, L41, L109, L139, L141, L251). | Style N6-N13 | various |

## Failed Reviewers

None.
