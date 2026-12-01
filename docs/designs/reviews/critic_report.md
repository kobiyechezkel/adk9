# Goldfish Review Report (Stage 7, Critic Review)

**Target:** `docs/designs/lesson-video-pipeline.md` (lines 1-337; the Detailed Implementation Plan from line 338 onward was not reviewed)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` (feature-spec standard) | completed |
| `egm-structural` (feature-spec standard) | completed |
| `egm-style` (no standard) | completed |

**Totals after merging duplicates:** 0 Blocker, 17 Major, 22 Nit.

The synthesizer checked these claims against the source files, and all of them hold:
- `next.config.ts:5` sets `cacheComponents: false`.
- `docs/designs/video-provider.md:139` marks the separate Mux environments as unverified.
- `video-provider.md:120` says webhooks should be matched by asset id.
- `video-provider.md:137` asks for a signing test under `opennextjs-cloudflare preview`.
- `src/lib/supabase/proxy.ts:51` sets `private, no-store` on guarded routes.
- The alternatives really are lettered out of order.
- The data-model diagram really is misaligned.

## Prioritized Findings (Blockers -> Major -> Nits)

No Blockers.

### M1. The promotion rule does not define "newer", so the wrong video can go live - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 152-158 (Rule 3); also lines 48 and 111
* **Discrepancy Description:** Rule 3 promotes a ready video "unless the lesson already points at a newer video", but `videos.id` is an app-made uuid with no order. Two cases go wrong:
  - Kobi uploads A, replaces it with B, B fails, then A becomes ready. A is promoted even though Kobi abandoned it.
  - The webhook and the manual refresh both make a video ready at the same moment. Both read and write the lesson pointer, so the older video can win.
* **Rationale & Recommendation:**
  - In `createVideoUpload`, mark any earlier `pending` rows for the same lesson as `failed` with error `superseded`. That transition is already allowed, and it removes the need for "newer".
  - In `apply_video_status`, lock the lesson row (`SELECT ... FOR UPDATE`) before moving the pointer.
  - If any ordering is kept, define it by `created_at`.
  - Fix this now: once real lessons exist, the only rollback is fixing forward (line 328).

### M2. Admin grants let the admin session break the "every writer" rules - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 149, 151, 167, 202
* **Discrepancy Description:** Admin has `update` on `videos`, even though the actions only insert (line 202). With that grant, an admin session can:
  - move a ready video to another lesson by changing `lesson_id`. Rule 1 only fires on `lessons`, so this goes unnoticed.
  - set `pending -> ready` directly with any `playback_id`.
  
  Nothing requires `playback_id` or `asset_id` on a `ready` row either, so a lesson could point at a ready video the player cannot play.
* **Rationale & Recommendation:**
  - Grant admin only `select, insert` on `videos`, and leave `update` to service_role.
  - Make `lesson_id`, `upload_id` and `created_by` immutable in the `videos` trigger.
  - Add `check (status <> 'ready' or (playback_id is not null and asset_id is not null))`.
  - Add an insert policy `with check (created_by = auth.uid())`.

### M3. There is no Risks & Mitigations section - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-structural`
* **Affected Scope:** The whole of lines 1-337. Risks are scattered across lines 36-40, 66-75 and 321-326.
* **Discrepancy Description:** The feature-spec standard requires a section that names each failure mode with its mitigation. These risks have none:
  - rows stuck in `pending` until a webhook URL exists (#21);
  - the upload URL expiring partway through a large phone upload;
  - uploads dying when the phone screen locks;
  - signing failing under workerd;
  - Video.js v10's peer dependencies or Hebrew/RTL support not working out;
  - the unconfirmed passthrough lookup;
  - the Mux $20 credit being temporary;
  - Mux storage growing from replaced videos;
  - a 2-hour playback token leaking.
* **Rationale & Recommendation:** Add `## Risks & Mitigations` between Alternatives and Non-Functional Requirements. Make it a table with the columns Risk / Impact / Mitigation / Trigger, for example "Cloudflare Stream fallback; re-check if the bill passes $30".

### M4. Matching events to rows rests on an unconfirmed fact, and a mismatch fails silently - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 71, 145, 214
* **Discrepancy Description:** Every event finds its row through `passthrough` only, which line 71 itself lists as unconfirmed. Unknown passthrough ids get a 200 response, so Mux stops retrying. If asset events lack passthrough, `video.asset.ready` is acknowledged and dropped, and the row stays `pending` with no error. The brief (`video-provider.md:120`) said to match by asset id.
* **Rationale & Recommendation:**
  - Fall back to a lookup by `asset_id`, which is stored from `video.upload.asset_created`.
  - When a well-formed asset event matches no row, return a retryable non-2xx status.
  - Log unmatched events at warning level.

### M5. "Separate Mux environments" is stated as fact, but the brief marks it unverified - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Line 232; Alternative A at lines 248-249
* **Discrepancy Description:** `video-provider.md:139` says this is "(unverified; not in the research file)". Alternative A is partly rejected on the contrast with Cloudflare's single webhook URL, so that rejection leans on the same unverified claim.
* **Rationale & Recommendation:** Move it into Open Questions under "Mux details to confirm in the trial account", or cite a source. Soften the reason given in Alternative A to match.

### M6. The workerd signing test was dropped - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 66-75, 189, 199, 219
* **Discrepancy Description:** Decision #21 and the brief (`video-provider.md:137`, spike 4) both require testing RS256 signing with `jose` under `opennextjs-cloudflare preview`, using Mux's real key format. This design moves signing into Sprint 4, but its Open Questions only ask about the key format.
* **Rationale & Recommendation:** Add "sign a token under `opennextjs-cloudflare preview` with the real Mux key" to Open Questions, and make it an exit check for the preview feature.

### M7. The player choice rests on unconfirmed facts and has no fallback - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 72-75, 82-85, 218, 239, 299-303
* **Discrepancy Description:** None of the context files back these claims about Video.js v10:
  - the version and React 19 compatibility;
  - which Hebrew strings it ships;
  - how RTL works.
  
  The Goal at line 51 and the rejection of Vidstack (line 302) both depend on the Hebrew-strings question at line 74, which is still open. iOS Safari full screen and native-HLS behavior (CUJ 1) are not addressed.
* **Rationale & Recommendation:**
  - Name a fallback if the install checks fail: native `<video>` plus hls.js (`video-provider.md:153`), or Media Chrome.
  - Restate Alternative K's reason so it does not depend on the unconfirmed string coverage.
  - Add "full screen and HLS on iOS Safari" to the confirmation list.

### M8. Kobi cannot preview a replacement before students see it - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 219-220; also lines 48, 51, 111
* **Discrepancy Description:** The preview signs a token only for the current video. On a published lesson, a replacement is promoted the moment it is ready (Rule 3, CUJ 3), so students get it before Kobi can watch it. The same applies to a first video on a lesson that was published without one. Line 220 puts a "preview" button next to the "latest attempt", which contradicts line 219.
* **Rationale & Recommendation:** Do one of the following, then make lines 219 and 220 agree:
  - let the preview sign any ready video row of the lesson, including one that is not current yet; or
  - record the automatic switch on published lessons as a deliberate decision in "Decisions Made During Drafting".

### M9. The anon read policy ignores the course's status and does not fit later needs - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Line 166; conflicts with lines 22 and 52
* **Discrepancy Description:** The policy has three problems:
  - Any lesson with `status = 'published'` is readable even when its course is a draft or archived, which exposes unreleased titles and slugs.
  - It is a whole-row select, so columns that later designs add will leak by default.
  - Buyers of an archived course still need its lessons (CLAUDE.md), so this policy would need reshaping. That contradicts line 52.
* **Rationale & Recommendation:**
  - Require the parent course to be published in the lessons policy.
  - Grant select on named columns only.
  - Note that Sprint 6 adds an entitlement-based read path for archived content.

### M10. The size limit, upload timeout and "resumable" promise do not agree, and line 226 reports an untested result as confirmed - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-style`
* **Affected Scope:** Lines 44, 225-226 (and line 69)
* **Discrepancy Description:**
  - The limit is 5 GB, but the 1-hour timeout is sized for 1-2 GB. A 2 GB file in one hour needs about 4.4 Mbps of sustained upload; 5 GB needs about 11 Mbps.
  - The document does not say whether the timeout runs to the start or the end of the upload.
  - "The test confirms it" reads as if the test already passed, while line 69 lists it as open.
  - The Goal at line 44 does not say whether resuming survives a screen lock or a suspended tab.
* **Rationale & Recommendation:**
  - Pick one target size and set the timeout with clear headroom.
  - Reword line 226: "1 hour is expected to be enough for a 1-2 GB file; the phone upload test will confirm or adjust it."
  - Add "what `timeout` measures" to the Mux confirmation list.
  - Narrow line 44 to "network drops while the page stays open", or design for screen lock (wake lock or a foreground notice). Add a screen-lock case to the phone upload test.

### M11. Abandoned uploads stay `pending` forever - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 152, 186-188, 203-210
* **Discrepancy Description:** An upload that is never started, is closed partway or whose URL expires produces no handled event. The row stays `pending` and shows as the "latest attempt". Neither the event table nor the status mapping covers an expired or timed-out upload.
* **Rationale & Recommendation:** Map the upload's timed-out state to `failed` in both the refresh mapping and the webhook, and confirm the exact name in the trial account. The superseding step in M1 also clears these rows on the next upload.

### M12. Browser upload configuration is missing, and the server's file check is presented as real validation - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 176-181, 224
* **Discrepancy Description:** The document does not say whether Mux uploads need an allowed origin (`cors_origin`) for browser PUTs, or what that value is in each environment before a deployed URL exists. The server only re-checks the type and size that the client reports, because the file never reaches the server.
* **Rationale & Recommendation:**
  - Add the browser-origin question to the Mux confirmation list.
  - State that the server check is advisory and that Mux's processing result is the real gate.
  - Handle an empty `file.type` from mobile pickers, for example by falling back to the file extension.

### M13. Rejection reasons restate the decision instead of a trade-off, and who decided is unclear - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-style`, `egm-structural` (raised as a Nit there)
* **Affected Scope:** Lines 279, 285, 297, 303, 309; compare line 3 with lines 79-85
* **Discrepancy Description:** The standard asks for a concrete trade-off and no unlinked attribution.
  - Alternative F's reason is only "decided during drafting".
  - Alternative K says "was chosen" and leans on the unconfirmed facts in M7.
  - Every entry says "Rejected by author". But the author is listed as kobi yechezkel, while the drafting decisions are credited to Orel.
* **Rationale & Recommendation:**
  - Have each Reason line state the deciding trade-off in one clause. For F: "Refresh-only leaves status frozen unless Kobi acts. Polling stops when the page closes and goes against Mux's guidance. Webhook plus refresh covers both cases."
  - Write "Rejected (Orel, 2026-12-01)" where Orel decided.

### M14. The alternatives are lettered out of order - Severity: Major (raised as a Nit by two lenses)
* **Reviewer Lens:** `egm-style` (Major), `egm-structural` (Nit), `egm-design` (Nit)
* **Affected Scope:** Lines 243-315
* **Discrepancy Description:** The sequence runs A-H, then J, K, L, and Alternative I comes last at line 311. A reader scanning for I after H will think it is missing.
* **Rationale & Recommendation:** Move "Alternative I: Keeping masters" to sit directly after H, or re-letter everything from A to L in order.

### M15. "The brief" is cited about ten times but never identified or linked - Severity: Major
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 40, 63, 64, 69, 81, 82, 261, 297, 315, 327
* **Discrepancy Description:** The brief is `docs/designs/video-provider.md` (Q2 at its line 70, Q5 at line 107), but line 20 links that file only as the "provider decision".
* **Rationale & Recommendation:**
  - At line 20, write "the brief, [video-provider.md](./video-provider.md)".
  - Link each Qn reference to its heading anchor.

### M16. Line 38 gives the wrong cause - Severity: Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 38
* **Discrepancy Description:** The sentence blames the missing deployment for all three cases. Only "not at all" is caused by it; duplicate and out-of-order delivery are normal webhook behavior.
* **Rationale & Recommendation:** Rewrite as: "Mux can deliver a webhook twice or out of order. Until a public deployment exists (#21), it cannot deliver one at all."

### M17. The Goal names a smaller group than the journey and the rule do - Severity: Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 51 versus lines 95-99
* **Discrepancy Description:** The Goal says "A guest can never obtain one". CUJ 1b also excludes signed-in students, and the rule itself is admin-only.
* **Rationale & Recommendation:** Rewrite as: "No non-admin (guest or student) can obtain one before Sprint 6."

### N1. "Never cached (`cacheComponents`)" is inaccurate - Severity: Nit
* **Reviewer Lens:** `egm-style`, `egm-design`
* **Affected Scope:** Line 219
* **Discrepancy Description:** `next.config.ts:5` sets `cacheComponents: false`, so no `cacheComponents` setting enforces this. Synthesizer note: CLAUDE.md still says `cacheComponents` is enabled, so CLAUDE.md is stale.
* **Rationale & Recommendation:** Rewrite as: "rendered per request: it reads the session, and the proxy sets `private, no-store` on `/admin` (`src/lib/supabase/proxy.ts:51`)."

### N2. Execute rights on the new functions are not spelled out - Severity: Nit
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 153-158
* **Rationale & Recommendation:** Postgres grants EXECUTE to PUBLIC by default. State that EXECUTE on `apply_video_status` and on the trigger functions is revoked from `public, anon, authenticated` and granted to `service_role`.

### N3. Small schema gaps - Severity: Nit
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Lines 128-143
* **Rationale & Recommendation:** Add a note for each of these:
  - `videos.created_by` uses `on delete restrict`, which blocks deleting the admin's auth user. Say whether that is intended.
  - `lessons.current_video_id` and `videos.lesson_id` reference each other, so one foreign key is added after both tables exist.
  - Text-only lessons have no body column yet; say that the editor design adds it.
  - Say how `published_at` is kept in step with `status`.

### N4. The data-model diagram's columns are misaligned - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 125-140 (especially 129, 131, 132)
* **Discrepancy Description:** The `status draft|published|archived` cells run into the neighboring column, so `title` reads as a course field on line 131.
* **Rationale & Recommendation:** Use one small markdown table per database table, or widen the gutters.

### N5. File paths and decision numbers are not links - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 26, 28, 162, 193, 200, 217
* **Rationale & Recommendation:** Link `CLAUDE-IMPLEMENTATION-PLAN.md` (`../../CLAUDE-IMPLEMENTATION-PLAN.md`), and link the first mention of each decision number (#21, #22, #23) to decisions.md.

### N6. "Future Improvements" sits under Non-Functional Requirements - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 330-334
* **Rationale & Recommendation:** Promote it to `## Future Improvements`.

### N7. The CUJs are numbered 1, 1b, 2, 3, 4 - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 89-117
* **Rationale & Recommendation:** Renumber them CUJ 1-5. CUJ 1b is a separate security journey, not a variant of CUJ 1.

### N8. Horizontal rules are used unevenly - Severity: Nit
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** Lines 7, 317, 336
* **Rationale & Recommendation:** Keep rules only at the boundaries between parts (metadata / spec / implementation plan), and remove the one at line 317.

### N9. Chatty lead-in - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 36
* **Rationale & Recommendation:** "Three constraints shape the design:"

### N10. Item 3 breaks the pattern of the list - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 40
* **Rationale & Recommendation:** Items 1 and 2 are statements; item 3 is only a topic. Rewrite it as "A failed replacement must not take a live lesson offline."

### N11. Says the same thing twice - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 44
* **Rationale & Recommendation:** Delete ", without starting over".

### N12. "Has already caused a silent failure here once" - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 162
* **Rationale & Recommendation:** "Already" and "once" repeat each other, and the cited file does not call the failure silent. Rewrite as: "A missing grant to `service_role` once blocked server reads and writes (`...harden_grants...sql:1-8`)."

### N13. Undated version claim and a vague "many" - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 72-73
* **Rationale & Recommendation:** "As of 2026-12-01, npm lists 10.7.1 as current..." Then drop "many".

### N14. The same rationale appears three times with the loose word "harmless" - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 81, 152, 309
* **Rationale & Recommendation:** Use line 152's precise wording ("once a row is final, later events can't change it"), or point lines 81 and 309 to Rule 2.

### N15. "Throws a clear error" is subjective - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 193
* **Rationale & Recommendation:** "throws an error naming the missing variable" (this matches `src/lib/supabase/admin.ts`).

### N16. Cost notation is mixed - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 248, 249, 327
* **Rationale & Recommendation:** Use "about" everywhere in prose instead of "~".

### N17. Vague or subjective reasons in Alternatives A and B - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 249, 255
* **Rationale & Recommendation:** Replace "with no offsetting requirement" with "and none of its advantages is needed now". Replace "signing setup is more complex" with "two token schemes where Mux needs one", or cut it, since line 254 already says this.

### N18. Pros that cannot be measured - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 265, 283
* **Rationale & Recommendation:** Drop "Simpler to reason about." Replace "easier to read in TypeScript" with "the logic lives in TypeScript next to the actions".

### N19. A guess and subjective words in Alternative H - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 290-291
* **Rationale & Recommendation:** "Compatibility of the Node SDK with Workers is unverified (#21)." Also drop "small" from "four small functions".

### N20. Wrong tense, a buzzword and vague phrasing in Alternatives J and K - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Lines 296, 301-302
* **Rationale & Recommendation:**
  - "was unconfirmed" becomes "is unconfirmed".
  - "modern React layout" becomes "ready-made React layout".
  - "need care with SSR" becomes "need client-only rendering under SSR".

### N21. Unsupported guess in Alternative I - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 314
* **Rationale & Recommendation:** "Probably needs a paid Supabase plan" is marked unverified in the brief. Cite the storage limit (about 1 GB on the free plan) or drop the clause.

### N22. Inconsistent voice and contractions - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** Line 302, and contractions throughout
* **Rationale & Recommendation:** Rewrite "us" and "we'd" in the third person, and pick one contraction style for the whole document.
