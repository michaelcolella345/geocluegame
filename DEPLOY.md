# Putting GeoClue online

This guide takes you from the files on your computer to a live game at **https://geocluegame.com**, for free. You don't need to be a developer. Each step says exactly what to click.

You'll use three free accounts:

| Service | What it does | Cost |
|---|---|---|
| **GitHub** | Stores the game's files and their history | Free |
| **Cloudflare Pages** | Serves the website to players worldwide | Free |
| **Your domain registrar** (where you bought geocluegame.com) | Points the domain at Cloudflare | Whatever you already pay for the domain |

Set aside about 30–45 minutes. The domain step can take a few hours to take effect, but you don't have to wait around for it.

---

## Part 1: Put the files on GitHub

GitHub is where your project lives. Once Cloudflare is connected to it, **every change you save on GitHub goes live automatically within a minute or two**, including new puzzles.

### 1.1 Create a GitHub account (skip if you have one)

1. Go to <https://github.com/signup> and follow the steps.

### 1.2 Create an empty repository

A "repository" (or "repo") is just a project folder on GitHub.

1. Go to <https://github.com/new>.
2. **Repository name:** `geocluegame` (you've already created this one: <https://github.com/michaelcolella345/geocluegame>)
3. **Visibility:** choose **Public** or **Private**. Both work with Cloudflare's free plan. Private hides the files (including future answers) from casual browsing, but `puzzles.json` is still downloadable from the live site either way.
4. **Leave everything else unchecked.** Don't add a README, .gitignore or license, because the project already has them.
5. Click **Create repository**.

### 1.3 Get the files into it

Pick **one** of these two options.

**Option A: let Claude push it for you (recommended).** This keeps the full history of every stage.

1. Connect the new repo to this project ([Connect GitHub](https://claude.ai/connect-github), then add `geocluegame` in the project's settings (already done)).
2. Tell Claude "push it". Claude will push the code and confirm.

**Option B: upload it yourself in the browser.**

1. Download `geoclue-site.zip` (attached in the chat) and unzip it. You'll get a folder called `geoclue`.
2. On your new repo's page, click the **uploading an existing file** link.
3. Open the unzipped `geoclue` folder, select **everything inside it** (not the folder itself), and drag it onto the GitHub page.
   - On a Mac, press ⌘+Shift+. in Finder first so hidden files like `.gitignore` show up. It's fine if they don't upload, though.
4. Wait for every file to finish uploading. In the box at the bottom, type `First version of GeoClue` and click **Commit changes**.
5. Check that your repo's main page lists `index.html`, `data`, `js`, `css` and `assets` at the top level, not inside another `geoclue` folder.

---

## Part 2: Publish the site on Cloudflare Pages

### 2.1 Create a Cloudflare account

1. Go to <https://dash.cloudflare.com/sign-up> and sign up with your email.

### 2.2 Connect your GitHub repo

1. In the Cloudflare dashboard, open **Workers & Pages** in the left sidebar. It may be inside a **Compute** section.
2. Click **Create application**.
3. Choose the **Pages** tab, then **Connect to Git**.
   - If you only see Workers options, look for a link that says **"Looking to deploy Pages? Get started"**.
4. Click **Connect GitHub**. A GitHub window opens. Choose **Only select repositories**, pick `geocluegame`, and click **Install & Authorize**.
5. Back in Cloudflare, select the `geocluegame` repo and click **Begin setup**.

### 2.3 Build settings

GeoClue has no build step, so most of these fields stay empty.

| Field | What to enter |
|---|---|
| Project name | `geocluegame` (this gives you the free address `geocluegame.pages.dev`; if that name is taken, pick another) |
| Production branch | `main` |
| Framework preset | **None** |
| Build command | *(leave empty)* |
| Build output directory | `/` (or leave empty if it allows that) |
| Root directory | *(leave as is)* |

Click **Save and Deploy**. After about a minute you'll see **Success** and a link like `https://geocluegame.pages.dev`. Open it. The game is live!

> GeoClue #1 is dated **2026-10-13**, so the site shows a playable puzzle from day one. The puzzles in `data/puzzles.json` run to **2026-12-11**. Add more before then, or players will see "Back tomorrow!".

### 2.4 Turn on Web Analytics (optional, free, no cookie banner needed)

1. In your Pages project, go to the **Metrics** tab.
2. Under **Web Analytics**, click **Enable**.
3. That's it. Cloudflare adds the tracking automatically on its next deploy, and you **don't** need to paste a token into `index.html`. The commented-out snippet there is only needed if you ever host somewhere else.

You'll see visitors, top countries and page loads under **Analytics & Logs > Web Analytics**.

### 2.5 Turn on gameplay stats (optional, free, no cookie banner needed)

Cloudflare counts visits but can't see how people play. GoatCounter can: for each puzzle it counts how many players **started**, **solved in 1, 2, 3, 4 or 5** guesses, or **lost**.

1. Go to <https://www.goatcounter.com/signup> and pick a code, for example `geoclue`. Your dashboard will be at `https://geoclue.goatcounter.com`.
2. Open `js/config.js` and put your code between the quotes: `GOATCOUNTER_CODE: "geoclue",`
3. Commit the change. Cloudflare redeploys on its own.

On the dashboard, gameplay rows look like `Puzzle 2: started`, `Puzzle 2: solved in 3` and `Puzzle 2: lost`. Type `Puzzle 2:` in the filter box to see just one day. A player who reloads or comes back later isn't counted twice. Players with ad blockers aren't counted, so treat the numbers as a good sample rather than an exact total.

---

## Part 3: Connect geocluegame.com

The domain was bought on Cloudflare, so its DNS is already managed there and there are no nameservers to change. (If you ever buy a domain somewhere else, first add it under **Add a domain** in Cloudflare and switch its nameservers at that registrar to the two Cloudflare shows you.)

The game runs as a **Worker** named `geocluegame` (the one with the `workers.dev` address). That's the one the domain must be attached to: the "How everyone did today" stats only work where the Worker runs.

### 3.1 Attach the domain to the Worker

1. In the Cloudflare dashboard, open **Workers & Pages** and tap **geocluegame**. If you see both a Worker and a Pages project with that name, pick the Worker.
2. Tap **Settings** → **Domains & Routes** → **+ Add** → **Custom domain**.
3. Enter `geocluegame.com` and tap **Add domain**.
4. (Optional) Repeat steps 2 and 3 for `www.geocluegame.com`. As of October 2026 this is skipped: Cloudflare wouldn't add it, and almost nobody types "www".

The domain shows **Active** after a few minutes, with the HTTPS padlock set up automatically. The game is then live at **https://geocluegame.com**. 🎉

**If it says the domain already has DNS records:** open `geocluegame.com` in the dashboard → **DNS** → **Records**, delete the **A**, **AAAA** or **CNAME** records for `geocluegame.com` and `www` (leave any **MX** email records alone), then try again.

### 3.2 (Optional) Send www to the bare domain

Both addresses already work. To make `www` *redirect* to the main address:

1. In Cloudflare, open `geocluegame.com` → **Rules** → **Redirect Rules** (or **Rules > Overview** → **Create rule** → **Redirect Rule**).
2. Use the **"Redirect from WWW to root"** template if offered, or set: *if Hostname equals `www.geocluegame.com`*, then a dynamic redirect to `concat("https://geocluegame.com", http.request.uri.path)`, status 301, preserving the query string.
3. Deploy.

---

## Part 4: Check that everything works

- [ ] `https://geocluegame.com` loads with a padlock icon.
- [ ] After finishing today's puzzle there, the "How everyone did" section appears once at least 5 people have played.
- [ ] On your phone, the "How to play" box shows on first visit.
- [ ] Share the link in a text message or on Slack and check that the GeoClue preview card appears. Previews can be cached; if an old one shows, paste the link into <https://www.opengraph.xyz> to refresh.
- [ ] Play today's game and tap **Share**.

---

## Everyday tasks

### Adding or fixing puzzles

1. On GitHub, open your repo → `data` → `puzzles.json`.
2. Click the ✏️ pencil icon (**Edit this file**).
3. Make your changes, following the format in the README. **Watch your commas:** every puzzle except the last needs a `,` after its closing `}`.
4. Click **Commit changes**.
5. Cloudflare redeploys automatically. Check the **Deployments** tab in your Pages project; it takes about a minute.

If you have Node.js on your computer, run `node tools/validate.js` before uploading to catch mistakes like a missing comma, a wrong country name, or a hard puzzle on a non-Friday. A typo in `puzzles.json` breaks the game for everyone until it's fixed, so it's worth the check.

### Testing a future puzzle

Run the game on your computer (see the README) and open `http://localhost:8000/?date=2026-11-20`. The `?date=` trick only works on your own computer, never on the live site.

### Getting "Contact us" messages by email

The **Contact us** page (in the ☰ menu) emails each message to you. Cloudflare sends it from `contact@geocluegame.com`. If the player left their email address, just hit **Reply** in your email app to answer them. Messages are not kept anywhere on the site.

**One-time setup (about 10 minutes, works on an iPhone).** Until it's done, the form tells players it isn't switched on yet.

Your geocluegame.com email runs on **Zoho**, so use Cloudflare's **Email Sending**, not **Email Routing**. Email Routing would need you to delete Zoho's MX records, which would stop your Zoho email working. Never delete the `mx.zoho.com` records.

1. Go to <https://dash.cloudflare.com> and sign in. Go to **Compute** → **Email Service** → **Email Sending**.
2. Tap **Onboard Domain** and pick **geocluegame.com**, then **Done**. This only adds records on a `cf-bounce` subdomain, plus a `_dmarc` record. It doesn't touch Zoho or the website.
3. Soften that new `_dmarc` record so it can never block your own Zoho emails: go to your **geocluegame.com** domain → **DNS** → **Records**, tap the TXT record named `_dmarc`, change its content to `v=DMARC1; p=none;` and save.
4. Go to **Compute** → **Email Service** → **Email Routing** → **Destination addresses**. Add the email address where you want messages to arrive (your GeoClue Zoho address). You don't need to turn Email Routing on for this, and if it offers to onboard the domain, skip that.
5. Open that inbox in Zoho. You'll have an email from Cloudflare. Tap **Verify email address**.
6. Back in Cloudflare, tap **Workers & Pages**, then the **geocluegame** Worker, then **Settings**, then **Variables and Secrets**, then **+ Add**.
7. Set **Type** to **Secret**, **Variable name** to `CONTACT_TO` (exactly like that), and **Value** to that same email address. Tap **Deploy**.
8. Test it: open geocluegame.com, tap ☰, then **Contact us**, and send yourself a message. It should arrive within a minute. Check spam the first time and mark it "Not spam".

Want a separate address just for these, like `feedback@geocluegame.com`? Make it in **Zoho** (as an alias or a new mailbox), not in Cloudflare, then use it in steps 4 and 7.

Your address lives only in Cloudflare, so it never appears in this public GitHub repo.

**Spam protection:** each person can send 5 messages an hour, the whole site sends at most 300 a day, and a hidden trap field plus a 3-second minimum quietly drops most bots.

**Turning it off:** in `js/config.js` change `CONTACT: true` to `CONTACT: false`. "Contact us" disappears from the menu and the site stops accepting messages.

### Player accounts (sign-in for Past games)

Past games in the ☰ menu ask players to **Sign in with Google** before they replay an earlier day. Today's GeoClue and Hindsight never need an account. Each player's email, name, whether they want occasional emails, and the days they've played are kept on the site's own Cloudflare storage. Signing in never clears anything already saved on a player's phone, and their played days follow them to other devices.

Until you finish step B below, nothing changes for players: Past games stay open to everyone.

**A. Make a Google sign-in "client" (about 10 minutes, works on an iPhone, free)**

1. Go to <https://console.cloud.google.com> and sign in with the Google account you want to own GeoClue's sign-in. Accept the terms if asked.
2. At the top, tap the project picker (it may say **Select a project**), then **New project**. Name it `GeoClue` and tap **Create**. Make sure `GeoClue` is the selected project afterwards.
3. Open the ☰ menu (top left) and go to **Google Auth Platform** (you can also search for it in the top search bar). Tap **Get started**.
   - **App name:** `GeoClue`. **User support email:** your email. Tap **Next**.
   - **Audience:** choose **External**. Tap **Next**.
   - **Contact information:** your email. Tap **Next**, tick the agreement, tap **Continue**, then **Create**.
4. Tap **Branding** in the left menu and fill in:
   - **Application home page:** `https://geocluegame.com`
   - **Application privacy policy link:** `https://geocluegame.com/privacy.html`
   - **Application terms of service link:** `https://geocluegame.com/terms.html`
   - **Authorized domains:** tap **Add domain** and type `geocluegame.com`
   - Leave the **logo empty**. Adding a logo makes Google review the app first, which can take weeks.
   - Tap **Save**.
5. Tap **Audience** in the left menu. Under **Publishing status** it says **Testing**: tap **Publish app**, then **Confirm**. (In Testing, only people you list by hand can sign in.) GeoClue only asks for a player's name and email, so Google doesn't need to review it.
6. Tap **Clients** in the left menu, then **Create client**.
   - **Application type:** **Web application**. **Name:** `GeoClue website`.
   - Under **Authorized JavaScript origins**, tap **Add URI** and type `https://geocluegame.com`
   - Leave **Authorized redirect URIs** empty. Tap **Create**.
7. Google shows your **Client ID**: a long value ending in `.apps.googleusercontent.com`. Copy it. (You can always find it again under **Clients**. The "client secret" isn't needed; ignore it.)

**B. Turn it on**

1. On GitHub, open `js/config.js`, tap the pencil, and paste your Client ID between the quotes on the `GOOGLE_CLIENT_ID: ""` line, so it looks like `GOOGLE_CLIENT_ID: "1234-abcd.apps.googleusercontent.com",`. Tap **Commit changes**. The site updates in a minute or two.
2. Open geocluegame.com, tap ☰ → **Past games**, tap an earlier day, and sign in to check it works.

**C. Seeing your player list**

The list is never shown on the website. You see it only inside your Cloudflare account:

1. Go to <https://dash.cloudflare.com> and sign in.
2. Open **Workers & Pages** in the left menu, then **Durable Objects** (or search "Durable Objects" in the top search bar).
3. Tap the namespace whose class is **Accounts** (it belongs to the geocluegame Worker).
4. Tap **Data Studio**. When it asks for a Durable Object name, type `accounts` (lowercase).
5. Tap the **players** table. Each row is one player: `email`, `name`, `news` (1 = ticked "Email me about new games", 0 = didn't), `joined`, `last_seen`, `country`, and `history` (the days they've played).

Handy searches in Data Studio's **Query** tab (type one in and tap **Run**):

- How many players: `SELECT COUNT(*) FROM players`
- Emails of people who want emails: `SELECT email, name FROM players WHERE news = 1`
- Newest first: `SELECT email, name, joined FROM players ORDER BY joined DESC`

**Only email people with `news` = 1**, and include an unsubscribe link (US law, CAN-SPAM, requires one in marketing email). Avoid editing or deleting rows in Data Studio unless someone asks to be removed; players can also delete themselves (below). Data Studio reads count toward Cloudflare's usage, but a look now and then is well within the free allowance.

**Players can delete their own account** from ☰ → Past games → **Delete account**. That removes them from the players table straight away.

**Turning it off:** in `js/config.js` change `SIGN_IN_FOR_PAST_GAMES: true` to `false`. Past games open to everyone again and nobody is asked to sign in. Accounts already made stay in your list.

**Privacy policy and terms** are at geocluegame.com/privacy.html and /terms.html, linked from the bottom of every page and from the sign-in box. If you change what the site collects, update them too.

### Rolling back a bad change

In Cloudflare → **Workers & Pages** → **geocluegame** → **Deployments**, find the last good deployment, open its **⋯** menu and choose **Rollback**. The site switches back within a minute. The next change merged on GitHub publishes again as normal.

### Going back to an earlier version

The game as it was on October 14, 2026, before the live map, is saved on GitHub as the branch **classic-2026-10-14**. Nothing ever changes it. From smallest step to biggest:

1. **Turn off just the live map.** On GitHub, open `js/config.js`, tap the pencil, change `LIVE_MAP: true` to `LIVE_MAP: false` and tap **Commit changes**. The site updates in a minute or two. Change it back to `true` to bring the map back.
   The same goes for the **Contact us** page: change `CONTACT: true` to `CONTACT: false`.
   The same goes for **sign-in for Past games**: change `SIGN_IN_FOR_PAST_GAMES: true` to `SIGN_IN_FOR_PAST_GAMES: false`.
   The same goes for **How everyone did today** on the results screen: change `EVERYONE_STATS: true` to `EVERYONE_STATS: false`.
   The same goes for the **November 2026 refresh** (new look and animations on every page): change `NEW_LOOK: true` to `NEW_LOOK: false` to get the previous look back.
2. **Undo one merged change.** Open that pull request on GitHub (for example "Add a live terrain map…") and tap **Revert**. GitHub makes a new pull request that undoes it. Merge that one.
3. **Go all the way back** to the saved version: use **Rolling back a bad change** above for an instant fix, then ask Claude to "put main back to classic-2026-10-14" so the code on GitHub matches.

### Changing the launch date or share address

Edit `js/config.js` on GitHub (`LAUNCH_DATE` or `SITE_URL`) and commit.
