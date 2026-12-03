// Manual checks for the lesson video pipeline: CUJ 4 (webhook signature + idempotency) and signed playback.
// Reads the Mux development secrets from .env.local (or the file in MUX_CHECKS_ENV). Never prints a secret.
// See docs/designs/lesson-video-pipeline.md (Verification Plan) and docs/admin-setup.md (Mux setup).
//
//   node scripts/mux-checks.mjs webhook <videoId> [--url http://localhost:3000/api/webhooks/mux] [--ready <playbackId>]
//   node scripts/mux-checks.mjs token <playbackId>
//
// No dependencies: node:crypto + fetch (Node 18+).
import { createHmac, createSign, createPrivateKey } from "node:crypto";
import { readFileSync } from "node:fs";

const ENV_FILE = process.env.MUX_CHECKS_ENV ?? new URL("../.env.local", import.meta.url);

function loadEnv() {
  const env = {};
  for (const line of readFileSync(ENV_FILE, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[m[1]] = v;
  }
  return env;
}

function need(env, name) {
  const v = env[name]?.trim();
  if (!v) throw new Error(`${name} is not set in ${ENV_FILE}`);
  return v;
}

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : fallback;
}

const b64url = (buf) => Buffer.from(buf).toString("base64url");

// Same rules as signingKeyPem in src/lib/mux.ts: PEM or base64 PEM, PKCS#8 only.
function signingKey(raw) {
  const value = raw.replace(/\\n/g, "\n");
  const pem = value.startsWith("-----BEGIN") ? value : Buffer.from(value, "base64").toString("utf8");
  if (pem.includes("BEGIN RSA PRIVATE KEY")) throw new Error("MUX_SIGNING_PRIVATE_KEY is PKCS#1; convert it (docs/admin-setup.md).");
  return createPrivateKey(pem);
}

function playbackToken(env, playbackId, expSeconds) {
  const header = { alg: "RS256", typ: "JWT", kid: need(env, "MUX_SIGNING_KEY_ID") };
  // Same claims as signedPlaybackUrl in src/lib/mux.ts, kid included, so this tests what the app sends.
  const payload = { sub: playbackId, aud: "v", exp: expSeconds, kid: header.kid };
  const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const sig = createSign("RSA-SHA256").update(input).sign(signingKey(need(env, "MUX_SIGNING_PRIVATE_KEY")));
  return `${input}.${b64url(sig)}`;
}

function muxSignature(secret, body, t = Math.floor(Date.now() / 1000)) {
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
}

async function post(url, body, signature) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", "mux-signature": signature }, body });
  return res.status;
}

function report(label, got, want) {
  const ok = got === want;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}: got ${got}, expected ${want}`);
  return ok;
}

async function webhook(env, videoId) {
  if (!/^[0-9a-f-]{36}$/i.test(videoId ?? "")) throw new Error("Pass the id of a pending videos row (a UUID).");
  const url = arg("--url", "http://localhost:3000/api/webhooks/mux");
  const readyPlayback = arg("--ready");
  const secret = need(env, "MUX_WEBHOOK_SECRET");

  // Default: asset.errored, which marks the row failed without moving the lesson's video pointer.
  // --ready <playbackId> sends asset.ready instead; use a REAL playback id, since the row may go live.
  // videos.asset_id is unique: a fixed id would make every run after the first fail with a 500.
  const assetId = `manual-check-${videoId}`;
  const event = readyPlayback
    ? { type: "video.asset.ready", data: { id: assetId, passthrough: videoId, playback_ids: [{ id: readyPlayback }], duration: 60 } }
    : { type: "video.asset.errored", data: { id: assetId, passthrough: videoId, errors: { messages: ["Manual CUJ 4 check"] } } };
  const body = JSON.stringify({ id: "manual-check-event-1", ...event });

  console.log(`POST ${url}  (${event.type}, video ${videoId})\n`);
  let ok = report("bad signature", await post(url, body, muxSignature("not-the-secret", body)), 401);
  ok = report("signed, 1st delivery", await post(url, body, muxSignature(secret, body)), 200) && ok;
  ok = report("signed, same payload again", await post(url, body, muxSignature(secret, body)), 200) && ok;

  console.log(`
Now confirm in the Supabase SQL editor that the row changed exactly once:
  select id, status, error, asset_id, updated_at from public.videos where id = '${videoId}';
Expected: status = ${readyPlayback ? "'ready'" : "'failed'"}, and updated_at is the time of the 1st delivery, not the 2nd.
The bad-signature request must not have changed it: run the query before this script too, if you want proof.`);
  process.exitCode = ok ? 0 : 1;
}

async function token(env, playbackId) {
  if (!playbackId) throw new Error("Pass a playback id of a ready video (videos.playback_id).");
  const base = `https://stream.mux.com/${encodeURIComponent(playbackId)}.m3u8`;
  const now = Math.floor(Date.now() / 1000);
  const status = async (u) => (await fetch(u)).status;

  console.log(`GET ${base}\n`);
  let ok = report("no token", await status(base), 403);
  ok = report("token expired 60 s ago", await status(`${base}?token=${playbackToken(env, playbackId, now - 60)}`), 403);
  // Control: a fresh token must work, or the two 403s above prove nothing.
  ok = report("valid token (5 min)", await status(`${base}?token=${playbackToken(env, playbackId, now + 300)}`), 200);
  process.exitCode = ok ? 0 : 1;
}

const [cmd, value] = process.argv.slice(2);
try {
  const env = cmd === "webhook" || cmd === "token" ? loadEnv() : null;
  if (cmd === "webhook") await webhook(env, value);
  else if (cmd === "token") await token(env, value);
  else console.log("Usage:\n  node scripts/mux-checks.mjs webhook <videoId> [--url ...] [--ready <playbackId>]\n  node scripts/mux-checks.mjs token <playbackId>");
} catch (e) {
  console.error(`Error: ${e.message}`);
  process.exitCode = 1;
}
