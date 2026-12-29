import { OPS, CLASSES, SIEGE_RANK, SOLOS, PATCH14, TERMINATOR_POSTED, ACCOLADE_CHOICES, MEDALS } from './data.js';

const DAY = 86400000;
const DOMINUS_POSTED = Date.UTC(2026, 6, 28); // Dominus runs count only after the accolade was posted
const byNewest = (a, b) => (b.posted_at ?? 0) - (a.posted_at ?? 0);
const cls = (key) => CLASSES.find((c) => c.key === key);

// One clean Absolute run per operation (Irae / Ultrix rules).
// personal = also accept the personal version (Numquam Amicus: 0 personal incaps), as Peritus allows.
const clean = (r, personal) => r.team_incaps === 0 || (personal && r.my_incaps === 0);

function iraeRuns(ctx, { klass = null, mods = null, personal = false } = {}) {
  const m = new Map();
  for (const r of [...ctx.reports].sort(byNewest)) {
    if (r.mode !== 'op' || r.difficulty !== 'absolute') continue;
    if (!clean(r, personal) || r.geneseed !== 1 || (r.armoury ?? 0) < 1 || r.rank_a !== 1) continue;
    if (klass && r.class !== klass) continue;
    if (mods && r.modifiers !== mods) continue;
    if (!m.has(r.operation)) m.set(r.operation, r);
  }
  return m;
}

// personal = also accept Obsidio/Immortalis Solituus (0 personal incaps).
function siegeRuns(ctx, minRank, klass = null, personal = false) {
  return ctx.reports
    .filter((r) => r.mode === 'siege' && (SIEGE_RANK[r.difficulty] ?? 0) >= minRank && (r.wave ?? 0) >= 25 && clean(r, personal))
    .filter((r) => !klass || r.class === klass)
    .sort(byNewest);
}

function dominusRuns(ctx, klass) {
  const excluded = ['Vox Liberatis', 'Disruption', 'Purgation'];
  const seen = new Set();
  const out = { tyranid: [], chaos: [] };
  for (const r of [...ctx.reports].sort(byNewest)) {
    if (r.mode !== 'op' || r.difficulty !== 'hard' || r.modifiers !== 'dominus' || r.class !== klass) continue;
    if (r.team_incaps !== 0 || (r.armoury ?? 0) < 1 || r.rank_a !== 1) continue;
    if (r.geneseed !== 1) continue; // Geneseed is now required on Obelisk too
    if ((r.posted_at ?? 0) < DOMINUS_POSTED) continue;
    if (excluded.includes(r.operation) || seen.has(r.operation)) continue;
    const faction = OPS.find((o) => o.name === r.operation)?.faction;
    if (faction === 'tyranid' || faction === 'chaos') {
      out[faction].push(r);
      seen.add(r.operation);
    }
  }
  return out;
}

const missingOps = (m) => OPS.map((o) => o.name).filter((n) => !m.has(n));

function req(label, done, { progress = null, links = [], held = false } = {}) {
  return { label, done: !!done, progress, links, held };
}

function opsReq(ctx, label, m, heldFlag) {
  const missing = missingOps(m);
  const extra = missing.length && missing.length <= 6 ? ` — missing: ${missing.join(', ')}` : '';
  return req(label, ctx.f(heldFlag) || m.size === 13, {
    progress: `${m.size}/13${extra}`,
    links: [...m.values()].map((r) => r.link),
    held: ctx.f(heldFlag),
  });
}

function countHeld(ctx, prefix) {
  return CLASSES.filter((c) => ctx.f(`${prefix}_${c.key}`)).length;
}

