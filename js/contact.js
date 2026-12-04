// The Contact us page: sends the form to the site's own server (worker/contact.js). Nothing goes
// to any outside service. Messages are read privately at /inbox (see DEPLOY.md).
import "./nav.js";
import * as track from "./track.js";
import { CONFIG } from "./config.js";

const $ = (id) => document.getElementById(id);
const opened = Date.now();
const MAX = 2000;
const FAILED = "Sorry, that didn't send. Please check your connection and try again.";
const reset = (btn) => { btn.disabled = false; btn.textContent = "Send"; };

function setup() {
  const form = $("contact-form");
  if (CONFIG.CONTACT === false) {
    form.hidden = true;
    $("contact-off").hidden = false;
    return;
  }

  // Coming from Hindsight's menu picks Hindsight in "Which game?".
  const from = new URLSearchParams(location.search).get("from");
  if (from === "hindsight" && $("contact-game")) $("contact-game").value = "hindsight";

  const text = $("contact-message");
  const count = () => {
    const left = MAX - text.value.length;
    $("contact-count").textContent = left < 300 ? `${left} characters left` : "";
  };
  text.addEventListener("input", count);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("contact-msg");
    const data = new FormData(form);
    const message = String(data.get("message") || "").trim();
    const email = String(data.get("email") || "").trim();
    msg.textContent = "";
    if (message.length < 2) { msg.textContent = "Please write a message first."; text.focus(); return; }
    if (email && !$("contact-email").checkValidity()) { msg.textContent = "That email address doesn't look right."; $("contact-email").focus(); return; }

    const btn = $("contact-send");
    btn.disabled = true;
    btn.textContent = "Sending…";
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: data.get("kind"),
          game: data.get("game") || "geoclue",
          message,
          email,
          website: data.get("website") || "",
          elapsed: Date.now() - opened,
        }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) { msg.textContent = out.error || FAILED; reset(btn); return; }
      form.hidden = true;
      $("contact-done").hidden = false;
      $("contact-done").focus();
      track.contactSent();
    } catch {
      msg.textContent = FAILED;
      reset(btn);
    }
  });
}

track.start();
setup();
