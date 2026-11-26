import assert from 'node:assert/strict';
import { createIntroMenuController } from '../src/systems/introMenu.js';

class FakeElement {
  constructor() {
    this.hidden = false;
    this.disabled = false;
    this.textContent = '';
    this.dataset = {};
    this.attributes = new Map();
    this.listeners = new Map();
    this.classList = {
      values: new Set(),
      add: (...names) => names.forEach((name) => this.classList.values.add(name)),
      remove: (...names) => names.forEach((name) => this.classList.values.delete(name)),
      contains: (name) => this.classList.values.has(name),
    };
  }
  addEventListener(name, callback) {
    if (!this.listeners.has(name)) this.listeners.set(name, []);
    this.listeners.get(name).push(callback);
  }
  setAttribute(name, value) { this.attributes.set(name, value); }
  click() {
    return Promise.all((this.listeners.get('click') || []).map((listener) => listener({
      currentTarget: this,
      preventDefault() {},
    })));
  }
}

const ids = [
  'introSkipBtn', 'menuTitleBlock', 'mainMenuPanel', 'authMenuPanel',
  'authenticatedMenuPanel', 'authMenuStatus', 'googleSignInContainer',
  'googleWebSignInFallback', 'googleNativeSignInBtn', 'menuSubOverlay', 'menuSubTitle', 'menuSubBody',
  'btnMenuContinue', 'continueMeta', 'btnMenuNew', 'btnMenuSettings',
  'btnCloseMenuSub',
];
const elements = new Map(ids.map((id) => [`#${id}`, new FakeElement()]));
const rootEl = {
  querySelector(selector) { return elements.get(selector) || null; },
  classList: new FakeElement().classList,
};
const slot = {
  id: 'local_cloud_1',
  name: 'Cloud game',
  data: { money: 2200, unlockedRegions: ['islet'] },
};
let googleResultCallback;
let startedSlot = null;
const controller = createIntroMenuController({
  rootEl,
  camera: {
    position: { set() {} },
    lookAt() {},
  },
  saveManager: {
    loadSettings: () => ({ skipIntro: true }),
    setActiveSlot() {},
  },
  audio: {
    playHover() {},
    playClick() {},
    playBack() {},
    playConfirm() {},
    setMusicMode() {},
  },
  googleIdentityService: {
    isConfigured: () => true,
    renderWebButton(_container, onResult) { googleResultCallback = onResult; return true; },
    signInNative: async () => null,
    clearProviderState: async () => {},
  },
  walletService: { getSnapshot: () => ({ hasActiveSession: false }) },
  cloudSaveService: { continueActive: async () => ({ ok: true, slot }) },
  onSessionReady: async () => ({ ok: true, slot }),
  onLogout: async () => ({ ok: true }),
  onApplySettings() {},
  onStartSlot(started) { startedSlot = started; },
});

controller.startIntro();
assert.equal(elements.get('#authMenuPanel').hidden, false, 'Google sign-in is the only menu panel before authentication');
assert.equal(elements.get('#authenticatedMenuPanel').hidden, true);
assert.equal(elements.get('#btnMenuContinue').disabled, true);
assert.equal(elements.has('#btnMenuLoad'), false, 'the load-game menu action must not exist');
await googleResultCallback({ kind: 'authenticated', session: { ok: true, playerId: 'player-a', sessionToken: 'body.signature' } });

assert.equal(elements.get('#authMenuPanel').hidden, true);
assert.equal(elements.get('#authenticatedMenuPanel').hidden, false);
assert.equal(elements.get('#btnMenuContinue').disabled, false);
assert(elements.has('#btnMenuNew'));
assert(elements.has('#btnMenuSettings'));
await elements.get('#btnMenuContinue').click();
await new Promise((resolve) => setTimeout(resolve, 350));
assert.equal(startedSlot.id, slot.id, 'Continue must launch the cloud-selected active slot');

console.log('Google menu tests passed: pre-auth gate, authenticated options, cloud Continue, and removed Load action.');