const BUILDERS = {
  irae: (ctx) => ({
    title: 'Irae Draconis',
    held: ctx.f('irae'),
    reqs: [opsReq(ctx, 'All 13 ops on Absolute: 0 team incaps, Geneseed, 1+ Armoury Data, Rank A', iraeRuns(ctx), 'irae')],
  }),
  ultrix: (ctx) => ({
    title: 'Ultrix Draconis',
    held: ctx.f('ultrix'),
    reqs: [opsReq(ctx, 'All 13 ops on Absolute with the Ultrix modifiers, 0 team incaps', iraeRuns(ctx, { mods: 'ultrix' }), 'ultrix')],
  }),
  mors: (ctx) => {
    const runs = siegeRuns(ctx, SIEGE_RANK.substantial);
    return {
      title: 'Mors Draconis',
      held: ctx.f('mors'),
      reqs: [req('Normal (Substantial) Siege, wave 25, 0 incaps', ctx.f('mors') || runs.length, { links: runs.slice(0, 1).map((r) => r.link), held: ctx.f('mors') })],
    };
  },
  immortalis: (ctx) => {
    const runs = siegeRuns(ctx, SIEGE_RANK.hard);
    return {
      title: 'Immortalis Vigili',
      held: ctx.f('immortalis_vigili'),
      reqs: [req('Hard (Absolute) Siege, wave 25, 0 incaps', ctx.f('immortalis_vigili') || runs.length, { links: runs.slice(0, 1).map((r) => r.link), held: ctx.f('immortalis_vigili') })],
    };
  },

  crux: (ctx) => {
    const afterPatch = (mode) => ctx.reports.filter((r) => mode.includes(r.mode) && (r.posted_at ?? 0) >= PATCH14).sort(byNewest);
    const ops = afterPatch(['op', 'siege']);
    const pvp = afterPatch(['pvp']);
    const dom = countHeld(ctx, 'dominus');
    const per = countHeld(ctx, 'peritus');
    const pro = ctx.f('promethean_totalum') ? 7 : countHeld(ctx, 'promethean');
    const irae = BUILDERS.irae(ctx).reqs[0].done || BUILDERS.ultrix(ctx).reqs[0].done;
    const imm = ctx.f('immortalis_solituus') || BUILDERS.immortalis(ctx).reqs[0].done;
    return {
      title: 'Crux Terminatus',
      held: ctx.f('crux'),
      reqs: [
        req('Rank: Company Veteran or higher', ctx.f('rank_vet'), { held: ctx.f('rank_vet') }),
        req('Irae Draconis or Ultrix Draconis', irae, { held: ctx.f('irae') || ctx.f('ultrix') }),
        req('Immortalis Solituus or Immortalis Vigili', imm, { held: ctx.f('immortalis_vigili') || ctx.f('immortalis_solituus') }),
        req('Dominus Totalum, or 2 class Dominus', ctx.f('dominus_totalum') || dom >= 2, { progress: `${dom}/2` }),
        req('Peritus Totalum, or 3 class Peritus', ctx.f('peritus_totalum') || per >= 3, { progress: `${per}/3` }),
        req('Promethean Totalum, or 4 class Promethean', pro >= 4, { progress: `${pro}/4`, held: ctx.f('promethean_totalum') }),
        req('100% Extermination Ordeals', ctx.f('ordeals_100'), { held: ctx.f('ordeals_100') }),
        req('75 operations (after 28 Jul 2026; true solos count, boss-solo proofs don\'t)', ops.length >= 75, { progress: `${ops.length}/75`, links: ops.map((r) => r.link) }),
        req('25 reports in #eternal-war-reports (after 28 Jul 2026)', pvp.length >= 25, { progress: `${pvp.length}/25`, links: pvp.map((r) => r.link) }),
        ...SOLOS.map((s) => {
          const r = ctx.reports.find((x) => x.mode === 'solo' && x.operation === s.name);
          return req(`Solo ${s.name} — ${s.how}`, !!r, { links: r ? [r.link] : [] });
        }),
      ],
    };
  },

  ancient: (ctx) => {
    const since = ctx.settings.rank_since ? Date.parse(ctx.settings.rank_since) : 0;
    const abs = ctx.reports.filter((r) => r.mode === 'op' && r.difficulty === 'absolute' && r.rank_a === 1 && (r.posted_at ?? 0) >= since).sort(byNewest);
    const days = since ? Math.floor((ctx.now - since) / DAY) : null;
    const per = countHeld(ctx, 'peritus');
    const pro = ctx.f('promethean_totalum') ? 7 : countHeld(ctx, 'promethean');
    return {
      title: 'Company Ancient',
      held: ctx.f('ancient'),
      reqs: [
        req('Rank: Vt BB, Sgt, Vt Sgt or LT', ctx.f('rank_vtbb'), { held: ctx.f('rank_vtbb') }),
        req('15+ Absolute ops at current rank, Rank A', ctx.f('ancient_ops') || abs.length >= 15, { progress: `${abs.length}/15`, links: abs.map((r) => r.link) }),
        req('Held current rank 30+ days', ctx.f('days30') || (days !== null && days >= 30), { progress: days !== null ? `${days} days` : null }),
        req('3 of the Peritus accolades', per >= 3, { progress: `${per}/3` }),
        req('3 of the Promethean accolades', pro >= 3, { progress: `${pro}/3`, held: ctx.f('promethean_totalum') }),
        req('Won the contest (Stage 1 Ballistic Engine run, Stage 2 ranged PvP)', ctx.f('ancient_contest')),
      ],
    };
  },
};

