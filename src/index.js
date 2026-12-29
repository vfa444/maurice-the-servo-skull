import { verifyKey } from 'discord-interactions';
import { parseReport, parseLinks, snowflakeTime, findOp, findDifficulty, parseGeneseed } from './parse.js';
import { getReport, saveReport, insertIgnoreStmt, loadAll, setFlag, setSetting, getSetting } from './db.js';
import { panel, detailsModal, importModal, chunk } from './ui.js';
import { makeCtx, evaluate, progressLines, overviewLines, applyLines, missingLines } from './accolades.js';
import { HELD_ITEMS, PATCH14, ACCOLADE_CHOICES, MEDALS, MEDAL_DAYS } from './data.js';
import { runScan, fillFromMessage } from './scan.js';

const EPHEMERAL = 64;
const json = (obj) => new Response(JSON.stringify(obj), { headers: { 'Content-Type': 'application/json' } });
const reply = (content, extra = {}) => json({ type: 4, data: { content, flags: EPHEMERAL, allowed_mentions: { parse: [] }, ...extra } });

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'POST') return new Response("Veni'Tsu servo-skull online. ⚙");

    const signature = request.headers.get('x-signature-ed25519');
    const timestamp = request.headers.get('x-signature-timestamp');
    const body = await request.text();
    const valid = signature && timestamp && (await verifyKey(body, signature, timestamp, env.DISCORD_PUBLIC_KEY));
    if (!valid) return new Response('Bad request signature', { status: 401 });

    const i = JSON.parse(body);
    if (i.type === 1) return json({ type: 1 }); // Discord's ping

    const user = i.member?.user ?? i.user;
    if (user?.id !== env.OWNER_ID) {
      if (i.type === 4) return json({ type: 8, data: { choices: [] } });
      return reply('This servo-skull answers only to its master.');
    }

    try {
      if (i.type === 2) return await onCommand(i, env, ctx);
      if (i.type === 3) return await onComponent(i, env);
      if (i.type === 4) return await onAutocomplete(i, env);
      if (i.type === 5) return await onModal(i, env);
    } catch (e) {
      console.error(e);
      return reply(`⚠ Cogitator fault: ${e.message}`);
    }
    return reply('Unknown request.');
  },
};

