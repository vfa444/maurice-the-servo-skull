-- Veni'Tsu accolade tracker database.
-- Run once: npx wrangler d1 execute venitsu-tracker --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,        -- Discord message ID of the report
  link TEXT NOT NULL,
  posted_at INTEGER,          -- ms since 1970
  mode TEXT,                  -- op | siege | pvp | solo
  operation TEXT,
  difficulty TEXT,
  geneseed INTEGER,           -- 1 retrieved, 0 lost
  armoury INTEGER,
  wave INTEGER,
  members TEXT,               -- JSON list of user IDs
  class TEXT,
  team_incaps INTEGER,
  my_incaps INTEGER,
  rank_a INTEGER,
  modifiers TEXT,
  status TEXT,                -- logged | saved | imported
  note TEXT,
  created_at INTEGER
);

CREATE TABLE IF NOT EXISTS flags (key TEXT PRIMARY KEY, value INTEGER);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);

-- What you already hold (from your Discord profile, 28 Dec 2026). Change any with /held.
INSERT OR IGNORE INTO flags (key, value) VALUES
  ('rank_bb', 1), ('rank_vtbb', 1), ('rank_vet', 1), ('days30', 1), ('ancient_ops', 1),
  ('irae', 1), ('mors', 1), ('immortalis_vigili', 1),
  ('promethean_totalum', 1), ('reliquii_totalum', 1),
  ('peritus_assault', 1), ('peritus_heavy', 1),
  ('irae_assault', 1), ('irae_heavy', 1), ('mors_assault', 1), ('mors_heavy', 1),
  ('vet30', 1), ('defender', 1), ('mors_vanguard', 1);

INSERT OR IGNORE INTO settings (key, value) VALUES ('company', '@3rd Company Command');
