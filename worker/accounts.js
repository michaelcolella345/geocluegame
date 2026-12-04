// Player accounts: "Sign in with Google" to play Past games. Today's games never need an account.
//
// What's kept for each player (and nothing else): Google's account id, email address, name, whether
// they asked for occasional GeoClue emails, when they joined and last visited, their country (from
// Cloudflare, not from Google), and which past days they've played, so the Past games calendar shows
// the same green days on every device. It all lives in one Durable Object on GeoClue's own Cloudflare
// account. Nothing is sent to any other company.
//
// Michael's private list of players: /players?key=YOUR_KEY (and /players.csv?key=YOUR_KEY to download it).
// The key is the Worker secret PLAYERS_KEY (or INBOX_KEY, the "Contact us" key, if PLAYERS_KEY isn't set).
import { DurableObject } from "cloudflare:workers";
import { CONFIG } from "../js/config.js";
import { page, esc } from "./contact.js";
import { mergeHistory, playedCount } from "../js/history.js";

const COOKIE = "gc_session";
const SESSION_DAYS = 180;

// ---------- Storage ----------
export class Accounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT, news INTEGER NOT NULL DEFAULT 0,
      joined TEXT NOT NULL, last_seen TEXT NOT NULL, country TEXT, history TEXT NOT NULL DEFAULT '{}')`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, id TEXT NOT NULL, expires INTEGER NOT NULL)`);
  }

  row(id) {
    return this.sql.exec("SELECT * FROM players WHERE id = ?", id).toArray()[0] || null;
  }

  // Signs a player in: adds them the first time, refreshes their email and name after that.
  // `news` only ever turns emails on here; turning them off is done from the account box.
  signIn({ id, email, name, country, news }, hash) {
    const now = new Date().toISOString();
    if (this.row(id)) {
      this.sql.exec("UPDATE players SET email = ?, name = ?, last_seen = ?, country = COALESCE(?, country), news = MAX(news, ?) WHERE id = ?",
        email, name, now, country || null, news ? 1 : 0, id);
    } else {
      this.sql.exec("INSERT INTO players (id, email, name, news, joined, last_seen, country) VALUES (?, ?, ?, ?, ?, ?, ?)",
        id, email, name, news ? 1 : 0, now, now, country || null);
    }
    this.sql.exec("DELETE FROM sessions WHERE expires < ?", Date.now());
    this.sql.exec("INSERT INTO sessions (hash, id, expires) VALUES (?, ?, ?)", hash, id, Date.now() + SESSION_DAYS * 864e5);
    return this.row(id);
  }

  // The player behind a session, or null. Notes the visit at most once an hour.
  whoIs(hash) {
    const s = this.sql.exec("SELECT id FROM sessions WHERE hash = ? AND expires > ?", hash, Date.now()).toArray()[0];
    if (!s) return null;
    const p = this.row(s.id);
    if (p && Date.now() - Date.parse(p.last_seen) > 36e5) {
      p.last_seen = new Date().toISOString();
      this.sql.exec("UPDATE players SET last_seen = ? WHERE id = ?", p.last_seen, p.id);
    }
    return p;
  }

  saveHistory(id, history) {
    const p = this.row(id);
    if (!p) return null;
    const merged = mergeHistory(JSON.parse(p.history || "{}"), history);
    this.sql.exec("UPDATE players SET history = ? WHERE id = ?", JSON.stringify(merged), id);
    return merged;
  }

  setNews(id, on) {
    this.sql.exec("UPDATE players SET news = ? WHERE id = ?", on ? 1 : 0, id);
  }

  signOut(hash) {
    this.sql.exec("DELETE FROM sessions WHERE hash = ?", hash);
  }

  // Deletes the player and every session they have. There's no undo.
  remove(id) {
    this.sql.exec("DELETE FROM sessions WHERE id = ?", id);
    this.sql.exec("DELETE FROM players WHERE id = ?", id);
  }

  list() {
    return this.sql.exec("SELECT id, email, name, news, joined, last_seen, country, history FROM players ORDER BY joined DESC").toArray()
      .map(({ history, ...p }) => ({ ...p, played: playedCount(JSON.parse(history || "{}")) }));
  }
}

