// End-to-end test: fake Discord requests against the worker, with a local SQLite database.
// Run: npm test
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from '../src/index.js';

// --- D1 look-alike on top of SQLite ---
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
const stmt = (sql, args = []) => ({
  bind: (...a) => stmt(sql, a),
  first: async () => sqlite.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
  run: async () => { const r = sqlite.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
});
const DB = { prepare: (sql) => stmt(sql), batch: async (list) => Promise.all(list.map((s) => s.run())) };

// --- signing like Discord does ---
const keys = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const pub = Buffer.from(await crypto.subtle.exportKey('raw', keys.publicKey)).toString('hex');
const OWNER = '111111111111111111';
const env = { DB, DISCORD_PUBLIC_KEY: pub, OWNER_ID: OWNER, DISCORD_APPLICATION_ID: 'app' };
const pending = [];
const ctx = { waitUntil: (p) => pending.push(p) };
const realFetch = globalThis.fetch;
const followups = [];
let fakeChannel = [];
globalThis.fetch = async (url, init) => {
  const single = String(url).match(/\/channels\/\d+\/messages\/(\d+)$/);
  if (single) {
    const m = fakeChannel.find((x) => x.id === single[1]);
    return m ? new Response(JSON.stringify(m)) : new Response('{}', { status: 404 });
  }
  if (String(url).includes('/channels/')) {
    const u = new URL(url);
    const before = u.searchParams.get('before');
    const after = u.searchParams.get('after');
    let list = [...fakeChannel].sort((a, b) => (BigInt(b.id) > BigInt(a.id) ? 1 : -1));
    if (before) list = list.filter((m) => BigInt(m.id) < BigInt(before));
    if (after) list = list.filter((m) => BigInt(m.id) > BigInt(after)).reverse();
    return new Response(JSON.stringify(list.slice(0, 100)));
  }
  if (init.body instanceof FormData) {
    const payload = JSON.parse(init.body.get('payload_json'));
    const file = await init.body.get('files[0]').text();
    followups.push(`${payload.content}\n[FILE ${payload.attachments[0].filename}]\n${file}`);
  } else followups.push(JSON.parse(init.body).content);
  return new Response('{}');
};

async function send(payload, { user = OWNER, badSig = false } = {}) {
  const body = JSON.stringify({ token: 'tok', guild_id: '999', member: { user: { id: user } }, ...payload });
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = Buffer.from(await crypto.subtle.sign('Ed25519', keys.privateKey, new TextEncoder().encode(ts + body))).toString('hex');
  const res = await worker.fetch(new Request('https://x/', {
    method: 'POST', body,
    headers: { 'x-signature-ed25519': badSig ? '00'.repeat(64) : sig, 'x-signature-timestamp': ts },
  }), env, ctx);
  return res.status === 200 ? res.json() : { status: res.status };
}

let failures = 0;
const check = (label, ok, extra = '') => { console.log(`${ok ? '✔' : '✘'} ${label}${extra ? ` — ${extra}` : ''}`); if (!ok) failures++; };

// 1. Security
check('ping', (await send({ type: 1 })).type === 1);
check('bad signature rejected', (await send({ type: 1 }, { badSig: true })).status === 401);
check('other users refused', (await send({ type: 2, data: { name: 'stats' } }, { user: '222' })).data.content.includes('master'));

// 2. Log a PvE report with the server template
const snow = (ms) => ((BigInt(ms) - 1420070400000n) << 22n).toString();
const t = Date.UTC(2026, 11, 20, 20);
const msgId = snow(t);
const report = `**Operation:** Inferno\n**Difficulty:** Absolute\n**Geneseed:** Retrieved ✅\n**Armory Data:** 2 (collectable + boss)\n**Company:** :sal: 3rd\n**Members:** <@${OWNER}> <@333> <@444>`;
let r = await send({ type: 2, data: { name: 'Log to tracker', type: 3, target_id: msgId, resolved: { messages: { [msgId]: { id: msgId, channel_id: '555', content: report, timestamp: new Date(t).toISOString() } } } } });
const content = r.data.content;
check('report parsed', content.includes('Inferno') && content.includes('absolute') && content.includes('Geneseed: yes') && content.includes('Armoury Data: 2'), content.split('\n')[1]);
check('panel has 5 rows', r.data.components.length === 5);

// 3. Fill in panel
const click = (id, values) => send({ type: 3, data: { custom_id: id, values } });
await click(`c|class|${msgId}`, ['assault']);
await click(`c|team|${msgId}`, ['0']);
await click(`c|mine|${msgId}`, ['0']);
await click(`c|rank|${msgId}`);
r = await click(`c|save|${msgId}`);
check('saved', r.type === 7 && r.data.content.includes('Report saved') && r.data.content.includes('Assault'));

// 4. Siege report (server's transmission format)
const siegeId = snow(t + 1000);
const siege = `++ Incoming Data Transmission ++\nMission Designation: Fortress (Siege)\nOperational Difficulty: Substantial\nArmory Data Recovered: 6\nWaves completed: 25\nParticipating Companies\n<@${OWNER}> <@333>\n++ End Transmission ++`;
r = await send({ type: 2, data: { name: 'Log to tracker', type: 3, target_id: siegeId, resolved: { messages: { [siegeId]: { id: siegeId, channel_id: '555', content: siege, timestamp: new Date(t).toISOString() } } } } });
check('siege parsed', r.data.content.includes('Siege') && r.data.content.includes('substantial') && r.data.content.includes('Wave: **25**'));

// 5. Edit details modal
r = await send({ type: 5, data: { custom_id: `m|${msgId}`, components: [{ components: [{ custom_id: 'difficulty', value: 'hard' }] }, { components: [{ custom_id: 'operation', value: 'atreus' }] }] } });
check('modal edit', r.data.content.includes('Fall of Atreus') && r.data.content.includes('hard'));

// 6. Bulk import 74 op links + 5 pvp
const links = Array.from({ length: 74 }, (_, n) => `${n + 1} https://discord.com/channels/999/555/${snow(t - (n + 1) * 86400000)}`).join('\n');
r = await send({ type: 5, data: { custom_id: 'imp|op', components: [{ components: [{ custom_id: 'links', value: links }] }] } });
check('import ops', r.data.content.includes('**74** new'), r.data.content.split('\n')[0]);
const pvp = Array.from({ length: 5 }, (_, n) => `https://discord.com/channels/999/666/${snow(t - (n + 1) * 3600000)}`).join(' ');
await send({ type: 5, data: { custom_id: 'imp|pvp', components: [{ components: [{ custom_id: 'links', value: pvp }] }] } });

// 7. Progress + apply
r = await send({ type: 2, data: { name: 'progress', options: [{ name: 'accolade', value: 'crux' }] } });
const crux = r.data.content;
check('crux ops count', crux.includes('76/75'), crux.match(/75 operations.*$/m)?.[0]);
check('crux pvp count', crux.includes('5/25'));
check('crux peritus 2/3', crux.includes('2/3'));
console.log('\n' + crux.split('\n').slice(0, 6).join('\n') + '\n');

r = await send({ type: 2, data: { name: 'apply', options: [{ name: 'accolade', value: 'peritus_assault' }] } });
check('apply peritus', r.data.content.includes('Peritus Oppugnatores'));
await Promise.all(pending);
check('long apply split into follow-ups', followups.length >= 1, `${followups.length} follow-up message(s)`);
console.log('\n' + followups[0]?.slice(0, 400));

r = await send({ type: 2, data: { name: 'progress', options: [{ name: 'accolade', value: 'overview' }] } });
console.log('\n' + r.data.content);

// 8. held + autocomplete + solo + stats
r = await send({ type: 4, data: { name: 'held', options: [{ name: 'item', value: 'ordeal', focused: true }] } });
check('autocomplete', r.data.choices[0]?.value === 'ordeals_100');
r = await send({ type: 2, data: { name: 'held', options: [{ name: 'item', value: 'ordeals_100' }, { name: 'held', value: true }] } });
check('held set', r.data.content.includes('Completur Facta'));
r = await send({ type: 2, data: { name: 'solo', options: [{ name: 'target', value: 'Carnifex' }, { name: 'link', value: `https://discord.com/channels/999/777/${snow(t + 5000)}` }] } });
check('solo', r.data.content.includes('Carnifex'));
r = await send({ type: 2, data: { name: 'stats' } });
check('stats', r.data.content.includes('Operations: **75**'), r.data.content.split('\n')[1]);

// 9. Scan a channel (250 messages: 60 reports of yours, 30 of others, chat)
env.DISCORD_TOKEN = 'bot';
const base = Date.UTC(2026, 8, 1);
fakeChannel = Array.from({ length: 250 }, (_, n) => {
  const id = snow(base + n * 3600000);
  const kind = n % 4;
  const content = kind === 0 || kind === 1
    ? `Operation: ${['Inferno', 'Vortex', 'Obelisk'][n % 3]}\nDifficulty: Lethal\nGeneseed: Retrieved\nArmory Data: 1\nMembers: <@${kind === 0 ? OWNER : '999'}> <@333>`
    : kind === 2 ? `Operation: Reliquary\nDifficulty: Absolute\nMembers: <@333> <@444>` : 'gg brothers';
  return { id, content, timestamp: new Date(base + n * 3600000).toISOString(), author: { id: '333' } };
});
followups.length = 0;
const before = (await send({ type: 2, data: { name: 'stats' } })).data.content;
r = await send({ type: 2, guild_id: '999', data: { name: 'scan', options: [{ name: 'channel', value: '555' }], resolved: { channels: { 555: { id: '555', name: 'operations-reports', guild_id: '999' } } } } });
await Promise.all(pending);
check('scan reply', r.data.content.includes('reading'));
check('scan result', followups.some((f) => f.includes('found **63**') && f.includes('Whole channel')), followups.at(-1));
followups.length = 0;
r = await send({ type: 2, guild_id: '999', data: { name: 'scan', options: [{ name: 'channel', value: '555' }], resolved: { channels: { 555: { id: '555', name: 'operations-reports', guild_id: '999' } } } } });
await Promise.all(pending);
check('rescan adds nothing', followups.some((f) => f.includes('**0** new')), followups.at(-1));
r = await send({ type: 2, data: { name: 'stats' } });
console.log(r.data.content);

// 10. links file + apply file + forget
followups.length = 0;
r = await send({ type: 2, data: { name: 'links', options: [{ name: 'type', value: 'pvp' }] } });
await Promise.all(pending);
check('links file', followups[0]?.includes('[FILE maurice-pvp-links.txt]') && followups[0].includes('Plain list'), followups[0]?.split('\n')[0]);
followups.length = 0;
r = await send({ type: 2, data: { name: 'apply', options: [{ name: 'accolade', value: 'crux' }] } });
await Promise.all(pending);
check('crux apply as file', followups.some((f) => f.includes('[FILE application-crux.txt]') && f.includes('Accolade applying for: Crux Terminatus')));
const pvpLink = fakeChannel[0].id;
r = await send({ type: 2, data: { name: 'forget', options: [{ name: 'link', value: `https://discord.com/channels/999/555/${pvpLink}` }] } });
check('forget', r.data.content.includes('Removed'));

// 11. Accolade search + every accolade + panel warning
r = await send({ type: 4, data: { name: 'progress', options: [{ name: 'accolade', value: 'peritus vang', focused: true }] } });
check('accolade search', r.data.choices[0]?.value === 'peritus_vanguard', r.data.choices.map((c) => c.value).join(','));
r = await send({ type: 4, data: { name: 'progress', options: [{ name: 'accolade', value: 'furn', focused: true }] } });
check('search furnace', r.data.choices[0]?.value === 'furnace');
for (const a of ['terminator', 'dragonguard', 'sergeant', 'ultimi', 'myze', 'peritus_comperio', 'dominus_totalum']) {
  r = await send({ type: 2, data: { name: 'progress', options: [{ name: 'accolade', value: a }] } });
  if (!r.data.content.startsWith('##')) check(`progress ${a}`, false, r.data.content);
}
check('all new accolades answer', true);
r = await send({ type: 2, data: { name: 'progress', options: [{ name: 'accolade', value: 'terminator' }] } });
check('terminator waits for crux date', r.data.content.includes('crux_date'));
r = await send({ type: 2, data: { name: 'details', options: [{ name: 'link', value: 'https://discord.com/channels/999/555/1580000000000000000' }] } });
check('panel warns missing fields', r.data.content.includes('Not counting for accolades yet'), r.data.content.split('\n').find((l) => l.includes('⚠')));

// 12. Draconis Medal
r = await send({ type: 2, data: { name: 'progress', options: [{ name: 'accolade', value: 'draconis' }] } });
check('draconis progress', r.data.content.includes('Draconis') && r.data.content.includes('points'), r.data.content.split('\n')[0]);
r = await send({ type: 2, data: { name: 'medal', options: [{ name: 'tier', value: 'aes' }, { name: 'date', value: new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10) }] } });
check('medal recorded', r.data.content.includes('Aes Draconis'));
r = await send({ type: 2, data: { name: 'progress', options: [{ name: 'accolade', value: 'overview' }] } });
check('medal shows while active', r.data.content.includes('⏳ Aes Draconis'));
r = await send({ type: 2, data: { name: 'medal', options: [{ name: 'tier', value: 'aes' }, { name: 'date', value: '2026-01-01' }] } });
r = await send({ type: 2, data: { name: 'progress', options: [{ name: 'accolade', value: 'overview' }] } });
check('expired medal disappears', !r.data.content.includes('⏳ Aes Draconis'));

