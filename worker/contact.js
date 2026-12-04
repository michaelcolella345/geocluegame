// "Contact us": messages from the form on contact.html are emailed to the address in the Worker
// secret CONTACT_TO, sent by Cloudflare itself from contact@geocluegame.com. When the player left
// an email, hitting Reply answers them directly. Messages are not kept on the site.
// A small Durable Object only counts messages, to stop one person sending hundreds. The sender's
// IP address is never stored, only a scrambled version of it, kept for an hour. Setup: DEPLOY.md.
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

export class ContactLimits extends DurableObject {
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
}

const limits = (env) => env.CONTACT_LIMITS.get(env.CONTACT_LIMITS.idFromName("limits"));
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
  if (!env.EMAIL || !env.CONTACT_TO) return json({ error: "The contact form isn't switched on yet. Please check back soon." }, 503);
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
  if (!(await limits(env).allow(who))) return json({ error: "That's a lot of messages at once. Please try again in an hour." }, 429);

  const msg = {
    at: new Date().toISOString(),
    kind: KINDS.includes(body.kind) ? body.kind : "idea",
    game: GAMES.includes(body.game) ? body.game : "both",
    message,
    email,
    country: request.cf?.country || "",
  };
  if (!(await sendEmail(msg, env))) return json({ error: "Sorry, that didn't send. Please try again in a few minutes." }, 502);
  return json({ ok: true });
}

// Emails one message. Returns false if Cloudflare couldn't send it, so the player is told to try again.
const FROM = "contact@geocluegame.com";
async function sendEmail(m, env) {
  const topic = KIND_NAMES[m.kind] || m.kind;
  const game = GAME_NAMES[m.game] || m.game;
  const preview = m.message.replace(/\s+/g, " ").slice(0, 60);
  const lines = [
    m.message,
    "",
    "---",
    `Topic: ${topic}`,
    `Game: ${game}`,
    `Sent: ${when(m.at)}${m.country ? ` from ${m.country}` : ""}`,
    m.email ? `Reply to: ${m.email} (just hit Reply)` : "No email left, so this one can't be answered.",
  ];
  try {
    await env.EMAIL.send({
      to: env.CONTACT_TO,
      from: { email: FROM, name: "GeoClue contact form" },
      subject: `GeoClue ${topic.toLowerCase()} (${game}): ${preview}${m.message.length > 60 ? "…" : ""}`,
      text: lines.join("\n"),
      ...(m.email ? { replyTo: m.email } : {}),
    });
    return true;
  } catch (e) {
    console.error("Contact email failed:", e?.code, e?.message);
    return false;
  }
}

const when = (iso) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", dateStyle: "medium", timeStyle: "short" }) + " CT";
