-- Migration 0003: Recoverable cloud game saves, isolated by authenticated player.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS player_cloud_saves (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  data_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_player_cloud_saves_owner_updated
  ON player_cloud_saves(player_id, updated_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_player_cloud_saves_one_active
  ON player_cloud_saves(player_id) WHERE is_active = 1;
