---
version: 1
slug: "src-app-public-articles-page-tsx"
primary_target: "src/app/(public)/articles/page.tsx"
related_targets: []
---

## Scope

`/articles` (public), Sprint 4 checkpoint (d), Mode: **Read** (an index). Spec: `docs/designs/sprint-4-content.md` §7, item 31. Extension of `/courses`; no concept round; rows chosen by Orel 2026-12-13 ("ruled rows with cover"). Nav shows "מאמרים" only once one is published; the page still answers a direct visit with an empty state.

Audience: a dog owner browsing Kobi's advice on a phone. Job: find an article whose title names their problem and open it. Data: published articles newest first (title, summary or body start, cover, published date), cached read.

## Direction contract

THESIS: the articles list is a ruled index of Kobi's notices, newest first, each row a cutting with its picture. Refuses the three-up blog card grid.

OWN-WORLD: plain paper section, Karantina page title and one muted line, rows between 2px ink rules with hairlines between, each a link: a 4:3 cover at the start side (6rem on mobile, 10rem from sm; paper-shade slot with an inset frame when there is none), then muted date, Karantina title at 2.25rem from about 1000px, easing to 1.875rem below it (the text column at 360 is about 200px wide beside the cover, and titles already run to three or four lines), summary in Assistant muted clamped to three lines, logo-red chevron at the end.

STORY: the owner scans titles, the picture and summary confirm the topic, they tap through.

FIRST VIEWPORT: mobile 360: title, muted line, then the first row (cover, date, title, summary) above the fold. Desktop: list in 8 columns.

FORM: extension of the `/courses` page and Course Notice rows. seed: none (pinned) "Ruled rows with cover" (Orel, 2026-12-13).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Intro line copy (Kobi).
