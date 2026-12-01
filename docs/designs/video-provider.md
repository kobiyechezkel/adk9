# Concept Brief: Lesson-Video Provider (Decision #22)

**Author:** kobi yechezkel
**Date:** 2026-11-30

## Overview

This brief covers decision #22: choosing Mux, Cloudflare Stream or Bunny Stream to host lesson video for the Alpha Dog course site. **Decided 2026-11-30 (Orel): Mux.** Also decided: the teaser is a static file in `public/`, an open player with Hebrew labels, a separate `videos` table, and playback tokens that last 1–2 hours. Kobi still needs to approve the account in his name. The site runs on Next.js 16 and Supabase. It has about 600 stored minutes, up to 18,000 delivered minutes a month, and a $50/month ceiling.

All provider facts come from `docs/research/video-providers-2026-11.md`, collected 2026-11-30. No reviewer could open live docs. Claims that are not in that file are marked **(unverified)**. Where the research file says "not documented", that means the pages read did not say. It does not mean the feature is missing.

**Main risks:**

1. **No provider returns Kobi's exact original file.**
   - Cloudflare says the input file cannot be downloaded.
   - Mux returns a re-muxed MP4 (video plus main audio only), downloadable for 24 hours at a time.
   - Bunny can keep originals, but downloading them through the API is not documented.
   - Uploads go straight from the phone to the provider, so the app never holds a copy either. If Kobi deletes his export after uploading, the provider holds the only usable copy.