for (const c of CLASSES) {
  BUILDERS[`peritus_${c.key}`] = (ctx) => {
    const m = iraeRuns(ctx, { klass: c.key, personal: true });
    const mors = siegeRuns(ctx, SIEGE_RANK.substantial, c.key, true);
    const pro = ctx.f(`promethean_${c.key}`) || ctx.f('promethean_totalum');
    return {
      title: `Peritus ${c.latin}`,
      held: ctx.f(`peritus_${c.key}`),
      reqs: [
        req(`Promethean ${c.latin} (${c.label} level 25, prestige 4)`, pro, { held: pro }),
        opsReq(ctx, `Irae Draconis or Numquam Amicus using the ${c.label} class`, m, `irae_${c.key}`),
        req(`Mors Draconis or Obsidio Solituus as the ${c.label} class`, ctx.f(`mors_${c.key}`) || mors.length, { links: mors.slice(0, 1).map((r) => r.link), held: ctx.f(`mors_${c.key}`) }),
      ],
    };
  };

  BUILDERS[`dominus_${c.key}`] = (ctx) => {
    const runs = dominusRuns(ctx, c.key);
    const rel = ctx.f(`reliquii_${c.key}`) || ctx.f('reliquii_totalum');
    return {
      title: `Dominus ${c.latin}`,
      held: ctx.f(`dominus_${c.key}`),
      note: `Special rule: ${c.dominusRule}`,
      reqs: [
        req('Rank: Battle Brother or higher', ctx.f('rank_bb'), { held: ctx.f('rank_bb') }),
        req(`Peritus ${c.latin}`, ctx.f(`peritus_${c.key}`), { held: ctx.f(`peritus_${c.key}`) }),
        req(`Reliquii ${c.latin} (all ${c.label} weapons Relic)`, rel, { held: rel }),
        req(`2 full Tyranid ops as ${c.label} (Custom Hard, Dominus mods, 0 team incaps, Geneseed, Armoury Data, Rank A, after 28 Jul 2026)`, runs.tyranid.length >= 2, {
          progress: `${Math.min(runs.tyranid.length, 2)}/2`,
          links: runs.tyranid.slice(0, 2).map((r) => r.link),
        }),
        req(`2 full Chaos ops as ${c.label} (same rules; Vox, Disruption, Purgation don't count)`, runs.chaos.length >= 2, {
          progress: `${Math.min(runs.chaos.length, 2)}/2`,
          links: runs.chaos.slice(0, 2).map((r) => r.link),
        }),
      ],
    };
  };
}


// ---------- Everything else ----------
const flagReq = (ctx, key, label) => req(label, ctx.f(key), { held: ctx.f(key) });
const faction = (op) => OPS.find((o) => o.name === op)?.faction;
const uniqueOps = (runs) => {
  const m = new Map();
  for (const r of [...runs].sort(byNewest)) if (!m.has(r.operation)) m.set(r.operation, r);
  return [...m.values()];
};
const opRuns = (ctx, test) => ctx.reports.filter((r) => r.mode === 'op' && test(r));
const linksOf = (runs) => runs.map((r) => r.link);
const simple = (title, heldKey, reqs, extra = {}) => (ctx) => ({ title, held: ctx.f(heldKey), reqs: reqs(ctx), ...extra });

