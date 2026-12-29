// Game + server data. Edit here if the server changes a rule.

export const OPS = [
  ['Inferno', 'tyranid'],
  ['Decapitation', 'tyranid'],
  ['Vox Liberatis', 'both'],
  ['Reliquary', 'chaos'],
  ['Fall of Atreus', 'chaos'],
  ['Ballistic Engine', 'tyranid'],
  ['Termination', 'tyranid'],
  ['Obelisk', 'chaos'],
  ['Exfiltration', 'tyranid'],
  ['Vortex', 'chaos'],
  ['Reclamation', 'tyranid'],
  ['Disruption', 'both'],
  ['Purgation', 'both'],
].map(([name, faction]) => ({ name, faction }));

export const OP_ALIASES = {
  vox: 'Vox Liberatis',
  liberatis: 'Vox Liberatis',
  atreus: 'Fall of Atreus',
  ballistic: 'Ballistic Engine',
  decap: 'Decapitation',
};

export const CLASSES = [
  { key: 'tactical', label: 'Tactical', latin: 'Legionarii', dominusRule: 'Team needs 60,000 combined ranged damage per Tyranid op and 50,000 per Chaos op; the Tactical leads.' },
  { key: 'assault', label: 'Assault', latin: 'Oppugnatores', dominusRule: 'Brothers use bolt weapons only; you need 500+ kills on Tyranid ops and 300+ on Chaos ops.' },
  { key: 'vanguard', label: 'Vanguard', latin: 'Speculatores', dominusRule: 'No Unmatched Zeal or Adrenaline Rush.' },
  { key: 'bulwark', label: 'Bulwark', latin: 'Signifer', dominusRule: 'Max 500 ranged damage for you; brothers use Artificer melee weapons only; 8 screenshots.' },
  { key: 'sniper', label: 'Sniper', latin: 'Sagittarii', dominusRule: 'Max 500 melee damage for you; brothers melee only (max 500 ranged damage).' },
  { key: 'heavy', label: 'Heavy', latin: 'Principii', dominusRule: 'A different primary + secondary loadout every op, with a loadout photo from the last drop pod.' },
  { key: 'techmarine', label: 'Techmarine', latin: 'Technicus', dominusRule: 'Max 300 kills: let the sentry turrets do the work.' },
];

// Order matters: the first word found wins.
export const OP_DIFFICULTIES = ['absolute', 'lethal', 'ruthless', 'substantial', 'average', 'minimal', 'hard', 'normal'];
// Siege only has Normal and Hard: Normal counts as Substantial, Hard counts as Absolute.
export const SIEGE_RANK = { normal: 2, substantial: 2, hard: 4, absolute: 4 };

export const MODIFIER_SETS = [
  ['none', 'No custom modifiers'],
  ['ultrix', 'Ultrix Draconis set'],
  ['probatus', 'Ultrix Probatus set'],
  ['dominus', 'Dominus class set (Custom Hard)'],
  ['ultimi', 'Ultimi Finis Obluctor (17 mods)'],
  ['zulra', "Zul'ra Konh Memory run (3rd Co.)"],
  ['furnace', 'Furnace-Born run (3rd Co.)'],
  ['myze', 'Burning of Myze set (3rd Co.)'],
  ['flameborne1', 'Flameborne Ruin I set (3rd Co.)'],
  ['flameborne2', 'Flameborne Ruin II set (3rd Co.)'],
  ['terminator', 'Terminator role set (Custom Hard)'],
  ['daily', 'Daily stratagem'],
  ['weekly', 'Weekly stratagem'],
  ['other', 'Other custom lobby'],
];

export const SOLOS = [
  { name: 'Carnifex', how: 'Battle Barge Simulator, Absolute, no personal incaps, no bots, video for Company Command' },
  { name: 'Neurothrope', how: 'Battle Barge Simulator (same rules)' },
  { name: 'Terminator Sorcerer', how: 'Battle Barge Simulator (same rules)' },
  { name: 'Helbrute', how: 'Battle Barge Simulator (same rules)' },
  { name: 'Hive Tyrant', how: 'Absolute op, 0 personal incaps in the boss fight, others dead, 1 Armoury Data, Rank A, Proctor tagged' },
  { name: 'Trygon', how: 'Absolute op (same rules as Hive Tyrant)' },
  { name: 'Vortex Beast', how: 'Absolute op (same rules as Hive Tyrant)' },
  { name: 'Tyranid Primes', how: 'Absolute op (same rules as Hive Tyrant)' },
];

