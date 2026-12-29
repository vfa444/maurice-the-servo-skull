# Maurice the Servo Skull

A personal accolade and rank tracker for the Salamanders Space Marine 2 Discord, built as a Discord app on a Cloudflare Worker with a D1 database.

## What it does
- **Log to tracker** (message right-click): reads a server report (operation template or Siege transmission) and opens a panel for class, incaps, Rank A and modifiers.
- `/progress`, `/apply`: progress on every accolade and rank (Crux Terminatus, Peritus, Dominus, Irae/Mors/Ultrix, Terminator, Draconis medal points…) and a ready-to-paste application with the right links per requirement.
- `/scan`: reads a report channel's history (needs the bot in the server with View Channels + Read Message History and the Message Content intent).
- `/import`, `/details`, `/next`, `/solo`, `/held`, `/medal`, `/links`, `/forget`, `/stats`, `/setup`.

## Current limits
- Single user: everything belongs to `OWNER_ID`. Multi-user would need an owner column on each table.
- Accolade rules live in `src/accolades.js` and `src/data.js`.

## Files
- `src/index.js`: Discord interaction handler (signature check, commands, buttons, modals)
- `src/parse.js`: report text parser
- `src/scan.js`: channel history scan
- `src/accolades.js`, `src/data.js`: accolade rules
- `src/db.js`, `schema.sql`: D1 storage
- `scripts/register.js`: slash command registration; `scripts/test.js`: local end-to-end tests (`npm test`)

Setup: see `SETUP.md`. Secrets (`DISCORD_TOKEN`, `DISCORD_PUBLIC_KEY`, `DISCORD_APPLICATION_ID`) are set with `wrangler secret put` and never committed.
