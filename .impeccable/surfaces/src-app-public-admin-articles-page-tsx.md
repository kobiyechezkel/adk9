---
version: 1
slug: "src-app-public-admin-articles-page-tsx"
primary_target: "src/app/(public)/admin/articles/page.tsx"
related_targets: []
---

## Scope

`/admin/articles`, Sprint 4 checkpoint (d), Mode: **Operate**. Extends the admin Area Page and the `/admin/courses` list; no concept round. Spec: `docs/designs/sprint-4-content.md` §5, item 29.

Audience: Kobi on his phone. Job: see every article with its status, open one, create one (title and address). Articles have no manual order: newest first by creation, no up/down. Archived ones in the collapsed section at the end.

## Direction contract

THESIS: the same printed index as the course list, sorted by time instead of by hand. Refuses a blog-CMS table with columns and filters.

OWN-WORLD: Area Page on paper, `ContentList` rows without move buttons: title, then status dot, status word, published date or "לא פורסם", cover yes/no, on one muted line; logo-red chevron. "מאמר חדש" secondary with plus opens the inline title and address form.

STORY: Kobi sees what is live, opens a draft to finish it, or starts a new one.

FIRST VIEWPORT: mobile 360: admin bar, title "מאמרים", the list, then the "מאמר חדש" button.

FORM: extension of the admin courses list (DESIGN.md › Content admin). seed: none (pinned) "/admin/articles list (reuse ContentList without move, NewItemForm)" (the request, Orel 2026-12-13).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Final Hebrew copy (Kobi).
