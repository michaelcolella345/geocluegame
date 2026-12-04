// GeoClue settings. These are the only values you should need to change.

export const CONFIG = {
  // The date of puzzle #1 (YYYY-MM-DD). Puzzle number = days since this date + 1.
  LAUNCH_DATE: "2026-10-13",

  // Shown on the last line of the Share text.
  SITE_URL: "geocluegame.com",

  MAX_GUESSES: 5,

  // Distance bands in miles: under HOT is hot, under WARM is warm, under MILD is mild, otherwise cold.
  BANDS: { HOT: 500, WARM: 1500, MILD: 3500 },

  // Your GoatCounter code (the "xxx" in xxx.goatcounter.com) for gameplay stats:
  // how many people start each puzzle, solve it on each guess, or lose.
  // Leave it as "" to turn stats off.
  GOATCOUNTER_CODE: "geocluegame",

  // The 2026 refresh: new look and smoother animations on every page (css/refresh.css).
  // Set to false to go back to the previous look and animations.
  NEW_LOOK: true,

  // "Past games" in the ☰ menu: a calendar of earlier days to replay. Replays never change
  // streaks, stats or "How everyone did". Set to false to hide it.
  ARCHIVE: true,

  // Past games need a free account: players tap "Sign in with Google" once. Today's games never need one.
  // Players' emails are listed at geocluegame.com/players?key=YOUR_KEY (see DEPLOY.md, "Player accounts").
  // Set to false to let everyone play Past games without signing in (accounts already made are kept).
  SIGN_IN_FOR_PAST_GAMES: true,

  // The "Client ID" from Google Cloud (it ends in .apps.googleusercontent.com; DEPLOY.md shows how to get one).
  // It isn't secret. While it's "", nobody is asked to sign in, so Past games stay open to everyone.
  GOOGLE_CLIENT_ID: "",

  // The live map under the clues. Set to false to hide it and play without a map.
  LIVE_MAP: true,

  // "How everyone did today" on the results screen. Set to false to hide it.
  EVERYONE_STATS: true,

  // A soft green flash across the screen when you find the country. Set to false to turn it off.
  WIN_FLASH: true,

  // Hindsight, the "which came first?" game (hindsight.html). Set to false to hide it everywhere.
  HINDSIGHT: true,

  // A "Play Hindsight" button next to Share on GeoClue's results. Set to false to hide it.
  HINDSIGHT_BUTTON: true,

  // The date of Hindsight #1 (YYYY-MM-DD). Its matchups live in data/hindsight.json.
  HINDSIGHT_LAUNCH_DATE: "2026-10-15",

  // "Players who got this right" after each Hindsight matchup. Set to false to hide it.
  HINDSIGHT_STATS: true,

  // "Contact us" in the ☰ menu: a form for suggestions, puzzle problems and bug reports (contact.html).
  // Messages are read at geocluegame.com/inbox?key=YOUR_KEY (see DEPLOY.md). Set to false to hide it
  // and stop accepting messages.
  CONTACT: true,

  // Christmas decorations on every page (a Santa hat on the first letter of the title, falling snow, a string
  // of lights across the top and tinsel under the header), shown from HOLIDAY_FROM to HOLIDAY_TO
  // (month-day, in each player's own time zone). Add ?holiday=1 to any page address to preview them.
  // Set to false to turn them off.
  HOLIDAY: true,
  HOLIDAY_FROM: "12-03",
  HOLIDAY_TO: "12-25",
};