Object.assign(BUILDERS, {
  probatus: simple('Ultrix Probatus', 'probatus', (ctx) => {
    const runs = uniqueOps(opRuns(ctx, (r) => r.difficulty === 'absolute' && ['ultrix', 'probatus'].includes(r.modifiers)
      && (r.armoury ?? 0) >= 1 && r.rank_a === 1 && r.team_incaps !== null && r.team_incaps <= 8));
    const m = new Map(runs.map((r) => [r.operation, r]));
    return [opsReq(ctx, 'All 13 ops on Absolute with the Ultrix modifiers, 1+ Armoury Data, Rank A, max 8 team incaps', m, 'probatus')];
  }),

  ultimi: simple('Ultimi Finis Obluctor', 'ultimi', (ctx) => {
    const runs = uniqueOps(opRuns(ctx, (r) => r.difficulty === 'absolute' && r.modifiers === 'ultimi'));
    const tyr = runs.filter((r) => faction(r.operation) === 'tyranid');
    const chs = runs.filter((r) => faction(r.operation) === 'chaos');
    const dual = runs.filter((r) => faction(r.operation) === 'both');
    const filled = Math.min(tyr.length, 5) + Math.min(chs.length, 5);
    const useDual = filled < 10 && dual.length ? 1 : 0;
    const total = filled + useDual;
    const used = [...tyr.slice(0, 5), ...chs.slice(0, 5), ...dual.slice(0, useDual)];
    return [
      req('10 unique ops on Absolute (5 Tyranid / 5 Chaos, max 1 dual-faction), 17 modifiers, min. B rank', ctx.f('ultimi') || total >= 10,
        { progress: `${total}/10 (Tyranid ${Math.min(tyr.length, 5)}/5, Chaos ${Math.min(chs.length, 5)}/5)`, links: linksOf(used) }),
      flagReq(ctx, 'ultimi_proctor', 'A Lieutenant+ proctor witnessed 1 Chaos + 1 Tyranid run (live or video)'),
    ];
  }),

  ardens: (ctx) => {
    const best = Math.max(0, ...ctx.reports.filter((r) => r.mode === 'siege' && SIEGE_RANK[r.difficulty] === 2).map((r) => r.wave ?? 0));
    return { title: 'Ardens Vigili', held: ctx.f('ardens'), reqs: [req('Highest Normal (Substantial) Siege wave this patch (leaderboard record)', ctx.f('ardens'), { progress: best ? `your best logged: wave ${best}` : null, held: ctx.f('ardens') })] };
  },
  cineres: (ctx) => {
    const best = Math.max(0, ...ctx.reports.filter((r) => r.mode === 'siege' && SIEGE_RANK[r.difficulty] === 4).map((r) => r.wave ?? 0));
    return { title: 'Cineres Vigili', held: ctx.f('cineres'), reqs: [req('Highest Hard (Absolute) Siege wave this patch (leaderboard record)', ctx.f('cineres'), { progress: best ? `your best logged: wave ${best}` : null, held: ctx.f('cineres') })] };
  },

  dragonguard: simple('Company Dragonguard', 'dragonguard', (ctx) => [
    req('Irae Draconis', BUILDERS.irae(ctx).reqs[0].done, { held: ctx.f('irae') }),
    req('Mors Draconis', BUILDERS.mors(ctx).reqs[0].done, { held: ctx.f('mors') }),
    flagReq(ctx, 'dg_ops_team1', 'All ops on Absolute with company team 1 (you + 2 different brothers)'),
    flagReq(ctx, 'dg_ops_team2', 'All ops on Absolute with company team 2'),
    flagReq(ctx, 'dg_ops_team3', 'All ops on Absolute with company team 3'),
    flagReq(ctx, 'dg_siege_normal1', 'Wave 25 Normal Siege with company team 1'),
    flagReq(ctx, 'dg_siege_normal2', 'Wave 25 Normal Siege with company team 2'),
    flagReq(ctx, 'dg_siege_normal3', 'Wave 25 Normal Siege with company team 3'),
    flagReq(ctx, 'dg_siege_hard', 'Wave 25 Hard Siege with a company team'),
    flagReq(ctx, 'dg_ew10', '10 Eternal War victories with the same 2 company brothers'),
    flagReq(ctx, 'ordeals_100', '100% Extermination Ordeals'),
  ]),

  sergeant: simple('Sergeant-at-Arms', 'sergeant', (ctx) => [
    flagReq(ctx, 'rank_vtbb', 'Rank-and-file: Vet BB or higher (Sergeant rank not required)'),
    req('Promethean Totalum', ctx.f('promethean_totalum') || countHeld(ctx, 'promethean') === 7, { held: ctx.f('promethean_totalum') }),
    req('Reliquii Totalum', ctx.f('reliquii_totalum') || countHeld(ctx, 'reliquii') === 7, { held: ctx.f('reliquii_totalum') }),
    flagReq(ctx, 'ew_ordeals', 'The 11 Eternal War ordeals (Glorious Victory, Tactical Genius, War Machine, Unwavering Faith, Dominator, Anti-Aircraft, Grind Them To Dust, Kill Score, Beacon of Light, Merciless, Massacre)'),
    flagReq(ctx, 'ew_vet25', 'Eternal War Veterancy level 25'),
    flagReq(ctx, 'saa_company', '5 EW matches of each game type with 6 members of your company'),
    flagReq(ctx, 'saa_mixed', '3 EW matches of each type (Annihilation, C&C, Seize Ground) with 2 members from each company'),
  ], { note: 'Only one holder per company: a challenger fights the holder 1v1 in the Battle Barge.' }),

  terminator: (ctx) => {
    const cruxDate = ctx.settings.crux_date ? Date.parse(ctx.settings.crux_date) : null;
    const start = cruxDate ? Math.max(cruxDate, TERMINATOR_POSTED) : null;
    const after = (modes) => (start ? ctx.reports.filter((r) => modes.includes(r.mode) && (r.posted_at ?? 0) >= start).sort(byNewest) : []);
    const ops = after(['op', 'siege']);
    const pvp = after(['pvp']);
    const wait = start ? null : 'counts from the day you get Crux: set it with /setup crux_date';
    const runs = new Map(uniqueOps(opRuns(ctx, (r) => r.difficulty === 'hard' && r.modifiers === 'terminator' && r.team_incaps === 0
      && (r.armoury ?? 0) >= 1 && r.rank_a === 1 && r.geneseed === 1 && (r.posted_at ?? 0) >= TERMINATOR_POSTED)).map((r) => [r.operation, r]));
    const dom = countHeld(ctx, 'dominus');
    return {
      title: 'Terminator',
      held: ctx.f('terminator'),
      note: 'Highest rank-and-file role. Ops on Custom Hard use the Tyranid / Chaos / dual-faction modifier sets from the Terminator post.',
      reqs: [
        flagReq(ctx, 'vet30', 'Company Veteran or higher for 30+ days'),
        req('Crux Terminatus', ctx.f('crux'), { held: ctx.f('crux') }),
        req('All Dominus accolades', ctx.f('dominus_totalum') || dom === 7, { progress: `${dom}/7` }),
        req('75 MORE operations in #operations-reports, after getting Crux', ops.length >= 75, { progress: wait ?? `${ops.length}/75`, links: linksOf(ops) }),
        req('25 MORE reports in #eternal-war-reports, after getting Crux', pvp.length >= 25, { progress: wait ?? `${pvp.length}/25`, links: linksOf(pvp) }),
        opsReq(ctx, 'All 13 ops on Custom Hard with the Terminator modifiers: Geneseed, 1 Armoury Data, Rank A, 0 team incaps, XVIIIth only', runs, 'terminator_ops'),
      ],
    };
  },

  peritus_totalum: simple('Peritus Totalum', 'peritus_totalum', (ctx) => [
    req('Every Peritus accolade (7 classes)', countHeld(ctx, 'peritus') === 7, { progress: `${countHeld(ctx, 'peritus')}/7` }),
    flagReq(ctx, 'build_submitted', 'Submitted 1 of your builds to the Techmarines'),
  ]),
  peritus_comperio: simple('Peritus Comperio', 'peritus_comperio', (ctx) => [
    flagReq(ctx, 'build_published', 'Your build (Anvil or Forge) is published, updated in the last 90 days, for a class you have the Peritus of'),
    flagReq(ctx, 'comperio_trial1', 'Trial 1: Inferno + Termination on Absolute, max 2 team incaps each, Rank A, 2+ Armoury Data (brothers use your build)'),
    flagReq(ctx, 'comperio_trial2', 'Trial 2: Fall of Atreus + Vortex on Absolute, max 3 team incaps each, Rank A, 2+ Armoury Data (brothers use your build)'),
    flagReq(ctx, 'comperio_trial3', 'Trial 3: Vox Liberatis + Disruption, Hard stratagem with set modifiers, max 5 team / 1 personal incaps, Rank A, 2+ Armoury Data'),
    flagReq(ctx, 'comperio_trial4', 'Trial 4: 20 waves of Hard Siege, max 10 team / 3 personal incaps, Dreadnought on waves 15, 18, 20'),
  ], { note: 'Team of 3 with at least 1 Mechanicus member.' }),

  dominus_minister: simple('Dominus Minister', 'dominus_minister', (ctx) => [
    flagReq(ctx, 'rank_bb', 'Rank: Battle Brother or higher'),
    flagReq(ctx, 'minister_1', 'Helped brother 1 (your company) through his 4 Dominus missions'),
    flagReq(ctx, 'minister_2', 'Helped brother 2 (other company) through his 4 Dominus missions'),
    flagReq(ctx, 'minister_3', 'Helped brother 3 (other company) through his 4 Dominus missions'),
  ]),
  dominus_totalum: simple('Dominus Totalum', 'dominus_totalum', (ctx) => [
    flagReq(ctx, 'rank_bb', 'Rank: Battle Brother or higher'),
    flagReq(ctx, 'dominus_minister', 'Dominus Minister'),
    req('All class Dominus accolades', countHeld(ctx, 'dominus') === 7, { progress: `${countHeld(ctx, 'dominus')}/7` }),
  ]),
  promethean_totalum: simple('Promethean Totalum', 'promethean_totalum', (ctx) => CLASSES.map((c) =>
    req(`Promethean ${c.latin} (${c.label} level 25, prestige 4)`, ctx.f(`promethean_${c.key}`) || ctx.f('promethean_totalum'), { held: ctx.f(`promethean_${c.key}`) || ctx.f('promethean_totalum') }))),
  reliquii_totalum: simple('Reliquii Totalum', 'reliquii_totalum', (ctx) => CLASSES.map((c) =>
    req(`Reliquii ${c.latin} (all ${c.label} weapons Relic)`, ctx.f(`reliquii_${c.key}`) || ctx.f('reliquii_totalum'), { held: ctx.f(`reliquii_${c.key}`) || ctx.f('reliquii_totalum') }))),
  completur: simple('Completur Facta', 'ordeals_100', (ctx) => [flagReq(ctx, 'ordeals_100', '100% Ordeals completed')]),
  defender: simple('Defender of Humanity', 'defender', (ctx) => [flagReq(ctx, 'defender', '100% in-game achievements')]),

  zulra: simple("Zul'ra Konh Memory", 'zulra', (ctx) => {
    const runs = ctx.reports.filter((r) => r.mode === 'siege' && r.modifiers === 'zulra' && (SIEGE_RANK[r.difficulty] ?? 0) >= 2
      && (r.wave ?? 0) >= 20 && r.my_incaps !== null && r.my_incaps <= 1).sort(byNewest);
    return [req('Siege wave 20 (Hard or Normal) with 3 of the 3rd, max 1 incap each (no deaths), 1 Dreadnought, class loadouts', ctx.f('zulra') || runs.length, { links: linksOf(runs.slice(0, 1)), held: ctx.f('zulra') })];
  }),
  furnace: simple('Furnace-Born', 'furnace', (ctx) => {
    const runs = uniqueOps(opRuns(ctx, (r) => r.modifiers === 'furnace' && r.difficulty === 'absolute' && r.rank_a === 1 && r.team_incaps === 0));
    const chaos = runs.filter((r) => faction(r.operation) === 'chaos').slice(0, 1);
    const tyr = runs.filter((r) => faction(r.operation) === 'tyranid').slice(0, 2);
    return [
      req('1 full Chaos op on Absolute (not Vox), Rank A, 0 incaps, flame/melta/plasma only, same full squad of the 3rd', ctx.f('furnace') || chaos.length >= 1, { progress: `${chaos.length}/1`, links: linksOf(chaos) }),
      req('2 Tyranid ops on Absolute, same rules', ctx.f('furnace') || tyr.length >= 2, { progress: `${tyr.length}/2`, links: linksOf(tyr) }),
    ];
  }),
  myze: simple('Burning of Myze', 'myze', (ctx) => {
    const ok = (r) => r.modifiers === 'myze' && r.difficulty === 'hard' && r.rank_a === 1 && r.team_incaps === 0 && r.geneseed === 1 && (r.armoury ?? 0) >= 1;
    const runs = uniqueOps(opRuns(ctx, ok));
    const get = (name) => runs.filter((r) => r.operation === name).slice(0, 1);
    const other = runs.filter((r) => faction(r.operation) === 'tyranid' && !['Inferno', 'Termination'].includes(r.operation)).slice(0, 1);
    const note = 'Custom Hard, same 3 of the 3rd, pyre/plasma/melta, Geneseed, 1 Armoury Data, Rank A, 0 team incaps';
    return [
      req(`Inferno — ${note}`, ctx.f('myze') || get('Inferno').length, { links: linksOf(get('Inferno')) }),
      req('Termination (same rules)', ctx.f('myze') || get('Termination').length, { links: linksOf(get('Termination')) }),
      req('A full Tyranid op of your choice (not Vox/Disruption)', ctx.f('myze') || other.length, { links: linksOf(other) }),
    ];
  }),
  flameborne1: simple('Flameborne Ruin (Part 1)', 'flameborne1', (ctx) => {
    const runs = opRuns(ctx, (r) => r.operation === 'Disruption' && r.modifiers === 'flameborne1' && r.difficulty === 'hard'
      && r.geneseed === 1 && (r.armoury ?? 0) >= 1 && r.rank_a === 1 && r.team_incaps !== null && r.team_incaps <= 1).sort(byNewest);
    return [req('Hard stratagem Disruption, set modifiers, Artificer weapons, Geneseed, 1 Armoury Data, Rank A, max 1 incap', ctx.f('flameborne1') || runs.length, { links: linksOf(runs.slice(0, 1)) })];
  }),
  flameborne2: simple('Flameborne Ruin (Part 2)', 'flameborne2', (ctx) => {
    const runs = opRuns(ctx, (r) => r.operation === 'Vox Liberatis' && r.modifiers === 'flameborne2' && r.difficulty === 'hard'
      && r.geneseed === 1 && (r.armoury ?? 0) >= 1 && r.rank_a === 1 && r.team_incaps !== null && r.team_incaps <= 2).sort(byNewest);
    return [req('Hard stratagem Vox Liberatis, set modifiers, Relic weapons, Geneseed, 1 Armoury Data, Rank A, max 2 incaps', ctx.f('flameborne2') || runs.length, { links: linksOf(runs.slice(0, 1)) })];
  }),
});

