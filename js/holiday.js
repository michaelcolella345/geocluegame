// Christmas decorations: falling snow, a Santa hat on the first letter of the page title, a string of twinkling
// lights across the top of the page and a strip of tinsel under the header. Purely decorative.
// Settings: HOLIDAY, HOLIDAY_FROM and HOLIDAY_TO in config.js. ?holiday=1 in the address previews them.
import { CONFIG } from "./config.js";

const pad = (n) => String(n).padStart(2, "0");

function isHolidayTime(now = new Date()) {
  if (CONFIG.HOLIDAY === false) return false;
  if (new URLSearchParams(location.search).get("holiday") === "1") return true;
  const md = `${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const from = CONFIG.HOLIDAY_FROM || "12-20";
  const to = CONFIG.HOLIDAY_TO || "12-25";
  // A range like "12-20" to "01-02" wraps over New Year.
  return from <= to ? md >= from && md <= to : md >= from || md <= to;
}

const HAT = `<svg class="santa-hat" viewBox="0 0 64 52" aria-hidden="true">
  <path d="M8 40 C12 22 26 6 44 6 C52 6 57 12 58 20 L56 24 C52 18 46 18 42 22 C38 27 40 34 44 40 Z" fill="#d42a2a"/>
  <path d="M44 6 C50 6 55 10 57 17 C52 13 46 14 42 18 C42 12 43 8 44 6 Z" fill="#b01e1e"/>
  <rect x="2" y="36" width="48" height="13" rx="6.5" fill="#fbfbf7" stroke="#d9dcd6" stroke-width="1"/>
  <circle cx="57" cy="24" r="6.5" fill="#fbfbf7" stroke="#d9dcd6" stroke-width="1"/>
</svg>`;

// Puts the hat on the first letter of the page title (the G of GeoClue, the H of Hindsight).
function addHat() {
  const h1 = document.querySelector("header.top h1");
  if (!h1 || h1.querySelector(".hat-letter")) return;
  const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode()) && !node.nodeValue.trim());
  if (!node) return;
  const i = node.nodeValue.search(/\S/);
  const rest = node.splitText(i);
  rest.splitText(1);
  const span = document.createElement("span");
  span.className = "hat-letter";
  rest.replaceWith(span);
  span.append(rest);
  span.insertAdjacentHTML("beforeend", HAT);
}

const COLORS = ["#e2332f", "#f2b632", "#2fa35b", "#3b82d6", "#e86fb0"];

// A sagging wire with bulbs, redrawn to fit the page width.
function buildLights(strand) {
  const w = Math.max(320, document.documentElement.clientWidth);
  const gap = 44;
  const n = Math.floor(w / gap);
  const sag = 10;
  let wire = "", bulbs = "";
  for (let i = 0; i <= n; i++) {
    const x = i * (w / n);
    if (i > 0) {
      const px = (i - 1) * (w / n);
      wire += ` Q ${(px + x) / 2} ${6 + sag * 2} ${x} 6`;
    }
    if (i < n) {
      const bx = x + w / n / 2;
      const by = 6 + sag; // the bottom of each swag
      const c = COLORS[i % COLORS.length];
      bulbs += `<g class="bulb" style="--d:${(i * 0.37) % 2.4}s;--c:${c}">
        <rect x="${bx - 3}" y="${by - 2}" width="6" height="5" rx="1" fill="#3d4a44"/>
        <ellipse cx="${bx}" cy="${by + 9}" rx="5" ry="7.5" fill="${c}"/>
        <ellipse cx="${bx - 1.6}" cy="${by + 6.5}" rx="1.4" ry="2.4" fill="#fff" opacity=".55"/>
      </g>`;
    }
  }
  strand.innerHTML = `<svg viewBox="0 0 ${w} 42" width="${w}" height="42" aria-hidden="true">
    <path class="wire" d="M 0 6${wire}" fill="none" stroke-width="1.6"/>${bulbs}</svg>`;
}

function addLights() {
  if (document.querySelector(".xmas-lights")) return;
  const strand = document.createElement("div");
  strand.className = "xmas-lights";
  strand.setAttribute("aria-hidden", "true");
  document.body.prepend(strand);
  buildLights(strand);
  let t;
  addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => buildLights(strand), 150); });
}

function addTinsel() {
  const header = document.querySelector("header.top");
  if (!header || header.nextElementSibling?.classList.contains("tinsel")) return;
  const tinsel = document.createElement("div");
  tinsel.className = "tinsel";
  tinsel.setAttribute("aria-hidden", "true");
  header.after(tinsel);
}

// Gentle falling snow over the whole page. It never blocks taps, and it stays still
// for players who turn off motion (only a few flakes are shown then).
function addSnow() {
  if (document.querySelector(".snow")) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const snow = document.createElement("div");
  snow.className = "snow";
  snow.setAttribute("aria-hidden", "true");
  const count = still ? 0 : Math.min(40, Math.round(innerWidth / 14));
  let html = "";
  for (let i = 0; i < count; i++) {
    const size = 3 + Math.random() * 5;
    const dur = 9 + Math.random() * 10;
    html += `<i style="left:${(Math.random() * 100).toFixed(2)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;` +
      `opacity:${(0.45 + Math.random() * 0.45).toFixed(2)};animation-duration:${dur.toFixed(1)}s,${(3 + Math.random() * 3).toFixed(1)}s;` +
      `animation-delay:-${(Math.random() * dur).toFixed(1)}s,-${(Math.random() * 3).toFixed(1)}s"></i>`;
  }
  snow.innerHTML = html;
  document.body.append(snow);
}

function start() {
  if (!isHolidayTime()) return;
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "css/holiday.css";
  document.head.append(css);
  document.documentElement.classList.add("holiday");
  addHat();
  addLights();
  addTinsel();
  addSnow();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();
