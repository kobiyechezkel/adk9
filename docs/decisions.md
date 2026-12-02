# החלטות פתוחות וחומרים — אלפא דוג

Open decisions and materials. Each row: who approves it and which sprint is blocked by it. Update the status when it is decided and record the answer.

> 2026-11-26: Sprint 2 structure is built with placeholders. Its visuals and copy wait on #2, #3, #6 and #7.
> The full list of materials and decisions requested from Kobi, with formats and folder layout, is in [requirements-for-kobi.md](requirements-for-kobi.md).

| # | Decision / material | Approver | Needed by | Status |
|---|---|---|---|---|
| 1 | Package: **full launch** (4 courses, up to 60 lessons, quizzes, subscriptions) | Orel | S1 | ✅ Decided 2026-11-26 |
| 2 | Logo + approved images | Kobi | S2 | Partly done 2026-11-28: logo arrived as a JPEG (`public/alpha-dog/alpha-dog-logo-paw.jpeg`), photos are in `public/alpha-dog/`. 2026-11-30: the header badge uses `logo-paw-white.png`, a 160px white-on-transparent cut derived from that JPEG, as a stopgap. Still open: vector logo; hero photo of Kobi crouching with a dog at eye level, landscape 3:2 + portrait crop |
| 3 | Business details (legal name, business number, phone, email, address) | Kobi | S2 (footer/contact), S7 (documents) | Open |
| 4 | Course prices (ILS) per course | Kobi | S4 | Open |
| 5 | Sample lesson (video + text + files) | Kobi | S4 | Open |
| 6 | Design direction: Impeccable + chosen Figma references | Orel + Kobi | S2 | ✅ Orel 2026-11-26: "neighbourhood notice board", colour changed to logo red #96010B per Orel on 2026-11-28 (was bordeaux #6E1226), Karantina + Assistant ([DESIGN.md](../DESIGN.md)). Wall darkened to near-black ink #190B0E on 2026-11-29 (agreed by Orel in critique #3). Kobi still to see it. |
| 7 | Approved student stories (text, photo, consent to publish) | Kobi | S2 / S4 | Open |
| 8 | Hosted Supabase project (owned by Kobi's account) + keys | Orel | S3 | ✅ 2026-11-29: project `gunhdrzojtwhygdovhna` (ADK9) in Kobi's account, CLI linked, read-only MCP in `.mcp.json`. Auth stays on Supabase Auth (Clerk considered and declined by Orel). |
| 9 | Lead retention period | Kobi | S5 | Open |
| 10 | WhatsApp delivery: automatic (provider) vs manual (prefilled link) + target number | Kobi + Orel | S5 | Open |
| 11 | Free trial: 5 picks per account or per course? Are picks permanent? | Kobi | S6 | Open |
| 12 | Israeli payment provider + test terminal | Kobi + Orel | S7 | Open |
| 13 | Transaction document type (receipt / tax invoice) and provider | Kobi | S7 | Open |
| 14 | Access duration for a course + WhatsApp group | Kobi | S7 | Open |
| 15 | Policy texts: privacy, terms, refunds | Kobi | S7 (pages exist from S2) | Open |
| 16 | Content for the 4 courses (puppy, advanced, basic tricks, advanced tricks), up to 60 lessons | Kobi | S8 | Open |
| 17 | Quiz questions/answers + feedback policy (when the answer key is shown) | Kobi | S8 | Open |
| 18 | Subscription rules: course-switch timing, plan change, cancellation, refunds, renewal failure | Kobi | S9 | Open |
| 19 | Domain + service accounts in Kobi's name | Kobi | S10 | Open |
| 20 | Email confirmation + a real SMTP sender for auth emails (confirm, reset). Supabase's built-in sender is rate limited and refuses test domains | Orel + Kobi | S10 | Open. Confirmation was found **on** in the dashboard on 2026-11-29 (Orel planned it off for development). Before launch: confirmation on, custom SMTP set, production URL in redirect URLs |
| 21 | App hosting: must run Next 16 server features (SSR, `proxy`, server actions, webhooks), Git deploys, separate preview + production, account in Kobi's name. A static-only host (e.g. `.pages.dev`) cannot run the app | Orel + Kobi | S1 (before S7 webhooks and S10) | Open. 2026-11-30: commit `a2ed632` added Cloudflare Workers config (`wrangler.jsonc` with `nodejs_compat`, `open-next.config.ts`, opennextjs-cloudflare deploy scripts, `workerd: true` in `pnpm-workspace.yaml`). The code targets Workers, but hosting is not decided yet: preview/production separation and Kobi's account are still unchecked. Before Sprint 6, test signing Mux tokens under `opennextjs-cloudflare preview` (#22) |
| 22 | Video provider: private playback with signed tokens, direct upload, processing status. Record its processing/storage/playback quotas and costs | Orel + Kobi | S4 | ✅ Orel 2026-11-30: **Mux** ([brief](designs/video-provider.md), [facts](research/video-providers-2026-11.md)). Prices checked 2026-11-30: Basic encoding free, storage $0.003/min/month, first 100,000 delivered min/month free, $20 monthly usage credit, so about $2/month at 600 stored and 18,000 delivered minutes. Re-check if the bill passes $30/month. Choices: homepage teaser is a static file in `public/` (not on Mux); open HLS player with Hebrew labels (not Mux Player, which is in maintenance mode); a separate `videos` table with `lessons.current_video_id` and a database guard so a lesson can't be published before its video is ready; signed playback tokens that last 1–2 h and are issued again on each page load. Mux can't return the exact original, so Kobi keeps his own masters before uploading. Fallback: Cloudflare Stream. Built 2026-12-02 (Sprint 4, `feat/lesson-video-db`): `MAX_VIDEO_BYTES` = 2 GiB; upload URLs created with `timeout: 86400` (how long Mux waits for the file to arrive); passthrough = `videos.id`, read from `data.passthrough` on asset events and `data.new_asset_settings.passthrough` on upload events; Mux hands out PKCS#1 signing keys, which must be converted to PKCS#8 (see `docs/admin-setup.md`); development and production are separate Mux environments with separate keys. These come from Mux docs and the implementation, not yet from a trial account. Open: Kobi approves the account in his name; whether the $20 credit is permanent; confirm the payload paths and the phone upload (airplane-mode check) on the development account; workerd signing spike (#21) |
| 23 | Private lesson-file storage (PDF, slides): private bucket + short-lived signed URLs. Supabase Storage exists in the current project but has not been chosen | Orel | S4 | Open |
