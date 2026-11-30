# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

The source of truth for scope and order is `CLAUDE-IMPLEMENTATION-PLAN.md` (Hebrew, 10 sprints). It is a Hebrew-language online dog-training course platform (אלפא דוג) for trainer Kobi; Orel is the developer. **Package: full launch** (all 10 sprints). Open decisions and missing materials are tracked in `docs/decisions.md`.

**Progress:** Sprint 1 done (scaffold, RTL base, Supabase client helpers without keys, Vitest + Playwright), except collecting materials from Kobi (decisions #2–#7). The plan's "test environment" (סביבת בדיקה) was taken to mean the test harness. There is no staging deployment yet. Sprint 2 **structure** done (2026-11-26): public shell in `src/app/(public)/`, nav config + flags in `src/config/site.ts`, client dropdown/drawer in `src/components/nav-menu.tsx`, placeholder landing copy in `src/content/home.ts`, design tokens in `globals.css`, "בקרוב" stubs for every public route. Sprint 2 **visuals** are in (2026-11-28/29): the notice-board design direction is recorded in `DESIGN.md` (#6, logo red `#96010B` on a near-black wall); the logo badge is built from Kobi's JPEG (the vector logo is still pending, #2); Kobi's real photos ship through `next/image` from `public/alpha-dog/`; entrances (stamp drop, pinned sheets) and the Header 2 style nav are in. Still pending: approved copy and student stories (#7), business and contact details (#3). Sprint 3 **built** (2026-11-29): hosted Supabase project `gunhdrzojtwhygdovhna` linked (CLI commands need `--remote`; read-only MCP in `.mcp.json`; public key `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). Migrations in `supabase/migrations/` for `profiles` (role `student`/`admin`, changed only by SQL, see `docs/admin-setup.md`) and `entitlements`; RLS verified by `src/lib/supabase/rls.integration.test.ts` (two students + admin against the hosted project, runs whenever keys exist). Typed clients from `src/lib/supabase/database.types.ts` (regenerate after every migration). `src/proxy.ts` refreshes the session and sends guests from `/learn`, `/account`, `/checkout`, `/admin` to `/login?next=`; `requireUser` / `requireAdmin` in `src/lib/auth/session.ts`. Auth pages in `src/app/(public)/(auth)/` with server actions and `/auth/callback`; guarded stubs for `/learn`, `/account`, `/admin/*`; session-aware header links. Open before launch: email confirmation + SMTP (#20), terms and privacy texts (#15), Kobi's real admin account. Next: Sprint 4, starting with the video hosting decision.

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

Next.js **16** App Router (`cacheComponents` enabled in `next.config.ts`), React 19, TypeScript, Tailwind v4 (CSS-first config in `src/app/globals.css`), Supabase. Per `AGENTS.md`, this Next version differs from your training data: read `node_modules/next/dist/docs/` before using Next APIs. Middleware is now called `proxy`; Sprint 3's session refresh goes there.

- `src/lib/env.ts`: reads the public Supabase env and returns `null` when it is unset, so the site runs without keys. `requireSupabasePublicEnv()` throws a clear error instead.
- `src/lib/supabase/server.ts` (user session, RLS applies, `server-only`), `client.ts` (browser), `admin.ts` (service role, **bypasses RLS**, `server-only`; use only for webhooks, admin assignment and delivery jobs).
- Env vars: see `.env.example`. Never give the service-role key a `NEXT_PUBLIC_` prefix.

## RTL conventions

- Root `<html lang="he" dir="rtl">`, Heebo font (hebrew + latin subsets).
- Use Tailwind logical utilities only (`ms-/me-/ps-/pe-/start-/end-/text-start/text-end`), never `ml-/mr-/pl-/pr-/left-/right-/text-left`.
- Wrap phone numbers, emails and URLs in `<Ltr>` (`src/components/ltr.tsx`).
- UI copy is in Hebrew.

## Architectural rules from the plan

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
