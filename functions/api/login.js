import { COOKIE, json, readJSON, sessionToken } from '../_lib.js';

// POST /api/login  { password, who }
export async function onRequestPost({ request, env }) {
  const body = await readJSON(request);
  if (!body) return json({ ok: false, error: 'bad_request' }, 400);

  const expect = env.APP_PASSWORD || '5201314';
  if (String(body.password || '') !== expect) {
    return json({ ok: false, error: 'wrong_password' }, 401);
  }

  const token = await sessionToken(env);
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return json({ ok: true }, 200, {
    'set-cookie': `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax${secure}`
  });
}