// ---------- Checking Google's sign-in ----------
// Google hands the browser a signed token (a JWT). It's only trusted after checking Google's
// signature, that it was made for GeoClue's client ID, and that it hasn't expired.
const GOOGLE_KEYS_URL = "https://www.googleapis.com/oauth2/v3/certs";
let googleKeys = { keys: null, until: 0 };
async function fetchGoogleKeys() {
  if (googleKeys.keys && Date.now() < googleKeys.until) return googleKeys.keys;
  const r = await fetch(GOOGLE_KEYS_URL);
  if (!r.ok) throw new Error(`Google keys: ${r.status}`);
  const age = /max-age=(\d+)/.exec(r.headers.get("cache-control") || "");
  googleKeys = { keys: (await r.json()).keys, until: Date.now() + (age ? Number(age[1]) : 3600) * 1000 };
  return googleKeys.keys;
}

const b64urlBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
const b64urlJSON = (s) => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));

// Returns the token's claims if it's genuine, otherwise null. `getKeys` is swappable for tests.
export async function verifyGoogleToken(token, clientId, getKeys = fetchGoogleKeys) {
  if (typeof token !== "string" || token.length > 4096 || !clientId) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  let header, claims;
  try { header = b64urlJSON(parts[0]); claims = b64urlJSON(parts[1]); } catch { return null; }
  if (header.alg !== "RS256") return null;
  const jwk = (await getKeys()).find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) return null;
  const now = Date.now() / 1000;
  if (!["accounts.google.com", "https://accounts.google.com"].includes(claims.iss)) return null;
  if (claims.aud !== clientId) return null;
  if (!(claims.exp > now - 60) || (claims.iat && claims.iat > now + 300)) return null;
  if (!claims.sub || !claims.email || claims.email_verified === false || claims.email_verified === "false") return null;
  return claims;
}

// ---------- Helpers ----------
const store = (env) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName("accounts"));
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
});
async function sha256(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const sessionCookie = (token, maxAge) => `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
function readCookie(request) {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{20,})`).exec(request.headers.get("cookie") || "");
  return m ? m[1] : null;
}
// What the browser is told about its own player.
const me = (p) => ({ signedIn: true, email: p.email, name: p.name, news: !!p.news, history: JSON.parse(p.history || "{}") });
const clean = (s, max) => (typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, max) : "");

async function readJSON(request, limit) {
  const raw = await request.text();
  if (raw.length > limit) return null;
  try { const b = JSON.parse(raw); return b && typeof b === "object" ? b : null; } catch { return null; }
}

// ---------- /api/auth/* and /api/me ----------
export async function accountsApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (CONFIG.SIGN_IN_FOR_PAST_GAMES === false || !CONFIG.GOOGLE_CLIENT_ID) return json({ error: "Sign-in is switched off." }, 404);
  // Changes only from GeoClue's own pages (stops other websites acting for a signed-in player).
  const origin = request.headers.get("origin");
  if (request.method !== "GET" && origin && origin !== url.origin) return json({ error: "Forbidden" }, 403);

  const box = store(env);
  const token = readCookie(request);
  const hash = token && await sha256(token);

  if (path === "/api/auth/google" && request.method === "POST") {
    const body = await readJSON(request, 8000);
    if (!body) return json({ error: "Bad request" }, 400);
    const claims = await verifyGoogleToken(body.credential, CONFIG.GOOGLE_CLIENT_ID).catch((e) => { console.error(e); return null; });
    if (!claims) return json({ error: "That sign-in didn't work. Please try again." }, 401);
    const fresh = newToken();
    const p = await box.signIn({
      id: `google:${claims.sub}`,
      email: clean(claims.email, 200).toLowerCase(),
      name: clean(claims.name || claims.given_name || "", 100),
      country: request.cf?.country || "",
      news: body.news === true,
    }, await sha256(fresh));
    const merged = await box.saveHistory(p.id, body.history || {});
    return json({ ...me(p), history: merged }, 200, { "set-cookie": sessionCookie(fresh, SESSION_DAYS * 86400) });
  }

  if (path === "/api/auth/signout" && request.method === "POST") {
    if (hash) await box.signOut(hash);
    return json({ signedIn: false }, 200, { "set-cookie": sessionCookie("", 0) });
  }

  const p = hash ? await box.whoIs(hash) : null;
  if (!p) return json({ signedIn: false }, 401, token ? { "set-cookie": sessionCookie("", 0) } : {});

  if (path === "/api/me" && request.method === "GET") return json(me(p));
  if (path === "/api/me/history" && request.method === "PUT") {
    const body = await readJSON(request, 400000);
    if (!body) return json({ error: "Bad request" }, 400);
    return json({ history: await box.saveHistory(p.id, body) });
  }
  if (path === "/api/me/news" && request.method === "PUT") {
    const body = await readJSON(request, 200);
    if (!body) return json({ error: "Bad request" }, 400);
    await box.setNews(p.id, body.news === true);
    return json({ news: body.news === true });
  }
  if (path === "/api/me" && request.method === "DELETE") {
    await box.remove(p.id);
    return json({ signedIn: false, deleted: true }, 200, { "set-cookie": sessionCookie("", 0) });
  }
  return json({ error: "Not found" }, 404);
}

