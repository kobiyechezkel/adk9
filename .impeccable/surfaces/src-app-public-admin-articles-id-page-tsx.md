---
version: 1
slug: "src-app-public-admin-articles-id-page-tsx"
primary_target: "src/app/(public)/admin/articles/[id]/page.tsx"
related_targets: ["src/app/(public)/admin/articles/[id]/article-form.tsx","src/app/(public)/admin/articles/[id]/cover-upload.tsx"]
---

## Scope

`/admin/articles/[id]` and its preview `/admin/articles/[id]/preview`, Sprint 4 checkpoint (d), Mode: **Operate**. Extends the course editor; no concept round. Spec: `docs/designs/sprint-4-content.md` §5, §6, item 30.

Audience: Kobi on his phone, writing or pasting an article. Job: title, address, optional summary (with a counter, 200), cover image and its description (required with a cover), body; save; publish, unpublish, archive; preview. Publishing is blocked while the body is empty or there are unsaved changes. The cover uploads straight to Storage and becomes the cover when the form is saved.

## Direction contract

THESIS: the course editor's status strip and one plain form, with the cover as a paper-section panel inside the form. Refuses a rich-text WYSIWYG and a media library.

OWN-WORLD: Area Page, "כל המאמרים" back link, Status strip (noun "המאמר", archived line without purchases), "תצוגה מקדימה" link; Karantina "פרטי המאמר"; Form Field rules; the summary counter as a muted tabular line under the field; cover panel: 2px ink box with the image at 3:2 or the Photo Slot, "העלאת תמונה" / "החלפת תמונה" secondary, "הסרת התמונה" text button, then the alt field; body as the bordered textarea; one full-width "שמירת המאמר" primary. Preview: the course preview banner over `ArticleView`.

STORY: Kobi writes, adds a picture and says what is in it, saves, previews, publishes.

FIRST VIEWPORT: mobile 360: back link, title, status strip with its actions, the form heading.

FORM: extension of the course editor (DESIGN.md › Content admin). seed: none (pinned) "/admin/articles/[id] editor (StatusStrip with article archive copy, form: title, slug, summary with counter (SUMMARY_MAX 200), cover upload + alt text, body textarea; preview page /admin/articles/[id]/preview with banner like course preview)" (the request, Orel 2026-12-13).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Final Hebrew copy (Kobi).