// 13. Several solos proven by the same link
const vid = `https://discord.com/channels/999/888/${snow(t + 9000)}`;
for (const target of ['Carnifex', 'Neurothrope', 'Terminator Sorcerer', 'Helbrute']) {
  await send({ type: 2, data: { name: 'solo', options: [{ name: 'target', value: target }, { name: 'link', value: vid }] } });
}
r = await send({ type: 2, data: { name: 'progress', options: [{ name: 'accolade', value: 'crux' }] } });
const soloDone = ['Carnifex', 'Neurothrope', 'Terminator Sorcerer', 'Helbrute'].every((n) => r.data.content.includes(`✅ Solo ${n}`));
check('4 solos on one link', soloDone);

// 14. A report used as solo proof stops counting as an operation
r = await send({ type: 2, data: { name: 'stats' } });
const opsBefore = Number(r.data.content.match(/Operations: \*\*(\d+)/)[1]);
const opReport = `https://discord.com/channels/999/555/${snow(t - 86400000)}`; // one of the imported ops
await send({ type: 2, data: { name: 'solo', options: [{ name: 'target', value: 'Hive Tyrant' }, { name: 'link', value: opReport }] } });
r = await send({ type: 2, data: { name: 'stats' } });
const opsAfter = Number(r.data.content.match(/Operations: \*\*(\d+)/)[1]);
check('solo proof no longer counts as an op', opsAfter === opsBefore - 1, `${opsBefore} -> ${opsAfter}`);

