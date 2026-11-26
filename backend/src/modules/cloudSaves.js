/**
 * Authenticated, owner-scoped cloud save API.
 * Local save data is game progress only; it never changes the monetization wallet.
 */
import { verifySessionToken } from './security.js';

const MAX_SAVE_BYTES = 512 * 1024;
const cleanName = (value) => String(value || '').trim().slice(0, 64);

function parseSave(row) {
  if (!row) return null;
  let data = {};
  try { data = JSON.parse(row.data_json); } catch { data = {}; }
  return {
    id: row.id,
    name: row.name,
    version: Number(row.version) || 1,
    data,
    createdAt: Number(row.created_at) || 0,
    updatedAt: Number(row.updated_at) || 0,
    active: Boolean(row.is_active),
  };
}

async function authenticate(request, env, jsonResponse, nowMs) {
  if (!env?.DB || !env?.SESSION_SIGNING_SECRET) {
    return { response: jsonResponse({ ok: false, code: 'CLOUD_SAVE_BACKEND_NOT_CONFIGURED', message: 'A nuvem de saves ainda não foi provisionada.' }, 503) };
  }
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const session = await verifySessionToken(token, env.SESSION_SIGNING_SECRET, env.DB, nowMs);
  if (!session.valid) {
    jsonResponse({ ok: false, code: session.reason || 'UNAUTHORIZED' }, 401);
    return { response: jsonResponse({ ok: false, code: session.reason || 'UNAUTHORIZED' }, 401) };
  }
  return { session };
}

async function ownedSave(env, playerId, id) {
  return env.DB.prepare('SELECT * FROM player_cloud_saves WHERE id = ? AND player_id = ?')
    .bind(id, playerId).first();
}

