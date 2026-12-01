import { authed, json, readJSON, unauthorized } from '../_lib.js';

const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
const MAX_BYTES = 8 * 1024 * 1024; // 单张 8MB 以内
const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };

function bucket(env) {
  return env.BUCKET || null;
}

// POST /api/img  { id, data: 'data:image/...;base64,...' }
export async function onRequestPost({ request, env }) {
  if (!await authed(request, env)) return unauthorized();
  const B = bucket(env);
  if (!B) return json({ ok: false, error: 'R2 binding "BUCKET" missing' }, 500);

  const body = await readJSON(request);
  if (!body || !ID_RE.test(String(body.id || ''))) return json({ ok: false, error: 'bad_id' }, 400);

  const data = String(body.data || '');
  const m = data.match(/^data:image\/([a-z]+);base64,([\s\S]+)$/i);
  if (!m) return json({ ok: false, error: 'bad_image' }, 400);

  const ext = m[1].toLowerCase();
  const type = TYPES[ext];
  if (!type) return json({ ok: false, error: 'unsupported_type' }, 400);

  const b64 = m[2].replace(/\s+/g, '');
  if (b64.length > MAX_BYTES * 1.4) return json({ ok: false, error: 'too_large' }, 413);

  let bytes;
  try {
    bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  } catch (e) {
    return json({ ok: false, error: 'bad_base64' }, 400);
  }
  if (bytes.byteLength > MAX_BYTES) return json({ ok: false, error: 'too_large' }, 413);

  await B.put(`img/${body.id}`, bytes, {
    httpMetadata: { contentType: type, cacheControl: 'public, max-age=31536000, immutable' }
  });
  return json({ ok: true, id: body.id, url: `/api/img?id=${encodeURIComponent(body.id)}` });
}

// GET /api/img?id=xxx
export async function onRequestGet({ request, env }) {
  if (!await authed(request, env)) return unauthorized();
  const B = bucket(env);
  if (!B) return json({ ok: false, error: 'R2 binding "BUCKET" missing' }, 500);

  const id = new URL(request.url).searchParams.get('id') || '';
  if (!ID_RE.test(id)) return json({ ok: false, error: 'bad_id' }, 400);

  const obj = await B.get(`img/${id}`);
  if (!obj) return json({ ok: false, error: 'not_found' }, 404);

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('cache-control', 'private, max-age=31536000, immutable');
  return new Response(obj.body, { headers });
}

// DELETE /api/img?id=xxx
export async function onRequestDelete({ request, env }) {
  if (!await authed(request, env)) return unauthorized();
  const B = bucket(env);
  if (!B) return json({ ok: false, error: 'R2 binding "BUCKET" missing' }, 500);

  const id = new URL(request.url).searchParams.get('id') || '';
  if (!ID_RE.test(id)) return json({ ok: false, error: 'bad_id' }, 400);

  await B.delete(`img/${id}`);
  return json({ ok: true });
}
