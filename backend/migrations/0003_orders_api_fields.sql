-- Migration 0003: Mercado Pago Orders API metadata columns on purchase_orders
-- Target: Cloudflare D1 (SQLite) — Additive & 100% backward-compatible with 0001 and 0002.

PRAGMA foreign_keys = ON;

ALTER TABLE purchase_orders ADD COLUMN mp_idempotency_key TEXT;
ALTER TABLE purchase_orders ADD COLUMN mp_status_detail TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_mp_idempotency ON purchase_orders(mp_idempotency_key) WHERE mp_idempotency_key IS NOT NULL;
