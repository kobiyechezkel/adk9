---
version: 1
slug: "src-app-public-courses-page-tsx"
primary_target: "src/app/(public)/courses/page.tsx"
related_targets: []
---

## Scope

`/courses` (public), Sprint 4 checkpoint (c), Mode: **Persuade**. Spec: `docs/designs/sprint-4-content.md` §7, item 22. Extension of the home page's courses section; no concept round (Orel, 2026-12-13).

Audience: a dog owner choosing how to learn with Kobi, usually on a phone. Job: see every published course with who it is for, price and lesson count, and open one. Data: published courses only, through the cached session-less read (`src/lib/catalog.ts`). The hook tier is the course's audience line (Orel, 2026-12-13). Empty state while nothing is published. Copy is draft until Kobi approves.

## Direction contract

THESIS: the course list is the home page's course notices given a page of their own: problem hook, name, what you get, on ruled paper. Refuses the grid of same-size course cards with a thumbnail and a buy button.

OWN-WORLD: plain paper section, Karantina page title, Course Notice rows between 2px ink rules (hook column in logo red Karantina, name, then price · lesson count and an arrow link), and the 2px ink "בכל קורס" box at the end side on desktop.

STORY: the owner reads the hooks, finds the one that names their dog, sees price and size, taps through to the course.

FIRST VIEWPORT: mobile 360: title, one muted line, then the first course row (hook, name, price line, link) above the fold. Desktop: rows in 7 columns, the included box in 4 columns from column 9.

FORM: extension of the home courses section (Course Notice rows). seed: none (pinned) "Extend the notice board" (Orel, 2026-12-13).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Final copy (Kobi).
