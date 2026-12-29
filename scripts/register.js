// Registers the bot's commands with Discord.
// Run: npm run register   (reads DISCORD_APPLICATION_ID and DISCORD_TOKEN from .env)
import { SOLOS, MEDALS } from '../src/data.js';

const { DISCORD_APPLICATION_ID: appId, DISCORD_TOKEN: token } = process.env;
if (!appId || !token) {
  console.error('Missing DISCORD_APPLICATION_ID or DISCORD_TOKEN in .env');
  process.exit(1);
}

// Installed on your account, usable in servers, DMs and group DMs.
const where = { integration_types: [1], contexts: [0, 1, 2] };
const STRING = 3;
const BOOLEAN = 5;

const accolade = { type: STRING, name: 'accolade', description: 'Start typing to search (e.g. crux, furnace, peritus vang)', required: true, autocomplete: true };

const commands = [
  { name: 'Log to tracker', type: 3, ...where },
  { name: 'progress', description: 'Where you stand on an accolade or rank', options: [accolade], ...where },
  { name: 'apply', description: 'Write the application with all proof links', options: [accolade], ...where },
  {
    name: 'held', description: 'Mark something you hold (role, accolade, in-game unlock)', ...where,
    options: [
      { type: STRING, name: 'item', description: 'Start typing to search', required: true, autocomplete: true },
      { type: BOOLEAN, name: 'held', description: 'Held?', required: true },
    ],
  },
  {
    name: 'import', description: 'Paste old report links (bulk)', ...where,
    options: [{
      type: STRING, name: 'type', description: 'Which reports', required: true,
      choices: [
        { name: 'Operations reports', value: 'op' },
        { name: 'Siege reports', value: 'siege' },
        { name: 'Eternal War (PvP) reports', value: 'pvp' },
      ],
    }],
  },
  {
    name: 'details', description: 'Open the detail panel of a report from its link', ...where,
    options: [{ type: STRING, name: 'link', description: 'Message link of the report', required: true }],
  },
  {
    name: 'solo', description: 'Log a Terminus solo for Crux Terminatus', ...where,
    options: [
      { type: STRING, name: 'target', description: 'Which enemy', required: true, choices: SOLOS.map((s) => ({ name: s.name, value: s.name })) },
      { type: STRING, name: 'link', description: 'Link to the report or video post', required: true },
    ],
  },
  {
    name: 'setup', description: 'Your company mention and rank date', ...where,
    options: [
      { type: STRING, name: 'company', description: 'Company role, e.g. @3rd Company Command' },
      { type: STRING, name: 'rank_since', description: 'Date you got your current rank (YYYY-MM-DD)' },
      { type: STRING, name: 'crux_date', description: 'Date you got Crux Terminatus (YYYY-MM-DD), for the Terminator role' },
    ],
  },
  { name: 'stats', description: 'How many reports are in the records', ...where },
  {
    name: 'next', description: 'Open the next report that still needs its details', ...where,
    options: [{ type: 5, name: 'reset_skipped', description: 'Bring back the reports you skipped', required: false }],
  },
  {
    name: 'links', description: 'All your report links in one file', ...where,
    options: [
      {
        type: STRING, name: 'type', description: 'Which reports', required: true,
        choices: [
          { name: 'Operations + Siege', value: 'op' },
          { name: 'Eternal War (PvP)', value: 'pvp' },
          { name: 'Terminus solos', value: 'solo' },
          { name: 'Everything', value: 'all' },
        ],
      },
      { type: BOOLEAN, name: 'after_patch14', description: 'Only reports after 28 Jul 2026 (default: yes)' },
    ],
  },
  {
    name: 'medal', description: 'Record the Draconis Medal you were awarded (it expires by itself after 30 days)', ...where,
    options: [
      {
        type: STRING, name: 'tier', description: 'Which medal', required: true,
        choices: [...MEDALS.map((m) => ({ name: `${m.name} (${m.min}+ points)`, value: m.key })), { name: 'None / clear', value: 'none' }],
      },
      { type: STRING, name: 'date', description: 'Date it was awarded (YYYY-MM-DD), default today' },
    ],
  },
  {
    name: 'forget', description: 'Remove a report from the records', ...where,
    options: [{ type: STRING, name: 'link', description: 'Message link of the report', required: true }],
  },
  {
    name: 'scan', description: 'Read a report channel and register all your reports in it', ...where,
    options: [
      { type: 7, name: 'channel', description: '#operations-reports, #eternal-war-reports or #reject-reports', required: true, channel_types: [0, 5] },
      {
        type: STRING, name: 'type', description: 'Leave empty to guess from the channel name',
        choices: [{ name: 'Operations / Siege', value: 'op' }, { name: 'Eternal War (PvP)', value: 'pvp' }, { name: 'Reject reports (solos)', value: 'reject' }],
      },
    ],
  },
];

const res = await fetch(`https://discord.com/api/v10/applications/${appId}/commands`, {
  method: 'PUT',
  headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(commands),
});

if (res.ok) {
  console.log(`✔ ${commands.length} commands registered. Praise the Omnissiah.`);
} else {
  console.error(`✘ Discord said ${res.status}:`, await res.text());
  process.exit(1);
}
