---
name: אלפא דוג (Alpha Dog)
description: Kobi's trainer notice pinned to a near-black ink neighbourhood board, with two equal tear-off tabs for the two ways to work with him.
colors:
  paper: "#ffffff"
  ink: "#1c1215"
  paper-shade: "#f6f1f2"
  ink-muted: "#5e5458"
  perforation-line: "#d9cfd2"
  brand: "#96010b"
  brand-deep: "#7a0109"
  wall: "#190b0e"
  wall-ink: "#ebc9cf"
  tape: "#ece3e6"
typography:
  display:
    fontFamily: "Karantina, Assistant, sans-serif"
    fontSize: "clamp(3.25rem, 1.4rem + 5vw, 6rem)"
    fontWeight: 700
    lineHeight: 0.92
  headline:
    fontFamily: "Karantina, Assistant, sans-serif"
    fontSize: "clamp(2.75rem, 1.9rem + 3vw, 4.5rem)"
    fontWeight: 700
    lineHeight: 0.92
  title:
    fontFamily: "Karantina, Assistant, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 0.92
  body:
    fontFamily: "Assistant, Arial, Helvetica, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.625
  label:
    fontFamily: "Assistant, Arial, Helvetica, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.25
rounded:
  sheet: "2px"
  tab: "3px"
spacing:
  fringe-gap: "8px"
  perforation-gap: "12px"
  gutter: "16px"
  gutter-sm: "24px"
  sheet-pad: "24px"
  section: "80px"
  section-lg: "112px"
components:
  tear-tab:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.tab}"
    padding: "12px"
    height: "72px"
  tear-tab-hover:
    backgroundColor: "{colors.brand-deep}"
  tear-tab-paper:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.brand}"
    typography: "{typography.label}"
    rounded: "{rounded.tab}"
    padding: "12px"
    height: "56px"
  tear-tab-paper-hover:
    backgroundColor: "{colors.paper-shade}"
  header-tab:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.brand}"
    rounded: "{rounded.tab}"
    padding: "0 14px"
    height: "40px"
  sheet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "{spacing.sheet-pad}"
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.paper}"
    rounded: "{rounded.tab}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.brand-deep}"
  nav-link-wall:
    textColor: "{colors.paper}"
    padding: "8px 12px"
---

# Design System: אלפא דוג (Alpha Dog)

## Overview

**Creative North Star: "The Neighbourhood Notice Board"**

Kobi arrives as a trainer's notice pinned to a neighbourhood board and talks straight to the owner. The field is a near-black ink wall (a hint of red): header, hero, the two-doors band, the closing band and the footer all sit on it. Flat white printed sheets are taped to that wall, printed in two inks, near-black ink and logo red. The two primary actions are the tear-off tabs hanging from a perforated fringe at the foot of a sheet. They sit side by side, at the same size and fill.

Between wall bands, the page goes back to plain paper. A letter from Kobi and the course list are set straight on white, with heavy ink rules and no props. The system is mostly flat. Depth comes only from sheets lifting off the wall. The only prop is one strip of tape per sheet. There are no paper or cork textures and no pushpins. Text-bearing sheets never tilt more than 1deg.

Type works like a printed poster. Karantina 700, a condensed Hebrew poster face, is set big and tight for headings, with one key word printed in logo red. Assistant carries every line of reading text. The voice is Kobi's, first person. The visual system only gives that voice a board to hang on.

**Key Characteristics:**
- A logo red wall field with flat white sheets pinned on it, and plain paper sections between wall bands.
- Two inks on paper: ink for text, logo red for actions and the one key word.
- Tear-off tabs are the primary actions, always in an equal pair.
- One strip of tape per sheet is the only prop. Sheets tilt by 1deg or less.
- Karantina 700 headlines set tight (0.92 line height). Assistant for reading text.
- Focus is an ink ring on paper and a white ring on the wall.

## Colors

A two-ink print palette on a single near-black ink field, with logo red held back for identity marks.

### Primary
- **Logo Red** (brand): the action color. It fills tear-off tabs and primary buttons, prints the key word in a headline, sets text links and arrow links on paper, prints the hook of a course notice, and is used for text selection. Its contrast against paper is 9.1:1.
- **Pressed Red** (brand-deep): the hover and pressed fill for logo red actions only.

