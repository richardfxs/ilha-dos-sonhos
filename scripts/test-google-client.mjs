import assert from 'node:assert/strict';
import { createGoogleIdentityService } from '../src/monetization/googleIdentity.js';
import { createWalletService } from '../src/monetization/wallet.js';

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

const calls = [];
let nativeSignOutCalled = false;
const session = {
  ok: true,
  playerId: 'ply_existing_account',
  sessionToken: 'opaque-session-body.opaque-signature',
  accountHint: 'm***@example.com',
};
const identityService = createGoogleIdentityService({
  fetchFn: async (url, options) => {
    const path = new URL(url).pathname;
    const body = options.body ? JSON.parse(options.body) : null;
    calls.push({ path, options, body });
    if (path === '/v1/identity/google/nonce') return json({ ok: true, nonce: 'single-use-nonce' });
    if (path === '/v1/identity/google/verify') return json({
      ok: true,
      resolutionRequired: true,
      proofToken: 'temporary-google-proof-token',
      accountHint: 'm***@example.com',
      expiresAt: Date.now() + 60_000,
    });
    if (path === '/v1/identity/otp/request') return json({
      ok: true,
      challengeId: 'otp-challenge',
      accountHint: 'm***@example.com',
      expiresAt: Date.now() + 60_000,
    });
    if (path === '/v1/identity/google/link-existing') return json(session);
    if (path === '/v1/identity/session/revoke') return json({ ok: true, revoked: true });
    return json({ ok: false, code: 'UNEXPECTED_REQUEST' }, 404);
  },
  runtime: { backendBaseUrl: 'https://staging.example' },
  clientId: 'google-web-client-id',
  channel: 'android_direct_apk',
  nativeBridge: {
    async signIn({ serverClientId, nonce }) {
      assert.equal(serverClientId, 'google-web-client-id');
      assert.equal(nonce, 'single-use-nonce');
      return { idToken: 'google-id-token-from-credential-manager' };
    },
    async signOut() { nativeSignOutCalled = true; },
  },
  isNativeAndroid: true,
  windowRef: null,
});

const resolution = await identityService.signInNative();
assert.equal(resolution.kind, 'account_resolution');
assert.equal(resolution.accountHint, 'm***@example.com');
const otp = await identityService.requestExistingAccountOtp('maria@example.com');
assert.equal(otp.accountHint, 'm***@example.com');
const authenticated = await identityService.linkExistingAccount('246810');
assert.equal(authenticated.playerId, 'ply_existing_account');
assert.equal(calls.map(({ path }) => path).join(','), [
  '/v1/identity/google/nonce',
  '/v1/identity/google/verify',
  '/v1/identity/otp/request',
  '/v1/identity/google/link-existing',
].join(','));
assert.equal(calls[3].body.code, '246810');
assert.equal(calls[3].body.playerId, undefined, 'the client must not choose the target playerId');
await identityService.clearProviderState();
assert.equal(nativeSignOutCalled, true);

const storage = new MemoryStorage();
const sessionStorageRef = new MemoryStorage();
storage.setItem('ilha-dos-sonhos-wallet-cache-v1', JSON.stringify({
  version: 1,
  account: { linked: true, accountId: 'ply_previous_account', recoveryMethod: 'google_oidc', accountHint: 'o***@example.com' },
  serverConfirmedBalanceTotal: 5555,
  lastSyncedAt: 123,
  claimedBySlot: { tx_1: 'slot_old' },
  transactions: [{ serverTxId: 'tx_1', coinsDelta: 5555 }],
}));
sessionStorageRef.setItem('ilha-dos-sonhos-wallet-session-v1', 'old-session.body');
const wallet = createWalletService({
  storage,
  sessionStorageRef,
  runtime: { backendBaseUrl: 'https://staging.example', providers: {} },
  channelOverride: 'web_game',
  fetchFn: async (url, options) => {
    calls.push({ path: new URL(url).pathname, options });
    return json({ ok: true, revoked: true });
  },
});
const accepted = wallet.acceptAuthenticatedSession(session);
assert.equal(accepted.ok, true);
assert.equal(wallet.getSnapshot().account.accountId, session.playerId);
assert.equal(wallet.getSnapshot().serverConfirmedBalanceTotal, 0, 'switching player identities must not carry cached wallet data');
assert.deepEqual(wallet.getSnapshot().transactions, []);
assert.equal(JSON.stringify(wallet.getSnapshot()).includes(session.sessionToken), false, 'session tokens must not appear in client snapshots');
const authorizedResponse = await wallet.fetchWithSession('/v1/saves/active');
assert.equal(authorizedResponse.status, 200);
assert.equal(calls.at(-1).options.headers.authorization, `Bearer ${session.sessionToken}`);
const revoked = await wallet.revokeSession();
assert.equal(revoked.ok, true);
assert.equal(wallet.getSnapshot().hasActiveSession, false);

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

console.log('Google client tests passed: native Credential Manager, OTP-proven account linking, session handling, cache isolation, and logout.');
