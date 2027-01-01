// Local test server: node dev.mjs  →  http://localhost:8899  (sign in with test-user / test-password-123)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { BlobsServer } from '@netlify/blobs/server';
const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
Object.assign(process.env, { EDITOR_USER: 'test-user', EDITOR_PASSWORD: process.env.EDITOR_PASSWORD ?? 'test-password-123' });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mbf-')), bs = new BlobsServer({ directory: dir, token: 't', port: 8898 });
await bs.start();
process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL: 'http://localhost:8898', uncachedEdgeURL: 'http://localhost:8898', token: 't', siteID: 's', deployID: 'd' })).toString('base64');
const fn = {}; for (const f of ['session', 'edits', 'tmdb']) fn['/api/' + f] = (await import(`../netlify/functions/${f}.mjs`)).default;
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript', json: 'application/json', webp: 'image/webp' };
http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://localhost:8899');
  if (fn[u.pathname]) {
    const b = []; for await (const c of q) b.push(c);
    const r = await fn[u.pathname](new Request(u, { method: q.method, headers: q.headers, body: /GET|HEAD/.test(q.method) ? undefined : Buffer.concat(b) })).catch((e) => new Response(String(e.stack), { status: 500 }));
    s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(Buffer.from(await r.arrayBuffer())); return;
  }
  const f = path.join(root, 'public', u.pathname === '/' ? 'index.html' : path.normalize(u.pathname));
  if (!f.startsWith(path.join(root, 'public')) || !fs.existsSync(f)) { s.writeHead(404); s.end('Not found'); return; }
  s.writeHead(200, { 'content-type': MIME[f.split('.').pop()] || 'application/octet-stream' }); s.end(fs.readFileSync(f));
}).listen(8899, () => console.log('http://localhost:8899'));