// ---------- Draconis Medals ----------
const OP_RANK = { substantial: 1, ruthless: 2, lethal: 3, absolute: 4, hard: 1 };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Points one report is worth (Substantial and higher only; with at least one other Salamander).
export function medalPointsFor(r) {
  const members = r.members ? JSON.parse(r.members) : [];
  if (members.length === 1) return { pts: 0, why: 'solo' };
  if (r.note === 'reject-reports') return { pts: 0, why: 'reject report' };
  if (r.mode === 'pvp') return { pts: 1, why: 'Eternal War' };
  if (r.mode === 'siege') {
    if ((SIEGE_RANK[r.difficulty] ?? 0) < SIEGE_RANK.substantial) return { pts: 0, why: 'below Substantial' };
    const pts = Math.min(5, Math.floor((r.wave ?? 0) / 5));
    return { pts, why: `Siege wave ${r.wave ?? '?'}` };
  }
  if (r.mode === 'op') {
    if (!OP_RANK[r.difficulty]) return { pts: 0, why: r.difficulty ? 'below Substantial' : 'difficulty unknown' };
    const abs = r.difficulty === 'absolute';
    if (r.modifiers === 'weekly') return { pts: abs ? 5 : 3, why: `Weekly ${abs ? 'Absolute' : 'Substantial'}` };
    if (r.modifiers === 'daily') return { pts: abs ? 2 : 1, why: `Daily ${abs ? 'Absolute' : 'Substantial'}` };
    if (r.modifiers && r.modifiers !== 'none') return { pts: abs ? 2 : 1, why: `Custom ${abs ? 'Absolute' : 'Substantial'}` };
    return { pts: 1, why: 'Operation' };
  }
  return { pts: 0, why: '' };
}

