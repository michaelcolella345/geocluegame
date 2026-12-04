// Free player accounts for Past games ("Sign in with Google"). Today's games never need one.
// The server side is worker/accounts.js. Switch it off with SIGN_IN_FOR_PAST_GAMES: false in js/config.js;
// it also stays off until GOOGLE_CLIENT_ID is filled in.
import { CONFIG } from "./config.js";
import * as store from "./storage.js";
import { mergeHistory } from "./history.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Sign-in only runs on the real site (and on your own computer for testing): Google only accepts
// the addresses listed on GeoClue's Google client, and other copies of the site can't reach accounts.
const host = location.hostname;
const onSite = host === CONFIG.SITE_URL || host === "localhost" || host === "127.0.0.1";

export const needed = () =>
  CONFIG.ARCHIVE !== false && CONFIG.SIGN_IN_FOR_PAST_GAMES !== false && !!CONFIG.GOOGLE_CLIENT_ID && onSite;
export const current = () => (needed() ? store.loadAccount() : null);

const changed = () => dispatchEvent(new Event("geoclue:account"));

async function api(path, method = "GET", body) {
  const r = await fetch(path, {
    method, credentials: "same-origin",
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
}

// Puts the account's history together with this browser's, and sends back anything the account lacks.
async function syncHistory(serverHistory) {
  const server = mergeHistory(serverHistory, {});
  const merged = mergeHistory(server, store.loadAllHistory());
  store.saveAllHistory(merged);
  if (JSON.stringify(merged) !== JSON.stringify(server)) await api("/api/me/history", "PUT", merged).catch(() => {});
}

// Checks with the server who's signed in. Returns the player or null.
export async function refresh() {
  if (!needed()) return null;
  try {
    const { ok, status, data } = await api("/api/me");
    if (ok && data.signedIn) {
      store.saveAccount(data);
      await syncHistory(data.history);
      changed();
      return data;
    }
    if (status === 401 && store.loadAccount()) { store.saveAccount(null); changed(); }
  } catch { /* offline: keep what we know */ }
  return current();
}

// Copies newly finished games to the account a moment after they're saved.
let pushTimer = null;
addEventListener("geoclue:history", () => {
  if (!current()) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => api("/api/me/history", "PUT", store.loadAllHistory()).catch(() => {}), 800);
});

// ---------- Google's button ----------
let google = null;
let pending = null; // the sign-in box waiting for Google's answer
function loadGoogle() {
  google ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => {
      window.google.accounts.id.initialize({
        client_id: CONFIG.GOOGLE_CLIENT_ID,
        callback: (res) => pending && pending(res.credential),
        auto_select: false,
        cancel_on_tap_outside: true,
        context: "signin",
        itp_support: true,
      });
      resolve(window.google.accounts.id);
    };
    s.onerror = () => { google = null; reject(new Error("Google sign-in didn't load")); };
    document.head.appendChild(s);
  });
  return google;
}
const darkMode = () => (document.documentElement.dataset.theme ||
  (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";

// The "Sign in to play past games" box. Calls onSignedIn(player) once the server confirms it.
export function signInBox(el, { title = "Sign in to play past games", onSignedIn } = {}) {
  el.innerHTML = `<div class="signin">
    <p class="signin-title">${esc(title)}</p>
    <p class="signin-text">Today's GeoClue and Hindsight are always free, with no account. A free account unlocks every past day, and the days you've played follow you to any device.</p>
    <div class="signin-google"><span class="signin-loading">Loading Google sign-in…</span></div>
    <label class="signin-news"><input type="checkbox"> Email me now and then about new games and features</label>
    <p class="signin-msg" role="alert"></p>
    <p class="signin-fine">We keep your email address and name, never your password. <a href="privacy.html">Privacy policy</a> · <a href="terms.html">Terms</a></p>
  </div>`;
  const btnBox = el.querySelector(".signin-google");
  const msg = el.querySelector(".signin-msg");
  const news = el.querySelector(".signin-news input");

  const handle = async (credential) => {
    msg.textContent = "Signing you in…";
    try {
      const { ok, data } = await api("/api/auth/google", "POST", { credential, news: news.checked, history: store.loadAllHistory() });
      if (!ok || !data.signedIn) { msg.textContent = data.error || "That didn't work. Please try again."; return; }
      store.saveAccount(data);
      store.saveAllHistory(mergeHistory(data.history, store.loadAllHistory()));
      msg.textContent = "";
      changed();
      onSignedIn?.(data);
    } catch {
      msg.textContent = "Couldn't reach GeoClue. Check your connection and try again.";
    }
  };

  loadGoogle().then((id) => {
    pending = handle;
    btnBox.innerHTML = "";
    id.renderButton(btnBox, {
      type: "standard", theme: darkMode() ? "filled_black" : "outline", size: "large",
      text: "signin_with", shape: "pill", logo_alignment: "left", width: 260,
      click_listener: () => { pending = handle; },
    });
  }).catch(() => {
    btnBox.innerHTML = "";
    msg.textContent = "Google sign-in didn't load. If you use a content blocker, allow accounts.google.com, then refresh.";
  });
}

// The "Signed in as …" box: email choice, sign out, delete account.
export function accountBox(el, { onSignedOut } = {}) {
  const me = current();
  if (!me) { el.innerHTML = ""; return; }
  el.innerHTML = `<div class="acct">
    <p class="acct-who">Signed in as <b>${esc(me.email)}</b></p>
    <label class="signin-news"><input type="checkbox"${me.news ? " checked" : ""}> Email me now and then about new games and features</label>
    <p class="acct-actions"><button type="button" data-act="out">Sign out</button><button type="button" data-act="delete">Delete account</button></p>
    <p class="signin-msg" role="alert"></p>
  </div>`;
  const msg = el.querySelector(".signin-msg");
  el.querySelector("input").addEventListener("change", async (e) => {
    const on = e.target.checked;
    const { ok } = await api("/api/me/news", "PUT", { news: on }).catch(() => ({}));
    if (ok) { store.saveAccount({ ...me, news: on }); msg.textContent = on ? "Thanks! We'll keep it occasional." : "Okay, no emails."; }
    else { e.target.checked = !on; msg.textContent = "Couldn't save that. Please try again."; }
  });
  let armed = null;
  el.querySelector(".acct-actions").addEventListener("click", async (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!act) return;
    if (act === "delete" && !armed) {
      e.target.textContent = "Tap again to delete";
      msg.textContent = "This removes your email and saved days from GeoClue for good. Days played on this device stay on it.";
      armed = setTimeout(() => { armed = null; e.target.textContent = "Delete account"; msg.textContent = ""; }, 6000);
      return;
    }
    clearTimeout(armed);
    const r = act === "delete" ? await api("/api/me", "DELETE").catch(() => ({})) : await api("/api/auth/signout", "POST").catch(() => ({}));
    if (act === "delete" && !r.ok && r.status !== 401) { msg.textContent = "Couldn't delete it just now. Please try again, or use Contact us."; return; }
    try { window.google?.accounts.id.disableAutoSelect(); } catch { /* not loaded */ }
    store.saveAccount(null);
    changed();
    onSignedOut?.(act);
  });
}

// On every page, quietly check a remembered sign-in is still good. If it isn't and this page is a
// past game, reload so the sign-in box shows.
if (store.loadAccount() && needed()) {
  refresh().then((p) => { if (!p && new URLSearchParams(location.search).has("day")) location.reload(); });
}