// Sends long answers as several private messages.
async function respondChunks(chunks, i, env, ctx) {
  const [first, ...rest] = chunks;
  if (rest.length) {
    ctx.waitUntil((async () => {
      await new Promise((r) => setTimeout(r, 800));
      for (const content of rest) {
        await fetch(`https://discord.com/api/v10/webhooks/${env.DISCORD_APPLICATION_ID}/${i.token}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content, flags: EPHEMERAL, allowed_mentions: { parse: [] } }),
        });
      }
    })());
  }
  return reply(first);
}

// Sends a private follow-up with a .txt file attached (no 2000-character limit).
async function sendFile(env, i, filename, text, content) {
  const form = new FormData();
  form.append('payload_json', JSON.stringify({ content, flags: EPHEMERAL, allowed_mentions: { parse: [] }, attachments: [{ id: 0, filename }] }));
  form.append('files[0]', new Blob([text], { type: 'text/plain' }), filename);
  await fetch(`https://discord.com/api/v10/webhooks/${env.DISCORD_APPLICATION_ID}/${i.token}`, { method: 'POST', body: form });
}

const options = (i) => Object.fromEntries((i.data.options ?? []).map((o) => [o.name, o.value]));

async function context(env) {
  const { reports, flags, settings } = await loadAll(env);
  return makeCtx(reports, flags, settings);
}

async function onCommand(i, env, ctx) {
  const name = i.data.name;
  const opt = options(i);

  if (name === 'Log to tracker') {
    const msg = i.data.resolved.messages[i.data.target_id];
    const existing = await getReport(env, msg.id);
    if (existing) return json({ type: 4, data: { ...panel(existing), flags: EPHEMERAL } });
    const p = parseReport(msg.content);
    const guild = i.guild_id ?? '@me';
    const r = {
      id: msg.id,
      link: `https://discord.com/channels/${guild}/${msg.channel_id}/${msg.id}`,
      posted_at: Date.parse(msg.timestamp) || snowflakeTime(msg.id),
      ...p,
      members: JSON.stringify(p.members),
      class: null,
      team_incaps: null,
      my_incaps: null,
      rank_a: null,
      modifiers: 'none',
      status: 'logged',
      created_at: Date.now(),
    };
    await saveReport(env, r);
    return json({ type: 4, data: { ...panel(r), flags: EPHEMERAL } });
  }

  if (name === 'progress') {
    if (!ACCOLADE_CHOICES.some((a) => a.value === opt.accolade)) return reply('Pick the accolade from the list that appears while you type.');
    const c = await context(env);
    const lines = opt.accolade === 'overview' ? overviewLines(c) : progressLines(evaluate(opt.accolade, c));
    return respondChunks(chunk(lines), i, env, ctx);
  }

  if (name === 'apply') {
    if (opt.accolade === 'overview') return reply('Pick one accolade or rank to apply for.');
    if (!ACCOLADE_CHOICES.some((a) => a.value === opt.accolade)) return reply('Pick the accolade from the list that appears while you type.');
    const c = await context(env);
    const a = evaluate(opt.accolade, c);
    const head = [
      a.held ? `✅ You already hold **${a.title}**.` : a.ready ? `🔥 **${a.title}**: every requirement is met.` : `🔄 **${a.title}**: not complete yet.`,
      ...missingLines(a),
    ];
    const app = applyLines(a, c, env.OWNER_ID).join('\n');
    if (app.length <= 1800) {
      head.push('Copy the block below and post it in your rank-aspirations thread:');
      return respondChunks([...chunk(head), `\`\`\`\n${app}\n\`\`\``], i, env, ctx);
    }
    // Too long for one message: everything goes in one file.
    ctx.waitUntil(sendFile(env, i, `application-${opt.accolade}.txt`, `${app}\n`,
      '📎 The full application is in this file: open it, copy everything, paste it in your thread.'));
    return respondChunks(chunk(head), i, env, ctx);
  }

  if (name === 'held') {
    const item = HELD_ITEMS.find(([k]) => k === opt.item);
    if (!item) return reply('Unknown item: pick one from the list.');
    await setFlag(env, item[0], opt.held);
    return reply(`${opt.held ? '✅' : '❌'} **${item[1]}** set to ${opt.held ? 'held' : 'not held'}.`);
  }

  if (name === 'import') {
    return json({ type: 9, data: importModal(opt.type) });
  }

  if (name === 'details') {
    const [l] = parseLinks(opt.link);
    if (!l) return reply("That isn't a Discord message link.");
    let r = await getReport(env, l.id);
    if (!r) {
      r = { id: l.id, link: l.link, posted_at: snowflakeTime(l.id), mode: 'op', modifiers: 'none', members: '[]', status: 'logged', created_at: Date.now() };
      await saveReport(env, r);
    } else if (r.status !== 'saved') {
      r.status = 'logged';
    }
    if (await fillFromMessage(env, r, l)) await saveReport(env, r);
    return json({ type: 4, data: { ...panel(r), flags: EPHEMERAL } });
  }

  if (name === 'solo') {
    const [l] = parseLinks(opt.link);
    if (!l) return reply("That isn't a Discord message link.");
    // One video/report can prove several solos, so each solo gets its own record.
    await saveReport(env, {
      id: `${l.id}:solo:${opt.target}`, link: l.link, posted_at: snowflakeTime(l.id), mode: 'solo', operation: opt.target,
      members: '[]', modifiers: 'none', status: 'saved', created_at: Date.now(),
    });
    return reply(`🗡 Solo **${opt.target}** logged: <${l.link}>\nThis report now counts only as solo proof (not toward the 75 operations, Peritus, Draconis points…).`);
  }

  if (name === 'setup') {
    const done = [];
    if (opt.company) { await setSetting(env, 'company', opt.company); done.push(`Company: ${opt.company}`); }
    if (opt.rank_since) {
      if (Number.isNaN(Date.parse(opt.rank_since))) return reply('Date format: YYYY-MM-DD, e.g. 2026-11-20');
      await setSetting(env, 'rank_since', opt.rank_since);
      done.push(`Current rank since: ${opt.rank_since}`);
    }
    if (opt.crux_date) {
      if (Number.isNaN(Date.parse(opt.crux_date))) return reply('Date format: YYYY-MM-DD, e.g. 2027-02-14');
      await setSetting(env, 'crux_date', opt.crux_date);
      done.push(`Crux Terminatus since: ${opt.crux_date}`);
    }
    return reply(done.length ? `⚙ Saved.\n${done.join('\n')}` : 'Nothing to change.');
  }

  if (name === 'scan') {
    if (!env.DISCORD_TOKEN) return reply('Maurice needs his bot token on Cloudflare first: `npx wrangler secret put DISCORD_TOKEN`.');
    const channel = i.data.resolved?.channels?.[opt.channel];
    const guildId = channel?.guild_id ?? i.guild_id;
    if (!guildId) return reply('Run /scan inside the server, on a server channel.');
    const cname = channel?.name ?? '';
    const type = opt.type ?? (/eternal|pvp/i.test(cname) ? 'pvp' : /reject/i.test(cname) ? 'reject' : 'op');
    ctx.waitUntil((async () => {
      let content;
      try {
        const r = await runScan(env, { channelId: opt.channel, guildId, type });
        content = [
          `🔍 Scan of <#${opt.channel}> (${{ pvp: 'Eternal War', reject: 'Reject reports', op: 'Operations' }[type]}): read **${r.scanned}** messages, found **${r.matched}** of your reports, **${r.added}** new in the records.`,
          r.complete ? '✔ Whole channel read. From now on, `/scan` only picks up new reports.' : '🔄 Not at the start of the channel yet: run the same `/scan` again to keep going back.',
        ].join('\n');
      } catch (e) {
        content = `⚠ Scan failed: ${e.message}`;
      }
      await fetch(`https://discord.com/api/v10/webhooks/${env.DISCORD_APPLICATION_ID}/${i.token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, flags: EPHEMERAL, allowed_mentions: { parse: [] } }),
      });
    })());
    return reply(`🔍 Maurice is reading <#${opt.channel}>… results in a few seconds.`);
  }

  if (name === 'links') {
    const c = await context(env);
    const modes = { op: ['op', 'siege'], pvp: ['pvp'], solo: ['solo'], all: ['op', 'siege', 'pvp', 'solo'] }[opt.type];
    const after = opt.after_patch14 === false ? 0 : PATCH14;
    const list = c.reports.filter((r) => modes.includes(r.mode) && (r.posted_at ?? 0) >= after).sort((a, b) => b.posted_at - a.posted_at);
    if (!list.length) return reply('No reports of that type in the records.');
    const fmt = (r, n) => {
      const what = r.mode === 'pvp' ? 'Eternal War' : r.mode === 'solo' ? `Solo ${r.operation}` : [r.operation, r.difficulty].filter(Boolean).join(' – ') || 'Operation';
      const date = new Date(r.posted_at).toISOString().slice(0, 10);
      return `${n + 1} ${r.link}   (${what}, ${date})`;
    };
    const text = list.map(fmt).join('\n');
    const plain = list.map((r, n) => `${n + 1} ${r.link}`).join('\n');
    ctx.waitUntil(sendFile(env, i, `maurice-${opt.type}-links.txt`, `${text}\n\n--- Plain list to paste ---\n${plain}\n`,
      `📎 **${list.length}** report links${after ? ' (after Patch 14)' : ''}, newest first. Open the file, copy, paste.`));
    return reply('📜 Gathering the links…');
  }

  if (name === 'medal') {
    if (opt.tier === 'none') {
      await setSetting(env, 'medal', JSON.stringify({ tier: null, until: 0 }));
      return reply('🗑 Draconis Medal cleared.');
    }
    const medal = MEDALS.find((m) => m.key === opt.tier);
    const since = opt.date ? Date.parse(opt.date) : Date.now();
    if (Number.isNaN(since)) return reply('Date format: YYYY-MM-DD, e.g. 2027-01-03');
    const until = since + MEDAL_DAYS * 86400000;
    await setSetting(env, 'medal', JSON.stringify({ tier: medal.key, since, until }));
    return reply(`✅ **${medal.name}** recorded. Maurice shows it until **${new Date(until).toISOString().slice(0, 10)}**, then it disappears by itself.`);
  }

  if (name === 'forget') {
    const [l] = parseLinks(opt.link);
    if (!l) return reply("That isn't a Discord message link.");
    const res = await env.DB.prepare("DELETE FROM reports WHERE id = ? OR id LIKE ?").bind(l.id, `${l.id}:solo:%`).run();
    return reply(res.meta?.changes ? `🗑 Removed from the records: <${l.link}>` : 'That link was not in the records.');
  }

  if (name === 'next') {
    if (opt.reset_skipped) await setSetting(env, 'skipped', '[]');
    return json({ type: 4, data: { ...(await nextPanel(env)), flags: EPHEMERAL } });
  }

  if (name === 'stats') {
    const c = await context(env);
    const count = (mode, after = 0) => c.reports.filter((r) => r.mode === mode && (r.posted_at ?? 0) >= after).length;
    const detailed = c.reports.filter((r) => r.status === 'saved').length;
    return reply([
      '## ⚙ Cogitator records',
      `Operations: **${count('op')}** (after Patch 14: ${count('op', PATCH14)})`,
      `Siege: **${count('siege')}** (after Patch 14: ${count('siege', PATCH14)})`,
      `Eternal War: **${count('pvp')}** (after Patch 14: ${count('pvp', PATCH14)})`,
      `Terminus solos: **${count('solo')}** / 8`,
      `Reports with full details: ${detailed} / ${c.reports.length}`,
    ].join('\n'));
  }

  return reply('Unknown command.');
}

const MODES = ['op', 'siege', 'pvp'];

// The oldest operation/siege report that hasn't been saved with its details, skipping the ones set aside.
async function nextToDetail(env) {
  const skipped = new Set(JSON.parse((await getSetting(env, 'skipped')) || '[]'));
  const { results } = await env.DB.prepare(
    "SELECT * FROM reports WHERE mode IN ('op', 'siege') AND status != 'saved' AND id NOT LIKE '%:solo:%' ORDER BY posted_at ASC",
  ).all();
  const todo = results.filter((r) => !skipped.has(String(r.id)));
  return { r: todo[0] ?? null, left: todo.length, skipped: skipped.size };
}

async function nextPanel(env) {
  const { r, left, skipped } = await nextToDetail(env);
  if (!r) {
    return { content: `🏁 **Every operation and siege report has its details.**${skipped ? ` (${skipped} skipped: \`/next reset_skipped:True\` brings them back.)` : ''}`, components: [], allowed_mentions: { parse: [] } };
  }
  if (r.status !== 'logged') { r.status = 'logged'; await saveReport(env, r); }
  const p = panel(r);
  return { ...p, content: `📋 **${left} report${left === 1 ? '' : 's'} left to detail** · open the link, fill in the panel, then Save\n${p.content}` };
}

async function onComponent(i, env) {
  const [, field, id] = i.data.custom_id.split('|');
  if (field === 'next') return json({ type: 7, data: await nextPanel(env) });
  if (field === 'skip') {
    const skipped = new Set(JSON.parse((await getSetting(env, 'skipped')) || '[]'));
    skipped.add(String(id));
    await setSetting(env, 'skipped', JSON.stringify([...skipped]));
    return json({ type: 7, data: await nextPanel(env) });
  }
  const r = await getReport(env, id);
  if (!r) return reply('That report is no longer in the records.');
  const v = i.data.values?.[0];

  if (field === 'edit') return json({ type: 9, data: detailsModal(r) });
  if (field === 'class') r.class = v;
  if (field === 'team') r.team_incaps = Number(v);
  if (field === 'mine') r.my_incaps = Number(v);
  if (field === 'mods') r.modifiers = v;
  if (field === 'rank') r.rank_a = r.rank_a === 1 ? 0 : 1;
  if (field === 'mode') r.mode = MODES[(MODES.indexOf(r.mode) + 1) % MODES.length];
  if (field === 'save') r.status = 'saved';
  if (field === 'reopen') r.status = 'logged';
  if (r.mode === 'siege') r.operation = 'Siege';

  await saveReport(env, r);
  return json({ type: 7, data: panel(r) });
}

async function onModal(i, env) {
  const values = {};
  for (const rowc of i.data.components) for (const c of rowc.components) values[c.custom_id] = (c.value ?? '').trim();

  if (i.data.custom_id.startsWith('imp|')) {
    const type = i.data.custom_id.split('|')[1];
    const links = parseLinks(values.links);
    if (!links.length) return reply('No Discord message links found in that text.');
    const stmts = links.map((l) => insertIgnoreStmt(env, {
      id: l.id, link: l.link, posted_at: snowflakeTime(l.id), mode: type, operation: type === 'siege' ? 'Siege' : null,
      members: '[]', modifiers: 'none', status: 'imported', created_at: Date.now(),
    }));
    const results = await env.DB.batch(stmts);
    const added = results.reduce((n, res) => n + (res.meta?.changes ?? 0), 0);
    return reply(`📥 Import done: **${added}** new reports added, ${links.length - added} were already in the records.\nThey count toward your totals now. For a report you'll use as proof (Irae, Mors, Dominus…), run \`/details\` with its link and fill in the panel.`);
  }

  const id = i.data.custom_id.split('|')[1];
  const r = await getReport(env, id);
  if (!r) return reply('That report is no longer in the records.');
  if (values.operation) {
    if (/siege/i.test(values.operation)) { r.mode = 'siege'; r.operation = 'Siege'; } else r.operation = findOp(values.operation) ?? values.operation;
  }
  if (values.difficulty) r.difficulty = findDifficulty(values.difficulty) ?? values.difficulty.toLowerCase();
  if (values.geneseed) r.geneseed = parseGeneseed(values.geneseed);
  if (values.armoury) r.armoury = parseInt(values.armoury, 10) || 0;
  if (values.wave) r.wave = parseInt(values.wave, 10) || null;
  await saveReport(env, r);
  return json({ type: 7, data: panel(r) });
}

async function onAutocomplete(i, env) {
  const focused = (i.data.options ?? []).find((o) => o.focused);
  const q = String(focused?.value ?? '').toLowerCase();
  if (focused?.name === 'accolade') {
    const words = q.split(/\s+/).filter(Boolean);
    const choices = ACCOLADE_CHOICES
      .filter((a) => words.every((w) => a.name.toLowerCase().includes(w) || a.value.includes(w)))
      .slice(0, 25);
    return json({ type: 8, data: { choices } });
  }
  const { flags } = await loadAll(env);
  const choices = HELD_ITEMS
    .filter(([k, label]) => !q || label.toLowerCase().includes(q) || k.includes(q))
    .slice(0, 25)
    .map(([k, label]) => ({ name: `${flags[k] === 1 ? '✅' : '⬜'} ${label}`.slice(0, 100), value: k }));
  return json({ type: 8, data: { choices } });
}
