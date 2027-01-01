// Film lookups for the editor. The TMDB key stays here, and only a signed-in editor can
// use it: visitors never need it, because everything they see ships with the site.
import { isEditor, json } from '../lib/auth.mjs';

const PATHS = /^\/(search\/(movie|person)|movie\/\d+|person\/\d+|person\/\d+\/movie_credits)$/;
const PARAMS = new Set(['query', 'primary_release_year', 'append_to_response']);

export default async (req) => {
  if (req.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
  if (!isEditor(req)) return json({ error: 'Sign in first.' }, 401);
  const q = new URL(req.url).searchParams, path = q.get('path') || '';
  if (!PATHS.test(path)) return json({ error: 'Bad path' }, 400);
  const key = globalThis.Netlify?.env?.get('TMDB_API_KEY') ?? process.env.TMDB_API_KEY;
  if (!key) return json({ error: 'TMDB_API_KEY is not set on Netlify.' }, 503);
  const target = new URL('https://api.themoviedb.org/3' + path);
  for (const [k, v] of q) if (PARAMS.has(k)) target.searchParams.set(k, v.slice(0, 200));
  target.searchParams.set('language', 'en-US');
  target.searchParams.set('include_adult', 'false');
  target.searchParams.set('api_key', key);
  try {
    const r = await fetch(target, { signal: AbortSignal.timeout(9000) });
    if (!r.ok) return json({ error: 'TMDB answered ' + r.status }, r.status === 404 ? 404 : 502);
    return json(await r.json());
  } catch { return json({ error: 'TMDB did not answer.' }, 502); }
};

export const config = { path: '/api/tmdb' };
