import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  COIN_PACKS,
  REWARDED_AD_CONFIG,
  MONETIZATION_RUNTIME,
  computeRewardedAdQuote,
  getStrictDailyCoinCap,
} from '../src/monetization/config.js';
import {
  DISTRIBUTION_CHANNELS,
  getDistributionChannel,
  getChannelCapabilities,
} from '../src/monetization/channels.js';
import { createWalletService, STORE_STATES } from '../src/monetization/wallet.js';
import { createBoatRewardedAdSystem, selectEligibleAdBoat } from '../src/monetization/boatRewardedAds.js';
import { createSaveManager } from '../src/systems/saveManager.js';
import { APPROVED_PACKS, APPROVED_AD_RULES } from '../backend/src/config/commercial.js';
import { evaluateRewardedAdGrant } from '../backend/src/modules/adLimits.js';
import { applyIdempotentTransaction, atomicDebitBalance } from '../backend/src/modules/wallet.js';
import {
  MERCADO_PAGO_ORDERS_URL,
  createMercadoPagoOrder,
  processMercadoPagoOrderWebhook,
} from '../backend/src/modules/mercadoPago.js';
import {
  handleOtpRequest,
  handleOtpVerify,
  handleSessionRevoke,
  handleSlotLink,
} from '../backend/src/modules/identity.js';
import {
  RESEND_API_URL,
  isResendConfigured,
  createResendSender,
} from '../backend/src/modules/resendEmail.js';
import {
  signSessionToken,
  verifySessionToken,
  verifyHmacSha256Signature,
  verifyWebhookTimestamp,
  verifyAdmobSsvSignature,
  sha256Hex,
} from '../backend/src/modules/security.js';
import workerEntry from '../backend/src/index.js';

/**
 * Minimal in-memory D1-compatible mock enforcing UNIQUE constraints & atomic conditional balance updates
 * for local concurrency, idempotency, session revocation, and double-spend unit tests.
 */
