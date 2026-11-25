/**
 * Official Version & Identity Manifest for Ilha dos Sonhos (Web + Android APK).
 * Single source of truth used by UI, Updater, Save compatibility, and Android packaging.
 */
export const APP_IDENTITY = {
  name: 'Ilha dos Sonhos',
  packageId: 'com.ilhadossonhos.app',
  version: '1.0.0',
  versionCode: 100,
  minCompatibleSaveVersion: 1,
  githubOwner: 'richardfxs',
  githubRepo: 'ilha-dos-sonhos',
  releasesPageUrl: 'https://github.com/richardfxs/ilha-dos-sonhos/releases/latest',
  releasesApiUrl: 'https://api.github.com/repos/richardfxs/ilha-dos-sonhos/releases/latest',
  // Emergency kill-switch: flip to false or set localStorage['ilha-dos-sonhos-disable-update-check']='1'
  updateCheckEnabled: true,
};
