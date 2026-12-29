// /scan: Maurice reads a report channel himself (needs to be in the server with
// "View Channel" + "Read Message History", and Message Content Intent turned on).
import { parseReport } from './parse.js';
import { mergeScanned, countReports, getSetting, setSetting } from './db.js';

const API = 'https://discord.com/api/v10';
const MAX_PAGES = 30; // 100 messages per page; keeps inside the free plan's limits
const TIME_BUDGET = 20000; // ms

const big = (s) => BigInt(s);
const maxId = (ids) => ids.reduce((a, b) => (big(b) > big(a) ? b : a));
const minId = (ids) => ids.reduce((a, b) => (big(b) < big(a) ? b : a));

async function fetchPage(env, channelId, params) {
  const url = `${API}/channels/${channelId}/messages?limit=100&${params}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { Authorization: `Bot ${env.DISCORD_TOKEN}` } });
    if (res.status === 429) {
      const body = await res.json().catch(() => ({}));
      await new Promise((r) => setTimeout(r, Math.ceil((body.retry_after ?? 1) * 1000)));
      continue;
    }
    if (res.status === 403) throw new Error("Maurice can't read that channel. He must be in the server, with View Channel + Read Message History there.");
    if (res.status === 401) throw new Error('The bot token on Cloudflare is wrong or missing (DISCORD_TOKEN secret).');
    if (!res.ok) throw new Error(`Discord answered ${res.status}`);
    return res.json();
  }
  throw new Error('Discord kept rate-limiting; try again in a minute.');
}

// Turns one Discord message into a report record, or null if it isn't one of yours.
export function toReport(msg, { ownerId, guildId, channelId, type }) {
  const content = msg.content ?? '';
  const mine = msg.author?.id === ownerId || content.includes(`<@${ownerId}>`) || content.includes(`<@!${ownerId}>`);
  if (!mine) return null;
  const p = parseReport(content);
  let mode;
  if (type === 'pvp') mode = 'pvp';
  else if (p.mode === 'op' || p.mode === 'siege') mode = p.mode;
  else return null; // chat in a PvE channel, not a report
  return {
    id: msg.id,
    link: `https://discord.com/channels/${guildId}/${channelId}/${msg.id}`,
    posted_at: Date.parse(msg.timestamp),
    mode,
    operation: mode === 'pvp' ? null : p.operation,
    difficulty: mode === 'pvp' ? null : p.difficulty,
    geneseed: p.geneseed,
    armoury: p.armoury,
    wave: p.wave,
    members: JSON.stringify(p.members),
    modifiers: 'none',
    note: type === 'reject' ? 'reject-reports' : null,
    status: 'imported',
    created_at: Date.now(),
  };
}

// Goes back through history in chunks; once the start is reached, later scans only fetch new messages.
export async function runScan(env, { channelId, guildId, type }) {
  const key = `scan_${channelId}`;
  const state = JSON.parse((await getSetting(env, key)) ?? '{}');
  const before = await countReports(env);
  const started = Date.now();
  let scanned = 0;
  let matched = 0;
  let pages = 0;

  while (pages < MAX_PAGES && Date.now() - started < TIME_BUDGET) {
    const params = state.complete
      ? `after=${state.newest ?? '0'}`
      : state.oldest ? `before=${state.oldest}` : '';
    const msgs = await fetchPage(env, channelId, params);
    pages++;
    if (!msgs.length) {
      if (state.complete) break;
      state.complete = true;
      continue;
    }
    const ids = msgs.map((m) => m.id);
    state.newest = state.newest ? maxId([state.newest, ...ids]) : maxId(ids);
    if (!state.complete) state.oldest = state.oldest ? minId([state.oldest, ...ids]) : minId(ids);
    scanned += msgs.length;
    const rows = msgs.map((m) => toReport(m, { ownerId: env.OWNER_ID, guildId, channelId, type })).filter(Boolean);
    matched += rows.length;
    await mergeScanned(env, rows);
    if (msgs.length < 100) {
      state.complete = true; // reached the start of the channel, or no more new messages
      break;
    }
  }

  await setSetting(env, key, JSON.stringify(state));
  const added = (await countReports(env)) - before;
  return { scanned, matched, added, complete: !!state.complete };
}

// Reads one message (works once Maurice is in that server) and fills the empty fields of a report.
export async function fillFromMessage(env, r, l) {
  if (l.guild === '@me' || !env.DISCORD_TOKEN) return false;
  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${l.channel}/messages/${l.id}`, { headers: { Authorization: `Bot ${env.DISCORD_TOKEN}` } });
    if (!res.ok) return false;
    const msg = await res.json();
    const p = parseReport(msg.content || '');
    let changed = false;
    for (const k of ['operation', 'difficulty', 'geneseed', 'armoury', 'wave']) {
      if ((r[k] === null || r[k] === undefined) && p[k] !== null && p[k] !== undefined) { r[k] = p[k]; changed = true; }
    }
    if (changed && (p.operation || p.mode === 'siege') && r.mode !== 'pvp') r.mode = p.mode;
    const members = JSON.parse(r.members || '[]');
    if (!members.length && p.members.length) { r.members = JSON.stringify(p.members); changed = true; }
    return changed;
  } catch { return false; }
}
