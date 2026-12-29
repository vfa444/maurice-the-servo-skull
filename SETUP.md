# Veni'Tsu accolade tracker: setup guide

About 30 minutes, once. Everything is free. You only type commands that are written here.

You'll need **three windows** open: this guide, your browser, and a terminal.

---

## Step 1: Install Node.js

1. Go to **https://nodejs.org** and click **Download**.
2. On the download page, pick the **Windows Installer (.msi)** for **x64**.
   Your Surface runs x64 programs fine, and this version works best with the Cloudflare tool.
3. Run the installer. Click **Next** on every screen, keep all defaults, then **Install** and **Finish**.

## Step 2: Put the bot folder somewhere

1. Unzip `venitsu-tracker.zip`, for example into `Desktop\WH40K\Discord bot\`.
2. Open the `venitsu-tracker` folder. You should see `src`, `scripts`, `package.json`, `wrangler.toml`…
3. **Open a terminal in that folder:** click the **address bar** at the top of File Explorer (where the folder path is shown), type `cmd`, press **Enter**. A black window opens, already in the right folder.
4. In the terminal, type this and press Enter:
   ```
   npm install
   ```
   Wait until it finishes (a minute or two). Warnings in yellow are normal.

## Step 3: Create the Discord app

1. Go to **https://discord.com/developers/applications** and log in with your main Discord account.
2. Top right: **New Application**. Name: `Veni'Tsu Tracker` (or anything). Tick the box, **Create**.
3. You're on **General Information**. Keep this tab open, you'll copy two things from it:
   - **APPLICATION ID** (a long number)
   - **PUBLIC KEY** (a long code)
4. Left menu → **Installation**:
   - Under **Installation Contexts**, tick **User Install** and **untick Guild Install**.
   - **Install Link**: leave it on **Discord Provided Link**.
   - Click **Save Changes** at the bottom.
5. Left menu → **Bot** → **Reset Token** → **Yes, do it!** → **Copy**.
   Paste it somewhere safe for 10 minutes (Notepad). **Never post this token anywhere**: it's the bot's password.

## Step 4: Get your own Discord user ID

1. In Discord: **User Settings** (gear, bottom left) → **Advanced** → turn on **Developer Mode**.
2. Close settings, right-click your own name (bottom left) → **Copy User ID**.

## Step 5: Create the free Cloudflare account and database

1. In the terminal:
   ```
   npx wrangler login
   ```
   Your browser opens. Create a free Cloudflare account (or log in), then click **Allow**. Go back to the terminal.
2. Create the database:
   ```
   npx wrangler d1 create venitsu-tracker
   ```
   It prints a block with `database_id = "…"`. Copy that ID (only the part between the quotes).
3. Open `wrangler.toml` in the folder with **Notepad** (right-click → Open with → Notepad):
   - Replace `PASTE_YOUR_DISCORD_USER_ID` with your user ID from Step 4.
   - Replace `PASTE_DATABASE_ID` with the database ID.
   - Keep the quotes. Save (Ctrl+S) and close.
4. Create the tables (and your already-held accolades):
   ```
   npm run db:setup
   ```
   If it asks "Ok to proceed?", type `y` and Enter.

## Step 6: Give the bot its keys

Run these two lines one at a time. Each one asks you to paste a value. Paste it (right-click in the terminal pastes) and press Enter.
```
npx wrangler secret put DISCORD_PUBLIC_KEY
```
→ paste the **PUBLIC KEY** from Step 3.
```
npx wrangler secret put DISCORD_APPLICATION_ID
```
→ paste the **APPLICATION ID** from Step 3.

(If it asks to create the Worker first, answer `y`.)

## Step 7: Put the bot online

```
npm run deploy
```
At the end it prints a web address like `https://venitsu-tracker.YOURNAME.workers.dev`. Copy it.

Back on the Discord developer page → **General Information** → **Interactions Endpoint URL**: paste that address → **Save Changes**.
If Discord saves it without an error, the bot is online and answering. ✔

## Step 8: Add the commands

1. In the `venitsu-tracker` folder, create a new text file named exactly `.env` (with the dot, no `.txt`):
   right-click → New → Text Document, name it `.env`. If Windows asks about changing the extension, click **Yes**.
2. Open it with Notepad and write these two lines (your own values, no spaces, no quotes):
   ```
   DISCORD_APPLICATION_ID=123456789012345678
   DISCORD_TOKEN=the-bot-token-from-step-3
   ```
   Save and close.
3. In the terminal:
   ```
   npm run register
   ```
   It should say `✔ 9 commands registered`.

## Step 9: Add it to your account

Discord developer page → **Installation** → copy the **Install Link** → open it in your browser → **Add to my apps** → **Authorize**.

Done. Your servo-skull is in service. ⚙

---

# How to use it

**First, once:**
- `/setup company:` then type `@3rd Company Command` and pick the role from the list. Optionally `rank_since: 2026-11-20` (the date you became Vet BB).
- `/import type: Operations reports`. A box opens. Paste the links from your Servo Skull DM list (up to ~45 per paste, so do it twice for 74). Do the same with **Eternal War (PvP) reports** for the 5 PvP.

