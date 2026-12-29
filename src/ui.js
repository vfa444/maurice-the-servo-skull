import { CLASSES, MODIFIER_SETS, MODE_LABEL } from './data.js';

const row = (...components) => ({ type: 1, components });
const select = (custom_id, placeholder, options) => ({ type: 3, custom_id, placeholder, options });
const button = (custom_id, label, style = 2) => ({ type: 2, custom_id, label, style });

const yesNo = (v) => (v === 1 ? 'yes' : v === 0 ? 'no' : '?');
const num = (v) => (v === null || v === undefined ? '?' : v === 5 ? '5+' : String(v));

export function panelText(r) {
  const L = [];
  const saved = r.status === 'saved';
  L.push(`📜 **${saved ? 'Report saved' : 'Logging report'}** — ${MODE_LABEL[r.mode] ?? r.mode}`);
  if (r.mode === 'op') L.push(`Operation: **${r.operation ?? '?'}** · Difficulty: **${r.difficulty ?? '?'}**`);
  if (r.mode === 'siege') L.push(`Siege · Difficulty: **${r.difficulty ?? '?'}** · Wave: **${r.wave ?? '?'}**`);
  if (r.mode === 'solo') L.push(`Solo: **${r.operation}**`);
  if (r.mode === 'op' || r.mode === 'siege') {
    L.push(`Geneseed: ${yesNo(r.geneseed)} · Armoury Data: ${num(r.armoury)} · Rank A: ${yesNo(r.rank_a)}`);
    const klass = CLASSES.find((c) => c.key === r.class)?.label ?? '?';
    const mods = MODIFIER_SETS.find(([k]) => k === r.modifiers)?.[1] ?? '?';
    L.push(`Class: **${klass}** · Team incaps: **${num(r.team_incaps)}** · Your incaps: **${num(r.my_incaps)}** · Modifiers: ${mods}`);
  }
  const members = r.members ? JSON.parse(r.members) : [];
  if (members.length) L.push(`Members: ${members.map((m) => `<@${m}>`).join(' ')}`);
  L.push(`<${r.link}>`);
  const missing = missingFields(r);
  if (missing.length) L.push(`⚠ **Not counting for accolades yet**, missing: ${missing.join(', ')}`);
  if (!saved && (r.mode === 'op' || r.mode === 'siege')) {
    L.push('-# Pick class, incaps and modifiers from the screenshots, then press **Save**. Wrong operation or difficulty? **Edit details**.');
  }
  return L.join('\n');
}

// What a report still needs before Maurice can use it as proof.
export function missingFields(r) {
  if (r.mode !== 'op' && r.mode !== 'siege') return [];
  const miss = [];
  if (r.mode === 'op' && !r.operation) miss.push('operation (Edit details)');
  if (!r.difficulty) miss.push('difficulty (Edit details)');
  if (r.mode === 'siege' && !r.wave) miss.push('wave (Edit details)');
  if (r.mode === 'op' && (r.geneseed === null || r.geneseed === undefined)) miss.push('geneseed (Edit details)');
  if (r.mode === 'op' && (r.armoury === null || r.armoury === undefined)) miss.push('armoury data (Edit details)');
  if (!r.class) miss.push('class');
  if (r.team_incaps === null || r.team_incaps === undefined) miss.push('team incaps');
  if (r.my_incaps === null || r.my_incaps === undefined) miss.push('your incaps');
  if (r.mode === 'op' && (r.rank_a === null || r.rank_a === undefined)) miss.push('Rank A');
  return miss;
}

export function panel(r) {
  const id = r.id;
  const content = panelText(r);
  const allowed = { parse: [] }; // never ping anyone from the panel

  if (r.status === 'saved') {
    return { content, allowed_mentions: allowed, components: [row(button(`c|reopen|${id}`, '✏ Edit again'), button(`c|next|${id}`, '▶ Next report', 1))] };
  }

  const buttons = row(
    button(`c|rank|${id}`, `Rank A: ${yesNo(r.rank_a)}`, r.rank_a === 1 ? 3 : 2),
    button(`c|mode|${id}`, `Type: ${MODE_LABEL[r.mode] ?? r.mode}`),
    button(`c|edit|${id}`, '✏ Edit details'),
    button(`c|save|${id}`, '💾 Save', 3),
    button(`c|skip|${id}`, '⏭ Skip'),
  );

  if (r.mode === 'pvp' || r.mode === 'solo') {
    return { content, allowed_mentions: allowed, components: [buttons] };
  }

  const opt = (value, label, current) => ({ value: String(value), label, default: String(current) === String(value) });
  return {
    content,
    allowed_mentions: allowed,
    components: [
      row(select(`c|class|${id}`, 'Your class', CLASSES.map((c) => opt(c.key, `${c.label} (${c.latin})`, r.class)))),
      row(select(`c|team|${id}`, 'Team incapacitations', [0, 1, 2, 3, 4, 5].map((n) => opt(n, n === 5 ? '5 or more team incaps' : `${n} team incaps`, r.team_incaps)))),
      row(select(`c|mine|${id}`, 'Your incapacitations', [0, 1, 2, 3].map((n) => opt(n, n === 3 ? '3 or more personal incaps' : `${n} personal incaps`, r.my_incaps)))),
      row(select(`c|mods|${id}`, 'Custom modifiers', MODIFIER_SETS.map(([k, label]) => opt(k, label, r.modifiers)))),
      buttons,
    ],
  };
}

export function detailsModal(r) {
  const input = (custom_id, label, value, required = false) => row({
    type: 4, custom_id, label, style: 1, required, value: value === null || value === undefined ? '' : String(value), max_length: 40,
  });
  return {
    custom_id: `m|${r.id}`,
    title: 'Report details',
    components: [
      input('operation', 'Operation (or "Siege")', r.operation),
      input('difficulty', 'Difficulty (absolute, lethal, hard…)', r.difficulty),
      input('geneseed', 'Geneseed retrieved? (yes / no)', r.geneseed === 1 ? 'yes' : r.geneseed === 0 ? 'no' : ''),
      input('armoury', 'Armoury Data recovered (number)', r.armoury),
      input('wave', 'Siege wave reached (number)', r.wave),
    ],
  };
}

export function importModal(type) {
  return {
    custom_id: `imp|${type}`,
    title: 'Import old report links',
    components: [row({
      type: 4, custom_id: 'links', label: 'Paste report links (any format, many at once)', style: 2, required: true, max_length: 4000,
      placeholder: 'https://discord.com/channels/…/…/…',
    })],
  };
}

// Splits long text into Discord-sized messages (max 2000 characters).
export function chunk(lines, { code = false, max = 1900 } = {}) {
  const out = [];
  let cur = '';
  for (const line of lines) {
    if ((cur + line).length + 10 > max && cur) {
      out.push(cur);
      cur = '';
    }
    cur += `${line}\n`;
  }
  if (cur) out.push(cur);
  return code ? out.map((c) => `\`\`\`\n${c}\`\`\``) : out;
}