function createMockD1() {
  const walletTransactions = []; // enforces UNIQUE(idempotency_key) & UNIQUE(provider, provider_tx_id, tx_type)
  const walletAccounts = new Map(); // player_id -> { confirmed_credits_total, spent_total, refunded_total, available_balance, updated_at }
  const playerSessions = new Map(); // session_id -> { id, player_id, token_hash, expires_at, revoked_at }
  const purchaseOrders = new Map(); // order_id -> order row
  const players = new Map(); // recovery_subject_hash -> player row
  const otpChallenges = new Map(); // challenge_id -> challenge row
  const slotLinks = new Map(); // `${player_id}:${slot_id}` -> link row

  function prepare(sql) {
    const clean = sql.replace(/\s+/g, ' ').trim();
    return {
      bind(...args) {
        return {
          async run() {
            if (clean.startsWith('INSERT INTO auth_otp_challenges')) {
              const [id, email_hash, account_hint, code_hash, channel, max_attempts, expires_at, created_at] = args;
              otpChallenges.set(id, { id, email_hash, account_hint, code_hash, channel, attempts: 0, max_attempts, expires_at, used_at: null, created_at });
              return { meta: { changes: 1 } };
            }
            if (clean.startsWith('UPDATE auth_otp_challenges SET attempts = attempts + 1')) {
              const c = otpChallenges.get(args[0]);
              if (c) c.attempts++;
              return { meta: { changes: c ? 1 : 0 } };
            }
            if (clean.startsWith('UPDATE auth_otp_challenges SET used_at = ? WHERE id = ? AND used_at IS NULL')) {
              const [used_at, id] = args;
              const c = otpChallenges.get(id);
              if (!c || c.used_at !== null) return { meta: { changes: 0 } };
              c.used_at = used_at;
              return { meta: { changes: 1 } };
            }
            if (clean.startsWith('INSERT INTO players')) {
              const [id, recovery_subject_hash, account_hint, created_at, updated_at] = args;
              players.set(recovery_subject_hash, { id, recovery_provider: 'email_magic_link', recovery_subject_hash, account_hint, created_at, updated_at });
              return { meta: { changes: 1 } };
            }
            if (clean.startsWith('INSERT INTO player_sessions')) {
              const [id, player_id, device_label, channel, token_hash, expires_at, created_at] = args;
              playerSessions.set(id, { id, player_id, device_label, channel, token_hash, expires_at, revoked_at: null, created_at });
              return { meta: { changes: 1 } };
            }
            if (clean.startsWith('UPDATE player_sessions SET revoked_at = ?')) {
              const [revoked_at, id, player_id] = args;
              const s = playerSessions.get(id);
              if (!s || s.player_id !== player_id) return { meta: { changes: 0 } };
              s.revoked_at = revoked_at;
              return { meta: { changes: 1 } };
            }
            if (clean.startsWith('INSERT OR IGNORE INTO player_slot_links')) {
              const [player_id, slot_id, slot_label, channel, linked_at] = args;
              const k = `${player_id}:${slot_id}`;
              if (slotLinks.has(k)) return { meta: { changes: 0 } };
              slotLinks.set(k, { player_id, slot_id, slot_label, channel, linked_at });
              return { meta: { changes: 1 } };
            }
            if (clean.startsWith('INSERT INTO purchase_orders')) {
              const [id, player_id, pack_id, target_slot_id, coins_expected, price_brl_cents, created_at, updated_at] = args;
              purchaseOrders.set(id, {
                id,
                player_id,
                channel: 'web_game',
                provider: 'web_checkout',
                pack_id,
                target_slot_id,
                coins_expected,
                price_brl_cents,
                provider_order_id: null,
                status: 'created',
                created_at,
                updated_at,
              });
              return { meta: { changes: 1 } };
            }
            if (clean.startsWith('UPDATE purchase_orders SET provider_order_id = ?')) {
              const [provider_order_id, updated_at, id] = args;
              const ord = purchaseOrders.get(id);
              if (!ord) return { meta: { changes: 0 } };
              ord.provider_order_id = provider_order_id;
              ord.updated_at = updated_at;
              return { meta: { changes: 1 } };
            }
            if (clean.startsWith('UPDATE purchase_orders SET status = ?')) {
              const [status, provider_order_id, updated_at, id] = args;
              const ord = purchaseOrders.get(id);
              if (!ord) return { meta: { changes: 0 } };
              ord.status = status;
              ord.provider_order_id = provider_order_id;
              ord.updated_at = updated_at;
              return { meta: { changes: 1 } };
            }
            if (clean.startsWith('INSERT OR IGNORE INTO wallet_transactions')) {
              const [id, player_id, idempotency_key, provider, provider_tx_id, tx_type, status, coins_delta, target_slot_id, label, metadata_json, created_at] = args;
              const dup = walletTransactions.some(
                (t) => t.idempotency_key === idempotency_key || (t.provider === provider && t.provider_tx_id === provider_tx_id && t.tx_type === tx_type),
              );
              if (dup) return { meta: { changes: 0 } };
              walletTransactions.push({ id, player_id, idempotency_key, provider, provider_tx_id, tx_type, status, coins_delta, target_slot_id, label, metadata_json, created_at });
              return { meta: { changes: 1 } };
            }
            if (clean.startsWith('INSERT INTO wallet_transactions')) {
              const [id, player_id, idempotency_key, provider_tx_id, coins_delta, label, created_at] = args;
              walletTransactions.push({ id, player_id, idempotency_key, provider: 'wallet_spend', provider_tx_id, tx_type: 'spend', status: 'confirmed', coins_delta, label, created_at });
              return { meta: { changes: 1 } };
            }
            if (clean.startsWith('INSERT INTO wallet_accounts')) {
              const [player_id, creditAdd, refundAdd, delta, nowMs] = args;
              const cur = walletAccounts.get(player_id) || {
                player_id,
                confirmed_credits_total: 0,
                spent_total: 0,
                refunded_total: 0,
                available_balance: 0,
                updated_at: nowMs,
              };
              cur.confirmed_credits_total += creditAdd;
              cur.refunded_total += refundAdd;
              cur.available_balance += delta;
              cur.updated_at = nowMs;
              walletAccounts.set(player_id, cur);
              return { meta: { changes: 1 } };
            }
            if (clean.startsWith('UPDATE wallet_accounts SET available_balance = available_balance - ?')) {
              const [debit1, debit2, nowMs, player_id, minRequired] = args;
              const cur = walletAccounts.get(player_id);
              if (!cur || cur.available_balance < minRequired) {
                return { meta: { changes: 0 } };
              }
              cur.available_balance -= debit1;
              cur.spent_total += debit2;
              cur.updated_at = nowMs;
              return { meta: { changes: 1 } };
            }
            throw new Error(`Unhandled mock D1 run SQL: ${clean}`);
          },
          async first() {
            if (clean.includes('FROM auth_otp_challenges WHERE id = ?')) {
              return otpChallenges.get(args[0]) || null;
            }
            if (clean.includes('FROM players WHERE recovery_subject_hash = ?')) {
              return players.get(args[0]) || null;
            }
            if (clean.includes('FROM purchase_orders WHERE id = ?')) {
              return purchaseOrders.get(args[0]) || null;
            }
            if (clean.includes("FROM wallet_transactions WHERE provider = 'web_checkout' AND provider_tx_id = ?")) {
              return walletTransactions.find((t) => t.provider === 'web_checkout' && t.provider_tx_id === args[0] && t.tx_type === 'purchase') || null;
            }
            if (clean.includes('FROM wallet_transactions WHERE idempotency_key = ? OR')) {
              const [idem, prov, ptx, ttype] = args;
              return walletTransactions.find((t) => t.idempotency_key === idem || (t.provider === prov && t.provider_tx_id === ptx && t.tx_type === ttype)) || null;
            }
            if (clean.includes('FROM wallet_transactions WHERE idempotency_key = ?')) {
              return walletTransactions.find((t) => t.idempotency_key === args[0]) || null;
            }
            if (clean.includes('FROM player_sessions WHERE id = ? AND token_hash = ?')) {
              const [sid, hash] = args;
              const row = playerSessions.get(sid);
              return row && row.token_hash === hash ? row : null;
            }
            if (clean.includes('FROM wallet_accounts WHERE player_id = ?')) {
              return walletAccounts.get(args[0]) || null;
            }
            return null;
          },
          async all() {
            if (clean.includes('FROM wallet_transactions WHERE player_id = ?')) {
              const playerId = args[0];
              return {
                results: walletTransactions
                  .filter((t) => t.player_id === playerId)
                  .map((t) => ({
                    serverTxId: t.id,
                    type: t.tx_type,
                    status: t.status,
                    coinsDelta: t.coins_delta,
                    targetSlotId: t.target_slot_id,
                    label: t.label,
                    createdAt: t.created_at,
                  })),
              };
            }
            return { results: [] };
          },
        };
      },
    };
  }

  return { prepare, _walletAccounts: walletAccounts, _walletTransactions: walletTransactions, _playerSessions: playerSessions, _purchaseOrders: purchaseOrders };
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

console.log('Running Ilha dos Sonhos Security, Concurrency & Monetization Integrity Suite...\n');

// 1. Approved Coin Packs Catalog & Client/Backend Parity
await test('Approved 4 coin packs match exact commercial spec & backend parity', () => {
  assert.equal(COIN_PACKS.length, 4);
  const expected = [
    ['pack_brisa_10k', 'Brisa', 10000, 490],
    ['pack_mare_35k', 'Maré', 35000, 1190],
    ['pack_arquipelago_100k', 'Arquipélago', 100000, 2790],
    ['pack_horizonte_250k', 'Horizonte', 250000, 5990],
  ];
  for (let i = 0; i < expected.length; i++) {
    const [id, name, coins, cents] = expected[i];
    assert.equal(COIN_PACKS[i].id, id);
    assert.equal(COIN_PACKS[i].name, name);
    assert.equal(COIN_PACKS[i].coins, coins);
    assert.equal(COIN_PACKS[i].priceBrlCents, cents);
    assert.equal(APPROVED_PACKS[id].coins, coins);
    assert.equal(APPROVED_PACKS[id].priceBrlCents, cents);
  }
});

// 2. Rewarded Ads Strict Cap & Satisfaction Ordering (All 10 Phases)
await test('Rewarded ads apply satisfaction BEFORE strict 24h cap and NEVER exceed cap across all 10 phases', () => {
  const expectedBases = [220, 420, 700, 1100, 1750, 2400, 3250, 4250, 5500, 6000];
  for (let phase = 1; phase <= 10; phase++) {
    assert.equal(REWARDED_AD_CONFIG.baseRewardByPhase[phase], expectedBases[phase - 1]);
    assert.equal(APPROVED_AD_RULES.baseRewardByPhase[phase], expectedBases[phase - 1]);

    const cap = getStrictDailyCoinCap(phase);
    const grants = [];
    let totalGranted = 0;
    const baseTime = 1_700_000_000_000;

    for (let i = 0; i < 6; i++) {
      const nowMs = baseTime + i * 360_000;
      const decision = evaluateRewardedAdGrant({ phase, satisfaction: 99, recentGrants: grants, nowMs });
      if (decision.allowed) {
        totalGranted += decision.coinsToGrant;
        grants.push({ grantedAtMs: nowMs, coinsGranted: decision.coinsToGrant });
      }
      assert.ok(totalGranted <= cap, `Phase ${phase} exceeded strict daily cap`);
    }
    assert.equal(totalGranted, cap);

    // 7th ad inside 24h window MUST be rejected
    const seventh = evaluateRewardedAdGrant({ phase, satisfaction: 99, recentGrants: grants, nowMs: baseTime + 7 * 360_000 });
    assert.equal(seventh.allowed, false);
    assert.equal(seventh.coinsToGrant, 0);

    const nearCapQuote = computeRewardedAdQuote({ phase, satisfaction: 99, coinsGrantedLast24h: cap - 50, adsWatchedLast24h: 5 });
    assert.equal(nearCapQuote.finalReward, 50);
  }
});

// 3. Cooldown enforcement (6 minutes = 360s)
await test('Rewarded ads enforce strict 6-minute (360s) cooldown', () => {
  const t0 = 1_700_000_000_000;
  const grants = [{ grantedAtMs: t0, coinsGranted: 220 }];

  const tooSoon = evaluateRewardedAdGrant({ phase: 1, satisfaction: 85, recentGrants: grants, nowMs: t0 + 359_000 });
  assert.equal(tooSoon.allowed, false);
  assert.equal(tooSoon.reason, 'COOLDOWN_ACTIVE');

  const ok = evaluateRewardedAdGrant({ phase: 1, satisfaction: 85, recentGrants: grants, nowMs: t0 + 360_000 });
  assert.equal(ok.allowed, true);
  assert.equal(ok.coinsToGrant, 220);
});

// 4. Boat Ad System remains 100% dormant when provider not approved/configured
await test('Boat rewarded-ad system stays completely dormant when no provider is configured (no balloons, no client grants)', () => {
  const sys = createBoatRewardedAdSystem({
    overlayLayer: null,
    modalEl: null,
    bodyEl: null,
    closeBtnEl: null,
    getCruisingBoats: () => [{ id: 'boat_1', name: 'Veleiro', mesh: { position: { x: 0, y: 0, z: 0 } } }],
    getActiveMaritimeEventBoatId: () => null,
    getUnlockedIslandCount: () => 5,
    getSatisfaction: () => 95,
  });
  // Advance 120 seconds in safe mode -> MUST NOT spawn any offer!
  for (let i = 0; i < 120; i++) sys.update(1, null, 1280, 720);
  assert.equal(sys.getActiveOffer(), null);

  // Selector still excludes maritime event boat
  const picked = selectEligibleAdBoat(
    [{ id: 'boat_1', mesh: {} }, { id: 'boat_2', mesh: {} }],
    'boat_1',
    null,
  );
  assert.equal(picked.id, 'boat_2');
});

// 5. Concurrent Simultaneous Transactions & Repeated Callbacks (Backend D1 Idempotency)
await test('Two simultaneous requests of the SAME transaction credit balance exactly ONCE', async () => {
  const db = createMockD1();
  const payload = {
    txId: 'tx_concurrent_1',
    playerId: 'player_1',
    idempotencyKey: 'idem_pack_mare_001',
    provider: 'web_checkout',
    providerTxId: 'mp_order_999',
    txType: 'purchase',
    status: 'confirmed',
    coinsDelta: 35000,
    label: 'Pacote Maré',
  };

  const [r1, r2] = await Promise.all([
    applyIdempotentTransaction(db, payload),
    applyIdempotentTransaction(db, { ...payload, txId: 'tx_concurrent_2' }),
  ]);

  const appliedCount = [r1, r2].filter((r) => r.applied).length;
  const dupCount = [r1, r2].filter((r) => r.duplicate).length;
  assert.equal(appliedCount, 1);
  assert.equal(dupCount, 1);
  assert.equal(db._walletAccounts.get('player_1').available_balance, 35000);
  assert.equal(db._walletAccounts.get('player_1').confirmed_credits_total, 35000);

  // Repeated callback with different idempotencyKey but SAME provider_tx_id (e.g. AdMob SSV retry)
  const ad1 = await applyIdempotentTransaction(db, {
    txId: 'tx_ad_1',
    playerId: 'player_1',
    idempotencyKey: 'idem_ad_1',
    provider: 'admob_ssv',
    providerTxId: 'admob_tx_777',
    txType: 'rewarded_ad',
    status: 'confirmed',
    coinsDelta: 700,
    label: 'Anúncio Recompensado',
  });
  const adReplay = await applyIdempotentTransaction(db, {
    txId: 'tx_ad_2',
    playerId: 'player_1',
    idempotencyKey: 'idem_ad_2_different_key',
    provider: 'admob_ssv',
    providerTxId: 'admob_tx_777',
    txType: 'rewarded_ad',
    status: 'confirmed',
    coinsDelta: 700,
    label: 'Anúncio Recompensado (replay)',
  });
  assert.equal(ad1.applied, true);
  assert.equal(adReplay.applied, false);
  assert.equal(adReplay.duplicate, true);
  assert.equal(db._walletAccounts.get('player_1').available_balance, 35700);
});

// 6. Repeated Refund & Concurrent Double-Spend Guard (Insufficient Balance)
await test('Repeated refunds subtract ONCE and concurrent spends from 2 devices cannot double-spend', async () => {
  const db = createMockD1();
  await applyIdempotentTransaction(db, {
    txId: 'tx_buy_10k',
    playerId: 'player_2',
    idempotencyKey: 'idem_buy_10k',
    provider: 'google_play',
    providerTxId: 'gpa_1234',
    txType: 'purchase',
    status: 'confirmed',
    coinsDelta: 10000,
    label: 'Pacote Brisa',
  });

  // Two devices attempt to spend 8.000 simultaneously from a 10.000 balance
  const [sp1, sp2] = await Promise.all([
    atomicDebitBalance(db, { txId: 'sp_1', playerId: 'player_2', idempotencyKey: 'sp_idem_1', amount: 8000 }),
    atomicDebitBalance(db, { txId: 'sp_2', playerId: 'player_2', idempotencyKey: 'sp_idem_2', amount: 8000 }),
  ]);

  assert.equal([sp1, sp2].filter((r) => r.ok).length, 1, 'Exactly one spend must succeed');
  assert.equal([sp1, sp2].filter((r) => r.code === 'INSUFFICIENT_BALANCE').length, 1, 'Second spend must fail with INSUFFICIENT_BALANCE');
  assert.equal(db._walletAccounts.get('player_2').available_balance, 2000);

  // Repeated refund for gpa_1234 -> applied ONCE (available_balance becomes -8000 for auditability, never -18000!)
  const ref1 = await applyIdempotentTransaction(db, {
    txId: 'ref_1',
    playerId: 'player_2',
    idempotencyKey: 'ref_idem_1',
    provider: 'google_play',
    providerTxId: 'gpa_1234',
    txType: 'refund_adjustment',
    status: 'refunded',
    coinsDelta: -10000,
    label: 'Reembolso Google Play',
  });
  const ref2 = await applyIdempotentTransaction(db, {
    txId: 'ref_2',
    playerId: 'player_2',
    idempotencyKey: 'ref_idem_2',
    provider: 'google_play',
    providerTxId: 'gpa_1234',
    txType: 'refund_adjustment',
    status: 'refunded',
    coinsDelta: -10000,
    label: 'Reembolso Google Play (duplicado)',
  });
  assert.equal(ref1.applied, true);
  assert.equal(ref2.applied, false);
  assert.equal(ref2.duplicate, true);
  assert.equal(db._walletAccounts.get('player_2').available_balance, -8000);
  assert.equal(db._walletAccounts.get('player_2').refunded_total, 10000);
});

// 7. Webhook Signatures (Invalid HMAC, Stale Timestamp, Valid/Tampered ECDSA AdMob SSV)
await test('Webhooks reject invalid HMAC signatures, stale timestamps and tampered AdMob SSV ECDSA signatures', async () => {
  const secret = 'test-webhook-secret-local-only-12345';
  const nowSec = Math.floor(Date.now() / 1000);
  const rawBody = JSON.stringify({ order: 'ord_1', status: 'paid' });

  // Stale timestamp (> 5 min old) rejected
  assert.equal(verifyWebhookTimestamp(nowSec - 400), false);
  assert.equal(verifyWebhookTimestamp(nowSec), true);

  // Invalid Mercado Pago x-signature rejected by Worker endpoint with 401
  const badWebRes = await workerEntry.fetch(
    new Request('https://api.ilhadossonhos.online/v1/webhooks/web/payments?data.id=12345&type=payment', {
      method: 'POST',
      headers: {
        'x-request-id': 'req_bad_1',
        'x-signature': `ts=${nowSec},v1=${'0'.repeat(64)}`,
      },
      body: rawBody,
    }),
    {
      ENVIRONMENT: 'staging',
      MERCADO_PAGO_MODE: 'sandbox',
      WEB_PAYMENTS_ENABLED: 'true',
      MERCADO_PAGO_ACCESS_TOKEN: 'TEST-local-mock',
      MERCADO_PAGO_WEBHOOK_SECRET: secret,
      DB: createMockD1(),
      DISABLE_RATE_LIMIT: 'true',
    },
  );
  assert.equal(badWebRes.status, 401);
  assert.equal(await verifyHmacSha256Signature(rawBody, 'deadbeef', secret), false);

  // Ephemeral ECDSA P-256 keypair test for AdMob SSV cryptographic verifier
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const msg = 'ad_network=5450213213286189855&ad_unit=1234567890&reward_amount=220&reward_item=coins&timestamp=1700000000&transaction_id=tx_ssv_1&user_id=player_1';
  const sigBuf = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, kp.privateKey, new TextEncoder().encode(msg));
  const sigB64Url = Buffer.from(sigBuf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const validCheck = await verifyAdmobSsvSignature(`?${msg}&signature=${sigB64Url}&key_id=1`, kp.publicKey);
  assert.equal(validCheck.valid, true);

  // Tampered reward_amount fails ECDSA verification!
  const tamperedMsg = msg.replace('reward_amount=220', 'reward_amount=999999');
  const tamperedCheck = await verifyAdmobSsvSignature(`?${tamperedMsg}&signature=${sigB64Url}&key_id=1`, kp.publicKey);
  assert.equal(tamperedCheck.valid, false);
});

// 8. Session Expiration & Revocation Verification
await test('Expired and revoked sessions are rejected with 401 on authenticated wallet endpoints', async () => {
  const db = createMockD1();
  const secret = 'test-session-secret-local-only-987654321';
  const nowMs = Date.now();

  // Expired token
  const expiredToken = await signSessionToken({ sub: 'player_1', sid: 'sess_exp', exp: nowMs - 1000 }, secret);
  const expCheck = await verifySessionToken(expiredToken, secret, db, nowMs);
  assert.equal(expCheck.valid, false);
  assert.equal(expCheck.reason, 'SESSION_EXPIRED');

  // Revoked session in D1
  const validToken = await signSessionToken({ sub: 'player_1', sid: 'sess_rev', exp: nowMs + 60_000 }, secret);
  db._playerSessions.set('sess_rev', {
    id: 'sess_rev',
    player_id: 'player_1',
    token_hash: await sha256Hex(validToken),
    expires_at: nowMs + 60_000,
    revoked_at: nowMs - 500,
  });
  const revCheck = await verifySessionToken(validToken, secret, db, nowMs);
  assert.equal(revCheck.valid, false);
  assert.equal(revCheck.reason, 'SESSION_REVOKED');

  // Worker returns 401 for revoked session
  const res = await workerEntry.fetch(
    new Request('https://api.ilhadossonhos.online/v1/wallet/status', {
      headers: { authorization: `Bearer ${validToken}` },
    }),
    { DB: db, SESSION_SIGNING_SECRET: secret, DISABLE_RATE_LIMIT: 'true' },
  );
  assert.equal(res.status, 401);
});

// 9. Cross-Slot Double-Credit Prevention, Recovery on Another Device & Legacy Save Migration
await test('Wallet prevents cross-slot double-crediting, supports recovery on a new device, and migrates legacy saves losslessly', async () => {
  // A. Cross-slot guard on same device
  const mem1 = new Map();
  const storage1 = { getItem: (k) => mem1.get(k) ?? null, setItem: (k, v) => mem1.set(k, String(v)) };
  let creditedTotal = 0;
  const wallet1 = createWalletService({
    storage: storage1,
    channelOverride: DISTRIBUTION_CHANNELS.WEB_GAME,
    isOnlineFn: () => true,
    onApplyConfirmedCredit: ({ coinsDelta }) => { creditedTotal += coinsDelta; },
  });

  // Unlinked web purchase MUST prompt auth without minting coins
  const buyRes = await wallet1.requestPackPurchase('pack_brisa_10k');
  assert.equal(buyRes.ok, false);
  assert.equal(buyRes.state, STORE_STATES.RECOVERING);
  assert.equal(buyRes.code, 'AUTH_REQUIRED');
  assert.equal(creditedTotal, 0);

  // Apply tx_001 to Slot A -> succeeds; try applying tx_001 to Slot B -> BLOCKED!
  const slotASet = new Set();
  const slotBSet = new Set();
  const serverTxs = [{ serverTxId: 'srv_tx_001', type: 'purchase', status: 'confirmed', coinsDelta: 10000, label: 'Brisa' }];
  const rA = wallet1.reconcileServerTransactions(serverTxs, slotASet, 'slot_A');
  const rB = wallet1.reconcileServerTransactions(serverTxs, slotBSet, 'slot_B');
  assert.equal(rA.appliedCount, 1);
  assert.equal(rB.appliedCount, 0);
  assert.equal(rB.skippedOtherSlot, 1);
  assert.equal(creditedTotal, 10000);

  // B. Recovery on a fresh second device (empty storage) reconciles confirmed server credits cleanly
  const mem2 = new Map();
  const storage2 = { getItem: (k) => mem2.get(k) ?? null, setItem: (k, v) => mem2.set(k, String(v)) };
  let device2Credits = 0;
  const wallet2 = createWalletService({
    storage: storage2,
    channelOverride: DISTRIBUTION_CHANNELS.ANDROID_PLAY,
    isOnlineFn: () => true,
    onApplyConfirmedCredit: ({ coinsDelta }) => { device2Credits += coinsDelta; },
  });
  const rec = wallet2.reconcileServerTransactions(serverTxs, new Set(), 'slot_recovered');
  assert.equal(rec.appliedCount, 1);
  assert.equal(device2Credits, 10000);

  // C. Lossless legacy v1 single-save migration
  const memLegacy = new Map();
  memLegacy.set('ilha-dos-sonhos-admin-v1', JSON.stringify({
    money: 18450,
    unlockedRegions: ['islet', 'aquatic', 'adventure'],
    employees: [{ uid: 'e1', roleId: 'operator', islandId: 'islet' }],
  }));
  const legacyStorage = { getItem: (k) => memLegacy.get(k) ?? null, setItem: (k, v) => memLegacy.set(k, String(v)) };
  const sm = createSaveManager(legacyStorage);
  const migrated = sm.getLatestSlot();
  assert.ok(migrated);
  assert.equal(migrated.data.money, 18450);
  assert.deepEqual(migrated.data.unlockedRegions, ['islet', 'aquatic', 'adventure']);
  assert.deepEqual(migrated.data.appliedServerTxIds, []);
  assert.equal(migrated.data.serverConfirmedCredits, 0);
});

// 10. Channel Separation & Static Website/Bundle Checks
await test('Direct APK never enables Play Billing; website has no invented contacts/Publisher ID and no AdSense in /jogar/', () => {
  const directApk = getDistributionChannel({ isCapacitorAndroid: true, buildChannel: '' });
  const directCaps = getChannelCapabilities(directApk, {
    ...MONETIZATION_RUNTIME,
    backendBaseUrl: 'https://api.example.com',
    providers: { googlePlayBilling: true, webCheckout: true, admobRewarded: false, webHtml5Rewarded: false },
  });
  assert.equal(directCaps.billingAvailable, false);
  assert.equal(directCaps.billingProvider, 'none_direct_apk');

  for (const rel of ['site/privacidade.html', 'site/sobre.html', 'site/suporte.html', 'site/ads.txt']) {
    assert.ok(existsSync(resolve(rel)), `Missing required file: ${rel}`);
  }
  const adsTxt = readFileSync(resolve('site/ads.txt'), 'utf8');
  const activeLines = adsTxt.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
  assert.equal(activeLines.length, 0, 'ads.txt must not contain invented Publisher IDs');

  const suporteHtml = readFileSync(resolve('site/suporte.html'), 'utf8');
  assert.equal(/suporte@ilhadossonhos\.online/i.test(suporteHtml), false, 'Must not contain unverified/invented email');

  const gameHtml = readFileSync(resolve('index.html'), 'utf8');
  assert.equal(/adsbygoogle|pagead2\.googlesyndication/i.test(gameHtml), false, 'Game HTML must never include AdSense');
});

// =========================================================================
// PHASE 2C — MERCADO PAGO ORDERS API (LOCAL ISOLATED UNIT TESTS ONLY — NO REAL PAYMENTS)
// =========================================================================
async function signMpOrderManifest(dataId, requestId, ts, secret, lowercase = true) {
  const idPart = lowercase ? String(dataId).toLowerCase() : String(dataId);
  const manifest = `id:${idPart};request-id:${requestId};ts:${ts};`;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(manifest)));
  const hex = Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
  return `ts=${ts},v1=${hex}`;
}

