// "Contact us": messages from the form on contact.html, kept in one private inbox (a Durable Object),
// plus the private page where Michael reads them: /inbox?key=YOUR_KEY.
// The key is a Worker secret named INBOX_KEY, set in the Cloudflare dashboard (see DEPLOY.md).
// Nothing here is sent anywhere else, and the sender's IP address is never stored (only a scrambled
// version of it, kept for an hour, to stop one person sending hundreds of messages).
import { DurableObject } from "cloudflare:workers";
import { CONFIG } from "../js/config.js";

const KINDS = ["idea", "puzzle", "bug", "hello"];
const KIND_NAMES = { idea: "Suggestion", puzzle: "Puzzle problem", bug: "Something's broken", hello: "Just saying hi" };
const GAMES = ["geoclue", "hindsight", "both"];
const GAME_NAMES = { geoclue: "GeoClue", hindsight: "Hindsight", both: "Both games" };
const MAX_MESSAGE = 2000;
const MAX_EMAIL = 200;
const PER_PERSON_PER_HOUR = 5;
const ALL_PER_DAY = 300; // a ceiling for everyone together, in case a spam bot gets through
const KEEP = 2000;       // the oldest messages are dropped past this many

export class ContactInbox extends DurableObject {
  // Counts one message against the hourly and daily limits. Returns false once a limit is reached.
  async allow(who) {
    const now = Date.now();
    const hour = Math.floor(now / 36e5), day = Math.floor(now / 864e5);
    const limits = (await this.ctx.storage.get("limits")) || {};
    if (limits.hour !== hour) { limits.hour = hour; limits.people = {}; }
    if (limits.day !== day) { limits.day = day; limits.total = 0; }
    if ((limits.people[who] || 0) >= PER_PERSON_PER_HOUR || limits.total >= ALL_PER_DAY) return false;
    limits.people[who] = (limits.people[who] || 0) + 1;
    limits.total += 1;
    await this.ctx.storage.put("limits", limits);
    return true;
  }
  async add(msg) {
    const id = `msg:${String(Date.now()).padStart(15, "0")}-${crypto.randomUUID().slice(0, 8)}`;
    await this.ctx.storage.put(id, msg);
    const all = await this.ctx.storage.list({ prefix: "msg:" });
    if (all.size > KEEP) await this.ctx.storage.delete([...all.keys()].slice(0, all.size - KEEP));
  }
  async list() {
    const all = await this.ctx.storage.list({ prefix: "msg:", reverse: true });
    return [...all].map(([id, m]) => ({ id, ...m }));
  }
  async remove(id) {
    if (typeof id === "string" && id.startsWith("msg:")) await this.ctx.storage.delete(id);
  }
}

const inbox = (env) => env.INBOX.get(env.INBOX.idFromName("inbox"));
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json", "cache-control": "no-store" },
});
// Trims, caps the length and drops invisible control characters (keeps line breaks and tabs).
const clean = (s, max) => (typeof s === "string"
  ? s.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, max)
  : "");

async function scramble(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes).slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// POST /api/contact from the form.
export async function contact(request, env) {
  if (CONFIG.CONTACT === false) return json({ error: "The contact form is closed right now." }, 404);
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const raw = await request.text();
  if (raw.length > 10000) return json({ error: "That message is too long." }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "Bad request" }, 400); }
  if (!body || typeof body !== "object") return json({ error: "Bad request" }, 400);

  // Spam traps: a hidden field people never see (bots fill it in), and forms sent within
  // 3 seconds of opening the page. Both get a normal "thanks" so bots learn nothing.
  if (body.website || !(Number(body.elapsed) >= 3000)) return json({ ok: true });

  const message = clean(body.message, MAX_MESSAGE);
  const email = clean(body.email, MAX_EMAIL);
  if (message.length < 2) return json({ error: "Please write a message first." }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "That email address doesn't look right." }, 400);

  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const who = await scramble(`${ip}|${Math.floor(Date.now() / 36e5)}|geoclue-contact`);
  const box = inbox(env);
  if (!(await box.allow(who))) return json({ error: "That's a lot of messages at once. Please try again in an hour." }, 429);

  await box.add({
    at: new Date().toISOString(),
    kind: KINDS.includes(body.kind) ? body.kind : "idea",
    game: GAMES.includes(body.game) ? body.game : "both",
    message,
    email,
    country: request.cf?.country || "",
  });
  return json({ ok: true });
}

