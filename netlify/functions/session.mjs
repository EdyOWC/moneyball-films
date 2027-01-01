// Editor sign-in.  GET: am I signed in?  POST {user,password}: sign in.  DELETE: sign out.
import { checkLogin, clearCookie, editorConfig, isEditor, json, sameOrigin, sessionCookie } from '../lib/auth.mjs';

export default async (req) => {
  if (req.method === 'GET') return json({ editor: isEditor(req) });
  if (!sameOrigin(req)) return json({ error: 'Forbidden' }, 403);
  if (req.method === 'DELETE') return json({ editor: false }, 200, { 'set-cookie': clearCookie() });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  if (!editorConfig().ready) {
    return json({ error: 'Editing is locked until EDITOR_PASSWORD (12+ characters) is set on Netlify.' }, 503);
  }
  let body = {};
  try { body = JSON.parse((await req.text()).slice(0, 2000)); } catch { /* treated as a wrong login */ }
  if (!checkLogin(body?.user, body?.password)) {
    await new Promise((r) => setTimeout(r, 600));
    return json({ error: 'Wrong username or password.' }, 401);
  }
  return json({ editor: true }, 200, { 'set-cookie': sessionCookie() });
};

export const config = {
  path: '/api/session',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 20 },
};