export function medalMonth(now) {
  const d = new Date(now);
  const window = d.getUTCDate() <= 4;
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() - (window ? 1 : 0);
  const start = Date.UTC(y, m, 1);
  const end = Date.UTC(y, m + 1, 1);
  const s = new Date(start);
  return { start, end, window, label: `${MONTHS[s.getUTCMonth()]} ${s.getUTCFullYear()}` };
}

export function activeMedal(ctx) {
  if (!ctx.settings.medal) return null;
  const m = JSON.parse(ctx.settings.medal);
  return m.until > ctx.now ? m : null; // expired medals disappear by themselves
}

BUILDERS.draconis = (ctx) => {
  const { start, end, window, label } = medalMonth(ctx.now);
  const scored = ctx.reports
    .filter((r) => (r.posted_at ?? 0) >= start && (r.posted_at ?? 0) < end)
    .map((r) => ({ r, ...medalPointsFor(r) }))
    .filter((x) => x.pts > 0)
    .sort((a, b) => a.r.posted_at - b.r.posted_at);
  const total = scored.reduce((n, x) => n + x.pts, 0);
  const tier = [...MEDALS].reverse().find((m) => total >= m.min);
  const next = MEDALS.find((m) => total < m.min);
  const held = activeMedal(ctx);
  const heldName = held ? MEDALS.find((m) => m.key === held.tier)?.name : null;
  const by = (test) => scored.filter(test).reduce((n, x) => n + x.pts, 0);
  return {
    title: tier ? `${tier.name} (${label}, ${total} points)` : `Draconis Medal (${label})`,
    held: false,
    medalHeld: heldName ? `${heldName}, until ${new Date(held.until).toISOString().slice(0, 10)}` : null,
    note: [
      heldName ? `⏳ You currently hold ${heldName} until ${new Date(held.until).toISOString().slice(0, 10)}.` : null,
      `Points: Operations ${by((x) => x.r.mode === 'op')} · Siege ${by((x) => x.r.mode === 'siege')} · Eternal War ${by((x) => x.r.mode === 'pvp')}.`,
      window ? `📮 Submission window is OPEN (1st–4th): apply now for ${label}.` : `Apply between the 1st and 4th of next month, tagging the Master of the Forge and Techmarine roles.`,
    ].filter(Boolean).join(' '),
    reqs: [
      req(`${total} points in ${label}`, !!tier, {
        progress: tier ? `${tier.name}${next ? ` — ${next.min - total} more for ${next.name}` : ' (top tier)'}` : `${total}/20 for Cuprum Draconis`,
        links: scored.map((x) => `${x.r.link}  (${x.pts} pt${x.pts > 1 ? 's' : ''}, ${x.why})`),
      }),
    ],
  };
};