// Crux Terminatus only counts reports after Patch 14 launch.
export const PATCH14 = Date.UTC(2026, 6, 28);
// Date the Terminator role requirements were posted.
export const TERMINATOR_POSTED = Date.UTC(2026, 6, 28);

export const ACCOLADE_CHOICES = [
  { name: 'Overview (everything)', value: 'overview' },
  { name: 'Draconis Medal (monthly points)', value: 'draconis' },
  { name: 'Crux Terminatus (rank)', value: 'crux' },
  { name: 'Company Ancient (role)', value: 'ancient' },
  { name: 'Company Dragonguard (role)', value: 'dragonguard' },
  { name: 'Sergeant-at-Arms (role)', value: 'sergeant' },
  { name: 'Terminator (role)', value: 'terminator' },
  { name: 'Irae Draconis', value: 'irae' },
  { name: 'Ultrix Draconis', value: 'ultrix' },
  { name: 'Ultrix Probatus', value: 'probatus' },
  { name: 'Ultimi Finis Obluctor', value: 'ultimi' },
  { name: 'Mors Draconis', value: 'mors' },
  { name: 'Immortalis Vigili', value: 'immortalis' },
  { name: 'Ardens Vigili (Substantial Siege record)', value: 'ardens' },
  { name: 'Cineres Vigili (Absolute Siege record)', value: 'cineres' },
  ...CLASSES.map((c) => ({ name: `Peritus ${c.latin} (${c.label})`, value: `peritus_${c.key}` })),
  { name: 'Peritus Totalum', value: 'peritus_totalum' },
  { name: 'Peritus Comperio', value: 'peritus_comperio' },
  ...CLASSES.map((c) => ({ name: `Dominus ${c.latin} (${c.label})`, value: `dominus_${c.key}` })),
  { name: 'Dominus Minister', value: 'dominus_minister' },
  { name: 'Dominus Totalum', value: 'dominus_totalum' },
  { name: 'Promethean Totalum', value: 'promethean_totalum' },
  { name: 'Reliquii Totalum', value: 'reliquii_totalum' },
  { name: 'Completur Facta (100% Ordeals)', value: 'completur' },
  { name: 'Defender of Humanity (100% achievements)', value: 'defender' },
  { name: "Zul'ra Konh Memory (3rd Co.)", value: 'zulra' },
  { name: 'Furnace-Born (3rd Co.)', value: 'furnace' },
  { name: 'Burning of Myze (3rd Co.)', value: 'myze' },
  { name: 'Flameborne Ruin Part 1 (3rd Co.)', value: 'flameborne1' },
  { name: 'Flameborne Ruin Part 2 (3rd Co.)', value: 'flameborne2' },
];