### Secondary
- **Logo Red** (logo-red): only for the logo and the rubber stamp. It is **provisional**: the value was sampled from a screenshot of Kobi's Instagram and will be replaced by the value from the vector logo when it arrives (decision #2). Never use it for actions, text links or UI state.

### Neutral
- **Notice-Board Wall** (wall): the field behind sheets in the header, the hero, the doors band, the closing band and the footer. Contrast with white text is 17:1.
- **Wall Pink** (wall-ink): secondary text set directly on the wall, such as the footer tagline, address and copyright (11.2:1).
- **Printed Paper** (paper): sheets, plain page sections, paper-tone tabs, dropdown panels and the mobile drawer.
- **Press Ink** (ink): body text and headings on paper, heavy 2px rules, and the focus ring on paper (18.6:1).
- **Faded Ink** (ink-muted): secondary text on paper, such as sublines, course descriptions and drawer group labels (7.3:1).
- **Rose Paper Shade** (paper-shade): hover fill on paper links and paper-tone tabs, photo slot background, scrollbar track.
- **Perforation Grey** (perforation-line): the dashed perforation, thin dividers and the photo slot inset frame. Never use it for text.
- **Tape** (tape): the tape strip, at 80% opacity.

### Named Rules
**The Logo red Is Action Rule.** A logo red fill means "press here". The fill is reserved for actions (tabs, buttons). Logo red text is limited to one key word per headline, sign-offs and links.

**The Sinking Fill Rule.** A logo red tab placed directly on the wall disappears into it. On the wall, tabs switch to the paper tone (white fill, logo red text).

**The Provisional Red Rule.** Logo red belongs to identity marks only, and its value is not final until the vector logo arrives.

## Typography

**Display Font:** Karantina 700 (falls back to Assistant, then sans-serif)
**Body Font:** Assistant (falls back to Arial, Helvetica, sans-serif)

**Character:** Condensed Hebrew poster lettering for headings, paired with a plain, open Hebrew sans for reading text. The page reads like a printed notice with a letter attached to it.

### Hierarchy
- **Display** (700, clamp(3.25rem → 6rem), 0.92): the hero headline only. Exactly one key word is printed in logo red.
- **Headline** (700, clamp(2.75rem → 4.5rem), 0.92): section headings.
- **Title** (700, about 2.75rem, 0.92): course names and notice titles. Door titles use 3rem and the free-trial half-sheet uses 3.5rem, which is the same role at board scale. A course hook is set in the same face at 2.25rem in logo red.
- **Body** (400, 1.125rem, 1.625): reading text. Measure is 46 to 62ch. The hero subline is 1.0625rem, rising to 1.25rem on desktop.
- **Label** (700, 1.0625rem, 1.25): tab labels, rising to 1.125rem from sm. Header tabs use 0.9375rem. Nav links are 600 weight.
- **Sign-off** (Karantina 700, 1.5rem in the hero, 2.25rem in the letter, line height 1, logo red): Kobi's handwritten-style sign-off at the end of a notice or letter.

### Named Rules
**The Poster Heading Rule.** Headings are always Karantina 700 set at 0.92 line height with balanced wrapping. Do not use other weights or faces for headings, and never set reading text in Karantina.

**The One Key Word Rule.** A headline may print one word in logo red and no more.

## Layout

The page is a stack of full-bleed bands that alternate between the wall and paper. The site container is 75rem wide, with a 16px gutter rising to 24px from sm. Wall bands use 80px vertical padding, and paper sections rise to 112px from sm.

On desktop the hero is a 12-column board. The main flyer spans 7 columns. The side column holds the free-trial half-sheet and the puppy-course notice, offset with small margins so they read as pinned separately. On mobile everything stacks into one column, and the flyer runs nearly full width on the wall.

Course rows share one fixed grid: a hook column (up to 14rem) and a column for the name and description, divided by 2px ink rules. The two doors use two equal columns from md.

Below xl, a sticky bottom bar on the wall carries both tabs in paper tone. It slides out of the way while the hero tab fringe is on screen, and the footer reserves 96px of bottom padding for it. From xl up, the header carries both actions instead. Anchor targets scroll to 5rem below the top to clear the sticky 64px header.

## Elevation & Depth

