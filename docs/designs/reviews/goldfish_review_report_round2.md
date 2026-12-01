# Goldfish Annotated Review Report: Review Loop Round 2


**Status:** resolved (2026-12-01). 9 fixes applied, 3 contested (settled), 25 Nits declined.
**Target:** `docs/designs/lesson-video-pipeline.md` (full file)
**Findings source:** [review_loop_round2_report.md](review_loop_round2_report.md). All four reviewers completed. Findings after deduplication: 0 Blocker, 11 Major, 25 Nit.
**Earlier rounds:** [goldfish_review_report_initial.md](goldfish_review_report_initial.md) and [goldfish_review_report_round1.md](goldfish_review_report_round1.md). Their settled findings are not reopened.

| Category | Count | Items |
|---|---|---|
| PROPOSE FIX | 9 | design-r2-1, design-r2-2 (wake lock part), impl-r2-1, impl-r2-2, impl-r2-3, codebase-r2-1, codebase-r2-2, codebase-r2-3, codebase-r2-4 |
| CONTEST (settled) | 2 | design-r2-3 (= round 1 design-r1-4), structural-r2-1 (= Risks section, settled twice) |
| CONTEST (partial) | 1 | design-r2-2, "abandoned upload shows processing" part |
| DECLINE | 25 Nits | |

**Round 2 is not clean:** 8 unsettled Majors were raised (the 9 fixes include the wake-lock part of design-r2-2). That's down from 18 in round 1. All four reviewers called the database design sound and found every code citation accurate.

## Contested

### [design-r2-3] [`egm-design`]. Severity: Major
*   **Discrepancy Description:** The 3600 s upload timeout may be too short. Start generous instead of making the phone test prove it.
*   ***AI Suggestion:*** CONTEST (settled)
*   ***Justification:*** This is the same issue at the same place as round 1's design-r1-4, which was contested and settled. Open Questions lists "what the upload `timeout` measures", and Validation and limits makes the phone test confirm it. The maximum Mux timeout the reviewer quotes is unverified, so it can't be used yet.

### [structural-r2-1] [`egm-structural` / `egm-design`]. Severity: Major
*   **Discrepancy Description:** There is no Risks & Mitigations section. Mux as a single point of failure and key rotation aren't named, and scalability isn't addressed.
*   ***AI Suggestion:*** CONTEST (settled)
*   ***Justification:*** Declined in the initial resolution and again in round 1. The design serves one admin, and the volume and cost limits are in Non-Functional Requirements. Alternative A is the fallback provider. Key rotation is a setup task and belongs in `docs/admin-setup.md` when it's written (step 15). It doesn't belong in a Risks table.

### [design-r2-2, part 2] [`egm-design`]. Severity: Major
*   **Discrepancy Description:** An abandoned upload, where Mux reports `waiting`, shows as "processing" until it times out.
*   ***AI Suggestion:*** CONTEST
*   ***Justification:*** Round 1 added "upload again" to the Processing and Replacing states (step 10). The note under the table says a new upload makes the older pending attempt irrelevant, so Kobi is never stuck. The label alone isn't worth a new stored state.

## Prioritized Findings & AI Suggestions

### [design-r2-1] [`egm-design`]. Severity: Major
*   **Discrepancy Description:** Resuming after a real signal loss depends on UpChunk's retry defaults, which the design never sets. The panel's behavior on UpChunk's `error` event is undefined.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** step 10:
    *   UpChunk is created with explicit `attempts: 10` and `delayBeforeAttempt: 5` (seconds), which survives about a minute of lost signal. Check the option names in the installed version.
    *   On UpChunk's `error` event, the panel leaves the uploading state, shows "ההעלאה נכשלה, נסה שוב" ("the upload failed, try again") and offers "upload again".

### [design-r2-2, part 1] [`egm-design`]. Severity: Major
*   **Discrepancy Description:** Nothing mitigates the screen locking during a long upload.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** A screen wake lock while the upload runs takes a few lines and removes most of the known limit.
*   ***Proposed Edit:***
    *   Step 10: "While uploading, request `navigator.wakeLock.request("screen")` if available, and release it on finish, error or unmount."
    *   Non-Functional Requirements, Known limit: "The wake lock keeps the screen on during an upload where the browser supports it. If the browser is closed or sent to the background, the upload still stops."

### [impl-r2-1] [`egm-implementation-readiness`]. Severity: Major
*   **Discrepancy Description:** The server actions and the page-load refresh have no tests.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** new step **9c `.../lessons/[lessonId]/actions.test.ts`**. It uses `// @vitest-environment node` and `vi.mock("server-only")`, with `mux.ts`, the Supabase clients, `getCurrentUser` and `next/headers` mocked. Cases:
    *   a non-admin gets `{ ok: false }` and nothing is called;
    *   a bad file gets a message;
    *   a disallowed origin gets an error and no Mux call;
    *   a successful upload calls Mux and then inserts the row;
    *   an insert failure returns an error;
    *   `refreshVideoStatus` with a `pending` result writes nothing;
    *   a `ready` result calls `apply_video_status` and `revalidatePath` with the lesson path;
    *   a Mux timeout returns a message.

    The page-load refresh shares this logic through a helper (see codebase-r2-1), which is tested here.

