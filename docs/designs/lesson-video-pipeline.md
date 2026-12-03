# Lesson Video Pipeline (Sprint 4)

*   **Author:** kobi yechezkel
*   **Status:** Approved (2026-12-01, Orel; review loop stopped after round 4)
*   **Date:** 2026-12-01

--------------------------------------------------------------------------------

## Overview

Kobi (trainer and site owner) needs to attach a video to a lesson from his phone, see whether Mux finished processing it, and publish the lesson only once the video plays. This design covers that path:

*   the minimal tables it needs (`courses`, `lessons`, `videos`);
*   direct upload to Mux;
*   processing status;
*   a database rule that blocks publishing before the video is ready;
*   replacing a video;
*   a shared lesson player (Video.js v10) that plays a signed Mux HLS URL with Hebrew, RTL controls, so Kobi can watch a draft from the lesson screen on his phone. Sprint 6 reuses the same component for students.

The provider decision is recorded in [the brief, video-provider.md](./video-provider.md), and in decision #22 in [decisions.md](../decisions.md). This design does not reopen it. The brief is cited below by question number:

*   **Q2:** Kobi keeps his own original files. Mux can't return the exact upload.
*   **Q5:** the data model: a separate `videos` table, Mux's codes mapped to our own statuses, no stored playback URL, and the publish rule in the database.
*   **Q7:** the player. An open player with Hebrew labels; the fallback is the browser's native `<video>` with hls.js.
*   **The phone upload test:** a 1–2 GB phone file uploaded over mobile data, with airplane mode toggled partway. It hasn't been run yet.

Other open decisions referenced here:

*   **#21:** where the app is hosted. Still open. Cloudflare Workers is being considered, and there is no public deployment yet.
*   **#23:** private lesson files (PDF, slides).

**Orel** is the developer who approves the drafting decisions below. Project rules are in [CLAUDE.md](../../CLAUDE.md), and the sprint plan is in [CLAUDE-IMPLEMENTATION-PLAN.md](../../CLAUDE-IMPLEMENTATION-PLAN.md).

The course and lesson editors, private files (#23), catalog pages and articles are separate Sprint 4 designs. Student playback on the lesson page, with the entitlement check before signing, is Sprint 6, which reuses the player built here. Both build on the tables defined here. So the tables must already hold what those designs will need (title, slug, order, status, archive), without later reshaping.

## The Problem

There is no place in the system for a lesson or its video yet. The schema has only `profiles` and `entitlements`. `entitlements.course_id` has no foreign key and is waiting for a `courses` table (`supabase/migrations/20261129140932_profiles_roles_entitlements.sql:76`).

The plan (Sprint 4) sets these requirements for lesson video:

*   Kobi's upload goes straight to the provider using a signed URL that the server creates. It does not pass through the app server.
*   File type and size are validated.
*   Each lesson stores the provider's asset id and a processing status (pending, ready or failed). It never stores a permanent public URL.
*   Kobi can see a failure and upload again.
*   A lesson cannot be published with a video that has not finished processing.

Three things make this harder than it looks:

1.  **Status arrives late and from outside.** Mux reports "ready" or "errored" by webhook minutes after the upload ends. The webhook can arrive twice or out of order. Before #21 is decided it can't arrive at all, because there is no public URL. The database has to stay consistent whatever order events arrive in. And the system has to work without the webhook.
2.  **The admin client bypasses RLS.** The webhook writes with the service role. A publish rule enforced only in app code can be skipped by any service-role write. The rule has to live in the database.
3.  **Replacing a published video.** If Kobi uploads a new version of a live lesson and it fails to process, students must keep seeing the old one. Storing video fields on the lesson row cannot do this. That is why the brief (Q5) chose a separate `videos` table.

## Goals

*   Kobi uploads a lesson video from his phone browser. If the network drops while the page stays open, the upload resumes from where it stopped, without starting over.
*   The upload goes from the phone to Mux directly. The server only creates the one-time upload URL, and only for an admin.
*   Each video row records its Mux ids and one of three statuses: `pending`, `ready`, `failed`. A failure also records a reason Kobi can read. The panel shows `pending` as "processing" (מעבד) once the upload has finished.
*   The database rejects publishing a lesson whose current video is not `ready`, including writes made with the service role.
*   Uploading a replacement for a published lesson never takes the lesson offline. The lesson switches to the new video only when the new video is `ready`.
*   Status updates are idempotent: a duplicate or older event changes nothing.
*   The system doesn't depend on the webhook for correct status. Opening the lesson page refreshes a stale `pending` status from Mux. A manual "refresh status" button does the same. The webhook only makes updates arrive sooner.
*   Kobi can watch a draft lesson's video from his phone in the shared player.
    *   He can play, pause, seek and go full screen.
    *   The controls and their accessible labels are in Hebrew.
    *   Drafts get a playback URL too, still only after the admin check.
    *   A guest can never obtain one.
*   The `courses` and `lessons` tables hold the fields the later editor and catalog designs need, so they extend the tables rather than reshape them.

## Non-Goals

*   The course and lesson editor UI (create, order, preview, archive screens). Only the video controls on the lesson screen are in scope.
*   Private lesson files (PDF, slides). That is decision #23 and a separate design.
*   Catalog pages, articles, sitemap. Read access for guests and students to `courses` and `lessons` is added by those designs and by Sprint 6.
*   Sprint 6 work, which reuses the shared player from this design:
    *   student playback on `/learn/...`;
    *   the student entitlement check before signing;
    *   the trial quota;
    *   completion marking;
    *   "continue learning".
*   A custom-styled player skin. Sprint 4 uses Video.js's simplest ready-made skin. Styling it to the notice-board design (the visual style in [DESIGN.md](../../DESIGN.md)) comes later, with `/impeccable` (the project's UI design skill).
*   The homepage teaser. It is a static file in `public/` and does not touch Mux.
*   Captions, thumbnails as a product feature, and analytics.
*   Getting originals back from Mux. Kobi keeps his own masters (brief, Q2).
*   A provider-neutral adapter layer. One server-only Mux module is enough (brief, Q5).
*   Previewing a replacement before students see it. See "Decisions Made During Drafting".

## Open Questions

