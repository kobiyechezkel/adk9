---
version: 1
slug: "src-app-public-page-tsx"
primary_target: "src/app/(public)/page.tsx"
related_targets: []
---

## Scope

Home page `/` (public). Mode: **Persuade**. Approved by Orel 2026-11-26 via shape round.

Audience: a dog owner with a problem dog, usually on a phone, frustrated. Job: pick one of two equal doors — „לבדיקת התאמה לאילוף” (`/training-assessment`) or „לצפייה בקורסים” (`/courses`). Proof: Kobi's first-person voice, 7 years (only confirmed fact), the free 5-lesson trial. Constraints: nav from `src/config/site.ts` unchanged; STSK9 used for section order only; all copy is placeholder until Kobi approves; no stock/generated photo of Kobi; stories/articles stay hidden until approved.

Open: vector logo file (#2, logo red sampled #96010B is provisional), dedicated photo of Kobi crouching with a dog at eye level, 3:2 + portrait crop (#2), copy approval.

## Direction contract

THESIS: Kobi arrives as a trainer's notice pinned on the neighbourhood board, talking straight to the owner; the two tear-off tabs ARE the two actions, side by side, same size. Refuses the category default: dark tactical full-bleed photo hero with a lone red button.

OWN-WORLD: deep bordeaux wall #3A0A14 as the field (header, hero wall, closing, footer); flat white printed sheets in two inks, ink #1C1215 and bordeaux #6E1226; dashed perforation line above tab fringes; one strip of tape per sheet as the only prop; Karantina 700 display set big and tight, Assistant for text; bordeaux fill reserved for actions and the active thing; no paper/cork textures, no rotation on text-bearing sheets beyond 1deg.

STORY: owner recognises their problem in the headline, meets Kobi (first person, 7 years), sees the two ways to work with him and the free 5-lesson trial, tears a tab.

FIRST VIEWPORT: mobile — bordeaux header (logo start, menu end), one white flyer nearly full width on the wall: photo slot 16:10, name line, Karantina headline with "סדר" in bordeaux, perforation, two half-width 72px tabs inside the fold; sticky bottom bar with both tabs once the hero leaves. Desktop — wall full bleed; main A4 flyer at start ~55% width with photo, 112px headline, subline, tab fringe; end side: half-sheet „5 שיעורים חינם” → /free, and the puppy-course notice cut by the fold. Header carries both actions as a small equal tab pair.

FORM: neighbourhood notice board with tear-off tabs, candidate 6 of my 7 grounded directions; seed:c5806bb27823f606. Raises: bordeaux reserved for action (paper automata); fixed three-tier course notice: problem hook / course name / what you get (pulp rack); one fixed row grid for course and lesson rows (split-flap); state never by colour alone (silk canopy). Signature interaction: a pressed tab peels slightly along its perforation before navigating; none under reduced motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Revision, 2026-12-13 (checkpoint c, Orel)

The hero course notice now shows the first published course from the database (audience line as the hook, title, price · lesson count, link) and is hidden when none is published (decisions.md #27). Being short, it sits fully above the fold on desktop rather than cut by it; accepted as an adaptation.