export function makeCtx(allReports, flags, settings, now = Date.now()) {
  // Solos are stand-alone: a report used as proof for a solo never counts for anything else
  // (not the 75 operations, not Peritus/Irae, not Draconis points…).
  const soloIds = new Set(allReports.filter((r) => r.mode === 'solo').map((r) => String(r.id).split(':solo:')[0]));
  const reports = allReports.filter((r) => r.mode === 'solo' || !soloIds.has(String(r.id)));
  return { reports, flags, settings, now, f: (k) => flags[k] === 1 };
}

export function evaluate(key, ctx) {
  const b = BUILDERS[key];
  if (!b) throw new Error(`Unknown accolade: ${key}`);
  const a = b(ctx);
  a.key = key;
  a.doneCount = a.reqs.filter((r) => r.done).length;
  a.ready = a.doneCount === a.reqs.length;
  return a;
}

const tick = (r) => (r.done ? '✅' : '❌');

// Temporary accolades (monthly medal, per-patch Siege records) use ⏳ instead of ✅/🔄.
const TEMPORARY = ['draconis', 'ardens', 'cineres'];
function statusOf(a) {
  const temp = TEMPORARY.includes(a.key);
  if (a.held) return temp ? '⏳ Held (temporary)' : '✅ Held';
  if (a.ready) return '🔥 Ready to apply';
  return `${temp ? '⏳' : '🔄'} ${a.doneCount}/${a.reqs.length}`;
}