const jsonResp = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

await test('[LOCAL TEST] Production/Staging isolation blocks production env, non-sandbox mode, APP_USR tokens & missing D1', async () => {
  const req = new Request('https://api.ilhadossonhos.online/v1/billing/web/checkout', { method: 'POST', body: '{}' });
  const prodRes = await createMercadoPagoOrder(req, {
    ENVIRONMENT: 'production',
    MERCADO_PAGO_MODE: 'sandbox',
    WEB_PAYMENTS_ENABLED: 'true',
    MERCADO_PAGO_ACCESS_TOKEN: 'TEST-local-mock',
    DB: createMockD1(),
  }, jsonResp);
  assert.equal(prodRes.status, 503);
  assert.equal((await prodRes.json()).code, 'PRODUCTION_CHECKOUT_LOCKED');

  const badTokenRes = await createMercadoPagoOrder(req, {
    ENVIRONMENT: 'staging',
    MERCADO_PAGO_MODE: 'sandbox',
    WEB_PAYMENTS_ENABLED: 'true',
    MERCADO_PAGO_ACCESS_TOKEN: 'invalid-short',
    DB: createMockD1(),
  }, jsonResp);
  assert.equal(badTokenRes.status, 503);
  assert.equal((await badTokenRes.json()).code, 'INVALID_ACCESS_TOKEN_FORMAT');

  const noDbRes = await createMercadoPagoOrder(req, {
    ENVIRONMENT: 'staging',
    MERCADO_PAGO_MODE: 'sandbox',
    WEB_PAYMENTS_ENABLED: 'true',
    MERCADO_PAGO_ACCESS_TOKEN: 'APP_USR-local-sandbox-test-user-token',
    DB: null,
  }, jsonResp);
  assert.equal(noDbRes.status, 503);
  assert.equal((await noDbRes.json()).code, 'DB_UNAVAILABLE');
});