// ---------- The private inbox page ----------
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function page(title, inner, status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)} · GeoClue</title><style>
:root { color-scheme: light dark; --bg: #e8f0ee; --card: #f7faf9; --ink: #10273a; --muted: #5a6f7c; --line: #c9d8d5; --accent: #1f6f8b; }
@media (prefers-color-scheme: dark) { :root { --bg: #0c1a24; --card: #122634; --ink: #e3eef0; --muted: #8fa6b2; --line: #24404f; --accent: #5fb3cf; } }
body { margin: 0; padding: 20px 16px 40px; background: var(--bg); color: var(--ink); font: 16px/1.5 ui-sans-serif, system-ui, sans-serif; }
main { max-width: 640px; margin: 0 auto; display: grid; gap: 12px; }
h1 { margin: 0 0 4px; font-size: 1.6rem; } p { margin: 0; }
.muted { color: var(--muted); font-size: .9rem; }
article { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px; display: grid; gap: 8px; }
.meta { display: flex; flex-wrap: wrap; gap: 6px 12px; font-size: .82rem; color: var(--muted); }
.tag { font-weight: 600; color: var(--accent); }
.text { white-space: pre-wrap; overflow-wrap: anywhere; }
a { color: var(--accent); }
form { margin: 0; }
button { font: inherit; font-size: .85rem; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--line); background: transparent; color: var(--muted); cursor: pointer; }
</style></head><body><main>${inner}</main></body></html>`, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      "referrer-policy": "no-referrer",
      "x-robots-tag": "noindex",
      "x-frame-options": "DENY",
    },
  });
}

// Compares the key without giving away how many characters matched.
async function keyOk(given, env) {
  if (!env.INBOX_KEY || !given) return false;
  const [a, b] = await Promise.all([scramble(String(given)), scramble(String(env.INBOX_KEY))]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const when = (iso) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", dateStyle: "medium", timeStyle: "short" }) + " CT";

// GET /inbox?key=... shows every message, newest first. The Delete buttons POST back here.
export async function inboxPage(request, env) {
  const url = new URL(request.url);
  if (!env.INBOX_KEY) {
    return page("Inbox", `<h1>Inbox not set up yet</h1><p>Add a secret called <b>INBOX_KEY</b> to the geocluegame Worker in Cloudflare (Settings, then Variables and Secrets), then open this page again with <b>?key=</b> and that secret on the end of the address.</p>`);
  }

  let key = url.searchParams.get("key");
  let form = null;
  if (request.method === "POST") {
    form = await request.formData().catch(() => null);
    key = form?.get("key");
  }
  if (!(await keyOk(key, env))) return page("Not found", `<h1>Not found</h1>`, 404);

  const box = inbox(env);
  if (request.method === "POST") {
    await box.remove(form.get("delete"));
    return Response.redirect(`${url.origin}/inbox?key=${encodeURIComponent(key)}`, 303);
  }

  const msgs = await box.list();
  const items = msgs.map((m) => `<article>
    <div class="meta"><span class="tag">${esc(KIND_NAMES[m.kind] || m.kind)}</span><span>${esc(GAME_NAMES[m.game] || m.game)}</span><span>${esc(when(m.at))}</span>${m.country ? `<span>${esc(m.country)}</span>` : ""}</div>
    <p class="text">${esc(m.message)}</p>
    ${m.email ? `<p class="muted">Reply to: <a href="mailto:${esc(m.email)}">${esc(m.email)}</a></p>` : `<p class="muted">No email left</p>`}
    <form method="post"><input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="delete" value="${esc(m.id)}"><button type="submit">Delete</button></form>
  </article>`).join("");
  return page("Inbox", `<h1>GeoClue inbox</h1>
    <p class="muted">${msgs.length === 0 ? "No messages yet." : `${msgs.length} message${msgs.length === 1 ? "" : "s"}, newest first.`} Keep this page's address private: anyone with it can read these.</p>
    ${items}`);
}
