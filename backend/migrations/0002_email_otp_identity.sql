-- Migration 0002: Email OTP / Magic Link Identity Challenges & Voluntary Save Slot Links
-- Target: Cloudflare D1 (SQLite)
-- Owner Decision: Option A (Email OTP / Magic Link) — Voluntary account; never migrates local save money automatically.

PRAGMA foreign_keys = ON;

-- 1. Single-use, short-lived OTP / Magic Link challenges (never stores plain-text OTP or plain-text email!)
CREATE TABLE IF NOT EXISTS auth_otp_challenges (
  id TEXT PRIMARY KEY,
  email_hash TEXT NOT NULL,
  account_hint TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('android_play', 'android_direct_apk', 'web_game')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_otp_email_created ON auth_otp_challenges(email_hash, created_at DESC);

-- 2. Voluntary Save Slot Binding (maps player_id <-> slot_id for credit targeting & cross-device recovery)
-- Strictly separate from local gameplay balance (`money` in local save is NEVER auto-migrated to wallet_accounts).
CREATE TABLE IF NOT EXISTS player_slot_links (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  slot_id TEXT NOT NULL,
  slot_label TEXT,
  channel TEXT NOT NULL CHECK (channel IN ('android_play', 'android_direct_apk', 'web_game')),
  linked_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, slot_id)
);

CREATE INDEX IF NOT EXISTS idx_slot_links_player ON player_slot_links(player_id);