await test('[LOCAL TEST] Orders API rejects tampered price/coins/external_reference & invalid packId before calling Mercado Pago', async () => {
  const db = createMockD1();
  const secret = 'local-staging-session-secret-12345';
  const nowMs = Date.now();
  const token = await signSessionToken({ sub: 'player_mp_1', sid: 's_mp_1', exp: nowMs + 60_000 }, secret);
  db._playerSessions.set('s_mp_1', { id: 's_mp_1', player_id: 'player_mp_1', token_hash: await sha256Hex(token), expires_at: nowMs + 60_000, revoked_at: null });

  const env = {
    ENVIRONMENT: 'staging',
    MERCADO_PAGO_MODE: 'sandbox',
    WEB_PAYMENTS_ENABLED: 'true',
    MERCADO_PAGO_ACCESS_TOKEN: 'TEST-local-mock',
    SESSION_SIGNING_SECRET: secret,
    DB: db,
  };

  let fetchCalled = false;
  const tamperedPrice = await createMercadoPagoOrder(new Request('https://api.ilhadossonhos.online/v1/billing/web/checkout', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ packId: 'pack_horizonte_250k', total_amount: '0.01', coins: 9999999 }),
  }), env, jsonResp, { fetchFn: async () => { fetchCalled = true; return new Response('{}'); } });
  assert.equal(tamperedPrice.status, 400);
  assert.equal((await tamperedPrice.json()).code, 'CLIENT_PRICE_TAMPERING_REJECTED');

  const tamperedRef = await createMercadoPagoOrder(new Request('https://api.ilhadossonhos.online/v1/billing/web/checkout', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ packId: 'pack_brisa_10k', external_reference: 'hijacked_order_id' }),
  }), env, jsonResp, { fetchFn: async () => { fetchCalled = true; return new Response('{}'); } });
  assert.equal(tamperedRef.status, 400);
  assert.equal((await tamperedRef.json()).code, 'CLIENT_PRICE_TAMPERING_REJECTED');

  const badPack = await createMercadoPagoOrder(new Request('https://api.ilhadossonhos.online/v1/billing/web/checkout', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ packId: 'pack_inexistente' }),
  }), env, jsonResp, { fetchFn: async () => { fetchCalled = true; return new Response('{}'); } });
  assert.equal(badPack.status, 400);
  assert.equal((await badPack.json()).code, 'INVALID_PACK_ID');
  assert.equal(fetchCalled, false);
});

