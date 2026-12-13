---
version: 1
slug: "src-app-public-admin-courses-id-page-tsx"
primary_target: "src/app/(public)/admin/courses/[id]/page.tsx"
related_targets: ["src/app/(public)/admin/courses/[id]/course-form.tsx","src/components/course-view.tsx","src/app/(public)/admin/courses/[id]/preview/page.tsx"]
---

## Scope

`/admin/courses/[id]` (course editor and lesson list) and `/admin/courses/[id]/preview` (CourseView with a preview banner), Sprint 4 checkpoint (b), Mode: **Operate**. Spec: `docs/designs/sprint-4-content.md` §4–§6, items 11, 12, 14, 15. `CourseView` (`src/components/course-view.tsx`) is shared with the public `/courses/[courseSlug]` page in (c), where its public styling is designed; now it is a plain paper layout with the right content and order.

Audience: Kobi on his phone. Job: write the course details (title, slug, description, audience, price in shekels), publish, unpublish, archive or restore, order and add lessons, and preview what guests will see. Rules: publish disabled with a reason when there is no price; slug-change warning while published; archive confirmed in an inline panel (Escape closes and returns focus); status buttons disabled with a note while the form has unsaved changes (Orel, 2026-12-13).

## Direction contract

THESIS: the editor is a status notice above a printed form. Kobi first reads one line saying whether the course is live, then edits fields on ruled lines, then saves. It refuses the settings-page grid of boxed inputs, the toggle switch for "published" and the modal confirm.

OWN-WORLD: Area Page paper. A status strip in a 2px ink box: Video Panel dot plus the status word in Assistant 700 1.25rem, a muted line on what it means, then that state's actions (publish is the only logo-red primary; the others are secondary; archive is an arrow-style text button that opens an inline confirm panel in a full 2px logo-red border). Fields are the Form Field rule inputs; long text uses the bordered textarea. Lesson list repeats the courses index rows.

STORY: Kobi sees "טיוטה", fills the price, saves, taps פרסום, sees "מפורסם" and the preview link; later he adds a lesson by title and slug and lands in its editor.

FIRST VIEWPORT: mobile 360. Back arrow link to courses, Karantina course title, the status strip with its actions and the preview link, then the first fields. Desktop: same 62ch column.

FORM: extension of the admin Area Page and Video Panel language. seed: none (pinned) "Status strip on top, plus an unsaved-changes guard" (Orel, 2026-12-13).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Revision, 2026-12-13 (Orel)

Clearer, simpler: the lessons move to a full-width paper-shade band (`AreaBand`) under a 2px ink rule, below the course details; Save reads "שמירת פרטי הקורס"; "new lesson" (and "new course" on the list) is one "הוספת שיעור" button that opens the form inline. Lessons get their address automatically (lesson-<n>, decisions.md #25); the lesson editor keeps it under a collapsed "הגדרות מתקדמות" with the full /learn/<course>/<lesson> address shown.

## Unresolved

- Public CourseView styling: checkpoint (c).
- What a guest sees per lesson (Kobi; default title only).
- Final Hebrew copy is draft until Kobi approves.
