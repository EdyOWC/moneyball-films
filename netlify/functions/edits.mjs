// Shared curation. Everyone may read it; only a signed-in editor may change it.
// Every save keeps the previous version, so nothing can be lost by accident.
import { getStore, purgeCache } from '../lib/vendor.mjs';
import { isEditor, json, sameOrigin } from '../lib/auth.mjs';
import { cleanEdits } from '../lib/edits-schema.mjs';

const KEY = 'edits-v2';
const KEEP = 30;
const EMPTY = { rev: 0, edits: cleanEdits({}) };

export default async (req) => {
  const store = getStore({ name: 'moneyball', consistency: 'strong' });
  const url = new URL(req.url);

  if (req.method === 'GET') {
    if (!url.searchParams.has('fresh')) {
      // visitors: answered from Netlify's cache, so the function rarely runs
      const data = (await store.get(KEY, { type: 'json' })) ?? EMPTY;
      return json({ rev: data.rev, edits: data.edits }, 200, {
        'cache-control': 'public, max-age=0, must-revalidate',
        'netlify-cdn-cache-control': 'public, durable, s-maxage=120, stale-while-revalidate=86400',
        'netlify-cache-tag': 'mbf-edits',
        'netlify-vary': 'query=fresh|history|version',
      });
    }
    if (!isEditor(req)) return json({ error: 'Sign in first.' }, 401);
    if (url.searchParams.has('history')) {
      const { blobs } = await store.list({ prefix: 'history/' });
      return json({ versions: blobs.map((b) => b.key.slice(8)).sort().reverse() });
    }
    const version = url.searchParams.get('version');
    if (version && !/^[\dTZ.-]{10,40}$/.test(version)) return json({ error: 'Bad version' }, 400);
    const data = await store.get(version ? 'history/' + version : KEY, { type: 'json' });
    return data || !version ? json(data ?? EMPTY) : json({ error: 'Not found' }, 404);
  }

  if (req.method !== 'PUT') return json({ error: 'Method not allowed' }, 405);
  if (!sameOrigin(req)) return json({ error: 'Forbidden' }, 403);
  if (!isEditor(req)) return json({ error: 'Your session has ended. Sign in again.' }, 401);

  const text = await req.text();
  if (text.length > 2_000_000) return json({ error: 'Too large' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json({ error: 'Bad JSON' }, 400); }

  const now = await store.get(KEY, { type: 'json' });
  const rev = now?.rev ?? 0;
  if (body.rev !== rev) return json({ error: 'Someone saved a newer version. Reload the page first.', rev }, 409);

  if (now) {
    await store.setJSON('history/' + new Date().toISOString().replace(/:/g, '-'), now);
    const { blobs } = await store.list({ prefix: 'history/' });
    const old = blobs.map((b) => b.key).sort().slice(0, -KEEP);
    await Promise.all(old.map((k) => store.delete(k)));
  }
  await store.setJSON(KEY, { rev: rev + 1, saved: new Date().toISOString(), edits: cleanEdits(body.edits) });
  try { await purgeCache({ tags: ['mbf-edits'] }); } catch (e) { console.warn('cache purge failed', e.message); }
  return json({ ok: true, rev: rev + 1 });
};

export const config = { path: '/api/edits' };
