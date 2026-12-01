# Lesson Video Pipeline (Sprint 4)

*   **Author:** kobi yechezkel
*   **Status:** Draft
*   **Date:** 2026-12-01

--------------------------------------------------------------------------------

## Overview

Kobi (trainer and site owner) needs to attach a video to a lesson from his phone, see whether Mux finished processing it, and publish the lesson only once the video plays. This design covers that path:

*   the minimal tables it needs (`courses`, `lessons`, `videos`);
*   direct upload to Mux;
*   processing status;
*   a database rule that blocks publishing before the video is ready;
*   replacing a video;
*   a signed preview token so Kobi can watch a draft.

The provider decision is recorded in [video-provider.md](./video-provider.md) and decision #22 in [decisions.md](../decisions.md). This design does not reopen it.

The course and lesson editors, private files (#23), catalog pages and articles are separate Sprint 4 designs. The student player and the entitlement check before signing are Sprint 6. Both build on the tables defined here, so the tables must already hold what those designs will need (title, slug, order, status, archive) without later reshaping.

## The Problem

There is no place in the system for a lesson or its video yet. The schema has only `profiles` and `entitlements`. `entitlements.course_id` has no foreign key and is waiting for a `courses` table (`supabase/migrations/20261129140932_profiles_roles_entitlements.sql:76`).

The plan (Sprint 4, `CLAUDE-IMPLEMENTATION-PLAN.md`) sets these requirements for lesson video:

*   Kobi's upload goes straight to the provider using a signed URL that the server creates. It does not pass through the app server.
*   File type and size are validated.
*   Each lesson stores the provider's asset id and a processing status (pending, ready or failed). It never stores a permanent public URL.
*   Kobi can see a failure and upload again.
*   A lesson cannot be published with a video that has not finished processing.

Three things make this harder than it looks:

1.  **Status arrives late and from outside.** Mux reports "ready" or "errored" by webhook minutes after the upload ends. The webhook can arrive twice, out of order, or not at all, because there is no public deployment yet (#21). The database has to stay consistent whatever order events arrive in.
2.  **The admin client bypasses RLS.** The webhook writes with the service role. A publish rule enforced only in app code can be skipped by any service-role write. The rule has to live in the database.
3.  **Replacing a published video.** If Kobi uploads a new version of a live lesson and it fails to process, students must keep seeing the old one. Storing video fields on the lesson row cannot do this. That is why the brief chose a separate `videos` table.

## Goals

*   Kobi uploads a lesson video from his phone browser. If the connection drops, the upload resumes from where it stopped, without starting over.
*   The upload goes from the phone to Mux directly. The server only creates the one-time upload URL, and only for an admin.
*   Each video row records its Mux ids and one of three statuses: `pending`, `ready`, `failed`. A failure also records a reason Kobi can read.
*   The database rejects publishing a lesson whose current video is not `ready`, including writes made with the service role.
*   Uploading a replacement for a published lesson never takes the lesson offline. The lesson switches to the new video only when the new video is `ready`.
*   Status updates are idempotent: a duplicate or older event changes nothing.
*   Status can be refreshed by hand from the admin screen, so the pipeline works before any webhook URL exists.
*   Kobi can watch a draft lesson's video through a signed token issued only to an admin.
*   The `courses` and `lessons` tables hold the fields the later editor and catalog designs need, so they extend the tables rather than reshape them.

## Non-Goals

*   The course and lesson editor UI (create, order, preview, archive screens). Only the video controls on the lesson screen are in scope.
*   Private lesson files (PDF, slides). That is decision #23 and a separate design.
*   Catalog pages, articles, sitemap.
*   Student playback, the entitlement check before signing, and the player with Hebrew labels. That is Sprint 6.
*   The homepage teaser. It is a static file in `public/` and does not touch Mux.
*   Captions, thumbnails as a product feature, and analytics.
*   Getting originals back from Mux. Kobi keeps his own masters (brief, Q2).
*   A provider-neutral adapter layer. One server-only Mux module is enough (brief, Q5).

## Open Questions

*   **Can a lesson be published without a video (text and files only)?** If yes, the publish rule is "no current video, or a ready one". If no, every published lesson must have a ready video. This decides the database constraint. Owner: Orel or Kobi.
*   **Mux account and keys.** No Mux account exists yet. Kobi has to approve the account in his name (#22). Until then, implementation can use a trial account in development only.
*   **Phone upload size.** Mux does not document a maximum upload size. The phone upload test in the brief has to confirm that a 1–2 GB phone file works, and set the size limit the client checks.
*   **Webhook delivery before deployment.** There is no public URL until #21 is decided. The manual refresh covers this. Whether the webhook is built in this sprint or left until deployment exists is decided in the Technical Plan.

*Drafted with EGM*
