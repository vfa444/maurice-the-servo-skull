import { OPS, OP_ALIASES, OP_DIFFICULTIES } from './data.js';

export function findOp(text) {
  if (!text) return null;
  const t = text.toLowerCase();
  for (const o of OPS) if (t.includes(o.name.toLowerCase())) return o.name;
  for (const [alias, name] of Object.entries(OP_ALIASES)) if (t.includes(alias)) return name;
  return null;
}

export function findDifficulty(text) {
  if (!text) return null;
  const t = text.toLowerCase();
  for (const d of OP_DIFFICULTIES) if (t.includes(d)) return d;
  return null;
}

export function parseGeneseed(text) {
  if (!text) return null;
  if (/lost|fail|\bno\b|❌|✗|✘/i.test(text)) return 0;
  if (/retriev|secur|recover|extract|saved|\byes\b|✅|✔/i.test(text)) return 1;
  return null;
}

// Date a Discord message was posted, read from its ID.
export function snowflakeTime(id) {
  return Number((BigInt(id) >> 22n) + 1420070400000n);
}

export const LINK_RE = /discord(?:app)?\.com\/channels\/(\d+|@me)\/(\d+)\/(\d+)/g;

export function parseLinks(text) {
  const out = [];
  for (const m of text.matchAll(LINK_RE)) {
    out.push({ guild: m[1], channel: m[2], id: m[3], link: `https://discord.com/channels/${m[1]}/${m[2]}/${m[3]}` });
  }
  return out;
}

// Reads a server report (PvE template or Siege transmission).
export function parseReport(content = '') {
  const lines = content.split('\n').map((l) => l.replace(/[*_`>|]/g, '').trim());
  const get = (re) => {
    for (const l of lines) {
      const m = l.match(re);
      if (m) return m[1].trim();
    }
    return null;
  };

  const opLine = get(/^(?:operation|mission(?:\s*designation)?)\s*[:：\-–]\s*(.+)$/i);
  const diffLine = get(/difficulty\s*[:：\-–]\s*(.+)$/i);
  const gsLine = get(/gene\s*-?\s*seed\s*[:：\-–]\s*(.+)$/i);
  const adLine = get(/armou?ry\s*data(?:\s*recovered)?\s*[:：\-–]\s*(.+)$/i);
  const waveLine = get(/waves?(?:\s*completed)?\s*[:：\-–]\s*(\d+)/i);

  const isSiege = /siege/i.test(opLine || '') || /siege/i.test(content) || waveLine !== null;
  const operation = isSiege ? 'Siege' : findOp(opLine) ?? findOp(content);
  const difficulty = findDifficulty(diffLine);
  const armouryMatch = adLine?.match(/\d+/);
  const members = [...new Set([...content.matchAll(/<@!?(\d+)>/g)].map((m) => m[1]))];

  let mode = 'pvp';
  if (isSiege) mode = 'siege';
  else if (operation || difficulty) mode = 'op';

  return {
    mode,
    operation,
    difficulty,
    geneseed: parseGeneseed(gsLine),
    armoury: armouryMatch ? parseInt(armouryMatch[0], 10) : null,
    wave: waveLine ? parseInt(waveLine, 10) : null,
    members,
  };
}
