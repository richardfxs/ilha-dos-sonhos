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

  function prepare(sql) {
    const clean = sql.replace(/\s+/g, ' ').trim();
    return {
      bind(...args) {
        return {
          async run() {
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

  return { prepare, _walletAccounts: walletAccounts, _walletTransactions: walletTransactions, _playerSessions: playerSessions };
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

  // Invalid HMAC signature rejected by Worker endpoint with 401
  const badWebRes = await workerEntry.fetch(
    new Request('https://api.ilhadossonhos.online/v1/webhooks/web/payments', {
      method: 'POST',
      headers: {
        'x-webhook-timestamp': String(nowSec),
        'x-webhook-signature': '0'.repeat(64),
      },
      body: rawBody,
    }),
    { WEB_PAYMENTS_ENABLED: 'true', WEB_PAYMENT_WEBHOOK_SECRET: secret, DISABLE_RATE_LIMIT: 'true' },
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

  // Safe mode purchase MUST NOT grant coins
  const buyRes = await wallet1.requestPackPurchase('pack_brisa_10k');
  assert.equal(buyRes.ok, false);
  assert.equal(buyRes.state, STORE_STATES.UNAVAILABLE);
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

console.log(`\nAll ${passed} security, concurrency & monetization integrity tests PASSED!`);
