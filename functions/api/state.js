import { authed, json, readJSON, unauthorized } from '../_lib.js';

// GET /api/state  -> { state, updatedAt }
export async function onRequestGet({ request, env }) {
  if (!await authed(request, env)) return unauthorized();
  if (!env.DB) return json({ ok: false, error: 'D1 binding "DB" missing' }, 500);

  const row = await env.DB.prepare('SELECT json, updated_at FROM doc WHERE id = ?').bind('main').first();
  if (!row) return json({ state: null, updatedAt: 0 });

  let state = null;
  try { state = JSON.parse(row.json); } catch (e) { state = null; }
  return json({ state, updatedAt: row.updated_at || 0 });
}

// PUT /api/state  { state }
export async function onRequestPut({ request, env }) {
  if (!await authed(request, env)) return unauthorized();
  if (!env.DB) return json({ ok: false, error: 'D1 binding "DB" missing' }, 500);

  const body = await readJSON(request);
  if (!body || typeof body.state !== 'object' || body.state === null) {
    return json({ ok: false, error: 'bad_state' }, 400);
  }

  const now = Date.now();
  const payload = JSON.stringify(body.state);
  await env.DB.prepare(
    `INSERT INTO doc (id, json, updated_at) VALUES ('main', ?, ?)
     ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at`
  ).bind(payload, now).run();

  return json({ ok: true, updatedAt: now });
}