// Things only you can confirm (roles, in-game unlocks). Set with /held.
export const HELD_ITEMS = [
  ['rank_bb', 'Rank: Battle Brother or higher'],
  ['rank_vtbb', 'Rank: Veteran Battle Brother or higher'],
  ['rank_vet', 'Rank: Company Veteran or higher'],
  ['days30', '30+ days at current rank'],
  ['ancient_ops', '15 Absolute ops at current rank (confirmed by hand)'],
  ['ancient_contest', 'Won the Company Ancient contest'],
  ['ordeals_100', 'Completur Facta: 100% Ordeals'],
  ['irae', 'Irae Draconis (held)'],
  ['ultrix', 'Ultrix Draconis (held)'],
  ['mors', 'Mors Draconis (held)'],
  ['immortalis_vigili', 'Immortalis Vigili (held)'],
  ['immortalis_solituus', 'Immortalis Solituus (held)'],
  ['crux', 'Crux Terminatus (held)'],
  ['ancient', 'Company Ancient (held)'],
  ['terminator', 'Terminator role (held)'],
  ['vet30', 'Company Veteran (or higher) for 30+ days'],
  ['terminator_ops', 'Terminator: all 13 Custom Hard ops done (confirmed by hand)'],
  ['promethean_totalum', 'Promethean Totalum'],
  ['reliquii_totalum', 'Reliquii Totalum'],
  ['peritus_totalum', 'Peritus Totalum'],
  ['dominus_totalum', 'Dominus Totalum'],
  ['dominus_minister', 'Dominus Minister (held)'],
  ['minister_1', 'Dominus Minister: helped brother 1 (your company) through his 4 Dominus missions'],
  ['minister_2', 'Dominus Minister: helped brother 2 (other company)'],
  ['minister_3', 'Dominus Minister: helped brother 3 (other company)'],
  ['build_published', 'Your build is published in the armoury (Anvil or Forge)'],
  ['build_submitted', 'Submitted a build to the Techmarines'],
  ['comperio_trial1', 'Peritus Comperio trial 1: Inferno + Termination, Absolute (brothers use your build)'],
  ['comperio_trial2', 'Peritus Comperio trial 2: Fall of Atreus + Vortex, Absolute (brothers use your build)'],
  ['comperio_trial3', 'Peritus Comperio trial 3: Vox Liberatis + Disruption, Hard stratagem (you, your build)'],
  ['comperio_trial4', 'Peritus Comperio trial 4: 20 waves Hard Siege, Dreadnought on 15/18/20 (you)'],
  ['peritus_comperio', 'Peritus Comperio (held)'],
  ['probatus', 'Ultrix Probatus (held)'],
  ['ultimi', 'Ultimi Finis Obluctor (held)'],
  ['ultimi_proctor', 'Ultimi Finis Obluctor: a Lieutenant+ proctor witnessed 1 Chaos + 1 Tyranid run'],
  ['ardens', 'Ardens Vigili: you hold the Substantial Siege record this patch'],
  ['cineres', 'Cineres Vigili: you hold the Absolute Siege record this patch'],
  ['dragonguard', 'Company Dragonguard (held)'],
  ['dg_ops_team1', 'Dragonguard: all ops on Absolute with company team 1 (you + 2 different brothers)'],
  ['dg_ops_team2', 'Dragonguard: all ops on Absolute with company team 2'],
  ['dg_ops_team3', 'Dragonguard: all ops on Absolute with company team 3'],
  ['dg_siege_normal1', 'Dragonguard: wave 25 Normal Siege with company team 1'],
  ['dg_siege_normal2', 'Dragonguard: wave 25 Normal Siege with company team 2'],
  ['dg_siege_normal3', 'Dragonguard: wave 25 Normal Siege with company team 3'],
  ['dg_siege_hard', 'Dragonguard: wave 25 Hard Siege with a company team'],
  ['dg_ew10', 'Dragonguard: 10 Eternal War victories with the same 2 company brothers'],
  ['sergeant', 'Sergeant-at-Arms (held)'],
  ['ew_ordeals', 'The 11 Eternal War ordeals (Glorious Victory … Massacre)'],
  ['ew_vet25', 'Eternal War Veterancy level 25'],
  ['saa_company', 'Sergeant-at-Arms: 5 EW matches of each game type with 6 members of your company'],
  ['saa_mixed', 'Sergeant-at-Arms: 3 EW matches of each type with 2 members from each company'],
  ['defender', 'Defender of Humanity: 100% in-game achievements'],
  ['zulra', "Zul'ra Konh Memory (held)"],
  ['furnace', 'Furnace-Born (held)'],
  ['myze', 'Burning of Myze (held)'],
  ['flameborne1', 'Flameborne Ruin Part 1 (held)'],
  ['flameborne2', 'Flameborne Ruin Part 2 (held)'],
  ...CLASSES.flatMap((c) => [
    [`peritus_${c.key}`, `Peritus ${c.latin} (held)`],
    [`dominus_${c.key}`, `Dominus ${c.latin} (held)`],
    [`promethean_${c.key}`, `Promethean ${c.latin}`],
    [`reliquii_${c.key}`, `Reliquii ${c.latin} (all ${c.label} weapons Relic)`],
    [`irae_${c.key}`, `Irae Draconis / Numquam Amicus done as ${c.label} (old run)`],
    [`mors_${c.key}`, `Mors Draconis / Obsidio Solituus done as ${c.label} (old run)`],
  ]),
];

export const MODE_LABEL = { op: 'Operation', siege: 'Siege', pvp: 'Eternal War (PvP)', solo: 'Terminus solo' };

// Draconis Medals: monthly points, held for 30 days once awarded.
export const MEDALS = [
  { key: 'cuprum', name: 'Cuprum Draconis', min: 20 },
  { key: 'aes', name: 'Aes Draconis', min: 40 },
  { key: 'argentum', name: 'Argentum Draconis', min: 60 },
  { key: 'aureum', name: 'Aureum Draconis', min: 80 },
  { key: 'infinitus', name: 'Infinitus Draconis', min: 100 },
];
export const MEDAL_DAYS = 30;
