// 公共工具：JSON 响应、会话签名、请求校验
export const COOKIE = 'love_session';
const enc = new TextEncoder();

async function hmacHex(secret, msg) {
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(msg));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function sessionToken(env) {
  const secret = env.SESSION_SECRET || env.APP_PASSWORD || 'love-space-please-set-secret';
  return hmacHex(secret, 'love-space-v1');
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
  });
}

export async function readJSON(request) {
  try { return await request.json(); } catch (e) { return null; }
}

function readCookie(request) {
  const raw = request.headers.get('cookie') || '';
  const m = raw.match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([^;]+)'));
  return m ? m[1] : '';
}

export async function authed(request, env) {
  const token = readCookie(request);
  if (!token) return false;
  return token === await sessionToken(env);
}

export function unauthorized() {
  return json({ ok: false, error: 'unauthorized' }, 401);
}