await test('[LOCAL TEST] Orders API full lifecycle: POST /v1/orders -> action_required (0) -> failed/canceled (0) -> concurrent processed webhooks (1x credit) -> refund & chargeback', async () => {
  const db = createMockD1();
  const sessSecret = 'local-staging-session-secret-12345';
  const whSecret = 'local-mp-webhook-secret-987654321';
  const nowMs = Date.now();
  const token = await signSessionToken({ sub: 'player_mp_2', sid: 's_mp_2', exp: nowMs + 60_000 }, sessSecret);
  db._playerSessions.set('s_mp_2', { id: 's_mp_2', player_id: 'player_mp_2', token_hash: await sha256Hex(token), expires_at: nowMs + 60_000, revoked_at: null });

  const env = {
    ENVIRONMENT: 'staging',
    MERCADO_PAGO_MODE: 'sandbox',
    WEB_PAYMENTS_ENABLED: 'true',
    MERCADO_PAGO_ACCESS_TOKEN: 'TEST-local-mock-token',
    MERCADO_PAGO_WEBHOOK_SECRET: whSecret,
    SESSION_SIGNING_SECRET: sessSecret,
    DB: db,
  };

  // 1. Create Order (verifies POST /v1/orders, X-Idempotency-Key, type=online, processing_mode=manual, total_amount=11.90)
  let capturedUrl = '';
  let capturedHeaders = null;
  let capturedBody = null;
  const ordRes = await createMercadoPagoOrder(
    new Request('https://api.ilhadossonhos.online/v1/billing/web/checkout', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ packId: 'pack_mare_35k', targetSlotId: 'slot_main_1' }),
    }),
    env,
    jsonResp,
    {
      fetchFn: async (url, opts) => {
        capturedUrl = url;
        capturedHeaders = opts.headers;
        capturedBody = JSON.parse(opts.body);
        return jsonResp({ id: 'ORD01TESTMARE35K', checkout_url: 'https://sandbox.mercadopago.com.br/checkout/v1/redirect?order_id=ORD01TESTMARE35K' });
      },
    },
  );
  assert.equal(ordRes.status, 200);
  const ordJson = await ordRes.json();
  assert.equal(capturedUrl, MERCADO_PAGO_ORDERS_URL);
  assert.ok(capturedHeaders['x-idempotency-key']);
  assert.equal(capturedBody.type, 'online');
  assert.equal(capturedBody.processing_mode, 'manual');
  assert.equal(capturedBody.total_amount, '11.90');
  assert.equal(capturedBody.items[0].unit_price, '11.90');
  assert.equal(capturedBody.items[0].external_code, 'web_coins_mare_35000');
  assert.equal(capturedBody.config.online.auto_return, 'approved');
  assert.equal(ordJson.coinsExpected, 35000);
  assert.equal(ordJson.mpOrderId, 'ORD01TESTMARE35K');
  const externalRef = ordJson.orderId;

  // Helper to send signed Orders webhook (using 13-digit epoch ms timestamp as in Orders API!)
  async function sendSignedOrderWebhook(mpOrderId, mpOrderGetResponse, lowercase = true) {
    const reqId = `req_${mpOrderId}_${Math.random().toString(16).slice(2, 8)}`;
    const xSig = await signMpOrderManifest(mpOrderId, reqId, nowMs, whSecret, lowercase);
    return processMercadoPagoOrderWebhook(
      new Request(`https://api.ilhadossonhos.online/v1/webhooks/web/payments?data.id=${mpOrderId}&type=order`, {
        method: 'POST',
        headers: { 'x-signature': xSig, 'x-request-id': reqId, 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'order', action: 'order.updated', data: { id: mpOrderId } }),
      }),
      env,
      jsonResp,
      {
        nowMs,
        fetchFn: async (url) => {
          assert.equal(url, `${MERCADO_PAGO_ORDERS_URL}/${mpOrderId}`);
          return jsonResp(mpOrderGetResponse);
        },
      },
    );
  }

  // 2. action_required (pending) -> ZERO coins
  const pendRes = await sendSignedOrderWebhook('ORD01TESTMARE35K', {
    id: 'ORD01TESTMARE35K', status: 'action_required', status_detail: 'waiting_payment',
    total_amount: '11.90', currency: 'BRL', external_reference: externalRef,
    items: [{ id: 'web_coins_mare_35000', currency_id: 'BRL' }],
  });
  assert.equal((await pendRes.json()).credited, false);
  assert.equal(db._walletAccounts.get('player_mp_2'), undefined);

  // 3. failed & canceled -> ZERO coins
  const failRes = await sendSignedOrderWebhook('ORD01TESTMARE35K', {
    id: 'ORD01TESTMARE35K', status: 'failed', status_detail: 'rejected',
    total_amount: '11.90', currency: 'BRL', external_reference: externalRef,
    items: [{ id: 'web_coins_mare_35000', currency_id: 'BRL' }],
  });
  assert.equal((await failRes.json()).status, 'failed');

  const cancRes = await sendSignedOrderWebhook('ORD01TESTMARE35K', {
    id: 'ORD01TESTMARE35K', status: 'canceled', status_detail: 'expired',
    total_amount: '11.90', currency: 'BRL', external_reference: externalRef,
    items: [{ id: 'web_coins_mare_35000', currency_id: 'BRL' }],
  });
  assert.equal((await cancRes.json()).status, 'failed');
  assert.equal(db._walletAccounts.get('player_mp_2'), undefined);

  // 4. Two SIMULTANEOUS processed webhooks (exact-case & lowercase manifest) -> credits 35.000 ONCE!
  const processedPayload = {
    id: 'ORD01TESTMARE35K', status: 'processed', status_detail: 'accredited',
    total_amount: '11.90', currency: 'BRL', external_reference: externalRef,
    items: [{ id: 'web_coins_mare_35000', currency_id: 'BRL' }],
    transactions: { payments: [{ id: 'PAY01', amount: '11.90', status: 'processed', status_detail: 'accredited' }] },
  };
  const [c1, c2] = await Promise.all([
    sendSignedOrderWebhook('ORD01TESTMARE35K', processedPayload, true),
    sendSignedOrderWebhook('ORD01TESTMARE35K', processedPayload, false),
  ]);
  const [j1, j2] = await Promise.all([c1.json(), c2.json()]);
  assert.equal([j1, j2].filter((x) => x.credited).length, 1);
  assert.equal([j1, j2].filter((x) => x.duplicate).length, 1);
  assert.equal(db._walletAccounts.get('player_mp_2').available_balance, 35000);

  // 5. Refund & Chargeback -> reverses 35.000 ONCE; repeated reversal does NOT double-subtract!
  const ref1 = await sendSignedOrderWebhook('ORD01TESTMARE35K', {
    ...processedPayload, status: 'refunded', status_detail: 'refunded',
  });
  assert.equal((await ref1.json()).reversed, true);
  assert.equal(db._walletAccounts.get('player_mp_2').available_balance, 0);

  const cb2 = await sendSignedOrderWebhook('ORD01TESTMARE35K', {
    ...processedPayload, status: 'charged_back', status_detail: 'settled',
  });
  assert.equal((await cb2.json()).reversed, false);
  assert.equal(db._walletAccounts.get('player_mp_2').available_balance, 0);
});