export function progressLines(a) {
  const status = statusOf(a);
  const lines = [`## ${a.title} — ${status}`];
  if (a.note) lines.push(`*${a.note}*`);
  for (const r of a.reqs) {
    const bits = [];
    if (r.progress) bits.push(r.progress);
    if (r.held) bits.push('held');
    lines.push(`${tick(r)} ${r.label}${bits.length ? ` · **${bits.join(' · ')}**` : ''}`);
  }
  return lines;
}

export function overviewLines(ctx) {
  const lines = ['## ⚙ Accolade overview'];
  for (const { value, name } of ACCOLADE_CHOICES) {
    if (value === 'overview') continue;
    const a = evaluate(value, ctx);
    if (value === 'draconis') {
      lines.push(`${a.medalHeld ? `⏳ ${a.medalHeld} · ` : ''}${a.ready ? '🔥' : '⏳'} ${a.title} — ${a.reqs[0].progress}`);
      continue;
    }
    const status = statusOf(a);
    lines.push(`${status} — ${name}`);
  }
  return lines;
}

// The server's application template, with proofs filled in.
export function applyLines(a, ctx, ownerId) {
  const company = ctx.settings.company || '@3rd Company Command';
  const lines = [`Name: <@${ownerId}>`, `Accolade applying for: ${a.title}`, `Company: ${company}`, 'Proof:'];
  for (const r of a.reqs) {
    if (r.links.length) {
      lines.push(`- ${r.label}:`);
      for (const l of r.links) lines.push(`  ${l}`);
    } else if (r.done) {
      lines.push(`- ${r.label}: ${r.held ? 'held (role)' : 'done'}`);
    }
  }
  return lines;
}

export function missingLines(a) {
  const miss = a.reqs.filter((r) => !r.done);
  if (!miss.length) return [];
  return ['⚠ Still missing before you apply:', ...miss.map((r) => `❌ ${r.label}${r.progress ? ` (${r.progress})` : ''}`)];
}