Depth means a sheet lifting off the wall, nothing else. Sheets, dropdown panels and the mobile drawer carry the sheet shadow. Sections set directly on paper are flat and use 2px ink borders for structure. The tape strip has its own faint contact shadow. The sticky bottom bar throws a shadow upward onto the content.

### Shadow Vocabulary
- **Pinned sheet** (`box-shadow: 0 1px 2px rgb(20 2 6 / 0.35), 0 14px 28px -10px rgb(20 2 6 / 0.55)`): every sheet, dropdown panel and the mobile drawer.
- **Peeled tab** (`box-shadow: 0 10px 18px -8px rgb(20 2 6 / 0.55)`): a tear-off tab while it is pressed.
- **Tape contact** (`box-shadow: 0 1px 2px rgb(20 2 6 / 0.2)`): the tape strip.
- **Bottom bar** (`box-shadow: 0 -8px 24px -12px rgb(20 2 6 / 0.6)`): the sticky bottom bar on mobile.

### Named Rules
**The Only Lift Rule.** Only paper lifts off the wall. Do not put shadows on elements that sit directly on paper sections.

## Shapes

Corners are almost square, like cut paper. Sheets use 2px corners. Tabs and buttons use 3px, and a tear-off tab rounds only its bottom corners, because its top edge is the perforation. The perforation is a dashed line in perforation grey (10px period, 2px tall), drawn as a gradient so the dashes stay even at any width.

The one round form is the rubber stamp: a 96px circle with a 3px logo-red border, a dashed outer ring, rotated -8deg. Photo slots are rectangles with a 1px inset frame set 8px inside the edge.

Rotation is a material property of pinned paper. Sheets tilt between -1deg and 1deg, alternating direction. The stamp and tape are the only elements that rotate further.

## Components

### Tear-off Tab (signature)
The primary action. It hangs from a perforated fringe and always appears in a pair, one for „לבדיקת התאמה לאילוף” and one for „לצפייה בקורסים”.
- **Shape:** bottom corners only (3px). The tab hangs below a 12px gap under the perforation, and paired tabs sit 8px apart.
- **Logo red tone (on a sheet):** logo red fill with white bold label, at least 72px tall, with equal flex widths. From sm a 24px line icon sits before the label (a clipboard with a check, or a screen with a play mark).
- **Paper tone (directly on the wall):** white fill with logo red label, used in the sticky bottom bar at 56px tall.
- **Free start (home page hero and closing sheet, Orel 2027-01-01):** `<TabFringe free>` puts one full-width logo red tab, „להתחיל עכשיו עם 5 שיעורים חינם”, above the two doors, which print there as an equal outlined pair (2px logo red border, red label, 56px tall). Everywhere else the filled pair stays. On mobile the sticky bottom bar on that page carries the free start alone, so the first screen always offers it.
- **Hover:** the fill darkens. With a fine pointer, the tab tilts 1.2deg from its top corner and drops 1px. Odd and even tabs tilt in mirrored directions.
- **Pressed:** the tab peels, rotating 4deg and dropping 4px, with the peeled-tab shadow (260ms, cubic-bezier(0.16, 1, 0.3, 1)). Under reduced motion there is no transform and no transition.

### Header Tab Pair
The two actions as small paper tabs hanging from the header bar from xl up: white fill, logo red bold 0.9375rem label with a 20px icon, 40px tall, bottom corners rounded at 3px. On hover the fill changes to paper shade.

### Buttons
- **Shape:** near-square (3px).
- **Primary:** logo red fill, white bold label, 48px tall with 24px side padding (a small size is 40px tall with 16px padding). Hover fill is brand-deep.
- **Secondary:** a 2px logo red border with logo red label. Hover fill is paper shade.
- Tabs carry the two primary actions. Buttons are for single, standalone actions such as "back to home" on the 404 page.

### Arrow Link
Bold underlined text (2px decoration, 0.2em offset) with a small chevron pointing to the end of the reading line, which is left in RTL. On hover the chevron moves 2px further. It is logo red on paper and white on the wall. Use it for every secondary "read more" or "all courses" path.

### Sheets / Containers
- **Corner Style:** 2px.
- **Background:** paper with ink text. A sheet resets the focus ring to ink even when it sits on the wall.
- **Shadow Strategy:** the pinned-sheet shadow (see Elevation & Depth).
- **Prop:** one tape strip, 96 x 28px, centred on the top edge, rotated -3deg.
- **Internal Padding:** 24px, rising to 32px on large flyers. Tilt stays within ±1deg.
- **Paper-section box:** a 2px ink border with no shadow and no tape, for content set directly on paper (for example, "what each course includes").

