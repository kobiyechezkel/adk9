# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

The source of truth for scope and order is `CLAUDE-IMPLEMENTATION-PLAN.md` (Hebrew, 10 sprints). It is a Hebrew-language online dog-training course platform (אלפא דוג) for trainer Kobi; Orel is the developer. **Package: full launch** (all 10 sprints). Open decisions and missing materials are tracked in `docs/decisions.md`.

**Progress:** Sprints 1–3 are built. Sprint 1's "test environment" (סביבת בדיקה) was taken to mean the test harness. There is no staging deployment yet. Sprint 2 still waits on approved copy and student stories (#7), business and contact details (#3) and the vector logo (#2). The design direction is in `DESIGN.md`. Supabase: hosted project `gunhdrzojtwhygdovhna` (CLI commands need `--remote`; the MCP in `.mcp.json` is read-only; public key `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). `profiles.role` is changed only by SQL (`docs/admin-setup.md`). Regenerate `src/lib/supabase/database.types.ts` after every migration. `src/lib/supabase/rls.integration.test.ts` checks RLS against the hosted project whenever keys exist. Open before launch: email confirmation + SMTP (#20), terms and privacy texts (#15), Kobi's real admin account. Sprint 4 lesson video is merged to `main` (PRs #3 and #4) and works in production on `adk9.netlify.app`: upload from phone and laptop, webhook to ready, signed playback (design `docs/designs/lesson-video-pipeline.md`): courses/lessons/videos tables, Mux upload + webhook + signed playback, and the admin lesson page `/admin/courses/[id]/lessons/[lessonId]` with its video panel. Videos are in Kobi's own Mux account (organization "אלפא דוג", payment card added), in one environment that Mux labels `development` and that the live site uses too (#22); each Mux webhook has its own `MUX_WEBHOOK_SECRET` per Netlify context. The rest of Sprint 4 (design `docs/designs/sprint-4-content.md`) is built: course and lesson admin with private lesson text and files (checkpoint b, PR #7), the public catalog `/courses` and `/courses/[courseSlug]` (c, PR #8), and articles: `/admin/articles`, `/articles`, `/articles/[slug]`, share button, sitemap and robots (d). Not yet verified end to end: Kobi publishing a real lesson and article from his phone (the plan's Sprint 4 finish line). An unknown course or article address shows the not-found screen at status 200 (#26). Mux setup: `docs/admin-setup.md`. **Sprint 6, first slice (branch `feat/sprint6-learn-access`, not merged):** students watch courses they have access to at `/learn`, `/learn/[courseSlug]`, `/learn/[courseSlug]/[lessonSlug]` (signed playback, file downloads via `/api/lesson-files/[id]`); access is an active `entitlements` row for the course, enforced by RLS (`private.can_read_lesson`, migrations `20261221163248` and `20261221163249`). Admin opens a course to a registered email for N months (default 24) at `/admin/students` (manual payment until Sprint 7). Archived courses close for everyone; a null `course_id` opens nothing yet. **Sprint 7, payments (branch `feat/sprint7-payments`, not merged):** Cardcom hosted checkout (design `docs/designs/sprint-7-payments-draft.md`, guide `docs/cardcom.md`). `/checkout/[courseSlug]` creates the order (`create_order`, price from the course) and opens Cardcom's page; `/checkout/result` and the webhook `/api/webhooks/cardcom?order=` both call `confirmPayment` (`src/lib/payments.ts`), which trusts only `GetLpResult` and opens access through `confirm_order_payment` (migrations `20261229074105` and `20261231192239`, applied; the second adds the `malformed_result` review flag and a per-buyer lock in `create_order` so two tabs share one Cardcom page). Buyer history `/account/purchases` (paid and refunded only); Kobi's `/admin/orders` (review rows, "check with Cardcom", "mark as refunded" after a refund in Cardcom's dashboard). The public course page has a live "לרכישה" tab. Only an admin can pay unless `CARDCOM_LIVE=1` (set in the Live context only), because previews share the production database. A card payment on the test company passed end to end on a Deploy Preview (2026-12-31). Not yet verified: Bit, the webhook's method and fields, and the decline codes (`docs/cardcom.md` §6–7). Netlify keys and test-order cleanup: `docs/admin-setup.md` (Payments).

Workflow from the plan:
- Work one sprint at a time. At the start of a session, check what is already implemented. Don't assume the plan's checkboxes are current.
- At the end, report what works, which checks were run and what comes next.
- **Use the Impeccable skill (`/impeccable <command>`) for any UX/UI work**: building, critiquing, polishing, animating, laying out or optimizing a screen or component. Read `PRODUCT.md`, `DESIGN.md` and the surface brief in `.impeccable/surfaces/` first, keep the notice-board design guideline, and record visual changes in `DESIGN.md`. This is Orel's standing instruction.
- **Name the tool with every proposed next step:** UX/UI work → `/impeccable <command>` (a `ux-ui-pro-max` skill is not installed here; use it only if it is added); brainstorming options → the egm plugin's `egm-brainstorm`; drafting a plan, spec or document → `egm-draft`; reviewing a draft → `egm-review` (or `egm-review-loop` to iterate until clean); code review of a diff → `/code-review`; shaping a rough prompt → `/prompt-optimizer:opt`. This is Orel's standing instruction.
- Sprints 1–7 are shared by both packages. The **puppy-course launch** goes from 7 straight to 10. The **full launch** also does 8 (four courses + quizzes) and 9 (subscriptions).
- When a material or approval from Kobi/Orel is missing, record the open decision (who approves it, which sprint needs it) and keep going on tasks that don't depend on it. Don't publish real content before it is approved.

## Commands

pnpm only (Windows, PowerShell). Lives at `C:\dev\adk9`, outside OneDrive, to avoid file-lock problems.

```bash
pnpm test src/lib/env.test.ts            # single unit test file
pnpm test:e2e            # Playwright: builds, serves on :3100, runs projects mobile-360 / mobile-390 / desktop
pnpm test:e2e e2e/smoke.spec.ts --project=mobile-360   # single e2e file + viewport
pnpm exec supabase migration new <name>  # creates supabase/migrations/<ts>_<name>.sql
```

There is no Docker, so there is no local Supabase stack. Migrations target the hosted project once it is linked (`pnpm exec supabase link`, then `db push`). `supabase/config.jsonc`: ask before changing it.

## Stack & layout

Next.js **16** App Router (`cacheComponents: true` and `partialPrefetching: true` in `next.config.ts`; auth reads go through `getCurrentUser()`, which calls `await connection()` so session checks run at request time; never put entitlement-dependent data or signed URLs in `"use cache"`), React 19, TypeScript, Tailwind v4 (CSS-first config in `src/app/globals.css`), Supabase. Per `AGENTS.md`, this Next version differs from your training data: read `node_modules/next/dist/docs/` before using Next APIs. Middleware is now called `proxy`; Sprint 3's session refresh goes there.

- `src/lib/env.ts`: reads the public Supabase env and returns `null` when it is unset, so the site runs without keys. `requireSupabasePublicEnv()` throws a clear error instead.
- `src/lib/supabase/server.ts` (user session, RLS applies, `server-only`), `client.ts` (browser), `admin.ts` (service role, **bypasses RLS**, `server-only`; use only for webhooks, admin assignment and delivery jobs; one exception: admin-checked server code may call `apply_video_status` through it, via `src/lib/apply-video-status.ts`; and admin-checked `/admin/students` writes entitlements and reads user emails through it; payments: `confirmPayment` uses it from the Cardcom webhook, from `/checkout/result` and from the checkout action (the last two only with an order id just read through the buyer's own RLS session; Cardcom's answer decides), and admin-checked `/admin/orders` actions use it).
- `src/lib/supabase/public.ts`: session-less client (publishable key, no cookies), so public reads run as anon and RLS returns published rows only; safe inside `"use cache"`. `src/lib/catalog.ts`: the cached public reads (courses, articles, sitemap), tagged `'content'`, which every admin content action expires (`contentChanged()` in `src/lib/admin-content.ts`); they throw on read errors so an outage is never cached as empty. `src/lib/content-flags.ts`: which nav sections have published content (header; falls back to hidden on error).
- Env vars: see `.env.example`. Never give the service-role key a `NEXT_PUBLIC_` prefix.

## RTL conventions

- Root `<html lang="he" dir="rtl">`, Heebo font (hebrew + latin subsets).
- Use Tailwind logical utilities only (`ms-/me-/ps-/pe-/start-/end-/text-start/text-end`), never `ml-/mr-/pl-/pr-/left-/right-/text-left`.
- Wrap phone numbers, emails and URLs in `<Ltr>` (`src/components/ltr.tsx`).
- UI copy is in Hebrew.

## Architectural rules from the plan

- **Catalog vs private tables.** `courses`, `lessons` and `articles` are catalog tables: every column of a published row is public. Anything a guest must not see goes in a private table (`lesson_bodies`, `lesson_files`, `videos`), never in a new catalog column. Article covers live in the public `article-images` bucket, drafts included (#30).
- **Role ≠ entitlement.** Role (student / admin) is separate from access entitlements, which come from a trial, a one-time purchase or a subscription. The server computes all valid entitlements on every content request. Admin is assigned only on the server. Ownership is enforced with RLS.
- **Private content.** Lesson video and files (PDF, slides) are private. They are served only through short-lived signed URLs after the entitlement check. Drafts, quiz answer keys and admin routes must stay protected even on direct access.
- **Secrets.** Provider keys and the Supabase service-role key stay on the server.
- **Free trial (`/free`).** Picking 5 lessons needs explicit consent, and the quota is enforced in an atomic transaction (two concurrent picks for the last slot open only one lesson). Visits, refreshes and purchase-based access never use up a pick.
- **Payments.** Israeli payment provider, hosted checkout. Order price comes from the server, in agorot, currency ILS. The webhook checks event, order, amount and currency, then updates the order and entitlement together. It is idempotent for duplicate or stale events. A refund changes only the entitlement created by that charge. A transaction document is linked to each order and emailed.
- **Leads (`/training-assessment`).** Server validation, rate limiting, protection against double submits. Automatic WhatsApp mode stores the lead plus a delivery job (message id, status, retry). Manual mode only opens a prefilled message, and opening it does not count as delivered.
- Archiving courses or lessons must keep purchase and progress history.
- Show nav sections (articles, student stories) only once they have published content. Show subscription plans only in the full launch.

## Route map

Public: `/`, `/about#method`, `/articles[/slug]`, `/free#lessons`, `/student-stories`, `/courses[/courseSlug]` (incl. `/courses/puppy-training`), `/contact`, `/training-assessment`, `/privacy`, `/terms`, `/plans` (full only).
Auth: `/register`, `/login`, `/forgot-password`, `/reset-password`. After login, return to a saved internal destination if it is allowed, otherwise go to the default: `/learn` for students, `/admin` for admin.
Student: `/learn/[courseSlug]/[lessonSlug]`, `/account`, `/account/purchases`, `/account/subscription[/courses]`, `/checkout/[courseSlug]`, `/checkout/result`.
Admin: `/admin/courses/[id]/lessons/[lessonId]`, `/admin/articles`, `/admin/leads`, `/admin/orders`, `/admin/students`, `/admin/subscriptions`.

## Acceptance checks used throughout

Mobile at 360px and 390px plus desktop; keyboard nav (dropdowns, Escape, focus return); contrast; alt text; RTL. Test as a guest, as two different students (each sees only their own rows) and as admin.
