// Search and read Cardcom's public knowledge base (read-only, no login).
//   node .claude/skills/cardcom/kb.mjs search "ביט|bit" ["הפעלה" ...]   every term must match; a term is a regex
//   node .claude/skills/cardcom/kb.mjs read 265
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const SITEMAP = "https://kb.cardcom.solutions/sitemap.xml";
const CACHE = path.join(os.tmpdir(), "cardcom-kb");
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

async function get(url, name) {
  const file = path.join(CACHE, name);
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < MAX_AGE_MS) return fs.readFileSync(file, "utf8");
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  const body = await res.text();
  fs.writeFileSync(file, body);
  return body;
}

const ENTITIES = { nbsp: " ", quot: '"', amp: "&", lt: "<", gt: ">" };
function toText(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, "")
    .replace(/<br|<\/(p|li|div|tr|h\d)>/g, "\n$&")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(nbsp|quot|amp|lt|gt);/g, (_, n) => ENTITIES[n])
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
}

async function article(id, url) {
  const html = await get(url, `${id}.html`);
  const text = toText(html);
  const title = toText(html.match(/<title>([^<]*)/)?.[1] ?? "");
  const updated = text.match(/(?:עודכן לאחרונה|Last updated): ?([\d-]+)/)?.[1] ?? "unknown";
  return { id, url, title, updated, text };
}

const [command, ...args] = process.argv.slice(2);
if (!["search", "read"].includes(command) || args.length === 0) {
  console.error('Usage: kb.mjs search "<regex>" ["<regex>" ...] | kb.mjs read <article id>');
  process.exit(1);
}

fs.mkdirSync(CACHE, { recursive: true });
const urls = new Map();
for (const [, url, id] of (await get(SITEMAP, "sitemap.xml")).matchAll(/<loc>([^<]*\/articles\/(\d+)[^<]*)/g)) {
  if (!urls.has(id)) urls.set(id, url);
}
if (urls.size === 0) throw new Error("No articles in the sitemap: the site's structure has changed.");

if (command === "read") {
  const url = urls.get(args[0]);
  if (!url) throw new Error(`Article ${args[0]} is not in the sitemap.`);
  const a = await article(args[0], url);
  console.log(`${a.title}\nUpdated: ${a.updated}\n${a.url}\n\n${a.text}`);
} else {
  const terms = args.map((t) => new RegExp(t, "gi"));
  const queue = [...urls];
  const hits = [];
  const failed = [];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let next; (next = queue.shift()); ) {
      try {
        const a = await article(...next);
        const counts = terms.map((t) => a.text.match(t)?.length ?? 0);
        if (counts.every(Boolean)) {
          const inTitle = terms.filter((t) => a.title.search(t) >= 0).length;
          hits.push({ ...a, score: inTitle * 100 + Math.min(...counts) });
        }
      } catch (err) {
        failed.push(`${next[0]} (${err.message})`);
      }
    }
  }));
  hits.sort((a, b) => b.score - a.score);
  for (const a of hits.slice(0, 15)) {
    const at = a.text.search(terms[0]);
    console.log(`[${a.id}] ${a.title} | updated ${a.updated}\n  ${a.url}\n  …${a.text.slice(Math.max(0, at - 80), at + 160).replace(/\n/g, " ")}…`);
  }
  console.log(`\n${hits.length} of ${urls.size} articles match; showing up to 15.`);
  // A page that did not load could hold the answer, so "not found" is only true when this list is empty.
  if (failed.length) console.log(`NOT SEARCHED (${failed.length}): ${failed.join(", ")}`);
}
