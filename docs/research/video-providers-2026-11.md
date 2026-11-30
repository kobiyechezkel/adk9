# Video provider facts (Mux, Cloudflare Stream, Bunny Stream)

Collected 2026-11-30 from each provider's official docs and pricing pages. These facts are input for decision #22 in `docs/decisions.md`. "Not documented" means the pages read did not say. It does not mean the feature is missing.

## Requirements (from Orel, 2026-11-30)

- About 60 lessons of 8–12 minutes each, so about **600 stored minutes**.
- Year one: about 100 students × 3 h/month, so up to **18,000 delivered minutes/month**. This is a high estimate, since the whole catalog is only about 10 hours.
- Budget: **under $50/month**, paid with a USD card in Kobi's name.
- Signed short-lived playback links. No DRM.
- Kobi uploads edited files **from his phone**, so the upload must resume after an interruption. The upload goes straight to the provider using a URL our server creates.
- The provider's player is fine if it can be styled. Hebrew captions come later.
- The homepage teaser is public. Everything else is behind a login.
- Kobi **must be able to get his originals back** to switch providers.
- Students are mostly in **Israel**. Check each provider's delivery pricing for that region.

## Cost at 600 stored + 18,000 delivered minutes/month

| | Mux | Cloudflare Stream | Bunny Stream |
|---|---|---|---|
| Encoding | Free (Basic quality) | Free | Free (standard) |
| Storage | $0.003/min/mo → **$1.80** (less if unwatched: cold tiers −40%/−60%) | $5 per 1,000 min, prepaid → **$3** (rounding of partial blocks not documented) | ~$0.01/GB (Frankfurt) → **~$0.35** (+ originals if kept) |
| Delivery | First 100,000 min/month free → **$0** | $1 per 1,000 min → **$18** | Per GB by region. Europe/NA $0.01, **Middle East & Africa $0.06** → ~540–675 GB → **$5.40–6.75 (EU) / $32–40 (MEA)**. Volume network $0.005/GB → ~$2.70–3.40 |
| Monthly minimum | None. Pay as you go includes a $20 monthly usage credit | Not documented | $1 |
| **Estimated total** | **~$2, covered by the $20 credit** | **~$21** | **~$6 (EU) to ~$33–41 (MEA standard)** |

Sources: mux.com/docs/pricing/overview, developers.cloudflare.com/stream/pricing/, bunny.net/docs/stream/pricing.md.

## Feature comparison

| | Mux | Cloudflare Stream | Bunny Stream |
|---|---|---|---|
| Resumable direct upload | Yes. The direct-upload URL is resumable (UpChunk or chunked PUT). Max size not documented | Yes, through tus (required over 200 MB). The server creates a one-time URL. Max 30 GB | Yes, through tus. The server signs with SHA256. Up to 230 GB. Resumable for about 48 h |
| Processing status | Webhooks `video.asset.ready` / `video.asset.errored`, signed with HMAC-SHA256 and a 5-minute tolerance. Retries for 24 h. Polling is discouraged | One webhook URL per account, signed with HMAC-SHA256. Fields `readyToStream` and `status.state` (ready/error) plus error codes. Retry behavior not documented. Polling the API is allowed | Numeric statuses (0 queued … 3 finished, 4 resolution finished, 5 failed), signed with HMAC-SHA256 using the read-only API key. Retries for about 4 h |
| Signed playback | RS256 JWT signed locally. You set `exp` (no documented maximum). Separate tokens for thumbnails and storyboards | RS256 JWT signed locally. `exp` is at most 24 h. The token also covers manifests and thumbnails. IP and country rules available | Embed token: SHA256(key + video id + expiry). HLS, MP4 and thumbnails need separate CDN token auth (HMAC). TTL limits not documented |
| Getting the original back | `master_access: temporary` gives a downloadable MP4 master (video + main audio) for 24 h, and can be enabled again. **It is a re-muxed master, not the exact input file** | **"You cannot download the exact input file that you uploaded."** Only encoded MP4 downloads | "Keep Original Files" setting (storage billed). Downloading originals through the API is **not documented** in the pages read |
| Player styling | Mux Player (Media Chrome): CSS variables, `::part`, themes. **Mux Player for Web is in maintenance mode.** Mux recommends Video.js for new projects | Iframe with a few options (primaryColor, poster, letterbox) and a logo. Any HLS/DASH player can be used instead | Colors, fonts, logo, speed, resume, chapters, PiP |
| Player UI in Hebrew | Not documented | Not documented (only the default caption track) | UI language list **does not include Hebrew** |
| Uploaded captions | WebVTT or SRT | WebVTT only, up to 10 MB. `he` is implied by BCP-47 | VTT or SRT |
| Hebrew auto-captions | Free auto-captions do **not** include Hebrew. Paid "Robots" lists Hebrew (whether captions are supported is not verified) | AI captions do **not** include Hebrew | AI transcription **includes Hebrew**, $0.10 per language-minute (~$60 for the whole catalog) |

## Notable gaps found

1. **Bunny's region pricing:** delivery to Israel probably falls in the "Middle East & Africa" band ($0.06/GB). At the high viewing estimate that is $32–40/month, close to the $50 ceiling. The Volume network ($0.005/GB) would avoid this, but its quality for Israeli viewers is unverified.
2. **Cloudflare can't return the original.** It meets the "switch providers" requirement only if Kobi keeps his own originals somewhere else.
3. **Mux's web player is in maintenance mode.** Using Mux means either an unmaintained player or a second library (Video.js / hls.js).
4. **No provider documents a Hebrew player UI.** Any player we use would need its own Hebrew labels, or would be built on an open player (Video.js, Vidstack, Media Chrome) with custom translations.