// 15. /details reads the report text when Maurice can see it
env.DISCORD_TOKEN = 'bot';
const lid = '1580000000000000777';
fakeChannel.push({ id: lid, author: { id: OWNER }, content: '**Operation:** Ballistic Engine\n**Difficulty:** Absolute\nGene-seed: Retrieved\nArmoury Data: 2' });
await DB.prepare("INSERT INTO reports (id, link, posted_at, mode, members, modifiers, status, created_at) VALUES (?, ?, 0, 'op', '[]', 'none', 'imported', 0)").bind(lid, 'x').run();
await send({ type: 2, data: { name: 'details', options: [{ name: 'link', value: `https://discord.com/channels/999/123/${lid}` }] } });
const filled = await DB.prepare('SELECT operation, difficulty, geneseed, armoury FROM reports WHERE id = ?').bind(lid).first();
check('/details fills operation from the report text', filled.operation === 'Ballistic Engine' && filled.difficulty === 'absolute' && filled.geneseed === 1 && filled.armoury === 2, JSON.stringify(filled));

// 16. /next walks through reports without details, oldest first
const n1 = await send({ type: 2, data: { name: 'next', options: [] } });
const leftA = Number(n1.data.content.match(/(\d+) reports? left/)?.[1]);
const firstId = n1.data.components.at(-1).components.find((c) => c.custom_id.startsWith('c|skip|')).custom_id.split('|')[2];
const n2 = await send({ type: 3, data: { custom_id: `c|skip|${firstId}`, component_type: 2 } });
const leftB = Number(n2.data.content.match(/(\d+) reports? left/)?.[1]);
check('/next opens the oldest report and Skip moves on', leftA > 0 && leftB === leftA - 1 && !n2.data.content.includes(firstId), `${leftA} -> ${leftB}`);
await send({ type: 2, data: { name: 'next', options: [{ name: 'reset_skipped', value: true }] } });
const n3 = await send({ type: 2, data: { name: 'next', options: [] } });
check('reset_skipped brings skipped reports back', Number(n3.data.content.match(/(\d+) reports? left/)?.[1]) === leftA);

globalThis.fetch = realFetch;
console.log(failures ? `\n${failures} test(s) failed` : '\nAll tests passed. ⚙');
process.exit(failures ? 1 : 0);
