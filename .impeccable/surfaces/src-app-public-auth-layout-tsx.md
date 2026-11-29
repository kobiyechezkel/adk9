---
version: 1
slug: "src-app-public-auth-layout-tsx"
primary_target: "src/app/(public)/(auth)/layout.tsx"
related_targets: ["src/app/(public)/(auth)/login/page.tsx","src/app/(public)/(auth)/register/page.tsx","src/app/(public)/(auth)/forgot-password/page.tsx","src/app/(public)/(auth)/reset-password/page.tsx"]
---

## Scope

Auth pages `/login`, `/register`, `/forgot-password`, `/reset-password` (public, route group `(auth)`), plus guarded stubs `/learn`, `/account`, `/admin` (+ admin sub-pages). Mode: **Operate**. Approved by Orel 2026-11-29: Supabase Auth (not Clerk), one sheet pinned on the wall, register asks name + email + password + required consent, stubs show a greeting and the right links.

Audience: a dog owner on a phone, often arriving from a course or trial link with a `next` destination; Kobi on his phone for `/admin`. Job: sign in or create an account in under a minute and land back where they were going. Constraints: Hebrew RTL, Supabase Auth with email confirmation off in dev (on before launch), server actions with server-side validation, generic error on a bad login, no account enumeration on password reset, copy is draft until Kobi approves, terms and privacy texts still pending (#15).

## Direction contract

THESIS: signing in is filling in the notice: one white sheet taped to the near-black wall carries the whole task, nothing else on the wall. Refuses the category default of a centered grey card with a logo on a blank page, and the split screen with a stock photo.

OWN-WORLD: near-black wall #190b0e field; one flat white sheet with one strip of tape, no tilt (it carries a form); Karantina 700 title, Assistant body; fields as a label above a 2px rule (secondary ink at rest, 7:1 against paper so the field boundary passes WCAG 1.4.11; ink on focus; logo red when invalid), no boxed inputs; one full-width logo-red submit; secondary paths as underlined arrow links on paper; errors in logo red with a written reason, never colour alone.

STORY: the visitor sees which notice this is (title + one line), fills two to four fields, submits once, and lands on their `next` page, or on /learn (/admin for Kobi). If something fails they read why and what to do next on the same sheet.

FIRST VIEWPORT: mobile 360: header, then the wall with the sheet starting about 24px below the header, nearly full width; title, one line, fields and the submit all inside the fold for login; register's consent and submit reachable with one short scroll. Desktop: sheet about 28rem centred on the wall, wall fills the rest of the viewport.

FORM: pinned direction, the "one sheet pinned on the wall" layout chosen by Orel. seed: none (pinned) "One sheet pinned on the wall".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