export async function handleCloudSaves(request, env, jsonResponse, { nowMs = Date.now() } = {}) {
  const auth = await authenticate(request, env, jsonResponse, nowMs);
  if (auth.response) return auth.response;
  const playerId = auth.session.playerId;
  const url = new URL(request.url);
  const path = url.pathname;

  if (request.method === 'GET' && path === '/v1/saves') {
    const result = await env.DB.prepare(
      'SELECT * FROM player_cloud_saves WHERE player_id = ? ORDER BY updated_at DESC'
    ).bind(playerId).all();
    return jsonResponse({ ok: true, saves: (result.results || []).map(parseSave) });
  }

  if (request.method === 'GET' && path === '/v1/saves/active') {
    const row = await env.DB.prepare(
      'SELECT * FROM player_cloud_saves WHERE player_id = ? AND is_active = 1 LIMIT 1'
    ).bind(playerId).first();
    return jsonResponse({ ok: true, activeSave: parseSave(row) });
  }

  const singleMatch = path.match(/^\\/v1\\/saves\\/([^/]+)$/);
  if (request.method === 'GET' && singleMatch && singleMatch[1] !== 'active') {
    const row = await ownedSave(env, playerId, decodeURIComponent(singleMatch[1]));
    if (!row) return jsonResponse({ ok: false, code: 'CLOUD_SAVE_NOT_FOUND' }, 404);
    return jsonResponse({ ok: true, save: parseSave(row) });
  }

  if (request.method === 'POST' && path === '/v1/saves') {
    let body;
    try { body = await request.json(); } catch { return jsonResponse({ ok: false, code: 'INVALID_JSON' }, 400); }
    const name = cleanName(body?.name);
    if (!name) return jsonResponse({ ok: false, code: 'INVALID_SAVE_NAME' }, 400);
    if (body.data !== undefined && body.importConsent !== true) {
      return jsonResponse({ ok: false, code: 'EXPLICIT_IMPORT_CONSENT_REQUIRED' }, 400);
    }
    const data = body.data === undefined
      ? { version: 3, money: 2200, unlockedRegions: ['islet'], employees: [], claimedMissions: [], ledger: [] }
      : body.data;
    if (!data || typeof data !== 'object' || Array.isArray(data)) return jsonResponse({ ok: false, code: 'INVALID_SAVE_DATA' }, 400);
    const dataJson = JSON.stringify(data);
    if (new TextEncoder().encode(dataJson).byteLength > MAX_SAVE_BYTES) return jsonResponse({ ok: false, code: 'SAVE_TOO_LARGE' }, 413);
    const id = 'save_' + crypto.randomUUID().replaceAll('-', '');
    const batch = await env.DB.batch([
      env.DB.prepare('UPDATE player_cloud_saves SET is_active = 0 WHERE player_id = ?').bind(playerId),
      env.DB.prepare(`INSERT INTO player_cloud_saves (id, player_id, name, data_json, version, is_active, created_at, updated_at)
        VALUES (?, ?, ?, ?, 1, 1, ?, ?)`).bind(id, playerId, name, dataJson, nowMs, nowMs),
    ]);
    if (!batch) return jsonResponse({ ok: false, code: 'SAVE_CREATE_FAILED' }, 500);
    const row = await ownedSave(env, playerId, id);
    return jsonResponse({ ok: true, save: parseSave(row) }, 201);
  }

  const match = path.match(/^\/v1\/saves\/([^/]+)(?:\/(activate))?$/);
  if (!match) return jsonResponse({ ok: false, code: 'NOT_FOUND' }, 404);
  const id = decodeURIComponent(match[1]);
  const action = match[2];

  if (request.method === 'POST' && action === 'activate') {
    const row = await ownedSave(env, playerId, id);
    if (!row) return jsonResponse({ ok: false, code: 'CLOUD_SAVE_NOT_FOUND' }, 404);
    await env.DB.batch([
      env.DB.prepare('UPDATE player_cloud_saves SET is_active = 0 WHERE player_id = ?').bind(playerId),
      env.DB.prepare('UPDATE player_cloud_saves SET is_active = 1, updated_at = ? WHERE id = ? AND player_id = ?').bind(nowMs, id, playerId),
    ]);
    return jsonResponse({ ok: true, save: parseSave(await ownedSave(env, playerId, id)) });
  }

  if (request.method === 'PUT' && !action) {
    let body;
    try { body = await request.json(); } catch { return jsonResponse({ ok: false, code: 'INVALID_JSON' }, 400); }
    if (!body?.data || typeof body.data !== 'object' || Array.isArray(body.data)) return jsonResponse({ ok: false, code: 'INVALID_SAVE_DATA' }, 400);
    const dataJson = JSON.stringify(body.data);
    if (new TextEncoder().encode(dataJson).byteLength > MAX_SAVE_BYTES) return jsonResponse({ ok: false, code: 'SAVE_TOO_LARGE' }, 413);
    const expected = Math.max(0, Math.floor(Number(body.expectedVersion) || 0));
    const result = await env.DB.prepare(`UPDATE player_cloud_saves
      SET data_json = ?, version = version + 1, updated_at = ?
      WHERE id = ? AND player_id = ? AND version = ?`)
      .bind(dataJson, nowMs, id, playerId, expected).run();
    if ((Number(result?.meta?.changes) || 0) === 0) {
      const current = await ownedSave(env, playerId, id);
      if (!current) return jsonResponse({ ok: false, code: 'CLOUD_SAVE_NOT_FOUND' }, 404);
      return jsonResponse({ ok: false, code: 'SAVE_VERSION_CONFLICT', currentVersion: Number(current.version) }, 409);
    }
    const row = await ownedSave(env, playerId, id);
    return jsonResponse({ ok: true, version: Number(row.version) });
  }

  if (request.method === 'DELETE' && !action) {
    const row = await ownedSave(env, playerId, id);
    if (!row) return jsonResponse({ ok: false, code: 'CLOUD_SAVE_NOT_FOUND' }, 404);
    await env.DB.prepare('DELETE FROM player_cloud_saves WHERE id = ? AND player_id = ?').bind(id, playerId).run();
    if (row.is_active) {
      const next = await env.DB.prepare('SELECT id FROM player_cloud_saves WHERE player_id = ? ORDER BY updated_at DESC LIMIT 1')
        .bind(playerId).first();
      if (next?.id) await env.DB.prepare('UPDATE player_cloud_saves SET is_active = 1 WHERE id = ? AND player_id = ?')
        .bind(next.id, playerId).run();
    }
    return jsonResponse({ ok: true, deleted: true, id });
  }

  return jsonResponse({ ok: false, code: 'METHOD_NOT_ALLOWED' }, 405);
}
