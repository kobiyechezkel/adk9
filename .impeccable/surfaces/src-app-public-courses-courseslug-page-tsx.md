---
version: 1
slug: "src-app-public-courses-courseslug-page-tsx"
primary_target: "src/app/(public)/courses/[courseSlug]/page.tsx"
related_targets: ["src/components/course-view.tsx"]
---

## Scope

`/courses/[courseSlug]` (public) and the shared `CourseView` (also rendered by `/admin/courses/[id]/preview`), Sprint 4 checkpoint (c), Mode: **Persuade**. Spec: `docs/designs/sprint-4-content.md` §7, item 23. Extension of the notice board, no concept round (Orel, 2026-12-13).

Audience: a dog owner deciding whether to try or buy this course, usually on a phone. Content: audience (as the hook), title, price, lesson count, description paragraphs, the ordered published lesson titles (guest sees titles only, the default until Kobi answers). Trial (Sprint 6) and purchase (Sprint 7) are placeholders: shown as a pair, not pressable. Unknown slug: the not-found screen with noindex, status 200 (decisions.md #26).

## Direction contract

THESIS: the course arrives as its own printed notice pinned on the wall, the way Kobi's flyer does on the home page, with the trial and purchase pair hanging from its perforated fringe; the lessons follow on ruled paper like a printed syllabus. Refuses the SaaS pricing page: hero banner, feature checklist cards and a sticky buy box.

OWN-WORLD: wall band holding one white sheet with tape: a paper-shade hook band (audience, logo red Karantina 2.25rem) under a 2px ink rule, Karantina title, a bold price · lesson count line, the description in Assistant, a perforation and two equal tabs. The tabs are not live yet, so they print in paper shade with muted labels (no logo red, which means "press here") and a muted note. The side column holds the "בכל קורס" half-sheet. Below, a paper section with numbered lesson rows between 2px ink rules.

STORY: the owner recognises the hook, reads what the course is, sees price and how many lessons, sees the lesson titles in order, and knows trial and purchase are coming.

FIRST VIEWPORT: mobile 360: header, then the sheet on the wall: hook band, title, price line in the fold. Desktop: sheet 7 columns at start, the included half-sheet in 5 columns at end, tilted 1deg.

FORM: extension of the home hero board (main flyer plus side half-sheet). seed: none (pinned) "Extend the notice board" (Orel, 2026-12-13).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- What a guest sees per lesson (Kobi; default title only).
- Trial and purchase become live tabs in Sprints 6 and 7.
- Final copy (Kobi).
