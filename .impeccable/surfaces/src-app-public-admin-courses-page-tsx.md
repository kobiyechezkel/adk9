---
version: 1
slug: "src-app-public-admin-courses-page-tsx"
primary_target: "src/app/(public)/admin/courses/page.tsx"
related_targets: []
---

## Scope

`/admin/courses`, Sprint 4 checkpoint (b), Mode: **Operate**. Extends the admin Area Page (DESIGN.md › Area Page); no concept round. Spec: `docs/designs/sprint-4-content.md` §5 and item 9.

Audience: Kobi on his phone, a few times a week around launch. Job: see every course, its status, price and lesson count; open one; create one; set the catalog order. Constraints: Hebrew RTL, 360/390px plus desktop, keyboard-operable reorder announced to screen readers, no drag and drop. Archived courses sit in a collapsed section at the end.

## Direction contract

THESIS: the course list is a printed index on paper, not a dashboard: one ruled list in catalog order, with each row reading like an entry. It refuses the card grid, the data table with badges and the drag handle.

OWN-WORLD: Area Page on plain paper, the course-row rule language: 2px ink rules top and bottom, hairlines between rows, a logo-red chevron on rows that open. Status is a word with the Video Panel dot (ink fill for published, ink ring for draft). Price and lesson count in muted Assistant with tabular numerals. Up/down are two 44px square outline buttons in ink, grouped at the row's end.

STORY: Kobi opens the list, sees which courses are live and in what order, moves one up with a thumb, taps a row to edit, or creates a new draft with a title and a slug.

FIRST VIEWPORT: mobile 360. Admin bar, Karantina title "קורסים", the ruled list (title in Assistant 700 at 1.25rem, under it the status word, price and count on one muted line, reorder buttons at the end), then the "קורס חדש" form: title, slug (LTR, example puppy-training) and one logo-red primary. Desktop: the same 62ch column.

FORM: extension of the established admin Area Page list (DESIGN.md › Area Page: course-row rules, logo-red chevron on link rows). seed: none (pinned) "/admin/courses: list of courses with status badge, lesson count and price … Reorder with 'up / down' buttons … Archived courses are in a collapsed section at the end" (docs/designs/sprint-4-content.md §5, the request's spec).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Final Hebrew copy is draft until Kobi approves.