await test('[LOCAL TEST] Orders webhook rejects invalid signature, hijacked order ID, mismatched player/SKU/amount/currency & MP outage (502)', async () => {
  const db = createMockD1();
  const whSecret = 'local-mp-webhook-secret-987654321';
  const nowMs = Date.now();
  db._purchaseOrders.set('ord_guard_1', {
    id: 'ord_guard_1',
    player_id: 'player_owner',
    pack_id: 'pack_brisa_10k',
    target_slot_id: 'slot_1',
    coins_expected: 10000,
    price_brl_cents: 490,
    provider_order_id: 'ORD01LEGIT',
    status: 'created',
  });

  const env = {
    ENVIRONMENT: 'staging',
    MERCADO_PAGO_MODE: 'sandbox',
    WEB_PAYMENTS_ENABLED: 'true',
    MERCADO_PAGO_ACCESS_TOKEN: 'TEST-local-mock',
    MERCADO_PAGO_WEBHOOK_SECRET: whSecret,
    DB: db,
  };

  async function callWh(mpOrderId, fetchFn, overrideSig = null) {
    const reqId = `req_${mpOrderId}`;
    const xSig = overrideSig ?? await signMpOrderManifest(mpOrderId, reqId, nowMs, whSecret);
    return processMercadoPagoOrderWebhook(
      new Request(`https://api.ilhadossonhos.online/v1/webhooks/web/payments?data.id=${mpOrderId}&type=order`, {
        method: 'POST',
        headers: { 'x-signature': xSig, 'x-request-id': reqId, 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'order', data: { id: mpOrderId } }),
      }),
      env,
      jsonResp,
      { nowMs, fetchFn },
    );
  }

  // Invalid signature -> 401
  const badSig = await callWh('ORD01LEGIT', async () => jsonResp({}), `ts=${nowMs},v1=${'0'.repeat(64)}`);
  assert.equal(badSig.status, 401);

  // Missing data.id in URL query string (present ONLY in JSON body) -> 401
  const noQueryIdSig = await signMpOrderManifest('ORD01LEGIT', 'req_no_q', nowMs, whSecret);
  const noQueryRes = await processMercadoPagoOrderWebhook(
    new Request('https://api.ilhadossonhos.online/v1/webhooks/web/payments?type=order', {
      method: 'POST',
      headers: { 'x-signature': noQueryIdSig, 'x-request-id': 'req_no_q', 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'order', data: { id: 'ORD01LEGIT' } }),
    }),
    env,
    jsonResp,
    { nowMs, fetchFn: async () => jsonResp({}) },
  );
  assert.equal(noQueryRes.status, 401);
  assert.equal((await noQueryRes.json()).code, 'MISSING_QUERY_DATA_ID');

  // Mismatched query data.id vs body data.id -> 400
  const mismatchRes = await processMercadoPagoOrderWebhook(
    new Request('https://api.ilhadossonhos.online/v1/webhooks/web/payments?data.id=ORD01LEGIT&type=order', {
      method: 'POST',
      headers: { 'x-signature': noQueryIdSig, 'x-request-id': 'req_no_q', 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'order', data: { id: 'ORD01OTHER' } }),
    }),
    env,
    jsonResp,
    { nowMs, fetchFn: async () => jsonResp({}) },
  );
  assert.equal(mismatchRes.status, 400);
  assert.equal((await mismatchRes.json()).code, 'DATA_ID_MISMATCH');

  // Order marked processed WITHOUT an approved payment in transactions.payments -> 422 (ZERO coins!)
  const noApprovedPay = await callWh('ORD01LEGIT', async () => jsonResp({
    id: 'ORD01LEGIT', status: 'processed', status_detail: 'accredited',
    total_amount: '4.90', currency: 'BRL', external_reference: 'ord_guard_1',
    items: [{ id: 'web_coins_brisa_10000', currency_id: 'BRL' }],
    transactions: { payments: [{ id: 'PAY_FAIL', amount: '4.90', status: 'failed', status_detail: 'rejected' }] },
  }));
  assert.equal(noApprovedPay.status, 422);
  assert.equal((await noApprovedPay.json()).code, 'PAYMENT_NOT_APPROVED');

  // Hijacked provider_order_id pointing at same external_reference -> 403
  const hijacked = await callWh('ORD01FAKE', async () => jsonResp({
    id: 'ORD01FAKE', status: 'processed', total_amount: '4.90', currency: 'BRL',
    external_reference: 'ord_guard_1', items: [{ id: 'web_coins_brisa_10000', currency_id: 'BRL' }],
  }));
  assert.equal(hijacked.status, 403);
  assert.equal((await hijacked.json()).code, 'PROVIDER_ORDER_ID_MISMATCH');

  // Mismatched pack SKU -> 422
  const badSku = await callWh('ORD01LEGIT', async () => jsonResp({
    id: 'ORD01LEGIT', status: 'processed', total_amount: '4.90', currency: 'BRL',
    external_reference: 'ord_guard_1', items: [{ id: 'web_coins_horizonte_250000', currency_id: 'BRL' }],
  }));
  assert.equal(badSku.status, 422);
  assert.equal((await badSku.json()).code, 'PACK_SKU_MISMATCH');

  // Divergent amount / currency -> 422
  const badAmount = await callWh('ORD01LEGIT', async () => jsonResp({
    id: 'ORD01LEGIT', status: 'processed', total_amount: '1.00', currency: 'USD',
    external_reference: 'ord_guard_1', items: [{ id: 'web_coins_brisa_10000', currency_id: 'USD' }],
  }));
  assert.equal(badAmount.status, 422);
  assert.equal((await badAmount.json()).code, 'AMOUNT_OR_CURRENCY_MISMATCH');

  // Mercado Pago API outage -> 502
  const mpDown = await callWh('ORD01LEGIT', async () => { throw new Error('ECONNRESET'); });
  assert.equal(mpDown.status, 502);
  assert.equal((await mpDown.json()).code, 'MERCADO_PAGO_UNAVAILABLE');

  // Zero coins credited in all error cases
  assert.equal(db._walletAccounts.get('player_owner'), undefined);
});