### [impl-r2-2] [`egm-implementation-readiness`]. Severity: Major
*   **Discrepancy Description:** The design doesn't say how the panel picks up the new pending row after an upload, or how "upload again" resets it.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** step 10:
    *   After UpChunk's `success` event, the panel calls `router.refresh()`, so the server page re-renders with the new latest attempt.
    *   "Upload again" clears the client upload state and opens the file picker.
    *   The refresh button calls `refreshVideoStatus`, whose `revalidatePath` re-renders the page.

### [impl-r2-3] [`egm-implementation-readiness` / `egm-design`]. Severity: Major
*   **Discrepancy Description:** A malformed Mux payload, or a ready event with no playback id, ends in a 500 and 24 hours of retries.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Step 4, `parseWebhook`: invalid JSON, a missing `data`, or a handled event without its required fields (for `ready`, `data.id` and `data.playback_ids[0].id`) gives `update: null` and `malformed: true`.
    *   Step 6: a malformed event is logged as a warning and gets 200.
    *   Step 5 and step 7: add cases for invalid JSON, and for a ready event without a playback id.

### [codebase-r2-1] [`egm-codebase-details` / `egm-implementation-readiness` / `egm-design`]. Severity: Major
*   **Discrepancy Description:** `refreshVideoStatus(videoId)` can't build the path for `revalidatePath`. The not-found, already-final and Mux-timeout cases are unspecified.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   **New helper in the actions file:** `syncVideoStatus(video, signal)`, used by both the page and the action. It calls `getVideoState` and writes only on `ready` or `failed`.
    *   **`refreshVideoStatus(videoId)`:**
        *   It loads `videos (id, status, upload_id, lesson:lessons!videos_lesson_id_fkey(id, course_id))` with the server client.
        *   Not found: `{ ok: false, message: "הסרטון לא נמצא" }` ("video not found").
        *   Already final: it returns the stored status without calling Mux.
        *   Otherwise it calls `syncVideoStatus` with `AbortSignal.timeout(5000)`. A timeout returns "לא ניתן לבדוק סטטוס כעת" ("can't check status right now").
        *   It calls `revalidatePath(\`/admin/courses/${course_id}/lessons/${lesson_id}\`)`.

### [codebase-r2-2] [`egm-codebase-details`]. Severity: Major
*   **Discrepancy Description:** The embed column lists and the `VideoPanel` props are undefined, so the implementer decides which fields reach the client.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   **Step 8 column lists:**
        *   `id, title, course_id`;
        *   `current:videos!lessons_current_video_id_fkey(id, status, playback_id)`;
        *   `attempts:videos!videos_lesson_id_fkey(id, status, error, upload_id, created_at)`.
    *   **Step 10 props:** `{ lessonId, lessonTitle, current: { id } | null, latest: { id, status, error, createdAt } | null, playbackUrl: string | null, notice: string | null }`.
    *   `upload_id`, `asset_id` and `playback_id` never reach the client, except inside `playbackUrl`.

### [codebase-r2-3] [`egm-codebase-details` / `egm-implementation-readiness` / `egm-design`]. Severity: Major
*   **Discrepancy Description:** `siteUrl()` can't be moved "unchanged". It needs an export, `server-only` and an `await`. The origin comparison is unspecified.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** I checked `src/app/(public)/(auth)/actions.ts:46-51`. It's an unexported async function that reads `NEXT_PUBLIC_SITE_URL` and falls back to the `x-forwarded-proto` and `host` headers.
*   ***Proposed Edit:*** step 9b:
    *   Move it to `src/lib/site-url.ts` as `export async function siteUrl()`, with `import "server-only"`. Same body.
    *   Callers `await` it.
    *   The origin check in step 9 is `new URL(origin).origin === new URL(await siteUrl()).origin`, or an exact match against an entry in `MUX_UPLOAD_ORIGINS`.
    *   A missing `Origin` header is rejected.

### [codebase-r2-4] [`egm-codebase-details`]. Severity: Major
*   **Discrepancy Description:** Step 10b (the player) leaves out `/impeccable`, against CLAUDE.md's UI rule. Step 16 doesn't record the player in DESIGN.md.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:***
    *   Step 10b Type/Scope: "built with `/impeccable` (ready-made skin, Hebrew and RTL setup), following PRODUCT.md and DESIGN.md".
    *   Step 16: "`DESIGN.md`: the video panel's states and the lesson player, recorded by `/impeccable`."

## Declined

All 25 Nits are recorded in [review_loop_round2_report.md](review_loop_round2_report.md) and not applied.

## Settled list (carried across rounds)

*   **Initial:** Risks table, `superseded` state or lesson lock, `asset_id` fallback or retrying unmatched events, course-status RLS or column-level select grants, `created_by` policy, `onSourceExpired` prop.
*   **Round 1:**
    *   promote only the latest upload (design-r1-2);
    *   the timeout is an open question settled by the phone test (design-r1-4);
    *   no Risks section (structural-r1-1).
*   **Round 2:**
    *   design-r2-3 (same as design-r1-4);
    *   structural-r2-1 (same as the Risks section);
    *   abandoned uploads keep the "processing" label, with "upload again" available (design-r2-2, part 2).
