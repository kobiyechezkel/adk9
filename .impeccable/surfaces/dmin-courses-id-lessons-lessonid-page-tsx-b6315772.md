---
version: 1
slug: "dmin-courses-id-lessons-lessonid-page-tsx-b6315772"
primary_target: "src/app/(public)/admin/courses/[id]/lessons/[lessonId]/page.tsx"
related_targets: ["src/app/(public)/admin/courses/[id]/lessons/[lessonId]/video-panel.tsx","src/components/lesson-player.tsx","src/app/(public)/admin/courses/[id]/lessons/[lessonId]/lesson-form.tsx","src/app/(public)/admin/courses/[id]/lessons/[lessonId]/files-panel.tsx"]
---

## Scope

Admin lesson page `/admin/courses/[id]/lessons/[lessonId]`, Sprint 4: the lesson title and the video panel (`video-panel.tsx`), with the shared `LessonPlayer` (`src/components/lesson-player.tsx`, reused on the Sprint 6 student lesson page). Sprint 4 checkpoint (b) adds, above the video panel: a back link to the course, the status strip (same as the course editor: dot, word, actions, unsaved-changes guard; publish disabled while the latest video attempt is pending, a warning when publishing with no video), the lesson form (title, slug, text in the bordered textarea) and the files panel (up to two PDF/PPT/PPTX, 20 MB: list with open and remove, upload hidden at two, "מעלה…" during upload). Spec: `docs/designs/sprint-4-content.md` items 16–19. Mode: **Operate**. It extends the admin Area Page (DESIGN.md › Area Page): no new world, no concept round. Spec: `docs/designs/lesson-video-pipeline.md` steps 10, 10b and 10d.

Audience: Kobi, non-technical, on his phone, uploading an edited lesson file (MP4/MOV, up to 2 GB) and checking that it went live. It happens a few times a week around launch, then rarely. Job: put a video on a lesson, see whether it's processing, live or failed, and fix a failure without help. Constraints: Hebrew RTL, logical utilities, 360px and 390px, keyboard access, one `aria-live` region for status changes, copy is draft until Kobi approves. Mux ids never reach the client.

States (from `panelState`): none, uploading, processing, ready, failed, replacing. In failed and replacing, the current video stays in the player.

Decisions by Orel, 2026-12-01: stack order is status, then player, then actions; logo-red primary goes only to the state's next step; uploading shows a large percentage over a filling rule.

## Direction contract

THESIS: the panel is a status notice first. Kobi reads one line that says where his video stands, then sees the proof (the player), then the one next step. It refuses the category default of a dashboard card grid with badges, a drag-and-drop dropzone, and a row of equal buttons.

OWN-WORLD: plain paper Area Page, ink text, and a Karantina lesson title. The panel is a paper-section box (2px ink border, no shadow, no tape). The status line is Assistant 700 with a small filled dot: ink for processing, logo red only for failed (always with the written reason). The player sits in a 16:9 frame; when there's no video, the frame is a paper-shade field with an inset 1px frame and a muted line (photo-slot language). Buttons per DESIGN.md: at most one logo-red primary per state, an outlined secondary, and arrow links for "upload again". Notices use the Form Message rules: an ink border for status, logo red with role=alert for errors.

STORY: Kobi opens the lesson and knows within a second whether the video is live. He uploads from his phone, watches the percentage climb with the screen held awake, sees "מעבד" after the upload, taps refresh or comes back later, and finds the video playing. If something fails, he reads why and taps upload again. A live video keeps playing the whole time.

FIRST VIEWPORT: mobile 360. Admin bar, then the Karantina lesson title (about 3rem), then the panel's status line and short sub-line, then the 16:9 player or placeholder at full column width. The primary action sits directly under the frame inside the fold; secondary actions follow on the next row. While uploading, the frame area shows the percentage in Karantina at about 4.5rem over a 2px ink rule filling toward the reading end, with pause/resume as a secondary button and "keep this screen open" under it. Desktop: the same single column at most 62ch wide, no side-by-side.

FORM: extension of the established admin Area Page, stacked status → player → action. seed: none (pinned) "Status, player, actions" (Orel's answer, 2026-12-01).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Checkpoint (b) addition

Stack at every width: back link, title, status strip, lesson form with Save, files panel (a paper-section box like the video panel: one ruled row per file with its name, type and size, "פתיחה" and "הסרה" text buttons; the upload is a secondary button with the rule under it), then the unchanged video panel. Remove confirms inline. seed: none (pinned) "Status strip on top" (Orel, 2026-12-13).

## Unresolved

- Player skin language and RTL: Video.js v10 docs check in step 10b; native `<video>` fallback if Hebrew labels or the RTL control bar fail (Orel decides, recorded in #22).
- Final Hebrew copy for statuses, the no-video warning and errors: draft until Kobi approves.
