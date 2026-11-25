-- Migration 0001: Monetization, Recoverable Identity, Atomic Wallet Ledger & Rewarded Ad Quotas
-- Target: Cloudflare D1 (SQLite)

PRAGMA foreign_keys = ON;

-- 1. Recoverable Player Identity (never relies on anonymous device-only ID as permanent recovery)
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  recovery_provider TEXT NOT NULL CHECK (recovery_provider IN ('email_magic_link', 'google_play_games')),
  recovery_subject_hash TEXT NOT NULL UNIQUE,
  account_hint TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS player_sessions (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  device_label TEXT,
  channel TEXT NOT NULL CHECK (channel IN ('android_play', 'android_direct_apk', 'web_game')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_player ON player_sessions(player_id);

-- 2. Authoritative Wallet Summary (strictly server-confirmed balance; separate from local gameplay earnings)
-- available_balance may go negative ONLY on post-spend chargeback/refund for full auditability (never hidden).
CREATE TABLE IF NOT EXISTS wallet_accounts (
  player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  confirmed_credits_total INTEGER NOT NULL DEFAULT 0 CHECK (confirmed_credits_total >= 0),
  spent_total INTEGER NOT NULL DEFAULT 0 CHECK (spent_total >= 0),
  refunded_total INTEGER NOT NULL DEFAULT 0 CHECK (refunded_total >= 0),
  available_balance INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

-- 3. Append-Only Idempotent Transaction Ledger
CREATE TABLE IF NOT EXISTS wallet_transactions (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL CHECK (provider IN ('google_play', 'web_checkout', 'admob_ssv', 'web_html5_ad', 'system_reconcile', 'wallet_spend')),
  provider_tx_id TEXT NOT NULL,
  tx_type TEXT NOT NULL CHECK (tx_type IN ('purchase', 'rewarded_ad', 'refund_adjustment', 'spend')),
  status TEXT NOT NULL CHECK (status IN ('confirmed', 'refunded')),
  coins_delta INTEGER NOT NULL,
  target_slot_id TEXT,
  label TEXT NOT NULL,
  metadata_json TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE(provider, provider_tx_id, tx_type)
);

CREATE INDEX IF NOT EXISTS idx_wallet_tx_player_created ON wallet_transactions(player_id, created_at DESC);

-- 4. Purchase Orders Lifecycle (reconciliation for pending, confirmed, failed, refunded)
CREATE TABLE IF NOT EXISTS purchase_orders (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('android_play', 'web_game')),
  provider TEXT NOT NULL CHECK (provider IN ('google_play', 'web_checkout')),
  pack_id TEXT NOT NULL,
  target_slot_id TEXT,
  coins_expected INTEGER NOT NULL CHECK (coins_expected > 0),
  price_brl_cents INTEGER NOT NULL CHECK (price_brl_cents > 0),
  provider_order_id TEXT UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('created', 'pending', 'confirmed', 'failed', 'refunded', 'revoked')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_player_status ON purchase_orders(player_id, status);

-- 5. Rewarded Ad Grants (rolling 24h window + 6-min cooldown + strict daily coin cap)
CREATE TABLE IF NOT EXISTS rewarded_ad_grants (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('admob_ssv', 'web_html5_ad')),
  provider_tx_id TEXT NOT NULL UNIQUE,
  phase INTEGER NOT NULL CHECK (phase BETWEEN 1 AND 10),
  satisfaction INTEGER NOT NULL CHECK (satisfaction BETWEEN 35 AND 99),
  coins_granted INTEGER NOT NULL CHECK (coins_granted > 0),
  daily_cap_at_grant INTEGER NOT NULL,
  granted_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ad_grants_player_time ON rewarded_ad_grants(player_id, granted_at DESC);

-- 6. Webhook Replay Guard (atomic deduplication of provider notification IDs)
CREATE TABLE IF NOT EXISTS webhook_replay_guard (
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  PRIMARY KEY (provider, event_id)
);
