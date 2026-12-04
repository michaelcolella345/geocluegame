// Combines two copies of a player's Past games history (this browser's and their account's), used by
// both the browser (js/account.js) and the server (worker/accounts.js). Keeps only well-formed days,
// and for a day saved on two devices keeps the copy that got further.
// { geoclue: { "YYYY-MM-DD": { guesses: [...], done, won } }, hindsight: { "YYYY-MM-DD": { picks: [...] } } }
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 2000; // per game, far more than GeoClue will have for years

function cleanGeoclue(d) {
  if (!d || !Array.isArray(d.guesses)) return null;
  const guesses = d.guesses.filter((g) => typeof g === "string").slice(0, 5).map((g) => g.slice(0, 60));
  return { guesses, done: !!d.done, won: !!d.won };
}
function cleanHindsight(d) {
  if (!d || !Array.isArray(d.picks)) return null;
  return { picks: d.picks.slice(0, 6).map(Boolean) };
}
const further = {
  geoclue: (a, b) => (b.done && !a.done) || (b.done === a.done && b.guesses.length > a.guesses.length),
  hindsight: (a, b) => b.picks.length > a.picks.length,
};

export function mergeHistory(a, b) {
  const out = {};
  for (const [game, clean] of [["geoclue", cleanGeoclue], ["hindsight", cleanHindsight]]) {
    const days = {};
    for (const src of [a?.[game], b?.[game]]) {
      if (!src || typeof src !== "object") continue;
      for (const [k, v] of Object.entries(src)) {
        if (!DATE.test(k)) continue;
        const day = clean(v);
        if (day && (!days[k] || further[game](days[k], day))) days[k] = day;
      }
    }
    const keys = Object.keys(days).sort().slice(-MAX_DAYS);
    out[game] = Object.fromEntries(keys.map((k) => [k, days[k]]));
  }
  return out;
}

// Days finished in both games together.
export function playedCount(h) {
  const g = Object.values(h?.geoclue || {}).filter((d) => d.done).length;
  const s = Object.values(h?.hindsight || {}).filter((d) => d.picks && d.picks.length === 6).length;
  return g + s;
}
