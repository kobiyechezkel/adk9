# Stage 6: Comprehension Test

Target: `docs/designs/lesson-video-pipeline.md`. FeatureRange: lines 1–337. DetailedRange: lines 338–end. The reviewer was `egm-comprehension`, run with no extra context and no document standard.

## What this proposes

**FeatureRange (lines 1–337).** Kobi, the trainer and site owner, uploads a lesson video from his phone straight to Mux.

- **Upload.** The upload can resume after an interruption. It goes through a one-time URL that the server creates only for an admin.
- **Status.** Each video is tracked as `pending`, `ready` or `failed`. Status reaches the database two ways: a signed Mux webhook and a manual "refresh status" action. Both call one SQL function, `apply_video_status`, which only the service role may run.
- **Database guarantees.** Two triggers carry them, and they hold even for service-role writes:
  - A lesson's `current_video_id` may point only at a `ready` video that belongs to that lesson. This makes "a published lesson has no video or a ready one" true without a separate publish check.
  - Video status only moves forward, and `ready` and `failed` are final. Duplicate or late events therefore do no harm.
- **Replacement.** A replacement upload is a new `videos` row. The lesson switches to it only once it is ready, so a failed replacement never takes a published lesson offline.
- **Player.** A shared Video.js v10 player with Hebrew labels and RTL controls plays a 2-hour signed Mux HLS URL. Kobi uses it now to preview drafts, and Sprint 6 reuses it for students.
- **Tables.** New `courses` and `lessons` tables hold the fields that later editor and catalog designs need.

**DetailedRange (lines 338–end).** The work is split into about 16 files:

- one migration with the enums, tables, triggers, function, grants and RLS;
- regenerated types;
- an integration test against the hosted Supabase project;
- `src/lib/mux.ts` (env reading, create upload, get state, parse and verify the webhook, sign the token) and its unit tests;
- the webhook route and its tests;
- the admin lesson page, its server actions and the video panel;
- the shared `LessonPlayer` and an optional component test;
- updates to env, dependencies, headers, e2e, the ops doc and project records.

Verification covers build, unit, integration, the Supabase security advisor, lint, e2e, a manual phone checklist mapped to each CUJ, and a check on the Cloudflare Workers runtime.

## How the existing system works, per this document

- **Schema.** There are only `profiles` and `entitlements`. `entitlements.course_id` has no foreign key yet and is waiting for a `courses` table.
- **Supabase clients.** There are two: a session-scoped server client, which RLS applies to, and a service-role "admin client" (`src/lib/supabase/admin.ts`), which bypasses RLS.
- **Auth.** Admin status comes from `private.is_admin()`. Pages use `requireAdmin()`, which redirects or returns 404, and server actions use `getCurrentUser()`. A proxy guards routes using the prefixes in `src/lib/auth/guard.ts`.
- **Hosting.** There is no public deployment yet. Hosting decision #21 is still open, possibly Cloudflare Workers via OpenNext. Static headers live in `public/_headers`, and there is no CSP.
- **Video provider.** Mux was chosen in decision #22. No Mux account exists yet.

## Findings

No Blockers. Both ranges could be paraphrased.

1. **Major. "The brief" is cited about ten times but never linked or located** (lines 40, 63, 64, 69, 81, 82, 261, 297, 315, 327).
   - A reader can't check what Q2 or Q5 say, and line 81 says this design departs from Q5.
   - The "phone upload test", which sets `MAX_VIDEO_BYTES` and the 1-hour timeout, is defined only in the brief.
   - Fix: link the brief in the Overview, and summarize Q2, Q5 and the phone upload test in one line each.
2. **Major. The `src/lib/mux.ts` function names differ between the two ranges** (lines 193–197 vs 386–393).
   - The Technical Plan lists `createUpload(videoId)`, `getUploadAndAsset`, `verifyWebhook` and `signPlaybackToken(playbackId, ttl)`.
   - The Detailed plan lists `muxEnv`, `createUpload(videoId, corsOrigin)`, `getVideoState`, `parseWebhook(rawBody, signatureHeader, now)` and `signPlaybackToken`.
   - Line 291 says "four small functions".
   - Fix: align the Technical Plan with the Detailed names.
3. **Major. The `LessonPlayer` props conflict** (line 218 vs 472).
   - Line 218 says it takes a single prop, `src`. Line 472 gives `{ src, title }`.
   - Fix: line 218 should say it takes `src` and `title`.
4. **Major. Line 519 lists "the player page token" as a trial-account finding to record.**
   - That belongs to rejected Alternative J, and it isn't in Open Questions.
   - Fix: remove it, or add it to Open Questions with a reason.
5. **Major. Decision #21 is never defined** (lines 38, 70, 199, 247, 290, 538).
   - Fix: gloss it at first mention, for example "#21 (hosting and deployment target, still open; Cloudflare Workers being considered)".
6. **Major. What `video.upload.asset_created` passes as `p_status` is left to inference** (lines 153–158, 207, 355–360).
   - Fix: state that it calls the function with `p_status = 'pending'` and only `p_asset_id` set.
7. **Nit. "Orel" is credited with every drafting decision, but Orel's role is never stated** (lines 79–82, 303). Fix: "Orel (developer)".
8. **Nit. `/impeccable` and "the notice-board design" are not explained** (lines 60, 220, 455, 521). Fix: add one-line glosses.
9. **Nit. Project documents are named but not linked** (lines 28, 368, 417, 455, 515). These are `CLAUDE-IMPLEMENTATION-PLAN.md`, `CLAUDE.md`, `AGENTS.md`, `PRODUCT.md` and `DESIGN.md`. Fix: add relative links.
10. **Nit. "The proxy" and "never cached (`cacheComponents`)" assume Next 16 vocabulary** (lines 217, 219). Line 219 also doesn't say how the page avoids caching. Fix: one clause on the mechanism.
11. **Nit. The UI says "processing" and the enum says `pending`** (lines 18, 93, 111, 461). Fix: say once that "processing" is how `pending` is shown after the upload finishes.
12. **Nit. "Mux's $20 credit" is unexplained** (line 249). Fix: "Mux's $20/month free usage credit".
13. **Nit. "Token route" appears without explanation** (line 169). Fix: "the Sprint 6 route that signs playback tokens for students".
14. **Nit. `NEXT_PUBLIC_SITE_URL` is not in the env list** (line 446). Fix: say it already exists in `.env.example`.
15. **Nit. `db push --remote` is a partial command** (line 346). Fix: give the full `pnpm exec supabase db push --remote`.
16. **Nit. Alternatives run A–H, J, K, L, then I** (lines 287–315). Fix: reorder or re-letter.
17. **Nit. The trigger `videos_status_forward_only` won't fire for some of what it claims to block** (line 354).
    - It is declared "before update of `status`", but it also claims to block changes to `lesson_id`, `upload_id` and `provider`. A trigger scoped to `status` won't fire for an update that touches only those columns.
    - Fix: make it "before update" with no column list.
18. **Nit. "Including for drafts" reads backwards** (lines 51, 85, 219, 435). Fix: "Drafts get a preview URL too, and still only after the admin check."

Not checked: whether the cited repo paths, line numbers and commits exist. That is out of scope for a self-containment review.