### Course Notice
A fixed three-tier notice: problem hook, course name, then what you get. As a row on paper, it uses the hook-and-content grid between 2px ink rules. As a sheet on the wall, the hook sits in a paper-shade band under a 2px ink rule, printed in logo red Karantina at 2.25rem. From the database, the hook tier is the course's audience line, written as the owner's problem („גור חדש בבית?”), never a category tag; the third tier is the bold price · lesson-count line (decisions.md #27). Whole-shekel prices print without decimals („349 ₪”).

### Navigation
- **On the wall:** white links at 600 weight with 8px x 12px padding. Hover adds a 10% white wash. The menu button is 44px.
- **Dropdown panels and drawer:** paper panels with the pinned-sheet shadow and ink links. Link hover is paper shade.
- **Behaviour:** Escape closes the innermost menu and returns focus to its trigger. A click outside closes everything.
- **Mobile:** the drawer drops below the 64px header and scrolls inside the viewport height.
- **Scroll morph (lg and up):** past 32px of scroll the full-width bar becomes an inset bar, moved 16px down (a transform), at most 62rem wide, with 3px corners, a hairline white border at 22% and a 52px height (64px at rest); the logo badge eases from 40px to 34px with it. It takes 220ms on the site's ease-out. The `<header>` keeps a fixed 64px slot and only the panel inside it morphs, so the page never moves: resizing the slot itself made scroll anchoring pull the scroll position back under the trigger and the bar flickered near the top. There is no shadow, because only paper lifts off the wall. Mobile keeps the full-width bar. Reference: 21st.dev Header 2.
- **Glass when scrolled (all widths):** the bar's fill changes from the opaque wall to a slightly brighter warm near-black, `#2a1418` at 80%, with a 14px blur and 1.2 saturation, over 220ms. Over a white section, white text on it stays above 4.5:1. It is the one translucent surface; the wall stays opaque everywhere else. Browsers without `backdrop-filter` get an opaque `#2a1418`.
- **Menu button and drawer:** the burger curls into an X over 300ms. The drawer scales from 95% and fades over 200ms, and stays out of the tab order while closed. Reduced motion makes every one of these changes instant.

- **Account links (header):** guests see הרשמה and התחברות; a signed-in student sees הלמידה שלי and החשבון שלי; an admin sees ניהול and החשבון שלי. They read the session inside a Suspense boundary, with the guest links as the fallback, so the header stays in the static shell.

### Auth Sheet
One white sheet with one tape strip, no tilt, centred on the wall at up to 28rem (nearly full width on a phone), alone on the wall. Inside: a Karantina title at about 3-3.75rem and one muted line, then the fields, one full-width logo-red primary button, and below a hairline the other way in as an arrow link.

### Form Field
A label above (Assistant 600, 1.0625rem), then the input on a 2px rule with no box: secondary ink at rest (7:1 on paper, so the field boundary passes 3:1), ink on focus, logo red when invalid. 48px tall, 18px text. A hint sits below in muted text; an error sits below in logo red with a circled-exclamation icon and a written reason, linked through `aria-describedby`. Email inputs are LTR and end-aligned; password inputs carry a הצגה / הסתרה toggle with `aria-pressed`.

### Form Message
A whole-form message in a full 2px border, square corners, never a side bar: logo red with `role="alert"` for errors, ink with `role="status"` for confirmations.

### Area Page
Signed-in pages (/learn, /account, /admin and its sections) on plain paper: a Karantina title in the static shell, then a 62ch column read behind a Suspense boundary. Lists use the course-row rules: 2px ink at the top and bottom, hairlines between rows, a logo-red chevron on rows that are links. The admin menu is a paper-shade bar under the header, on one row that scrolls sideways on a phone, with צפה באתר kept at its end.

### Rubber Stamp
The logo-red stamp described in Shapes, carrying two lines: the numeral in Assistant 800 (Karantina's hooked 7 reads as a Hebrew ד or ר) and the label in Karantina. It holds confirmed facts only (currently, 7 years). In the hero it sits over the corner of the photo slot.

### Photo Slot
The placeholder for an approved photo: a paper-shade field with an inset 1px frame, a camera line icon and a muted label that is also its accessible name. When photos arrive it is replaced by the real image, and the Hebrew alt text is kept.

### Focus
A 3px outline offset 2px, coloured through the `--focus-ring` variable. It is ink on paper, and the `on-wall` region sets it to white. Any paper surface placed on the wall resets it to ink. A paper tab set straight on the wall (header tabs, sticky bar) draws its ink ring inset (offset -5px), on the paper, so it never lands on the wall or runs past the bar's edge.

### Video Panel (admin lesson page)
A paper-section box (2px ink border, no shadow, no tape) in the Area Page column, stacked in one order at every width: status line, 16:9 frame, then actions.
- **Status line:** Assistant 700 at 1.25rem behind a 12px dot: an ink fill while something is live or in progress, an ink ring when there is no video, logo red (with the written reason under it) only for a failure. A muted line beneath explains what happens next. The title, line and any refresh result sit in one `aria-live` region, and the line takes focus when the button that was pressed disappears.
- **Frame:** the lesson player, or a paper-shade field with a 1px perforation-grey frame inset 8px and one muted line (photo-slot language).
- **Uploading:** the frame shows the percentage in Karantina at 4.5rem over a 2px ink rule on perforation grey, filling toward the end of the reading line (`role="progressbar"`). Pause/resume is a secondary button, with "keep this screen open" in muted text under it.
- **Actions:** at most one logo-red primary per state, for that state's next step (upload, upload again, or refresh status). Replacing a live video is only a secondary button. "Upload again" beside refresh is set as an arrow-link-style text button.
- **Messages:** the page's notices and client errors follow the Form Message rules. A provider's English error text is isolated in `<bdi>` on its own line.

### Lesson Player
Video.js v10's packaged Compat skin with HLS, shared by the admin preview and the student lesson page. Only its public properties are themed: 2px corners, logo red accent with white on it, Assistant, and a white focus ring (it is drawn on the dark video, where ink would vanish). Labels come from the Hebrew pack; the player group is named after the lesson. In RTL the controls keep their order and the timeline runs left to right. A failed load shows a Form Message-style alert with a "reload page" text button, since an expired signed link is the usual cause. A notice-board skin is later work.

### Content admin (Sprint 4, checkpoint b)
Courses and lessons are edited on Area Pages. Every new part reuses the Video Panel and course-row language; there are no new tokens.
- **Content list** (`/admin/courses`, and the lesson list on the course editor): a ruled index in display order, with 2px ink rules at the top and bottom and hairlines between rows. Each row is a link: the title in Assistant 700 at 1.25rem and a logo-red chevron. Under the title, one muted line shows the status dot, the status word and its facts (price, lesson count, video state), joined with a non-breaking "·" so a wrapped line never starts with a separator. Up/down are two 44px square buttons with a 2px ink border at the row's end. At an edge they turn perforation grey, using `aria-disabled` so they keep focus, and each move is announced. Archived rows sit in a collapsed `<details>` section at the end, with no reorder buttons. There is no drag and drop.
- **Status strip** (top of each editor): a 2px ink box, the same as the Video Panel. It shows the Video Panel dot (an ink fill when published, an ink ring otherwise), the status word in Assistant 700 at 1.25rem and a muted line saying what the status means. The actions follow the design table. Publish is the only logo-red primary, unpublish and restore are secondary, and archive is a logo-red underlined text button. Archive, and publishing a lesson with no video, open an inline confirm panel in a full 2px logo-red border. The panel takes focus when it opens, and Escape closes it and returns focus to the button that opened it. Locked actions use `aria-disabled` and `aria-describedby`, which point at their reason: no price, a video still processing, or unsaved changes. A link such as "תצוגה מקדימה" may sit at the foot of the strip.
- **Unsaved-changes note** (Orel, 2026-12-13): while the editor's form has unsaved changes, the strip shows an ink-bordered Form Message-style note and locks its status actions until the form is saved.
- **Editor forms:** Form Field rules. Long text, such as a description or lesson text, uses a bordered textarea: a 2px muted box that turns ink on focus and logo red when invalid, because a bare rule gives nothing to type into. Slugs are LTR and end-aligned. One full-width "שמירה" primary ends the form. Back links sit above the Karantina title (`AreaPage` `lead`). Save buttons name what they save ("שמירת פרטי הקורס", "שמירת פרטי השיעור").
- **Area band** (Orel, 2026-12-13): a second job on the same page gets its own full-width zone, paper shade under a 2px ink rule (`AreaBand`). The course editor uses it for "השיעורים בקורס", so the course details and the lessons never read as one form.
- **Add, on demand:** "new course" and "new lesson" are one secondary button with a plus icon ("קורס חדש", "הוספת שיעור"). It opens the form inline (a course asks for title and address, a lesson only for its title; its address is automatic, decisions.md #25), in a 2px ink box on paper. The first field takes focus, and Escape or "ביטול" closes the form and returns focus to the button.
- **Files panel** (lesson editor): a Karantina heading, then a paper-section box like the Video Panel under it. Inside: the rule line, then ruled rows with the file name (in `<bdi>`), type · size, and "פתיחה" / "הסרה" text buttons, then the upload as a secondary button, hidden at two files. Remove confirms inline, focusing the question rather than the destructive button.
- **Preview banner** (`/admin/courses/[id]/preview`): a paper-shade band with a 2px ink rule under it. It holds a bold "תצוגה מקדימה." and one line on what guests see, with a "חזרה לעריכה" arrow link. Under it, `CourseView` renders exactly as on the public course page (see "Public catalog").

### Public catalog (Sprint 4, checkpoint c)
An extension of the notice board; no new tokens.
- **`/courses`:** paper section, Karantina title and one muted line, Course Notice rows (7 columns) and the 2px ink "בכל קורס" box (4 columns from column 9), as in the home courses section. Empty state: one muted line between 2px ink rules.
- **Course page** (`CourseView`, `/courses/[courseSlug]`): a wall band holding the course as one taped sheet (7 columns): the hook band, a Karantina title, the bold price · lesson-count line, the description in Assistant at 62ch, then a perforated fringe with the trial and purchase pair. Beside it, the "בכל קורס" checklist on a half-sheet tilted 1deg (5 columns). Below on paper, "השיעורים בקורס" as numbered rows between 2px ink rules with hairlines between rows, then a "לכל הקורסים" arrow link.
- **Placeholder tabs:** in the admin preview, and for the purchase of a course without a price, a tab prints at full tab size in paper shade with muted bold labels, no logo red (logo red means "press here"), and not focusable, with a muted note above the perforation.
- **Live purchase tab (Sprint 7):** on the public course page, when the course has a price, the purchase tab becomes a real link to `/checkout/[courseSlug]`, filled in logo red with white bold "לרכישה" (hover: brand hover), at the same tab size and bottom-only rounding. The trial tab is a live outlined link to `/free` on every public course page. The admin preview keeps both tabs printed.
- **No-access screen (`/learn/[courseSlug]`, Sprint 7):** one line "אין לך כרגע גישה לקורס הזה.", then a primary "לרכישה" button (only when the course has a price) beside a "לעמוד הקורס" arrow link. A student with access sees "לקבוצת הוואטסאפ של הקורס" as a red text link above the lessons when the course has a group.
- **Home:** the hero course notice shows the first published course and is hidden when none is published; the "לכל הקורסים" link next to the courses section hides while the list is empty.

### Articles (Sprint 4, checkpoint d)
An extension of the notice board and of the content admin; no new tokens.
- **Article page** (`ArticleView`, `/articles/[slug]`, also Kobi's preview): a wall band holding the article as one taped sheet, 50rem wide and centred, with no tilt (a long text sheet stays straight). Inside it: a Karantina title (clamp 2.75 to 4.5rem), the muted date, the cover at full sheet width in 3:2 (the sheet's padding pulled back), the body in Assistant 1.125rem / 1.625, then the share button (secondary), a bold lead line and the perforated `TabFringe` with both logo-red tear-off tabs. The article's call to action is always the equal door pair, never a lone assessment button. Title, date, body, share and lead share one 34rem column, so they keep one start edge. A "לכל המאמרים" arrow link sits on the wall below the sheet.
- **`/articles`:** paper section, Karantina title and one muted line, then a ruled index (2px ink at top and bottom, hairlines between rows). Each row is one link: a 4:3 cover at the start side (6rem, 10rem from sm; with no cover, a paper-shade slot with the Photo Slot's inset 1px frame and no label), the muted date, a Karantina title (2.25rem from about 1000px, easing to 1.875rem below it because the column beside the cover is about 200px wide at 360), the summary in muted Assistant clamped to three lines, and a logo-red chevron. Empty state: one muted line between 2px ink rules.
- **Share button:** a secondary button with an upload-arrow icon. It opens the phone's share sheet, or copies the address and says "הקישור הועתק" in an `aria-live` line beside it. Closing the share sheet says nothing.
- **Admin** (`/admin/articles`, `/admin/articles/[id]`): the content-list rows without up/down (articles sort newest first), and the course editor's status strip and form. The archived line says the article left the site, with no purchases to keep. Publish is blocked while the body is empty. The summary textarea is 3 rows with a muted tabular counter under it ("0 מתוך 200 תווים", bold at the limit). The body textarea is 18 rows. The cover is a 2px ink `fieldset` with a legend: the image in 3:2, "העלאת תמונה" / "החלפת התמונה" as a secondary button, "הסרת התמונה" as an underlined text button, and the alt field ("מה רואים בתמונה"), shown only when there is a cover. An uploaded or removed cover takes effect when the form is saved, and a status line says so meanwhile.
- **Preview banners** (courses and articles): marked `data-no-sticky-doors`, so the door pair never covers the "חזרה לעריכה" link at the banner's end.

## Do's and Don'ts

### Do:
- **Do** show the two primary actions as an equal pair everywhere they appear: the same size, fill and treatment, side by side.
- **Do** reserve the logo red fill for actions.
- **Do** switch tabs to the paper tone when they sit directly on the wall.
- **Do** give every sheet exactly one tape strip and keep text-bearing sheets within ±1deg.
- **Do** set headings in Karantina 700 at 0.92 line height and reading text in Assistant at 1.125rem / 1.625.
- **Do** route focus colour through `--focus-ring`: ink on paper, white on the wall.
- **Do** use logical (start/end) placement and point directional arrows toward the end of the reading line.
- **Do** keep operate surfaces (/learn, /account, /admin) on this palette and type, but drop the notice-board props there: no wall-and-sheet staging, tape, tilt, stamps or perforated tab fringes. The one exception is the auth sheet (/login, /register, /forgot-password, /reset-password), which Orel pinned as one taped sheet on the wall on 2026-11-29.
- **Do** keep task screens free of both door pairs: pages marked `data-no-sticky-doors` hide the sticky bottom bar and the header tabs, so nothing covers the form's own action or the admin menu.

### Don't:
- **Don't** make one primary action visually louder than the other, or show one without the other.
- **Don't** use logo red as a decorative fill or a background tint, and don't place a logo red tab directly on the wall.
- **Don't** use logo red for anything except the logo and the stamp, and don't treat its current value as final.
- **Don't** add paper, cork or grain textures, pushpins, or props beyond one strip of tape.
- **Don't** rotate a text-bearing sheet beyond 1deg.
- **Don't** use perforation grey for text.
- **Don't** put stamp claims, stories or proof on the board unless Kobi has confirmed them.
- **Don't** use the dark tactical full-bleed photo hero with a lone red button, the category default this system was built to refuse.

## Brand update, 2026-11-28

- The brand colour is Kobi's logo red `#96010b` (Orel's decision, replacing bordeaux `#6e1226`). The wall is `#190b0e` (19.2:1 with white); wall-ink `#ebc9cf` is 12.6:1 on it. `--color-logo` is now the same token as `--color-brand`.
- **Logo badge** (`src/components/logo.tsx`): a 40px white paw on a logo-red circle with a 2px white ring (34px in the scrolled bar from lg), followed by the Karantina wordmark at 2rem; the link keeps a 44px tap target. The paw is `public/alpha-dog/logo-paw-white.png`, a 160px white-on-transparent asset derived from Kobi's `alpha-dog-logo-paw.jpeg` (its origin is embedded in the file). The vector logo is still pending.
- **Photos are real** and come from Kobi's assets in `public/alpha-dog/`: the hero uses `kobi-crouching-with-malinois-graffiti-wall.jpeg`; the "נעים להכיר" letter uses `kobi-hugging-dog-park-selfie.jpeg`. Prong-collar photos and the one showing Kobi's phone number are not used.
