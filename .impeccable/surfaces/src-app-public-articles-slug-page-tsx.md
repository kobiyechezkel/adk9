---
version: 1
slug: "src-app-public-articles-slug-page-tsx"
primary_target: "src/app/(public)/articles/[slug]/page.tsx"
related_targets: ["src/components/article-view.tsx","src/components/share-button.tsx","src/app/(public)/admin/articles/[id]/preview/page.tsx"]
---

## Scope

`/articles/[slug]` (public), Sprint 4 checkpoint (d), Mode: **Read**. Spec: `docs/designs/sprint-4-content.md` §7, item 31. Extension of the notice board, no concept round; form chosen by Orel 2026-12-13 ("taped sheet on the wall"). Same `ArticleView` renders Kobi's preview at `/admin/articles/[id]/preview`.

Audience: a dog owner who arrived from a shared link (WhatsApp) or the articles list, usually on a phone. Job: read Kobi's advice to the end, then either ask for a training assessment or look at the courses, or share it. Data: published article through the cached session-less read; body is plain text split into paragraphs; cover optional (public bucket, alt required). Unknown slug: not-found screen with noindex at 200 (decisions.md #26). Copy is draft until Kobi approves.

## Direction contract

THESIS: an article is a notice Kobi pinned on the board for you: one taped sheet carrying the whole text, ending in the tear-off doors. Refuses the blog template (hero image banner, author box, related-posts grid, sidebar).

OWN-WORLD: wall band, one Sheet with tape (8 of 12 columns, centred, no tilt on a long text sheet), Karantina title, muted date, cover full sheet width under the title (3:2, no radius beyond the sheet's), body in Assistant 1.125rem / 1.625 at 62ch, share as a secondary button, a short bold lead line, then the perforated TabFringe with both doors in logo red.

STORY: the owner reads the title and the date, sees the cover, reads the advice, shares it or tears off a door.

FIRST VIEWPORT: mobile 360: wall strip, sheet starting under the header with title (clamp 2.75 to 4.5rem) and date, the cover beginning above the fold. Desktop: sheet 8 columns centred, title and date then the cover.

FORM: extension of the closing notice and the course page sheet. seed: none (pinned) "Taped sheet on the wall" (Orel, 2026-12-13).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- CTA lead line copy (Kobi).