// ---------- Michael's private player list ----------
async function keyOk(given, env) {
  const secret = env.PLAYERS_KEY || env.INBOX_KEY;
  if (!secret || !given) return false;
  const [a, b] = await Promise.all([sha256(String(given)), sha256(String(secret))]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
const day = (iso) => new Date(iso).toLocaleDateString("en-US", { timeZone: "America/Chicago", dateStyle: "medium" });
const csvCell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stops spreadsheet apps treating a value as a formula
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// GET /players?key=... (the list), GET /players.csv?key=... (a download), POST /players (Delete button).
export async function playersPage(request, env) {
  const url = new URL(request.url);
  if (!env.PLAYERS_KEY && !env.INBOX_KEY) {
    return page("Players", `<h1>Player list not set up yet</h1><p>Add a secret called <b>PLAYERS_KEY</b> to the geocluegame Worker in Cloudflare (Settings, then Variables and Secrets), then open this page again with <b>?key=</b> and that secret on the end of the address.</p>`);
  }
  let key = url.searchParams.get("key");
  let form = null;
  if (request.method === "POST") {
    form = await request.formData().catch(() => null);
    key = form?.get("key");
  }
  if (!(await keyOk(key, env))) return page("Not found", `<h1>Not found</h1>`, 404);

  const box = store(env);
  if (request.method === "POST") {
    const id = form.get("delete");
    if (typeof id === "string" && id.startsWith("google:")) await box.remove(id);
    return Response.redirect(`${url.origin}/players?key=${encodeURIComponent(key)}`, 303);
  }

  const players = await box.list();
  if (url.pathname === "/players.csv") {
    const rows = [["email", "name", "wants_emails", "joined", "last_seen", "country", "games_played"],
      ...players.map((p) => [p.email, p.name, p.news ? "yes" : "no", p.joined, p.last_seen, p.country, p.played])];
    return new Response(rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n", {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="geoclue-players-${new Date().toISOString().slice(0, 10)}.csv"`,
        "cache-control": "no-store",
        "x-robots-tag": "noindex",
      },
    });
  }

  const week = Date.now() - 7 * 864e5;
  const newThisWeek = players.filter((p) => Date.parse(p.joined) > week).length;
  const activeThisWeek = players.filter((p) => Date.parse(p.last_seen) > week).length;
  const wantEmails = players.filter((p) => p.news).length;
  const k = encodeURIComponent(key);
  const items = players.map((p) => `<article>
    <div class="meta"><span class="tag">${esc(p.email)}</span>${p.name ? `<span>${esc(p.name)}</span>` : ""}${p.country ? `<span>${esc(p.country)}</span>` : ""}</div>
    <p class="muted">Joined ${esc(day(p.joined))} · last visit ${esc(day(p.last_seen))} · ${p.played} game${p.played === 1 ? "" : "s"} played · ${p.news ? "<b>wants emails</b>" : "no emails"}</p>
    <form method="post"><input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="delete" value="${esc(p.id)}"><button type="submit">Delete</button></form>
  </article>`).join("");
  return page("Players", `<h1>GeoClue players</h1>
    <p><b>${players.length}</b> signed up · <b>${newThisWeek}</b> new this week · <b>${activeThisWeek}</b> visited this week · <b>${wantEmails}</b> want emails</p>
    <p><a href="/players.csv?key=${k}">Download the list (CSV, opens in Numbers, Excel or Google Sheets)</a></p>
    <p class="muted">Only email the people marked "wants emails", and include a way to unsubscribe. Keep this page's address private: anyone with it can see these emails.</p>
    ${items || `<p class="muted">Nobody has signed in yet.</p>`}`);
}