// =========================================================================
// PHASE 2A — EMAIL OTP / MAGIC LINK IDENTITY (LOCAL ISOLATED UNIT TESTS)
// =========================================================================
await test('[LOCAL TEST] Email OTP fails closed without provider, enforces single-use, expiration, 5-attempt lockout, revocation & cross-device recovery', async () => {
  const db = createMockD1();
  const sessSecret = 'local-otp-session-secret-1234567890';
  const env = { DB: db, SESSION_SIGNING_SECRET: sessSecret, DISABLE_RATE_LIMIT: 'true' };
  const nowMs = Date.now();

  // 1. Fails closed (503) when no email provider is configured
  const noProv = await handleOtpRequest(
    new Request('https://api.ilhadossonhos.online/v1/identity/otp/request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'jogador@example.com', channel: 'android_direct_apk' }),
    }),
    env,
    jsonResp,
  );
  assert.equal(noProv.status, 503);
  assert.equal((await noProv.json()).code, 'RESEND_API_KEY_MISSING');

  // 2. Request OTP with local test delivery stub -> verify single-use -> link slot (no local money migration!)
  let deliveredOtp = '';
  const req1 = await handleOtpRequest(
    new Request('https://api.ilhadossonhos.online/v1/identity/otp/request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'Jogador@Example.com', channel: 'android_direct_apk' }),
    }),
    env,
    jsonResp,
    { nowMs, sendEmailFn: async ({ otpCode }) => { deliveredOtp = otpCode; } },
  );
  assert.equal(req1.status, 200);
  const req1Json = await req1.json();
  assert.match(deliveredOtp, /^\d{6}$/);
  assert.equal(req1Json.accountHint, 'j***@example.com');

  const ver1 = await handleOtpVerify(
    new Request('https://api.ilhadossonhos.online/v1/identity/otp/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ challengeId: req1Json.challengeId, code: deliveredOtp, deviceLabel: 'Android APK' }),
    }),
    env,
    jsonResp,
    { nowMs: nowMs + 5000 },
  );
  assert.equal(ver1.status, 200);
  const ver1Json = await ver1.json();
  assert.equal(ver1Json.recovered, false);
  assert.ok(ver1Json.sessionToken);

  // Reusing the SAME OTP MUST fail (single-use!)
  const reuse = await handleOtpVerify(
    new Request('https://api.ilhadossonhos.online/v1/identity/otp/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ challengeId: req1Json.challengeId, code: deliveredOtp }),
    }),
    env,
    jsonResp,
    { nowMs: nowMs + 6000 },
  );
  assert.equal(reuse.status, 401);
  assert.equal((await reuse.json()).code, 'OTP_ALREADY_USED');

  // Link save slot voluntarily -> NEVER migrates local money
  const linkRes = await handleSlotLink(
    new Request('https://api.ilhadossonhos.online/v1/identity/slots/link', {
      method: 'POST',
      headers: { authorization: `Bearer ${ver1Json.sessionToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ slotId: 'slot_legacy_1', slotLabel: 'Arquipélago Principal' }),
    }),
    env,
    jsonResp,
    { nowMs: nowMs + 7000 },
  );
  assert.equal(linkRes.status, 200);
  assert.equal((await linkRes.json()).localBalanceMigrated, false);

  // 3. Brute-force lockout after 5 wrong attempts + expiration test
  let otp2 = '';
  const req2 = await handleOtpRequest(
    new Request('https://api.ilhadossonhos.online/v1/identity/otp/request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'jogador@example.com', channel: 'web_game' }),
    }),
    env,
    jsonResp,
    { nowMs: nowMs + 10_000, sendEmailFn: async ({ otpCode }) => { otp2 = otpCode; } },
  );
  const req2Json = await req2.json();
  const wrongCode = otp2 === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) {
    const bad = await handleOtpVerify(
      new Request('https://api.ilhadossonhos.online/v1/identity/otp/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ challengeId: req2Json.challengeId, code: wrongCode }),
      }),
      env,
      jsonResp,
      { nowMs: nowMs + 11_000 + i * 100 },
    );
    assert.equal(bad.status, i === 4 ? 429 : 401);
  }
  // Even with the right code after 5 failed attempts, MUST stay locked (429)!
  const lockedRight = await handleOtpVerify(
    new Request('https://api.ilhadossonhos.online/v1/identity/otp/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ challengeId: req2Json.challengeId, code: otp2 }),
    }),
    env,
    jsonResp,
    { nowMs: nowMs + 12_000 },
  );
  assert.equal(lockedRight.status, 429);

  // 4. Recovery on a second device (Web) returns SAME playerId; revoking session blocks access
  let otp3 = '';
  const req3 = await handleOtpRequest(
    new Request('https://api.ilhadossonhos.online/v1/identity/otp/request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'jogador@example.com', channel: 'web_game' }),
    }),
    env,
    jsonResp,
    { nowMs: nowMs + 20_000, sendEmailFn: async ({ otpCode }) => { otp3 = otpCode; } },
  );
  const req3Json = await req3.json();
  // Expired check (+11 min) -> rejected!
  const expiredRes = await handleOtpVerify(
    new Request('https://api.ilhadossonhos.online/v1/identity/otp/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ challengeId: req3Json.challengeId, code: otp3 }),
    }),
    env,
    jsonResp,
    { nowMs: nowMs + 20_000 + 11 * 60_000 },
  );
  assert.equal(expiredRes.status, 401);
  assert.equal((await expiredRes.json()).code, 'OTP_EXPIRED');

  // Valid recovery inside 10 min -> returns SAME playerId!
  const recVer = await handleOtpVerify(
    new Request('https://api.ilhadossonhos.online/v1/identity/otp/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ challengeId: req3Json.challengeId, code: otp3, deviceLabel: 'PC Web' }),
    }),
    env,
    jsonResp,
    { nowMs: nowMs + 25_000 },
  );
  const recJson = await recVer.json();
  assert.equal(recJson.recovered, true);
  assert.equal(recJson.playerId, ver1Json.playerId);

  // Revoke session -> subsequent slot link fails with 401!
  const revRes = await handleSessionRevoke(
    new Request('https://api.ilhadossonhos.online/v1/identity/session/revoke', {
      method: 'POST',
      headers: { authorization: `Bearer ${recJson.sessionToken}` },
    }),
    env,
    jsonResp,
    { nowMs: nowMs + 30_000 },
  );
  assert.equal(revRes.status, 200);
  const afterRev = await handleSlotLink(
    new Request('https://api.ilhadossonhos.online/v1/identity/slots/link', {
      method: 'POST',
      headers: { authorization: `Bearer ${recJson.sessionToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ slotId: 'slot_2' }),
    }),
    env,
    jsonResp,
    { nowMs: nowMs + 31_000 },
  );
  assert.equal(afterRev.status, 401);
});

