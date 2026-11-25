/**
 * Official Version & Identity Manifest for Ilha dos Sonhos (Web + Android APK).
 * Single source of truth used by UI, Updater, Save compatibility, and Android packaging.
 *
 * Distribution architecture:
 * - Source code stays private in `richardfxs/ilha-dos-sonhos`.
 * - Public release metadata and signed APKs are published exclusively in `richardfxs/ilha-dos-sonhos-releases`
 *   (no source code, no tokens or credentials inside the client).
 */
export const APP_IDENTITY = {
  name: 'Ilha dos Sonhos',
  packageId: 'com.ilhadossonhos.app',
  version: '1.0.0',
  versionCode: 100,
  minCompatibleSaveVersion: 1,
  githubOwner: 'richardfxs',
  sourceRepo: 'ilha-dos-sonhos',
  githubRepo: 'ilha-dos-sonhos-releases',
  releasesPageUrl: 'https://github.com/richardfxs/ilha-dos-sonhos-releases/releases/latest',
  releasesApiUrl: 'https://api.github.com/repos/richardfxs/ilha-dos-sonhos-releases/releases/latest',
  // Emergency kill-switch: flip to false or set localStorage['ilha-dos-sonhos-disable-update-check']='1'
  updateCheckEnabled: true,
};