2. **Hosting (#21) is recorded as open, but the code already targets Cloudflare Workers.**
   - `docs/decisions.md:30` calls `wrangler` "uncommitted exploration".
   - Commit `a2ed632` adds `wrangler.jsonc` (with `nodejs_compat` and observability), `open-next.config.ts`, and opennextjs-cloudflare deploy scripts in `package.json`. `pnpm-workspace.yaml` sets `workerd: true`.
   - The record is stale. That does not mean hosting is decided. It matters because the server must sign RS256 tokens inside workerd.
3. **The cost comparison mixes units and rests on unstated assumptions.**
   - Bunny's 540–675 GB figure implies about 30–37 MB per minute (about 4–5 Mbps), so every view would play at top quality. That assumption is never stated (reviewer arithmetic).
   - Israel falling in Bunny's Middle East & Africa band is marked "probably".
   - Whether Mux's $20 credit is permanent is not documented.
   - Cloudflare storage is prepaid in 1,000-minute blocks. 600 minutes probably costs $5, not $3, which makes the total about $23 (reviewer arithmetic).
4. **Nothing to build on exists in the schema yet.**
   - The only tables are `profiles` and `entitlements`. There is no `courses` or `lessons` table, and `entitlements.course_id` has no foreign key ("added in Sprint 4", `supabase/migrations/20261129140932_profiles_roles_entitlements.sql:76`).
   - New tables need explicit `grant … to service_role`. This project has already had a silent permission failure from a missing grant (`20261129142738_harden_grants_and_private_is_admin.sql:1-8`). If the grant is missed, the status webhook fails to write and the lesson stays `pending` with no visible error.
5. **No provider documents a Hebrew player UI, and Mux Player for Web is in maintenance mode.** Choosing the player is a separate decision from choosing the provider. Decided: an open player with Hebrew labels (see Q7).

### Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-codebase-details` | completed |
| `egm-zoom-out` | completed |
| `egm-comprehension` | completed |
| `egm-implementation-readiness` | completed |
| `egm-structural` | completed |
| `egm-inventive-catalyst` | completed |

Comprehension, structural and inventive-catalyst were not given `supabase/migrations/` or `src/lib/`. Their lenses do not depend on the schema.

## Analysis

### Q1. Which provider meets every hard requirement?

None does, because none meets "get originals back" as written. Once originals are moved out of the provider choice (Q2), all three meet the rest:

- **Resumable direct upload.** Mux uses UpChunk or chunked PUT; its maximum size is not documented. Cloudflare uses tus, up to 30 GB. Bunny uses tus, up to 230 GB, resumable for about 48 hours.
- **Processing status.**
  - Mux sends `video.asset.ready` and `video.asset.errored`. They are signed with HMAC-SHA256, have a 5-minute tolerance, and are retried for 24 hours. Mux discourages polling.
  - Cloudflare uses `readyToStream` and `status.state`. It allows one webhook URL per account. Its retry behavior is not documented, and polling is allowed.
  - Bunny uses numeric statuses (3 finished, 4 resolution finished, 5 failed) and retries for about 4 hours.
- **Signed playback.**
  - Mux signs an RS256 JWT locally, with no documented maximum expiry. Thumbnails and storyboards need separate tokens.
  - Cloudflare signs an RS256 JWT locally, with expiry capped at 24 hours. One token covers manifests and thumbnails.
  - Bunny needs two schemes: an embed token, plus separate CDN HMAC auth for HLS, MP4 and thumbnails.

Four lenses recommended **Mux**: design, zoom-out, inventive-catalyst, and implementation-readiness (on cost, if the credit terms hold). None recommended another provider. Codebase-details, comprehension and structural made no pick. The reasons given:

- It is the cheapest, at about $2/month, within the $20 credit and the 100,000 free delivery minutes.
- It uses a single signing scheme.
- It has a clear status API.
- Its downloadable master is a usable exit path.

### Q2. Should Kobi keep his own masters?

Yes. All seven lenses agree. Plan Sprint 10 (`CLAUDE-IMPLEMENTATION-PLAN.md:65`) already requires the source files to stay with Kobi. The research file lists this as a provider requirement, which contradicts the plan.

Recommendation: write it down as a step. Kobi saves each final export to a folder he owns (Google Drive or iCloud) before uploading. Provider export (for example Mux `master_access: temporary`) stays only as a fallback.

Storing masters in our own stack instead (a Supabase bucket or R2, with the provider pulling from a URL) is the heavier option:

- Kobi's phone would upload twice.
- Status gains two stages.
- Several unverified points: whether each provider can pull from a URL; Supabase file and storage limits (free plan about 1 GB of storage and about 50 MB per file); likely tens of GB, about 60–120 GB at 1080p, of masters.

This would also push #23 past its "PDFs and slides" scope.

### Q3. Should the public teaser skip the provider?

The lenses split:

- **Static file** (zoom-out): every provider asset stays private behind one signing path, and the homepage does not depend on token issuance. The downsides are no adaptive bitrate, a large binary in git or a bucket, and a Workers static-asset size limit of about 25 MiB per file **(unverified)**.
- **Public Mux playback ID** (design, inventive-catalyst): adaptive streaming, the same player, and the views fit in the free minutes. The downsides are a special case in the "everything is signed" rule and possible hotlinking, which a usage alert would catch.

**Decided: a static file in `public/`.** Every Mux asset stays signed. Keep the file small (compressed, short, with a poster image) and check it against the host's per-file limit once #21 is settled. No `is_public` flag is needed.

The teaser still needs its own task line; no plan sprint lists one today. It should include a static poster image.

### Q4. How far apart are the real costs?

From the research file, at the high estimate of 18,000 delivered minutes:

| | Mux | Cloudflare Stream | Bunny Stream |
|---|---|---|---|
| Estimate | about $2, within the $20 credit | about $21 (about $23 if partial blocks round up) | about $6 (EU band) to about $33–41 (Middle East & Africa band) |
| Distance from $50 | wide | moderate | narrow |
| Key unknown | whether the credit is permanent | block rounding | Israel band, real bitrate, Volume network quality |

Paying per minute makes region irrelevant, and per-GB pricing makes Bunny depend on both the region and the bitrate. The 18,000-minute figure is a worst case: the whole catalog is about 10 hours. Whichever provider is chosen, #22 should record the price-check date and a trigger to re-check, for example a monthly bill over $30.

### Q5. What is the smallest provider-agnostic data model?

The lenses agree on the fields:

- `provider`, `asset_id` (unique), `playback_id`, `upload_id`
- `status` (pending, ready or failed), `error`, `status_at`
- optionally `duration_s`

They also agree on four rules:

- Map each provider's status codes at the boundary. Never store Bunny's 0–5 codes or Cloudflare's `state` as they come.
- Never store a playback URL. Build it per request.
- Enforce "published requires ready" in the database, with a check constraint or trigger. An app-level check is not enough: the admin client bypasses RLS.
- Handle webhooks idempotently, matched by asset id, ignoring downgrades from ready and events older than `status_at`.

They disagree on where the fields live:

- **Columns on `lessons`** (codebase-details, zoom-out): fewest moving parts.
- **A separate `videos` / `lesson_videos` table with `lessons.current_video_id`** (design, implementation-readiness, structural): a re-upload creates a new row, and the pointer moves only when that row is ready. A failed replacement therefore never takes a published lesson offline.

The separate table costs one extra table. The columns version leaves no safe way to replace a published lesson's video. **Decided: the separate `videos` table with `lessons.current_video_id`.**

The lenses also agree to skip a plugin-style `VideoProvider` interface. One server-only module with three functions is enough: create upload, verify webhook, sign playback. Switching providers means re-uploading masters and inserting rows, not swapping an adapter.

Open schema question: can a lesson be text-only? The answer decides the exact constraint.

### Q6. Does the choice depend on #21 (hosting)?

Not for the provider itself. Signing RS256 tokens works on Node and on Workers. Three things do depend on it:

- **Runtime.** If the app runs on Workers, sign with `jose` (WebCrypto) and plain `fetch`, not SDK paths that only work on Node. A provider key in PKCS#1 PEM form will not import into WebCrypto `pkcs8` without conversion. Whether `node:crypto` `createSign` works under `nodejs_compat` is **(unverified)**. Test signing under `opennextjs-cloudflare preview`, not only `next dev`. This is the failure most likely to appear only in production.
- **Webhook URL.** Webhooks need a public HTTPS URL, and there is no deployment yet. Either add a status check on publish (zoom-out: one GET per publish, removing the webhook from Sprint 4) or a "refresh status" admin action alongside the webhook (implementation-readiness, design). Both also cover missed webhooks.
- **Preview and production.** Cloudflare Stream allows one webhook URL per account, which conflicts with the separate preview and production environments #21 requires. Mux separates environments, each with its own keys and webhooks **(unverified; not in the research file)**.

Cloudflare Stream plus Cloudflare hosting would put everything on one account and one bill. That is convenient, but no lens thought it should decide #22.

### Q7. What about the player?

Every option needs our own work for Hebrew:

- Mux Player for Web is in maintenance mode, and Mux recommends Video.js.
- Cloudflare's iframe offers few styling options.
- Bunny's UI language list does not include Hebrew.

There are two approaches:

- **Native `<video controls>` plus hls.js** (zoom-out): the browser shows its own controls in the user's language. That could give Hebrew and accessibility with no translation work **(unverified; test on real devices)**. The site's styling would wait until after launch.
- **An open player (Video.js, Vidstack or Media Chrome) with Hebrew labels** (design, inventive-catalyst, structural, implementation-readiness): this meets "styled to the site's design" now. Media Chrome is what Mux Player is built on.

**Decided: an open player with Hebrew labels.** The library (Video.js, Vidstack or Media Chrome) is chosen in Sprint 6 with `/impeccable`. Either approach plays the signed HLS URL, so the front end does not depend on the provider. Decide on purpose whether the timeline stays left-to-right inside the RTL page, and test at 360px.

Captions also do not separate the providers: all three accept uploaded WebVTT. Only Bunny auto-transcribes Hebrew, at about $60 for the catalog. That could be bought once to produce VTT files regardless of which provider hosts the video.

### Codebase findings for the build

- **Token route.** `requireUser` redirects and `requireAdmin` calls `notFound()` (`src/lib/auth/session.ts:35-46`), so neither suits a JSON token route.
  - Use `getCurrentUser()` (`session.ts:22`) and return 401 or 403.
  - Check entitlement with `createSupabaseServerClient` (`src/lib/supabase/server.ts:11`) so RLS applies, not with the admin client.
- **Cache headers.** The proxy sets `Cache-Control: private, no-store` only on guarded prefixes (`src/lib/supabase/proxy.ts:51`, `src/lib/auth/guard.ts:2`). A route at `/api/...` must set `no-store` itself or live under `/learn`. Never put the token or the entitlement lookup inside `"use cache"` (plan line 40).
- **Webhook route.** Suggested location: `src/app/api/webhooks/video/route.ts`.
  - Read the raw body with `req.text()`, compare the HMAC in constant time, and check the timestamp tolerance.
  - Write with `createSupabaseAdminClient()` (`src/lib/supabase/admin.ts:10`).
  - Log one line per event: provider, event id, asset id, lesson id, status change, signature result.
- **Token lifetime.** The lenses disagree: "minutes" (codebase-details), because a revoked session stays valid up to 1 hour (`session.ts:19-20`), versus 1–2 hours (design), so a paused lesson does not break. **Decided: 1–2 hours.** The server issues a new token each time the lesson page loads. Accepted risk: a student whose access is revoked can keep watching until the current token expires.
- **Secrets.** Read them inline and throw a clear error when missing, following the `admin.ts:12-15` pattern. Never use `NEXT_PUBLIC_`. For Mux: `MUX_TOKEN_ID`, `MUX_TOKEN_SECRET`, `MUX_WEBHOOK_SECRET`, `MUX_SIGNING_KEY_ID`, `MUX_SIGNING_PRIVATE_KEY`.
- **Packages.** No video packages are installed (no player, hls.js, tus-js-client or UpChunk).

## Goals vs. Non-Goals

**Goals**

- Signed, short-lived playback, issued only after a server entitlement check.
- Resumable direct upload from Kobi's phone, using a URL the server creates.
- A database-enforced rule that a lesson cannot be published before its video is ready.
- Replacing a video never takes a published lesson offline.
- Under $50/month for viewers in Israel at the high estimate.
- A player with Hebrew labels that can follow the notice-board design.
- A data model where switching providers means re-uploading and inserting rows, not changing the schema.
- An account in Kobi's name, with Orel as a team member using his own API token, and separate keys for preview and production.

**Non-Goals**

- DRM.
- Getting the exact original back from the provider. Kobi's own storage covers this.
- A plugin-style provider abstraction layer.
- Hebrew captions or auto-transcription at launch.
- Storing masters in the app's own storage, unless Orel decides to enforce it in the system.
- Serving the homepage teaser through Mux.

## Alternatives Weighed

| Option | Strengths | Weaknesses / Risks |
|---|---|---|
| **Mux** | About $2/month with wide headroom. Delivery is billed per minute, so region does not matter. A single RS256 signing scheme. A downloadable re-muxed master as a fallback exit. Separate environments **(unverified)**. | The $20 credit may not be permanent. Mux Player is in maintenance mode, so an open player or native controls are needed. Maximum upload size is not documented. Polling is discouraged. Thumbnails need their own tokens. |
| **Cloudflare Stream** | One account and one bill if #21 lands on Cloudflare. Polling is allowed. One token covers manifests and thumbnails. Up to 30 GB per upload. | About $21–23/month. Cannot return the input file. Only one webhook URL per account, which conflicts with separate preview and production. Retry behavior is not documented. The iframe offers few styling options. |
| **Bunny Stream** | Cheapest storage. Hebrew AI transcription. Uploads up to 230 GB. Cheap on the EU band or the Volume network. | About $33–41/month if Israel falls in the Middle East & Africa band. The bitrate assumption is unstated. Volume network quality in Israel is unverified. Two token schemes. Downloading originals is not documented. Webhook retries last only about 4 hours. |
| Masters in our own storage (Supabase or R2) | The system enforces the exit path. | Double upload from the phone, two-stage status, likely a paid Supabase plan **(unverified)**, and #23 grows beyond its scope. |
| Webhook in Sprint 4 vs. status check on publish | A webhook pushes updates to Kobi. A check on publish removes the dependency on #21 in Sprint 4. | A webhook needs a deployed URL and logging. Checking only on publish means Kobi sees status only when he acts or opens the editor. |
| Teaser: static file vs. public provider asset | See Q3. | See Q3. |

## Key Decisions & Staging for Next Steps

**Decided (Orel, 2026-11-30):** Mux, with:

- an account in Kobi's name and separate development and production environments (Kobi to approve);
- the homepage teaser as a static file in `public/`, not a Mux asset;
- an open HLS player with Hebrew labels, not Mux Player;
- a `videos` table plus a database publish guard;
- playback tokens that last 1–2 hours, issued again on each page load;
- masters kept on Kobi's own drive as a written step.

Cloudflare Stream is the fallback if the Mux credit proves temporary or a spike fails. Bunny is out.

**Recorded in `docs/decisions.md`:** #21 updated to match the code (Workers config committed in `a2ed632`, hosting still open). #22 records Mux and the choices above.

**Still open:**

1. Whether a lesson can be text-only. This decides the publish constraint. Sprint 4 schema.
2. Kobi's approval of the account in his name, and his written step for keeping masters.
3. The spike results below, especially the credit terms and signing under workerd.

**Spikes on trial accounts (about one day, Mux first):**

1. Upload a 1–2 GB HEVC `.mov` from a phone over mobile data. Toggle airplane mode partway through and confirm the upload resumes and the format is accepted.
2. Play a real 10-minute lesson from an Israeli phone. Read the GB per minute from analytics and multiply by 18,000.
3. Confirm the Mux $20 credit terms and whether usage over the plan suspends playback or only adds to the bill. Set a usage alert.
4. Sign a playback token with `jose` under `opennextjs-cloudflare preview` using the provider's real key format.
5. Optional: download Mux's master and compare it with ffprobe.

**Sprint staging:**

- **Sprint 4:**
  - One migration covering `courses`, `lessons` and `videos`, with service-role grants, RLS following `private.is_admin()`, the publish guard, and regenerated `database.types.ts`.
  - Admin-only direct-upload URL creation (validate type and size on the client; the provider enforces the real limits).
  - Status via a webhook or a check on publish, plus a "refresh status" action.
  - Re-upload after failure.
  - Admin-preview token signing behind an admin check.
- **Sprint 6:**
  - Student entitlement check before signing.
  - The student player with Hebrew labels, resume and completion.
  - `no-store` on token responses.
  - Acceptance checks: a guest, a student without an entitlement and a student whose entitlement has ended all get 403 with no token. The HLS URL fails without a token. The provider rejects the token after expiry. Publishing a pending or failed video is rejected by the database even through the service role. A bad signature or stale webhook gets 401 and changes nothing. Sending the same webhook twice gives the same result.

**Tooling for the next steps:** draft the #22 entry and the Sprint 4 schema with `egm-draft`, then review them with `egm-review`. Build the player UI with `/impeccable` in Sprint 6.