**After every game:**
1. Post your report as usual in #operations-reports.
2. Right-click your report → **Apps** → **Log to tracker**.
3. The bot reads operation, difficulty, geneseed, armoury data and members by itself. In the panel (only you can see it), pick **class**, **team incaps**, **your incaps**, **modifiers**, set **Rank A**, then **💾 Save**.
   Wrong operation or difficulty? **✏ Edit details**.

**Commands:**
| Command | What it does |
|---|---|
| `/progress` | Where you stand: pick *Overview* or one accolade (Crux Terminatus, Peritus Speculatores…) |
| `/apply` | Writes the application in the server's template with every proof link. Copy the grey block and post it |
| `/held` | Tick something only you can confirm: a role you got, Completur Facta, Promethean, contest won… Start typing to search |
| `/solo` | Log a Terminus solo for Crux (Carnifex, Hive Tyrant…) with its link |
| `/details` | Open the panel of an imported report to add its details (for reports you'll use as proof) |
| `/stats` | How many reports are stored |

**What's already ticked** (from your profile): Vet BB / Company Veteran, 30 days, 15 Absolute ops, Irae Draconis, Mors Draconis, Immortalis Vigili, Promethean Totalum, Reliquii Totalum, Peritus Oppugnatores and Principii (and their Irae/Mors runs).
When you get a new role on the server, tell the bot with `/held`.

**Rules the bot uses:** they're in `src/data.js` and `src/accolades.js`. If the server changes an accolade, those are the files to change (or ask your servo-skull to).

**If something breaks:** in the terminal, `npx wrangler tail` shows live errors while you use the bot.

**Updating the bot later:** replace the files, then `npm run deploy` (and `npm run register` if commands changed).

---

# Part 2: Maurice reads the server himself (/scan)

Lets Maurice register **all** your reports from #operations-reports and #eternal-war-reports in one go,
including the ones a squadmate posted with you in the Members list. A server admin has to add him once.

**On your side (5 minutes):**
1. Discord developer page → **Bot** → turn on **Message Content Intent** → **Save Changes**.
2. **Installation** → tick **Guild Install** as well (keep User Install).
   Under **Default Install Settings → Guild Install**: Scopes `applications.commands` and `bot`;
   Permissions **View Channels** and **Read Message History** only. **Save Changes**.
3. In the terminal:
   ```
   npx wrangler secret put DISCORD_TOKEN
   ```
   → paste the bot token. Then:
   ```
   npm run deploy
   npm run register
   ```
4. Copy the **Install Link** and send it to the admin, with the message from your servo-skull.

**The admin's side:** opens the link → **Add to server** → picks the server → Authorize.
If the report channels are private, he also gives Maurice's role **View Channel** + **Read Message History** on #operations-reports, #eternal-war-reports and #reject-reports.
Maurice can't post, ping, delete or moderate: he only reads.

**Then:**
- `/scan channel: #operations-reports` → reads the history (about 3,000 messages per run; if it says "not at the start yet", run it again).
- `/scan channel: #eternal-war-reports`
- `/scan channel: #reject-reports` (true solo operations; they count toward the 75 operations unless you use one as boss-solo proof with /solo)
- After that, `/scan` only picks up new reports, so run it after a gaming session instead of right-clicking each report.

# Other commands

| Command | What it does |
|---|---|
| `/links` | All your report links in **one file**, numbered and dated (Operations, PvP, solos or everything) |
| `/forget` | Remove a wrong report from the records |

`/apply` also sends the application as a file when it's too long for one message (e.g. Crux with 75 links).

# Update: every accolade (Dec 2026)

- `/progress` and `/apply` now cover **every accolade and role** (40). The `accolade` box is search-as-you-type: `crux`, `furnace`, `peritus vang`, `terminator`…
- New modifier choices in the report panel: Zul'ra, Furnace-Born, Burning of Myze, Flameborne I/II and the **Terminator set**. Pick the one you played with, and Maurice counts the run for that accolade.
- The panel now says **"⚠ Not counting for accolades yet, missing: …"** when a report lacks a detail.
- Terminator role: its 75 + 25 extra reports count from the day you get Crux. Set it with `/setup crux_date: YYYY-MM-DD`.
- Team requirements Maurice can't see (Dragonguard teams, Dominus Minister, Comperio trials, EW ordeals…) are ticked with `/held`.

After updating the files: `npm run db:setup` (adds the new already-held items; nothing is erased), `npm run deploy`, `npm run register`, then Ctrl+R in Discord.

# Draconis Medals (monthly)

- `/progress accolade: Draconis Medal` → your points this month (Operation 1, Eternal War 1, Siege 1 per 5 waves up to 5, Daily/Custom Absolute 2, Weekly Substantial 3, Weekly Absolute 5; Substantial and higher only), the medal reached and how many points to the next one.
- From the 1st to the 4th, it shows the **previous** month: that's the submission window. `/apply accolade: Draconis Medal` writes the application with every scoring report and its points.
- In the report panel, pick **Daily stratagem** or **Weekly stratagem** under modifiers for stratagem runs (any other custom lobby counts as Custom).
- When you're awarded a medal: `/medal tier: Aes Draconis` (add `date:` if it wasn't today). Maurice shows it for 30 days, then it disappears by itself.