*   **Mux account and keys.** No Mux account exists yet. Kobi has to approve the account in his name (#22). Until then, implementation can use a trial account in development only.
*   **Phone upload size.** Mux does not document a maximum upload size. The phone upload test has to confirm that a 1–2 GB phone file works. The size limit starts at 2 GB until then.
*   **Webhook delivery before deployment.** There is no public URL until #21 is decided. The webhook is built and tested with signed sample payloads in this sprint, and receives live events only once a deployment exists. Until then, refreshing on page load and the button keep status correct.
*   **Mux details to confirm in the trial account:**
    *   that `passthrough` comes back on asset and upload events;
    *   the webhook payload paths listed in step 4;
    *   that the upload `timeout` is how long the URL stays valid until the upload finishes, and its maximum;
    *   that development and production Mux environments are separate, with separate keys and webhooks;
    *   the signing key's format (base64 of a PEM; PKCS#1 or PKCS#8);
    *   the $20/month credit terms, and whether going over the plan suspends playback or only adds to the bill;
    *   the trial account's limits (number of assets, video length, watermark, retention). If they affect a check, run that check on the real account.
*   **Video.js v10 details to confirm on install:** `@videojs/react` 10.7.1 is the current release on npm and accepts React 19. To confirm:
    *   that its many listed peer dependencies (`@videojs/hlsjs-video`, `@videojs/mux-video` and others) are optional;
    *   which Hebrew strings it ships (only the missing ones are added);
    *   how its RTL support works.

    If v10 can't give Hebrew labels and RTL, the fallback is the browser's native `<video controls>` with hls.js (brief, Q7), behind the same `<LessonPlayer>` props.

## Decisions Made During Drafting

*   **A lesson can be published without a video** (Orel, 2026-12-01). The editor warns when a lesson with no video is published.
*   **Status reaches the database through a webhook, a refresh on page load, and a manual refresh, all built now** (Orel, 2026-12-01).
*   **No `status_at` column** (Orel, 2026-12-01). Video status only moves forward, and `ready` and `failed` are final. That makes late and duplicate events harmless. This differs from the brief's Q5. Revisit it if a state that moves backward (such as "asset deleted") is added.
*   **One shared player, built in Sprint 4: Video.js v10 with `@videojs/react`** (Orel, 2026-12-01). This follows the brief: an open player, not Mux Player. The admin preview uses it now, and the Sprint 6 lesson page reuses it.
    *   It uses the simplest ready-made skin, with Hebrew and RTL.
    *   Only missing Hebrew translations are added.
    *   It plays a signed Mux HLS URL that the server issues after an admin check. Drafts included.
*   **A failed newer upload doesn't block an older good one** (Orel, 2026-12-01, from the code review). Promotion picks the newest `ready` video, unless a newer upload is still `pending`. `failed` rows are ignored.
*   **Admin-checked server code may call `apply_video_status` through the admin client, and nothing else** (Orel, 2026-12-01). This is an exception to the CLAUDE.md rule for `admin.ts`. See Technical Plan, Components.
*   **A ready replacement goes live automatically** (Orel, 2026-12-01). Kobi can't preview a replacement before students see it. To check a file first, he uploads it to a draft lesson.
*   **The player's timeline runs left to right** (Orel, 2026-12-01). The progress bar and seeking run left to right, as in YouTube in Hebrew. Labels are in Hebrew, and the control bar layout follows the RTL page.

## Critical User Journeys (CUJs)

### CUJ 1: Kobi adds a video to a draft lesson from his phone

*   **Given**: Kobi is signed in as admin on his phone. A draft lesson exists with no video.
*   **When**: He picks an edited MP4 or MOV from his gallery and taps upload. Halfway through, the phone loses signal for a minute, with the page still open.
*   **Then**:
    *   The upload pauses, then resumes when the signal returns.
    *   When it finishes, the lesson screen shows "processing".
    *   After Mux finishes, the status changes to "ready". That happens through a webhook, or when he reopens the page or presses "refresh status".
    *   The lesson's current video is set.
    *   On his phone, Kobi opens the draft in the lesson screen, plays the video, seeks to another point and switches to full screen. The controls and their screen-reader labels are in Hebrew.

### CUJ 1b: A guest or student tries to get a draft's playback link

*   **Given**: A draft lesson with a ready video.
*   **When**: A guest or a signed-in student opens the admin lesson URL directly.
*   **Then**: The guest is sent to login and the student gets a 404. Neither response contains a signed playback URL or a playback id.

### CUJ 2: Processing fails

*   **Given**: Kobi uploaded a file Mux cannot process (for example a corrupt file).
*   **When**: Mux reports the asset as errored.
*   **Then**:
    *   The lesson screen shows "failed" with Mux's reason in plain text, and an "upload again" button.
    *   The lesson's current video is unchanged. If the lesson had no video, it can still be published as a text-only lesson. If it had a ready video, that one stays.

### CUJ 3: Kobi replaces the video of a published lesson

*   **Given**: A published lesson with a ready video that students are watching.
*   **When**: Kobi uploads a new version.
*   **Then**:
    *   Students keep the old video while the new one is pending.
    *   When the new one is ready, the lesson switches to it automatically.
    *   If the new one fails, nothing changes for students and Kobi sees the failure.

### CUJ 4: A forged or repeated webhook

*   **Given**: The webhook endpoint is reachable.
*   **When**: Someone sends a request without a valid Mux signature, or Mux sends the same event twice.
*   **Then**: The forged request gets 401 and changes nothing. The repeated event gets 200 and changes nothing the second time.

## Technical Plan (Architecture)

### Data model

Three new tables in one migration. Nothing is ever hard-deleted in normal use: courses and lessons are archived, and old video rows stay as history.

```text
courses                       lessons                            videos
-------                       -------                            ------
id          uuid pk           id               uuid pk           id           uuid pk (made by the app)
slug        text unique       course_id        uuid fk courses   lesson_id    uuid fk lessons
title       text              slug             text              provider     text 'mux'
status      content_status    title            text              upload_id    text unique
sort_order  int               status           content_status    asset_id     text unique, null until final
created_at  timestamptz       sort_order       int               playback_id  text, required when ready
updated_at  timestamptz       current_video_id uuid fk videos    status       pending|ready|failed
                                               (null = no video) error        text, null unless failed
                              created_at, updated_at             duration_s   numeric, null until ready
                              unique (course_id, slug)           created_at, updated_at

content_status = draft | published | archived
```

*   `entitlements.course_id` gets its foreign key to `courses` in the same migration.
*   Foreign keys use `on delete restrict`, so deleting a parent can't lose history.
*   Price, audience and description go on `courses` in the catalog design. They are new columns, not a reshape.
*   `videos.id` is made by the app before the Mux call, so it can be sent to Mux as `passthrough` and come back on every event. That is how a webhook event finds its row. The refresh paths don't need passthrough: they read `upload_id` from the row.
*   `videos.created_at` is set by `default now()` and can't change. It defines which upload of a lesson is the most recent.

### Rules the database enforces

These hold for every writer, including the service role used by the webhook and an admin's session.

1.  **A lesson only points at a ready video of its own.** A trigger on `lessons` (insert or update of `current_video_id`) rejects the write unless the video is `ready` and has the same `lesson_id`. Since the pointer can only ever be a ready video, "a published lesson has no video or a ready one" follows without a separate publish check.
2.  **Status only moves forward.** A trigger on `videos` runs before every insert and update, with no column list.
    *   On insert it requires `pending`.
    *   On update, a `pending` row may stay `pending` or become `ready` or `failed`. A `ready` or `failed` row can't be updated at all. Changes to `lesson_id`, `upload_id`, `provider` and `created_at` are blocked.
    *   A check requires `playback_id` on every `ready` row.
    *   `ready` and `failed` are final. A new upload is always a new row, so duplicate and out-of-order events can't change a final row.
3.  **Status changes and promotion happen together.** One SQL function, `apply_video_status`, is the only path the app uses to reach `ready` or `failed`. The service role keeps update on `videos` so the function can run. The triggers and checks above still hold for any direct write. In one transaction it:
    *   updates the `videos` row, only if it is still `pending`, and fills `asset_id`, `playback_id`, `duration_s` and `error`;
    *   after the row becomes `ready` or `failed`, picks the lesson's newest `ready` video as the candidate. It sets `lessons.current_video_id` to the candidate if both of these hold:
        *   no `pending` row for that lesson is newer than the candidate;
        *   the candidate is newer than the current video, or there is no current video.

        `failed` rows never block promotion. So a failed newer attempt doesn't strand a good older upload. An older upload that finishes late never replaces a newer ready video, or one that is still pending.

    It runs with the caller's rights, and only `service_role` may execute it. The webhook, the page-load refresh and the refresh button all call it.

### Access (RLS and grants)

All grants are explicit, as in the existing migrations. A missing grant to `service_role` has already caused a silent failure here once (`20261129142738_harden_grants_and_private_is_admin.sql:1-8`).

| Table | anon / authenticated (non-admin) | admin (`private.is_admin()`) | service_role |
|---|---|---|---|
| `courses`, `lessons` | none in this design | select, insert, update | select, insert, update, delete (test cleanup) |
| `videos` | none | select; insert of `id`, `lesson_id`, `upload_id` only | select, insert, update, delete (test cleanup) |

*   Admin has no update on `videos`. Status changes go only through `apply_video_status`.
*   There are no delete grants outside `service_role`.
*   Students never read `videos` directly. Sprint 6 decides how the route that signs student playback tokens reads the playback id after the entitlement check.

### Components

```text
 Kobi's phone (admin)                Next.js server                         Mux
 --------------------                --------------                         ---
 lesson screen ── createVideoUpload ─► admin check, type/size check
                  (server action)      new video id
                                       POST /video/v1/uploads ───────────────► upload URL
                                       (signed policy, passthrough = id)
                                       insert videos row (pending)
              ◄── upload URL ──────────
 UpChunk: chunked, resumable PUT ─────────────────────────────────────────────► processing
                                                                                  │
              POST /api/webhooks/mux ◄──── signed event (ready / errored) ────────┘
                                       verify signature → apply_video_status()
 open lesson page / "refresh status" ──► admin check
                                         GET upload / GET asset ─────────────► status
                                         → apply_video_status()
 <LessonPlayer> ◄─ signed HLS URL (2 h) ─ admin check, sign RS256 token
 (Video.js v10)  ───────────── GET stream.mux.com/{id}.m3u8?token=… ─────────► HLS segments
```

*   **`src/lib/mux.ts`** (server-only). The only file that knows about Mux. Its responsibilities, with the names in step 4:
    *   read the Mux secrets, throwing a clear error when one is missing (following `src/lib/supabase/admin.ts`);
    *   create a direct upload;
    *   read an upload's and asset's state;
    *   verify and parse a webhook;
    *   build a signed playback URL.

    It maps Mux statuses to `pending`, `ready` and `failed`, so Mux's own codes never reach the database. It uses plain `fetch` with Basic auth and WebCrypto HMAC, with no Mux SDK. Signing uses `jose`, so the same code runs on Node and on Cloudflare Workers (#21).
*   **`src/lib/video-upload.ts`** (plain module, imported by both client and server). It holds the size limit, the allowed types and the file check, so the client and the server action enforce the same rule.
*   **Server actions next to the admin lesson page.** These are `createVideoUpload` and `refreshVideoStatus`. They match the existing pattern of server actions in `src/app/(public)/(auth)/`.
    *   They check `getCurrentUser()` and return an error result for a non-admin. `requireAdmin` redirects and 404s, which suits pages, not actions.
    *   They insert `videos` with the user's session, so the admin RLS policy applies. They call `apply_video_status` through the admin client.
    *   **Exception to the admin-client rule** (Orel, 2026-12-01). CLAUDE.md and `src/lib/supabase/admin.ts` limit the service-role client to webhooks, admin assignment and delivery jobs. This design adds one exception: server code that has already checked for an admin may call `apply_video_status` through the admin client. That covers `refreshVideoStatus` and the page-load refresh, through `syncVideoStatus`. Nothing else in those paths uses the admin client.
*   **`src/app/api/webhooks/mux/route.ts`.** Reads the raw body and checks the `mux-signature` header: HMAC-SHA256, 5-minute tolerance, constant-time compare. It handles three events:

    | Mux event | Result |
    |---|---|
    | `video.asset.ready` | `ready` with asset id, playback id and duration |
    | `video.asset.errored` | `failed` with Mux's message |
    | `video.upload.errored` | `failed` |

    Responses:
    *   401 for a bad signature;
    *   200 for other events, a missing or non-UUID passthrough, and unknown video ids, so Mux stops retrying;
    *   500 for a database error, so Mux retries for up to 24 hours.

    It logs one line per event: event type, event id, video id, status change and signature result. Unmatched events are logged as warnings. The route is outside the guarded prefixes in `src/lib/auth/guard.ts`, so the proxy (Next 16's name for middleware) doesn't redirect it.
*   **Shared player: `src/components/lesson-player.tsx`.** A client component built on Video.js v10 (`@videojs/react`) with HLS playback through `@videojs/hlsjs-video`.
    *   It takes two props: `src` (a signed HLS URL) and `title` (for the accessible name).
    *   It knows nothing about Mux, admins or entitlements.
    *   It uses the simplest ready-made skin, sets Hebrew and RTL, and adds only the Hebrew strings Video.js doesn't ship.
    *   The timeline runs left to right. Labels are Hebrew, and the control bar follows the RTL page (see Decisions Made During Drafting).
    *   The `src`-only contract is provisional. Sprint 6 owns the decision on what happens when a token expires during a long session.
*   **Admin preview.** The lesson page checks for an admin and gets a signed playback URL for the current video from `mux.ts` (valid 2 hours). It passes the URL to `<LessonPlayer>`. Drafts get one too.
    *   The page is rendered per request: `cacheComponents` is on, and the auth read calls `await connection()`, so the session check runs at request time.
    *   The signed URL is never put in a cache.
    *   Sprint 6 renders the same component on the lesson page after the student's entitlement check.
*   **Video panel on `/admin/courses/[id]/lessons/[lessonId]`.** It shows the current video in the player. It also shows the latest attempt with its status and Mux's error text, and buttons to upload and to refresh status. The rest of the lesson editor belongs to the editor design. Until then, test lessons are created with SQL. The panel's UI is built with `/impeccable`.

### Validation and limits

*   The client and the server action both run `checkVideoFile` from `src/lib/video-upload.ts` before an upload URL is created. The server can only check the name, size and type the client declares, because the bytes go straight to Mux. The hard limit on what is actually uploaded is whatever Mux accepts. This is acceptable because only an admin can get an upload URL.
    *   It accepts `video/mp4` or `video/quicktime`.
    *   When a mobile file picker gives an empty type, it falls back to the `.mp4` or `.mov` extension.
    *   The file must be larger than 0 bytes and at most `MAX_VIDEO_BYTES`.
    *   Mux still does the real check, and a bad file comes back as `failed`.
*   `MAX_VIDEO_BYTES` starts at 2 GB, the size the phone upload test targets. It is raised only after that test passes.
*   The upload URL is created with `timeout: 86400` (24 hours). The timeout is how long the URL stays valid until the upload finishes, and Mux allows up to 7 days (to confirm in the trial account). 24 hours leaves room for a slow 1–2 GB upload over mobile data with drops.
*   The upload's allowed origin (`cors_origin`) comes from the request's `Origin` header. It is accepted only if it matches the site URL or an entry in `MUX_UPLOAD_ORIGINS`, so a phone on the local network or a tunnel can be allowed in development.
*   Assets are created with `video_quality: basic` (free encoding) and `playback_policies: ["signed"]`. No public playback ID is ever created.

### Secrets and environments

*   Server-only Mux variables, never prefixed with `NEXT_PUBLIC_`, all added to `.env.example`:
    *   `MUX_TOKEN_ID`, `MUX_TOKEN_SECRET`
    *   `MUX_WEBHOOK_SECRET`
    *   `MUX_SIGNING_KEY_ID`, `MUX_SIGNING_PRIVATE_KEY`
    *   `MUX_UPLOAD_ORIGINS` (optional)

    `NEXT_PUBLIC_SITE_URL` already exists in `.env.example`.
*   Development and production use separate Mux environments, each with its own tokens, signing key and webhook secret (to confirm in the trial account).
*   The signing key is stored in the format `jose` can import (PKCS#8 PEM). If Mux issues PKCS#1, it is converted once, when it is stored.

### New dependencies

*   `@mux/upchunk`: chunked, resumable uploads from the browser, Mux's own library.
*   `jose`: RS256 signing that works on Node and Workers.
*   `@videojs/react` and `@videojs/hlsjs-video` (v10): the shared lesson player and its HLS playback.

No Mux SDK and no Mux Player are added.

## Alternatives Considered

### Alternative A: Cloudflare Stream as the provider

*   **Pros**:
    *   One account and one bill if the app is hosted on Cloudflare (#21).
    *   Polling is allowed.
    *   One token covers manifests and thumbnails.
    *   Uploads up to 30 GB.
*   **Cons**:
    *   About $21–23/month against Mux's ~$2.
    *   It cannot return the uploaded file.
    *   It allows only one webhook URL per account, which conflicts with separate preview and production environments.
    *   Its webhook retry behavior is not documented.
*   **Reason for Rejection**: Rejected by author: higher cost and a single webhook URL per account, with no offsetting requirement. It stays as the fallback if Mux's $20/month free usage credit turns out to be temporary (decision #22).

### Alternative B: Bunny Stream as the provider

*   **Pros**:
    *   Cheapest storage.
    *   Its AI transcription includes Hebrew.
    *   Uploads up to 230 GB.
*   **Cons**:
    *   Delivery is billed per GB by region. Israel probably falls in the Middle East & Africa band, about $33–41/month at the high estimate, close to the $50 ceiling.
    *   It needs two token schemes.
    *   Downloading originals is not documented.
    *   Webhook retries last only about 4 hours.
*   **Reason for Rejection**: Rejected by author: cost depends on the region and bitrate and comes close to the budget, and its signing setup is more complex.

### Alternative C: Video fields as columns on `lessons`

*   **Pros**: One table fewer. Reading a lesson's video needs no join.
*   **Cons**:
    *   A lesson row holds only one asset.
    *   Uploading a replacement overwrites the live video's fields, so a failed replacement takes a published lesson offline.
    *   There's no history of attempts.
*   **Reason for Rejection**: Rejected by author: it can't meet the goal that a replacement never takes a published lesson offline (brief, Q5).

### Alternative D: Publish rule in app code only

*   **Pros**: No triggers, and the logic is easier to read in TypeScript.
*   **Cons**: The service-role client bypasses RLS and app checks. Any service-role write, now or later, could publish a lesson with a pending video.
*   **Reason for Rejection**: Rejected by author: the rule has to hold for every writer, so it lives in the database.

### Alternative E: A separate publish check instead of the pointer rule

*   **Pros**:
    *   Reads closer to the plan's wording ("a lesson doesn't publish with an unprocessed video").
    *   The pointer could reference a pending video, so the editor would show one field.
*   **Cons**: It needs two checks: one when publishing, and one when the pointer changes on a published lesson. Missing either one lets a published lesson show a pending video.
*   **Reason for Rejection**: Rejected by author: a pointer that can only ever be a ready video gives the same guarantee with one trigger.

### Alternative F: Status by refresh only, or by automatic polling, with no webhook

*   **Pros**: Refresh-only means the least code in this sprint. Polling needs no public URL.
*   **Cons**:
    *   With refresh only, the status moves only when Kobi opens the page or acts.
    *   Polling only works while the page is open, is subject to Mux's rate limits on API reads, and goes against Mux's guidance.
*   **Reason for Rejection**: Rejected by author: the webhook is the fast path, and refreshing on page load plus the button repair anything it misses (see [Decisions Made During Drafting](#decisions-made-during-drafting)).

### Alternative G: Video required on every published lesson

*   **Pros**: Catches a forgotten upload. Simpler to reason about.
*   **Cons**: Text-only lessons (an introduction, a summary) would need a migration later.
*   **Reason for Rejection**: Rejected by author: video is optional (see [Decisions Made During Drafting](#decisions-made-during-drafting)). The editor warns when a lesson is published without a video.

### Alternative H: Mux SDK and Mux Player

*   **Pros**: Less hand-written HTTP code, and an off-the-shelf player.
*   **Cons**:
    *   Mux Player for Web is in maintenance mode and has no documented Hebrew interface.
    *   The Node SDK may rely on APIs that only exist on Node, which matters if the app is hosted on Cloudflare Workers (#21).
*   **Reason for Rejection**: Rejected by author: a few small functions over `fetch` and WebCrypto cover what is needed, and the player is an open player with Hebrew labels.

### Alternative I: Keeping masters in the app's own storage

*   **Pros**: The system itself would guarantee a way to leave Mux.
*   **Cons**:
    *   The phone would upload twice.
    *   The status flow gets two extra stages.
    *   It probably needs a paid Supabase plan.
    *   #23 grows beyond its scope.
*   **Reason for Rejection**: Rejected by author: Kobi keeps his own masters as a written step (brief, Q2).

### Alternative J: Mux's hosted player page for the admin preview

*   **Pros**: No player library in Sprint 4. Only Kobi sees the preview.
*   **Cons**:
    *   It depends on a Mux product in maintenance mode, and it's a cross-domain iframe.
    *   Signed-token support was unconfirmed.
    *   Kobi would preview in a different player from the one students get.
*   **Reason for Rejection**: Rejected by author: the brief chose an open player. Building the shared player now lets Kobi preview in the same player students will use (see [Decisions Made During Drafting](#decisions-made-during-drafting)).

### Alternative K: Vidstack or Media Chrome as the open player

*   **Pros**: Vidstack has a modern React layout. Media Chrome gives control over each element and is what Mux Player is built on.
*   **Cons**: Vidstack needs us to supply every Hebrew string. With Media Chrome we'd assemble the control bar ourselves, and web components need care with SSR.
*   **Reason for Rejection**: Rejected by author: Video.js v10 with `@videojs/react` was chosen (see [Decisions Made During Drafting](#decisions-made-during-drafting)). It is the current Video.js line, works with React 19, and has a ready-made skin.

### Alternative L: Separate `status_at` ordering of webhook events

*   **Pros**: Records when Mux last reported, and already handles future states that can move backward.
*   **Cons**: One more column and comparison that adds no protection for the three current states.
*   **Reason for Rejection**: Rejected by author: the forward-only final states already make late and duplicate events harmless (see [Decisions Made During Drafting](#decisions-made-during-drafting)).

### Alternative M: A "superseded" status or a lesson lock for out-of-order promotion

*   **Pros**: Marks abandoned uploads explicitly.
*   **Cons**: An extra state, an extra write when each upload starts, and an extra lock, all to fix one condition.
*   **Reason for Rejection**: Rejected by author: promoting the newest ready upload, unless a newer upload is still pending, gives the same result using immutable data. Failed rows are ignored.

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Security**:
    *   Mux secrets stay on the server.
    *   Every Mux asset uses a signed playback policy.
    *   Upload URLs and playback tokens are issued only after an admin check.
    *   The webhook rejects unsigned or stale requests.
    *   `videos` is never readable by students, and admins can't change a video's status directly.
    *   A leaked playback URL works for at most 2 hours.
*   **Cost**: about $2/month at the planned volume (decision #22). Replaced videos stay in Mux storage at $0.003/min/month. The brief's trigger to re-check is a monthly bill over $30.
*   **Rollout and rollback**: one forward migration. Rolling back before any real lesson exists means dropping the three tables and the foreign key on `entitlements`. After real lessons exist, roll back only by fixing forward, since archiving rules forbid deleting history.
*   **Development data before launch**: there is one hosted Supabase project and no staging. Every course, lesson and video before launch is test data, made against the development Mux environment. Before production Mux keys are set, delete all development rows in this order, because every foreign key is `restrict`: (1) set `lessons.current_video_id = null`; (2) delete `videos`; (3) delete `lessons`; (4) delete or repoint `entitlements` rows that reference test courses; (5) delete `courses`. The archive-only rule starts at launch. This step goes in the launch checklist.
*   **Integration tests after launch**: the integration tests create and delete users and rows, so they must not run against the production project. Before launch they move to a separate Supabase project or branch. Record this in the launch checklist, alongside #21.
*   **Future CSP**: `public/_headers` sets no Content-Security-Policy today (checked 2026-12-01). If one is added, it must allow `connect-src https://*.mux.com` (HLS playback and the UpChunk upload) and `media-src blob:` (hls.js).
*   **Known limit**: the panel keeps the screen on during an upload with a wake lock, where the browser supports it. If the browser is closed or sent to the background, the upload still stops, and Kobi starts again from the panel. The Goal covers network drops while the page stays open.

### Future Improvements

*   Handle `video.asset.deleted` by marking the row failed and clearing the lesson pointer.
*   Delete Mux assets of replaced videos after a grace period.
*   Hebrew captions (uploaded WebVTT) once Kobi has them.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

The work has three checkpoints. Don't start a phase until the previous one passes.

*   **(a) Database:** steps 1–3, before any Mux account exists. Orel reviews the migration SQL before `db push`. The integration tests then pass against the hosted project.
*   **(b) Mux module and webhook:** step 12 (install dependencies) first, then steps 4, 4b, 4c, 5, 6, 7 and 11. This needs a Mux development environment, which can be a trial account until Kobi approves the real one. The unit tests pass.
*   **(c) Admin page, panel and player:** step 10e first, then steps 8, 9, 9a, 9b, 9c, 10, 10b, 10c, 10d and 14–16. Then the manual checks in the Verification Plan.

The checkpoints set the order of the work. Step numbers are labels. There is no step 13, because `public/_headers` needs no change (see Non-Functional Requirements).

### Target Files to Create/Modify

#### 1. `supabase/migrations/<timestamp>_courses_lessons_videos.sql` (Create)

*   **Type / Scope**: Postgres migration. Create it with `pnpm exec supabase migration new courses_lessons_videos` and push it with `pnpm exec supabase db push --remote`, only after Orel has reviewed the SQL.
*   **Proposed Changes**:
    *   **Enum types:**
        *   `content_status` (`draft`, `published`, `archived`), shared by courses and lessons;
        *   `video_status` (`pending`, `ready`, `failed`).
    *   **Creation order and named foreign keys.** The lessons↔videos keys reference each other, so create them in this order:
        1.  `courses`.
        2.  `lessons`, without `current_video_id`, with `lessons_course_id_fkey`.
        3.  `videos`, with `videos_lesson_id_fkey`.
        4.  `alter table lessons add column current_video_id uuid` with `constraint lessons_current_video_id_fkey references videos(id)`.

        Every foreign key uses `on delete restrict`.
    *   **Columns:** exactly the Technical Plan's data model.
        *   **Nullable columns:** only `lessons.current_video_id`, `videos.asset_id`, `videos.playback_id`, `videos.error` and `videos.duration_s`. Every other column is `not null`.
        *   **Defaults:**
            *   `videos.provider` defaults to `'mux'`;
            *   `sort_order` defaults to `0`;
            *   `courses.status` and `lessons.status` default to `'draft'`, and `videos.status` to `'pending'`;
            *   `created_at` and `updated_at` default to `now()`;
            *   `courses.id` and `lessons.id` default to `gen_random_uuid()`. `videos.id` has no default, because the app sets it.
        *   **Indexes:** `lessons (course_id)` and `videos (lesson_id, created_at desc)`. The unique constraints already index the other lookups.
        *   Unique constraints: `courses.slug`, `lessons (course_id, slug)`, `videos.upload_id` and `videos.asset_id`.
        *   Checks: `check (provider = 'mux')` and `check (status <> 'ready' or playback_id is not null)`.
    *   **Foreign key on `entitlements`:** `entitlements.course_id → courses.id`. The table holds no rows yet, so adding the key can't fail on existing data. Check this before pushing.
    *   **`updated_at`:** attach the existing `public.set_updated_at()` trigger function (from `20261129140932_profiles_roles_entitlements.sql:57`) to all three tables.
    *   **Trigger `lessons_current_video_check`:** runs before insert, or before update of `current_video_id`. When the new value is not null:
        *   it raises `check_violation` (SQLSTATE 23514) with message `video_not_ready` unless the video's `status = 'ready'`;
        *   and with `video_wrong_lesson` unless `lesson_id = new.id`.
    *   **Trigger `videos_status_forward_only`:** runs before insert or update, with no column list. Exact rules:
        *   **Insert:** `status` must be `pending`, otherwise it raises `video_status_final` (23514).
        *   **Update of a final row:** if `old.status` is `ready` or `failed`, any update raises `video_status_final`.
        *   **Update of a pending row:** if `old.status` is `pending`, `new.status` may be `pending`, `ready` or `failed`.
        *   **Fixed columns:** on any update, a change to `lesson_id`, `upload_id`, `provider` or `created_at` raises `video_immutable` (23514).
    *   **`search_path`:** every new function, including the trigger functions, uses `set search_path = ''` with schema-qualified names, as `public.set_updated_at()` does (`20261129140932_profiles_roles_entitlements.sql:58`).
    *   **Execute on the trigger functions:** revoke from `public`, `anon` and `authenticated`, following the harden migration.
    *   **Function `public.apply_video_status`:**
        *   Inputs: `p_video_id uuid`, `p_status video_status` (`ready` or `failed` only; any other value raises), and nullable `p_asset_id`, `p_playback_id`, `p_duration_s`, `p_error`.
        *   It runs with the caller's rights (`security invoker`) and its own `set search_path = ''`.
        *   It locks the row (`select … for update`). An unknown id returns null. A row that is already final returns its status and changes nothing.
        *   Otherwise it sets `status`, `asset_id`, `playback_id`, `duration_s` and `error`.
        *   After the new status is set (`ready` or `failed`), it applies the promotion rule from the Technical Plan, Rules item 3:
            *   the candidate is the lesson's newest `ready` row (by `created_at`);
            *   it becomes `current_video_id` if no `pending` row for the lesson is newer than it, and it is newer than the current video (or there is none);
            *   `failed` rows are ignored.
        *   It returns the resulting status.
    *   **Execute on `apply_video_status`:** revoked from `public`, `anon` and `authenticated`, and granted to `service_role` only.
    *   **RLS and grants:** RLS is enabled on all three tables. The exact statements follow the existing migration's revoke-then-grant pattern (`20261129140932_profiles_roles_entitlements.sql:19, 87`).
        *   `revoke all on public.courses, public.lessons, public.videos from anon, authenticated;`
        *   `grant select, insert, update on public.courses, public.lessons to authenticated;`
        *   `grant select on public.videos to authenticated;`
        *   `grant insert (id, lesson_id, upload_id) on public.videos to authenticated;`
        *   `grant select, insert, update, delete on public.courses, public.lessons, public.videos to service_role;` (delete is for test cleanup only, following `20261129142738_harden_grants_and_private_is_admin.sql:8`)
        *   **Policies:** admin-only, each with `using` / `with check ((select private.is_admin()))`:
            *   `courses` and `lessons`: `select`, `insert` and `update`;
            *   `videos`: `select` and `insert` only.

            There are no policies for anyone else, so non-admin `authenticated` users see no rows.
    *   **Comment block** at the top explaining the pointer rule, the forward-only rule and the promotion rule (newest ready video, unless a newer upload is pending; failed rows ignored), as the existing migrations do.

#### 2. `src/lib/supabase/database.types.ts` (Modify)

*   **Type / Scope**: Generated types.
*   **Proposed Changes**: Regenerate after the migration is pushed, following CLAUDE.md. It gains the three tables, two enums and the `apply_video_status` function signature.

#### 3. `src/lib/supabase/videos.integration.test.ts` (Create)

*   **Type / Scope**: Vitest integration test against the hosted project. It follows `rls.integration.test.ts`: `// @vitest-environment node`, it reads `.env.local`, and it is skipped without keys.
*   **Setup:** it creates a throwaway admin, two students, a course, a lesson and video rows.
*   **Cleanup in `afterAll`,** with the service role, in this order: set `lessons.current_video_id = null`, then delete videos, lessons, courses, and finally the test users.
*   **Cases:**
    *   Pointing a lesson at a `pending` video, a `failed` video, or a ready video of another lesson is rejected with the expected message, even with the service role.
    *   A published lesson with no video is allowed.
    *   `apply_video_status(ready)` sets the status and the lesson pointer. Calling it again with `failed` changes nothing and returns `ready`.
    *   A ready replacement moves the pointer.
    *   Video A is ready while a newer video B is pending: A doesn't become current. When B then fails, A becomes current.
    *   A is pending, a newer B fails, then A becomes ready: A becomes current.
    *   B is ready and current, then an older A becomes ready: the pointer stays on B.
    *   Inserting a row with `status = 'ready'` is rejected, both through the admin session and through the service role.
    *   An admin session can't update a video's `status`, because there is no grant.
    *   Updating `status` from `ready` to `pending` with the service role is rejected (`video_status_final`).
    *   Changing `lesson_id` of a video is rejected (`video_immutable`).
    *   A `ready` row without `playback_id` is rejected by the check.
    *   `updated_at` changes when a row is updated.
    *   An `entitlements` row with an unknown `course_id` is rejected.
    *   An admin session inserting `{ id, lesson_id, upload_id }` gets a `pending` row.
    *   Guests and students can't select from any of the three tables. An admin can select all three.
    *   **Expected results:**
        *   a missing grant gives error code `42501`;
        *   a trigger or check gives `23514`;
        *   rows hidden by RLS on select give zero rows and no error.
    *   `authenticated` can't execute `apply_video_status`.

#### 4. `src/lib/mux.ts` (Create)

*   **Type / Scope**: Server-only TypeScript module (`import "server-only"`).
*   **Proposed Changes**:
    *   **`muxEnv(...names)`:** reads only the variables the calling path needs, and throws a clear error naming the missing one, following `src/lib/supabase/admin.ts`.
        *   `createUpload` and `getVideoState` need `MUX_TOKEN_ID` and `MUX_TOKEN_SECRET`.
        *   `parseWebhook` needs `MUX_WEBHOOK_SECRET`.
        *   `signedPlaybackUrl` needs `MUX_SIGNING_KEY_ID` and `MUX_SIGNING_PRIVATE_KEY`.
        *   `MUX_UPLOAD_ORIGINS` is optional and read only by step 9.

        A missing signing key therefore doesn't break webhooks or uploads.
    *   **`createUpload(videoId: string, corsOrigin: string)`:**
        *   Sends `POST https://api.mux.com/video/v1/uploads` with Basic auth.
        *   The body is `{ cors_origin, timeout: 86400, new_asset_settings: { playback_policies: ["signed"], video_quality: "basic", passthrough: videoId } }`.
        *   Returns `{ uploadId, url }`.
        *   Throws on a status other than 2xx, including Mux's error message.
    *   **`getVideoState(uploadId: string, signal?: AbortSignal)`:**
        *   Reads `GET /video/v1/uploads/{id}`. If the upload has an `asset_id`, it also reads `GET /video/v1/assets/{id}`. Both requests pass `signal`.
        *   Returns `{ status, assetId, playbackId, durationS, error }`, already mapped.
        *   **Where `error` comes from:**
            *   an errored asset: `asset.errors.messages`, joined with "; ";
            *   an errored upload: `upload.error.message`;
            *   `cancelled` or `timed_out`: the fixed text "ההעלאה לא הושלמה" ("the upload wasn't completed").
        *   **Status mapping:**

            | Mux | Our status |
            |---|---|
            | upload `waiting`, upload `asset_created` | `pending` |
            | upload `errored`, `cancelled`, `timed_out` | `failed` |
            | asset `preparing` | `pending` |
            | asset `ready` | `ready` |
            | asset `errored` | `failed` |
    *   **`parseWebhook(rawBody: string, signatureHeader: string | null, now = Date.now())`:**
        *   It verifies `t=…,v1=…` with HMAC-SHA256 over `` `${t}.${rawBody}` ``, using `crypto.subtle`, a constant-time compare and a 300-second tolerance.
        *   It returns `{ ok: false }` or `{ ok: true, event }`, where `event` is `{ type, id, videoId, update }`.
        *   **Payload paths (to confirm in the trial account):**
            *   `videoId` comes from `data.passthrough` for asset events, and from `data.new_asset_settings.passthrough` for `video.upload.errored`. It is `null` when missing or not a UUID.
            *   For `video.asset.ready`, `update` is `{ status: "ready", assetId: data.id, playbackId: data.playback_ids[0].id, durationS: data.duration }`.
            *   For `video.asset.errored`, it is `{ status: "failed", assetId: data.id, error: data.errors.messages.join("; ") }`.
            *   For `video.upload.errored`, it is `{ status: "failed", error: data.error.message }`.
            *   Any other type gives `update: null`.
        *   **Malformed payloads.** Invalid JSON, a missing `data`, or a handled event without its required fields gives `update: null` and `malformed: true`. The required fields for `ready` are `data.id` and `data.playback_ids[0].id`.
    *   **`signedPlaybackUrl(playbackId: string, ttlSeconds: number)`:**
        *   Signs with `jose` `SignJWT`. The header is `{ alg: "RS256", kid: MUX_SIGNING_KEY_ID }`, and the claims are `{ sub: playbackId, aud: "v", exp, kid }` (Mux documents `kid` as a body claim too). The key is imported with `importPKCS8`.
        *   Returns `https://stream.mux.com/{playbackId}.m3u8?token={jwt}`.
    *   **Constant `PREVIEW_TOKEN_TTL_SECONDS = 7200`.**

#### 4b. `src/lib/video-upload.ts` (Create)

*   **Type / Scope**: Plain TypeScript module, imported by the server action and the client panel. No `server-only`, no `"use server"`.
*   **Proposed Changes**:
    *   `MAX_VIDEO_BYTES = 2 * 1024 ** 3`.
    *   `ALLOWED_VIDEO_TYPES = ["video/mp4", "video/quicktime"]`.
    *   `checkVideoFile({ name, size, type })` returns `{ ok: true } | { ok: false, message }`, with a Hebrew message.
        *   When `type` is empty, it falls back to the `.mp4` or `.mov` extension of `name`.
        *   It rejects `size <= 0` and `size > MAX_VIDEO_BYTES`.

#### 4c. `src/lib/video-upload.test.ts` (Create)

*   **Type / Scope**: Vitest unit test.
*   **Cases:** an accepted MP4 and MOV, an empty type with `.mov` accepted, a wrong type rejected, a 0-byte file rejected, and a file 1 byte over the limit rejected.

#### 5. `src/lib/mux.test.ts` (Create)

*   **Type / Scope**: Vitest unit test. It starts with `// @vitest-environment node` and `vi.mock("server-only", () => ({}))`, mocks `fetch`, and uses no network.
*   **Proposed Changes**:
    *   **`parseWebhook`:**
        *   A valid signature is accepted.
        *   Each of these is rejected: a wrong signature, a missing header, a timestamp older than 300 seconds, and a changed body.
        *   Each of the three events maps to the expected update.
        *   An unknown event gives `update: null`.
        *   A non-UUID passthrough gives `videoId: null`.
        *   Invalid JSON, and a ready event without a playback id, each give `malformed: true` and `update: null`.
    *   **`getVideoState`:** every row of the status mapping table.
    *   **`signedPlaybackUrl`:** signs with a key generated in the test. The token in the URL verifies with the matching public key. It has `aud: "v"`, the right `sub` and `kid`, and `exp` about 7200 seconds ahead.
    *   **`muxEnv`:** throws a clear error when a requested variable is missing. A webhook parse succeeds with only `MUX_WEBHOOK_SECRET` set.

#### 6. `src/app/api/webhooks/mux/route.ts` (Create)

*   **Type / Scope**: Next.js route handler, `POST` only.
*   **Proposed Changes**:
    *   It reads `await request.text()` and calls `parseWebhook`.
    *   If `MUX_WEBHOOK_SECRET` is missing, it logs the error and returns 500, so Mux retries once the configuration is fixed. No other Mux variable is needed here.
    *   It returns 401 when the signature is invalid.
    *   It returns 200 without calling the database when `update` is null or `videoId` is null. It logs a warning for a malformed event, and for a null `videoId` on a handled event.
    *   Otherwise it calls `createSupabaseAdminClient().rpc("apply_video_status", …)`. It returns 500 if the call errors, so Mux retries, and 200 otherwise. A null result (unknown video id) is logged as a warning and still gets 200.
    *   It logs one line per event, containing the event type, event id, video id, resulting status and signature result. It never logs the body or the secret.
*   **Docs check**: before writing it, read the route handler docs in `node_modules/next/dist/docs/` (Next 16 differs from training data; see [AGENTS.md](../../AGENTS.md)).

#### 7. `src/app/api/webhooks/mux/route.test.ts` (Create)

*   **Type / Scope**: Vitest unit test with `// @vitest-environment node`, `vi.mock("server-only", () => ({}))`, and `@/lib/supabase/admin` mocked.
*   **Cases:**
    *   a bad signature gives 401 and no RPC call;
    *   an ignored event gives 200 and no RPC call;
    *   a handled event with a non-UUID passthrough gives 200 and no RPC call;
    *   invalid JSON, and a ready event without a playback id, each give 200 and no RPC call;
    *   a ready event gives 200 and one RPC call with the mapped arguments;
    *   an RPC error gives 500.

#### 8. `src/app/(public)/admin/courses/[id]/lessons/[lessonId]/page.tsx` (Create)

*   **Type / Scope**: Server component (admin page).
*   **Proposed Changes**:
    *   It awaits `params`. If `id` or `lessonId` isn't a UUID, it returns `notFound()`.
    *   It calls `requireAdmin(\`/admin/courses/${id}/lessons/${lessonId}\`)`, so login returns Kobi to this lesson.
    *   With `createSupabaseServerClient()` (RLS applies), it loads the lesson with explicit columns and embed hints:
        *   `id, title, course_id`;
        *   `current:videos!lessons_current_video_id_fkey(id, status, playback_id)`;
        *   `attempts:videos!videos_lesson_id_fkey(id, status, error, upload_id, created_at)`, ordered by `created_at desc` with limit 1.

        It returns `notFound()` if the lesson doesn't belong to course `id`.
    *   **Page-load refresh.** If the latest attempt is `pending` and was created more than 30 seconds ago, it calls `syncVideoStatus(latest, AbortSignal.timeout(3000))` from step 9. That writes only on `ready` or `failed`. If anything was written, the page reloads the two rows.
    *   **Signing.** If the current video is ready, it calls `signedPlaybackUrl(playback_id, PREVIEW_TOKEN_TTL_SECONDS)`. Drafts included.
    *   **Failure handling.** The refresh and the signing are each wrapped in try/catch, and a failure is logged. The panel shows the stored status plus a Hebrew notice, and the page itself never crashes.
        *   Refresh failure: "לא ניתן לבדוק סטטוס כעת" ("can't check status right now").
        *   Signing failure: "לא ניתן להציג את הסרטון כעת" ("can't show the video right now").
    *   It renders the lesson title and `<VideoPanel>` with the props defined in step 10. `upload_id`, `asset_id` and `playback_id` never reach the client, except inside `playbackUrl`.
    *   The page reads the session, so it is rendered per request. Nothing is put in `"use cache"`.
    *   It sets the page metadata, following the other admin pages.

#### 9. `src/app/(public)/admin/courses/[id]/lessons/[lessonId]/actions.ts` (Create)

*   **Type / Scope**: Server actions (`"use server"`).
*   **Proposed Changes**:
    *   **Result shape:** both actions return `{ ok: true, ... } | { ok: false, message: string }`, with `message` in Hebrew.
    *   **Shared admin check:** `getCurrentUser()` with `role === "admin"`, otherwise `{ ok: false, message: "אין הרשאה" }` ("not authorized").
    *   **`createVideoUpload(lessonId, file: { name, size, type })`:**
        1.  It runs `checkVideoFile`.
        2.  It reads the `Origin` request header.
            *   It accepts the origin only if `new URL(origin).origin === new URL(await siteUrl()).origin`, or if it exactly matches an entry in `MUX_UPLOAD_ORIGINS` (comma-separated).
            *   A missing or other origin returns an error.
        3.  It makes `videoId = crypto.randomUUID()` and calls `createUpload(videoId, origin)`.
        4.  It inserts the `videos` row `{ id: videoId, lesson_id, upload_id }` with the server client, so the admin policy and column grant apply.

        It returns `{ ok: true, videoId, uploadUrl }`.
        *   If `createUpload` throws, the error is caught and logged, and the action returns `{ ok: false, message: "לא ניתן להתחיל העלאה כעת" }` ("can't start an upload right now"). No row is inserted.
        *   If the insert fails after Mux succeeded, it returns an error. The unused upload expires after 24 hours and costs nothing.
    *   **`refreshVideoStatus(videoId)`** uses `syncVideoStatus` from step 9a:
        1.  It loads `videos (id, status, upload_id, lesson:lessons!videos_lesson_id_fkey(id, course_id))` with the server client.
            *   If the row isn't found, it returns `{ ok: false, message: "הסרטון לא נמצא" }` ("video not found").
            *   If the row is already final, it returns the stored status without calling Mux.
        2.  It calls `syncVideoStatus` with `AbortSignal.timeout(5000)`. A timeout or Mux error returns `{ ok: false, message: "לא ניתן לבדוק סטטוס כעת" }` ("can't check status right now").
        3.  It calls `revalidatePath(\`/admin/courses/${course_id}/lessons/${lesson_id}\`)` from `next/cache` and returns the new status.

#### 9a. `src/app/(public)/admin/courses/[id]/lessons/[lessonId]/sync-video-status.ts` (Create)

*   **Type / Scope**: Server-only module (`import "server-only"`), not a server action.
*   **Proposed Changes**: `export async function syncVideoStatus(video: { id, upload_id }, signal: AbortSignal)`.
    1.  It calls `getVideoState(upload_id, signal)`.
    2.  If the result is `pending`, it writes nothing and returns `pending`.
    3.  Otherwise it calls `createSupabaseAdminClient().rpc("apply_video_status", …)`. It checks the returned `{ data, error }`, because `.rpc()` doesn't throw, and throws on `error`. Then it returns the new status.

    The page (step 8) and `refreshVideoStatus` (step 9) both import it, and catch what it throws.

#### 9b. `src/lib/site-url.ts` (Create) and `src/app/(public)/(auth)/actions.ts` (Modify)

*   **Type / Scope**: Move a shared helper.
*   **Proposed Changes**:
    *   Move `siteUrl()` from `src/app/(public)/(auth)/actions.ts:47-52` into `src/lib/site-url.ts` as `export async function siteUrl()`, with `import "server-only"` and the same body. The body reads `NEXT_PUBLIC_SITE_URL`, and falls back to the `x-forwarded-proto` and `host` headers.
    *   Both action files import it and `await` it.

#### 9c. `src/app/(public)/admin/courses/[id]/lessons/[lessonId]/actions.test.ts` (Create)

*   **Type / Scope**: Vitest unit test with `// @vitest-environment node` and `vi.mock("server-only", () => ({}))`. It mocks `@/lib/mux`, the Supabase clients, `getCurrentUser`, `next/headers` and `next/cache`.
*   **Cases:**
    *   A non-admin gets `{ ok: false }`, and nothing is called.
    *   A bad file gets a message.
    *   A disallowed or missing origin gets an error, and there's no Mux call.
    *   A successful upload calls `createUpload` and then inserts the row.
    *   A `createUpload` failure returns the Hebrew message and inserts nothing.
    *   An insert failure returns an error.
    *   `syncVideoStatus` with a `pending` result writes nothing.
    *   A `ready` result calls `apply_video_status`.
    *   An rpc `error` makes `syncVideoStatus` throw, and `refreshVideoStatus` returns the Hebrew message.
    *   `refreshVideoStatus` on a final row doesn't call Mux.
    *   A `ready` refresh calls `revalidatePath` with the lesson path.
    *   A Mux timeout returns the Hebrew message.

#### 10. `src/app/(public)/admin/courses/[id]/lessons/[lessonId]/video-panel.tsx` (Create)

*   **Type / Scope**: Client component, built with `/impeccable` following [PRODUCT.md](../../PRODUCT.md), [DESIGN.md](../../DESIGN.md) and the notice-board style.
*   **Props:** `{ lessonId, lessonTitle, current: { id } | null, latest: { id, status, error, createdAt } | null, playbackUrl: string | null, notice: string | null }`.
*   **States:** derived from `current` (ready video or null) and `latest` (newest attempt or null), plus a client-only uploading flag.
    *   The derivation is `panelState(current, latest, uploading)` in a plain module, `panel-state.ts`, next to the panel. It imports nothing server-only, and step 10d tests it.
    *   It returns `"none" | "uploading" | "processing" | "ready" | "failed" | "replacing"`.
    *   **Precedence,** first match wins:
        1.  uploading, then `uploading`;
        2.  latest `failed`, then `failed`;
        3.  latest `pending` with a current video, then `replacing`;
        4.  latest `pending` without one, then `processing`;
        5.  a current video, then `ready`. This also covers a current video that isn't the latest attempt.
        6.  Otherwise `none`.

    | State | Condition | Shows |
    |---|---|---|
    | No video | no current, no latest | upload button, and the warning that the lesson will publish without video |
    | Uploading | client upload in progress | percent, pause/resume (UpChunk events) |
    | Processing | latest `pending`, no current | "מעבד" ("processing"), refresh button, "upload again" |
    | Ready | a current video, and the latest attempt is neither `pending` nor `failed` | `<LessonPlayer src title>`, "replace video" button |
    | Failed | latest `failed` | Mux's message, "upload again". The current video, if any, stays in the player. |
    | Replacing | current ready, latest `pending` | current video in the player, the pending attempt beside it, refresh button, "upload again" |

    A new upload blocks older pending attempts from going live while it is pending. Only the latest attempt is shown. If the new upload fails, the newest ready video still goes live. So an abandoned upload never leaves Kobi stuck.
*   **File input:** `accept="video/mp4,video/quicktime"`. It runs `checkVideoFile` before calling the server action.
*   **UpChunk settings:** create it with `attempts: 30` and `delayBeforeAttempt: 5` (seconds), so about 2.5 minutes of lost signal is retried. That's longer than the 60-second airplane-mode check. Check the option names in the installed version.
*   **Wake lock:** while uploading, request `navigator.wakeLock.request("screen")` if available. Release it on finish, error or unmount.
*   **After a successful upload** (UpChunk's `success` event), the panel calls `router.refresh()`. The server page re-renders with the new latest attempt and shows "processing". It doesn't call refresh straight away, since Mux is still processing. The page-load refresh and the button handle it.
*   **On UpChunk's `error` event,** the panel leaves the uploading state and shows "ההעלאה נכשלה, נסה שוב" ("the upload failed, try again") with "upload again".
*   **"Upload again"** clears the client upload state and opens the file picker.
*   **The refresh button** calls `refreshVideoStatus`. Its `revalidatePath` re-renders the page, and a returned message is shown as a notice.
*   **RTL and accessibility:** Hebrew copy, logical Tailwind utilities, keyboard access, and an `aria-live` region for status changes. It works at 360px.

#### 10b. `src/components/lesson-player.tsx` (Create)

*   **Type / Scope**: Shared client component (`"use client"`), used by the admin preview now and the Sprint 6 lesson page later. It is built with `/impeccable` (ready-made skin, Hebrew and RTL setup), following PRODUCT.md and DESIGN.md.
*   **Proposed Changes**:
    *   **Props:** `{ src: string; title: string }`. `src` is a signed HLS URL. `title` is the lesson title, used for the accessible name.
    *   **Player:** the Video.js v10 player from `@videojs/react`, with its simplest ready-made skin and the HLS video element from `@videojs/hlsjs-video`.
    *   **Language and direction:** it sets the language to Hebrew. The control bar follows the RTL page, and the timeline runs left to right. If the player doesn't ship a Hebrew label, it adds only that label from this table:

        | Control | Label |
        |---|---|
        | play | נגן |
        | pause | השהה |
        | mute | השתק |
        | unmute | בטל השתקה |
        | seek | חיפוש |
        | current time | זמן נוכחי |
        | duration | משך |
        | full screen | מסך מלא |
        | exit full screen | יציאה ממסך מלא |
        | playback speed | מהירות הפעלה |
        | captions | כתוביות |
    *   **iOS:** iOS Safari plays HLS natively and uses its own full-screen player, whose controls follow the phone's language.
    *   **Controls:** play/pause, seek, volume and full screen work by touch on a 360px phone and by keyboard on desktop.
    *   **Scope:** no Mux, admin or entitlement logic. A failed load (for example an expired token) shows a Hebrew error message and a "reload page" link.
    *   **Fallback:** implement the same props with native `<video controls>` and hls.js (brief, Q7).
        *   **When to switch:** if, with the installed v10, any label in the table can't be set in Hebrew, or the control bar can't follow the RTL page.
        *   **Who decides:** Orel, after the docs check. The decision is recorded in decision #22.
        *   **What it gives up:** with native controls, labels follow the browser's language, so they're Hebrew on a Hebrew-language phone and not otherwise. Choosing the fallback relaxes the Hebrew-label goal, step 10c's test and the screen-reader check to "controls follow the phone's language".
*   **Docs check**: before writing it, read the v10 React docs for the installed version (package exports, skin import, language and translation API, RTL).

#### 10c. `src/components/lesson-player.test.tsx` (Create)

*   **Type / Scope**: Vitest component test (jsdom, which is already the default in `vitest.config.mts`, with the React plugin). It applies to the Video.js path only.
*   **Proposed Changes**: It renders with a dummy `src` and checks that the play and full-screen controls have Hebrew accessible names.

#### 10d. `src/app/(public)/admin/courses/[id]/lessons/[lessonId]/panel-state.ts` and `panel-state.test.ts` (Create)

*   **Type / Scope**: A plain module and its Vitest unit test.
*   **Proposed Changes**: `panel-state.ts` holds `panelState` as specified in step 10.
*   **Cases:**
    *   each precedence rule;
    *   "latest failed with a ready current" gives `failed`, and the player stays;
    *   "current that isn't the latest, latest ready" gives `ready`.

#### 10e. `.impeccable/surfaces/src-app-public-admin-courses-id-lessons-lessonid-page-tsx.md` (Create)

*   **Type / Scope**: `/impeccable` surface brief, which CLAUDE.md requires before UI work. Today only `src-app-public-auth-layout-tsx.md` and `src-app-public-page-tsx.md` exist.
*   **Proposed Changes**: Created through `/impeccable` before steps 10 and 10b are built.
    *   Primary target: `src/app/(public)/admin/courses/[id]/lessons/[lessonId]/page.tsx`.
    *   Related targets: `video-panel.tsx` and `src/components/lesson-player.tsx`.
    *   Audience: Kobi on his phone.
    *   Constraints: the notice-board style, Hebrew and RTL, the six panel states, and the left-to-right timeline decision.

#### 11. `.env.example` (Modify)

*   **Type / Scope**: Config docs.
*   **Proposed Changes**: add a "Mux (server-only)" block with the five required `MUX_*` variables and the optional `MUX_UPLOAD_ORIGINS`. Note that development and production use separate Mux environments, and that the signing key must be PKCS#8 PEM.

#### 12. `package.json` and `pnpm-lock.yaml` (Modify)

*   **Type / Scope**: Dependencies.
*   **Proposed Changes**: `pnpm add @mux/upchunk jose @videojs/react @videojs/hlsjs-video`. Confirm that `pnpm` doesn't install or require the other optional `@videojs/*` peers. `hls.js` is added only if the step 10b fallback is used.

#### 14. `e2e/auth-guard.spec.ts` (Modify)

*   **Type / Scope**: Playwright.
*   **Proposed Changes**:
    *   Add `/admin/courses/x/lessons/y` to `GUARDED`, so guests are redirected to login.
    *   This only proves the guest redirect. The proxy redirects before the page runs, so it can't show whether the page leaks a playback URL. CUJ 1b's "no playback URL" part is checked by the manual student check in the Verification Plan.
    *   No end-to-end upload test, because it would need Mux credentials in CI.

#### 15. `docs/admin-setup.md` (Modify)

*   **Type / Scope**: Operations docs.
*   **Proposed Changes**: add a "Mux setup" section:
    *   create the development and production environments;
    *   create API tokens with Video read and write;
    *   create a signing key, decode its base64 and convert it to PKCS#8 with `openssl pkcs8 -topk8 -nocrypt` if it is PKCS#1;
    *   point the webhook at `<site>/api/webhooks/mux` once deployed, and copy its secret;
    *   local webhook testing uses locally signed sample payloads (step 7 and CUJ 4). Live delivery waits for a deployment, and the page-load refresh covers status until then;
    *   set a Mux usage or billing alert at $30/month;
    *   switching to production Mux: delete development rows first, in the order given in Non-Functional Requirements (pointer, videos, lessons, test entitlements, courses), then replace the keys;
    *   set `MUX_UPLOAD_ORIGINS` when testing from a phone on the local network or a tunnel;
    *   remind Kobi to keep his own masters.

#### 16. `docs/decisions.md`, `CLAUDE.md` and `DESIGN.md` (Modify)

*   **Type / Scope**: Project records.
*   **Proposed Changes**:
    *   `decisions.md` #22: record the trial-account findings and the final `MAX_VIDEO_BYTES`. The findings: passthrough, payload paths, what `timeout` measures, separate environments, the key format, and the phone upload result.
    *   `CLAUDE.md`: Sprint 4 progress line. Also add the `apply_video_status` exception to the `admin.ts` bullet under Stack & layout.
    *   `src/lib/supabase/admin.ts`: add the same exception to the comment on `createSupabaseAdminClient`.
    *   `DESIGN.md`: the video panel's states and the lesson player, recorded by `/impeccable`.

### Verification Plan

*   **Build**: `pnpm build`.
*   **Unit tests**: `pnpm test src/lib/mux.test.ts src/lib/video-upload.test.ts src/app/api/webhooks/mux/route.test.ts "src/app/(public)/admin/courses/[id]/lessons/[lessonId]/actions.test.ts" src/components/lesson-player.test.tsx "src/app/(public)/admin/courses/[id]/lessons/[lessonId]/panel-state.test.ts"`.
*   **Integration**: `pnpm test src/lib/supabase/videos.integration.test.ts src/lib/supabase/rls.integration.test.ts`, against the hosted project.
*   **Supabase advisors**: run the security advisor after `db push`. There should be no new warnings for the new tables, the trigger functions or `apply_video_status`.
*   **Lint**: the project's lint and typecheck scripts.
*   **E2E**: `pnpm test:e2e e2e/auth-guard.spec.ts`.
*   **Manual on a real phone (Mux development environment).** Each check passes only when the stated result happens.
    *   **CUJ 1, upload.** Passes when, after airplane mode is on for 60 s mid-upload, the upload completes without restarting, and the panel shows "ready" within 5 minutes of reopening the page.
    *   **CUJ 1, playback.** Passes when play, seek and full screen work on Android Chrome and on iOS Safari, and the phone's screen reader reads the controls in Hebrew.
    *   **CUJ 1b.** Passes when a signed-in student gets a 404 whose page source contains no `stream.mux.com`.
    *   **CUJ 2.** Passes when a renamed non-video file ends in "failed" with Mux's message, and the lesson's current video is unchanged.
    *   **CUJ 3.** Passes when, on a published lesson, `lessons.current_video_id` and the admin player keep the old video while the replacement is pending, and switch to the new one only after it is ready. Student playback of the switch is re-checked in Sprint 6.
    *   **CUJ 4.** Passes when a request with a bad signature gets 401 and changes no row. The same correctly signed test payload, signed locally with the development webhook secret and sent twice within 5 minutes, gets 200 both times and changes the row only once.
    *   **Viewports.** Passes when the panel and player are usable at 360px and 390px.
*   **Signed playback.** Passes when a `curl` of the `.m3u8` URL without `token` gets 403, and a token signed with `exp` in the past gets 403.
*   **Real Mux events** (once a deployment or tunnel exists, #21). Point the development Mux webhook at it and upload one video. Passes when the real `video.asset.ready` event gets 200 and sets the row to `ready`. Until then, signed sample payloads cover the logic.
*   **Workers runtime**: run `opennextjs-cloudflare preview` and confirm that signing playback URLs and verifying webhooks work there (#21).

*Drafted with EGM*
