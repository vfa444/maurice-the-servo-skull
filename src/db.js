const COLS = ['id', 'link', 'posted_at', 'mode', 'operation', 'difficulty', 'geneseed', 'armoury', 'wave', 'members', 'class', 'team_incaps', 'my_incaps', 'rank_a', 'modifiers', 'status', 'note', 'created_at'];

export async function getReport(env, id) {
  return env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first();
}

export async function saveReport(env, r) {
  const sql = `INSERT OR REPLACE INTO reports (${COLS.join(',')}) VALUES (${COLS.map(() => '?').join(',')})`;
  await env.DB.prepare(sql).bind(...COLS.map((c) => r[c] ?? null)).run();
}

export function insertIgnoreStmt(env, r) {
  const sql = `INSERT OR IGNORE INTO reports (${COLS.join(',')}) VALUES (${COLS.map(() => '?').join(',')})`;
  return env.DB.prepare(sql).bind(...COLS.map((c) => r[c] ?? null));
}

// Adds a whole page of scanned reports in ONE query (the free plan allows 50 queries per request).
// New reports are inserted; reports you already imported only get their blanks filled in,
// and your own picks (class, incaps, Rank A, modifiers) are never touched.
export async function mergeScanned(env, rows) {
  if (!rows.length) return;
  const fill = ['operation', 'difficulty', 'geneseed', 'armoury', 'wave'];
  const sql = `INSERT INTO reports (${COLS.join(',')})
    SELECT ${COLS.map((c) => `json_extract(value, '$.${c}')`).join(', ')} FROM json_each(?) WHERE true
    ON CONFLICT(id) DO UPDATE SET ${fill.map((c) => `${c} = COALESCE(reports.${c}, excluded.${c})`).join(', ')},
    mode = CASE WHEN reports.status = 'imported' THEN excluded.mode ELSE reports.mode END,
    members = CASE WHEN reports.members IS NULL OR reports.members = '[]' THEN excluded.members ELSE reports.members END`;
  await env.DB.prepare(sql).bind(JSON.stringify(rows.map((r) => Object.fromEntries(COLS.map((c) => [c, r[c] ?? null]))))).run();
}

export async function countReports(env) {
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports').first();
  return row?.n ?? 0;
}

export async function getSetting(env, key) {
  const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first();
  return row?.value ?? null;
}

export async function loadAll(env) {
  const [reports, flags, settings] = await Promise.all([
    env.DB.prepare('SELECT * FROM reports').all(),
    env.DB.prepare('SELECT key, value FROM flags').all(),
    env.DB.prepare('SELECT key, value FROM settings').all(),
  ]);
  return {
    reports: reports.results,
    flags: Object.fromEntries(flags.results.map((f) => [f.key, f.value])),
    settings: Object.fromEntries(settings.results.map((s) => [s.key, s.value])),
  };
}

export async function setFlag(env, key, value) {
  await env.DB.prepare('INSERT OR REPLACE INTO flags (key, value) VALUES (?, ?)').bind(key, value ? 1 : 0).run();
}

export async function setSetting(env, key, value) {
  await env.DB.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(key, value).run();
}
