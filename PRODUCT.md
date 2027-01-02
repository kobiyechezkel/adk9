# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary: dog owners with a behavior problem.** Their dog pulls on the leash, barks, jumps, or shows aggression, and they are looking for a fix. They usually arrive on a phone, often frustrated or worn out, and need to trust quickly that Kobi understands their problem and can help. Their job: decide between learning online (a course) and getting personal help (a training assessment that leads to private training).

**Also served:** owners of a new puppy, through the puppy course (the first and flagship course). This is a confirmed product line, not the primary audience.

**Kobi (admin)** runs the site himself, mostly from his phone: publishes lessons and articles, handles leads, students and orders. Operate-mode surfaces must suit a non-technical owner on a small screen.

**Students** come back to continue a course (`/learn`), often on a different device from the one they bought on.

## Product Purpose

Alpha Dog (אלפא דוג) is the online home of Kobi, a dog trainer with 7 years of experience. It has two goals of **equal weight**:

1. **Sell online training courses**: one-time purchases per course, plus monthly subscriptions (two chosen courses, or Pro for the full published catalog). Full launch: four courses (puppy, advanced, basic tricks, advanced tricks), up to 60 lessons, with quizzes.
2. **Generate leads for private training** through the `/training-assessment` form, which reaches Kobi on WhatsApp.

Because both goals are equal, the two primary actions, „לבדיקת התאמה לאילוף” and „לצפייה בקורסים”, stand side by side. Neither is subordinate to the other. Since 2027-01-01 (Orel) the free trial is the first step offered to a new visitor: one "start now" tab to registration and the lesson picker, above the two doors on the home page. On mobile, the home page's bottom bar carries that one action, and the two doors stay in the hero, the closing sheet and every other page's bar.

Success: a visitor with a problem dog takes one of the two actions; a student finishes lessons and comes back; Kobi publishes content and handles leads without a developer.

## Positioning

Kobi personally, as a trainer: his 7 years of experience and his training method. The specific method, and what sets it apart, is **not yet defined**. It is an open item for Kobi (`docs/requirements-for-kobi.md` §2, §5). Do not invent a method, credentials or differentiators.

The structural difference the product can truthfully claim: one place where an owner can either learn Kobi's method online at their own pace, including a free trial of 5 lessons, or ask Kobi for a personal assessment.

## Operating Context

- Hebrew-only, RTL. Visitors are in Israel; prices in ILS.
- Mobile-first: acceptance checks at 360px and 390px, plus desktop.
- Leads reach Kobi on WhatsApp (automatic or manual mode, undecided).
- Payment: an Israeli provider with hosted checkout; a transaction document is emailed per order.
- Buyers get access to a WhatsApp group that Kobi moderates manually.
- Free trial: after registering, the visitor picks 5 lessons with explicit consent.

## Capabilities and Constraints

- Stack: Next.js 16 App Router, React 19, TypeScript, Tailwind v4, Supabase. Scope and order: `CLAUDE-IMPLEMENTATION-PLAN.md` (10 sprints, full launch).
- Routes and roles: see `CLAUDE.md`. The public nav order is fixed by the plan. Articles and student stories appear in the nav only once published. Subscription plans appear only in the full launch.
- Lesson video and files are private, served only after an entitlement check.
- No real content is published before Kobi approves it. Current copy and images are placeholders.

**Open product decisions** (tracked in `docs/decisions.md`): trial picks per account or per course; WhatsApp delivery mode; payment provider and document type; access duration; quiz feedback policy; subscription rules; lead retention; course prices.

## Brand Commitments

- Name: **אלפא דוג**.
- **Voice: Kobi speaking in the first person**, warm and direct, using informal Hebrew second person („אני קובי, ואני אלמד אותך...”). Plain language, no jargon, and empathy for an owner who is struggling with their dog.
- Logo, colors and typography: **not yet provided** (decisions #2, #6). Heebo is the current base font, a technical default and not a brand choice.

## Evidence on Hand

- Confirmed fact: Kobi has **7 years** of dog-training experience.
- **Absent, must not be fabricated:** testimonials and student stories (only approved ones, with consent: decision #7), photos of Kobi or dogs, logo, business details (legal name, phone, email, address), prices, credentials, client counts, and success metrics.
- Requested materials and their formats: `docs/requirements-for-kobi.md`.

## Product Principles

1. **Meet the frustrated owner first.** Lead with understanding of the problem and a clear next step, not with features.
2. **Two doors, equal weight.** Online learning and a personal assessment are both first-class paths, always reachable, including with the menu closed on mobile.
3. **Kobi is the product.** Trust comes from Kobi's real voice and real evidence. Never fill gaps with invented claims or stock proof.
4. **Kobi can run it alone.** Admin flows must work for a non-technical owner on his phone.
5. **Access is earned and honest.** Free, trial, purchased and subscription access are clear to the student, and never leak private content.

## Accessibility & Inclusion

Full keyboard navigation (dropdowns, Escape closes, focus returns), sufficient contrast, Hebrew alt text for every image, correct RTL, with phone numbers, emails and URLs isolated as LTR. Comfortable touch targets for one-handed phone use.