await test('[LOCAL TEST] Resend OTP adapter enforces domain verification, sends official HTTPS payload in Portuguese & fails safely on HTTP error', async () => {
  // Missing domain verification -> MUST stay disabled!
  assert.equal(isResendConfigured({ RESEND_API_KEY: 're_test_local', RESEND_FROM_EMAIL: 'no-reply@example.com', RESEND_DOMAIN_VERIFIED: 'false' }).ready, false);
  assert.equal(createResendSender({ RESEND_API_KEY: 're_test_local', RESEND_FROM_EMAIL: 'no-reply@example.com', RESEND_DOMAIN_VERIFIED: 'false' }), null);

  // Configured + verified -> calls official Resend API with Portuguese OTP & 10-min expiry
  let capturedUrl = '';
  let capturedAuth = '';
  let capturedPayload = null;
  const db = createMockD1();
  const sessSecret = 'local-resend-session-secret-123456';
  const env = {
    DB: db,
    SESSION_SIGNING_SECRET: sessSecret,
    RESEND_API_KEY: 're_local_stub_key',
    RESEND_FROM_EMAIL: 'no-reply@example.com',
    RESEND_DOMAIN_VERIFIED: 'true',
    DISABLE_RATE_LIMIT: 'true',
  };

  const okRes = await handleOtpRequest(
    new Request('https://api.ilhadossonhos.online/v1/identity/otp/request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'teste@example.com', channel: 'web_game' }),
    }),
    env,
    jsonResp,
    {
      fetchFn: async (url, opts) => {
        capturedUrl = url;
        capturedAuth = opts.headers.authorization;
        capturedPayload = JSON.parse(opts.body);
        return jsonResp({ id: 'email_local_123' }, 200);
      },
    },
  );
  assert.equal(okRes.status, 200);
  assert.equal(capturedUrl, RESEND_API_URL);
  assert.equal(capturedAuth, 'Bearer re_local_stub_key');
  assert.equal(capturedPayload.from, 'no-reply@example.com');
  assert.deepEqual(capturedPayload.to, ['teste@example.com']);
  assert.match(capturedPayload.text, /10 minutos/);
  assert.match(capturedPayload.text, /\b\d{6}\b/);

  // Resend API outage (429 / 500) -> returns 502 EMAIL_DELIVERY_FAILED and creates ZERO sessions!
  const failRes = await handleOtpRequest(
    new Request('https://api.ilhadossonhos.online/v1/identity/otp/request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'teste2@example.com', channel: 'web_game' }),
    }),
    env,
    jsonResp,
    { fetchFn: async () => jsonResp({ message: 'rate limit' }, 429) },
  );
  assert.equal(failRes.status, 502);
  assert.equal((await failRes.json()).code, 'EMAIL_DELIVERY_FAILED');
  assert.equal(db._playerSessions.size, 0);
});

await test('[LOCAL TEST] Client Coin Store walletService: voluntary OTP, sandbox checkout, return URL never mints coins & server-only reconciliation', async () => {
  const localMem = new Map();
  const sessMem = new Map();
  const mockLocal = { getItem: (k) => localMem.get(k) ?? null, setItem: (k, v) => localMem.set(k, String(v)) };
  const mockSess = { getItem: (k) => sessMem.get(k) ?? null, setItem: (k, v) => sessMem.set(k, String(v)), removeItem: (k) => sessMem.delete(k) };

  let creditedCoins = 0;
  let lastCheckoutBody = null;
  let serverTxs = [];

  const mockFetch = async (url, opts = {}) => {
    if (url.endsWith('/v1/identity/otp/request')) {
      return jsonResp({ ok: true, challengeId: 'otp_client_1', accountHint: 'm***@gmail.com', expiresAt: Date.now() + 600_000 });
    }
    if (url.endsWith('/v1/identity/otp/verify')) {
      return jsonResp({ ok: true, recovered: false, playerId: 'ply_client_1', accountHint: 'm***@gmail.com', sessionId: 'sess_1', sessionToken: 'hdr.sig_local_test' });
    }
    if (url.endsWith('/v1/identity/slots/link')) {
      return jsonResp({ ok: true, localBalanceMigrated: false });
    }
    if (url.endsWith('/v1/billing/web/checkout')) {
      lastCheckoutBody = JSON.parse(opts.body);
      return jsonResp({ ok: true, orderId: 'ord_c1', mpOrderId: 'ORDTST_C1', checkoutUrl: 'https://www.mercadopago.com.br/checkout/v1/redirect?order_id=ORDTST_C1' });
    }
    if (url.endsWith('/v1/wallet/reconcile')) {
      return jsonResp({ ok: true, transactions: serverTxs });
    }
    if (url.endsWith('/v1/identity/session/revoke')) {
      return jsonResp({ ok: true, revoked: true });
    }
    return jsonResp({ ok: false }, 404);
  };

  const wallet = createWalletService({
    storage: mockLocal,
    sessionStorageRef: mockSess,
    fetchFn: mockFetch,
    channelOverride: DISTRIBUTION_CHANNELS.WEB_GAME,
    isOnlineFn: () => true,
    onApplyConfirmedCredit: ({ coinsDelta }) => { creditedCoins += coinsDelta; },
  });

  const appliedSet = new Set();

  // 1. Voluntary OTP sign-in
  const rOtp = await wallet.requestEmailOtp('memphicons@gmail.com');
  assert.equal(rOtp.ok, true);
  const vOtp = await wallet.verifyEmailOtp('123456', { activeSlotId: 'slot_1', activeSlotLabel: 'Meu Parque', appliedServerTxIdsSet: appliedSet });
  assert.equal(vOtp.ok, true);
  assert.equal(wallet.getSnapshot().hasActiveSession, true);
  assert.equal(creditedCoins, 0);

  // 2. Initiate sandbox checkout -> sends ONLY packId & targetSlotId, grants ZERO coins locally!
  const buy = await wallet.requestPackPurchase('pack_brisa_10k', { targetSlotId: 'slot_1' });
  assert.equal(buy.ok, true);
  assert.equal(buy.state, STORE_STATES.PENDING_CONFIRMATION);
  assert.deepEqual(Object.keys(lastCheckoutBody).sort(), ['packId', 'targetSlotId']);
  assert.equal(creditedCoins, 0);

  // 3. Browser return ?checkout=return BEFORE server confirmation -> STILL 0 coins!
  await wallet.handleCheckoutReturnParam('return', appliedSet, 'slot_1');
  assert.equal(creditedCoins, 0);
  assert.equal(wallet.getSnapshot().storeState, STORE_STATES.PENDING_CONFIRMATION);

  // 4. Browser return ?checkout=failure -> CANCELLED state, 0 coins!
  await wallet.handleCheckoutReturnParam('failure', appliedSet, 'slot_1');
  assert.equal(wallet.getSnapshot().storeState, STORE_STATES.CANCELLED);
  assert.equal(creditedCoins, 0);

  // 5. Server confirms transaction -> reconcile credits 10.000 ONCE; second reconcile does NOT duplicate!
  serverTxs = [{ serverTxId: 'mp_tx_ORDTST_C1', type: 'purchase', status: 'confirmed', coinsDelta: 10000, targetSlotId: 'slot_1', label: 'Pacote Brisa' }];
  await wallet.reconcileWithServer(appliedSet, 'slot_1');
  assert.equal(creditedCoins, 10000);
  assert.equal(wallet.getSnapshot().storeState, STORE_STATES.CONFIRMED);

  await wallet.reconcileWithServer(appliedSet, 'slot_1');
  assert.equal(creditedCoins, 10000);

  // 6. Logout revokes session cleanly without clearing local save
  await wallet.revokeSession();
  assert.equal(wallet.getSnapshot().hasActiveSession, false);
  assert.equal(sessMem.size, 0);
});

console.log(`\nAll ${passed} security, concurrency, Mercado Pago, Resend OTP & Coin Store UI tests PASSED!`);
