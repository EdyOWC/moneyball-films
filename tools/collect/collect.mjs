// Collects public film data from TMDB for the next MoneyBall Films update.
// Your key is used only in this window: it is never saved or sent anywhere except to TMDB.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const API = process.env.MBF_API || 'https://api.themoviedb.org/3', IMG = process.env.MBF_IMG || 'https://image.tmdb.org/t/p/w92';
const IN = JSON.parse(fs.readFileSync('input.json', 'utf8'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const stop = (m) => { console.log('\n  ' + m + '\n'); process.exit(1); };

const key = await new Promise((done) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log('\n  MoneyBall Films: collecting film data from TMDB\n\n  Paste your TMDB API key (right-click pastes) and press Enter.\n');
  rl.question('  Key: ', (a) => { rl.close(); process.stdout.write('\x1b[1A\x1b[2K\r  Key: (hidden)\n'); done(a.trim()); });
});
if (!key) stop('No key was entered.');
const bearer = key.startsWith('eyJ');

async function api(p, q = {}) {
  const u = new URL(API + p);
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
  if (!bearer) u.searchParams.set('api_key', key);
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(u, { headers: bearer ? { authorization: 'Bearer ' + key } : {}, signal: AbortSignal.timeout(20000) });
      if (r.ok) return await r.json();
      if (r.status === 401) stop('TMDB did not accept this key. Copy it again from themoviedb.org/settings/api and run this once more.');
      if (r.status === 404) return null;
      await wait(r.status === 429 ? 3000 : 800 * (i + 1));
    } catch { await wait(1000 * (i + 1)); }
  }
  failed++; return null;
}
let failed = 0;
async function all(label, list, fn, width = 16) {
  let i = 0, done = 0; const out = new Array(list.length);
  await Promise.all(Array.from({ length: width }, async () => {
    while (i < list.length) { const k = i++; out[k] = await fn(list[k]); if (++done % 20 === 0 || done === list.length) process.stdout.write(`\r  ${label}: ${done} of ${list.length}   `); }
  }));
  console.log(); return out.filter(Boolean);
}
await api('/configuration');
console.log('  Key accepted.\n');

const JOB = { Director: 'd', Screenplay: 'w', Writer: 'w', Story: 'w', Producer: 'p', 'Director of Photography': 'c', 'Original Music Composer': 'm', Novel: 'n', Book: 'n', Characters: 'n', 'Short Story': 'n', Theatre: 'n', Theatreplay: 'n' };
const people = await all('1/4  People', [...new Set([...IN.have, ...IN.cand])], async (id) => {
  const j = await api('/person/' + id, { append_to_response: 'movie_credits' });
  if (!j || j.adult) return null;
  const f = {};
  const put = (m, role, w) => { if (m.adult || m.video) return; const o = f[m.id] ||= { r: [], t: m.title, d: m.release_date, vc: m.vote_count, pop: m.popularity, g: m.genre_ids }; o.r.push([role, w]); };
  for (const c of j.movie_credits?.cast || []) if (!/\b(self|himself|herself|themselves|archive footage|uncredited)\b/i.test(c.character || '')) put(c, 'a', c.order);
  for (const c of j.movie_credits?.crew || []) if (JOB[c.job]) put(c, JOB[c.job], 0);
  return { id, n: j.name, k: j.known_for_department, bio: (j.biography || '').slice(0, 700), pf: j.profile_path, im: j.imdb_id, pop: j.popularity, f };
});

// Films that several of our people share: these are the bridges. People from cut-off clusters count more.
const known = new Set(IN.films), lone = new Set(IN.lone), hot = new Set(IN.hot), C = new Map();
for (const p of people) for (const [id, x] of Object.entries(p.f)) {
  if (known.has(+id)) continue;
  const w = Math.max(...x.r.map(([r, o]) => (r === 'a' ? (o < 5 ? 1 : o < 12 ? 0.6 : 0.15) : r === 'd' ? 1.2 : r === 'p' ? 0.6 : 0.8)));
  const c = C.get(id) || C.set(id, { id: +id, n: 0, s: 0, l: 0, x }).get(id);
  if (w >= 0.6) c.n++;
  c.s += w * (lone.has(p.id) ? 1.6 : 1) + (hot.has(p.id) ? 0.25 : 0); if (lone.has(p.id)) c.l++;
}
const scored = [...C.values()].filter((c) => c.n >= 2 && (c.x.vc >= 60 || (c.l && c.x.vc >= 5)) && !c.x.g?.includes(99) && c.x.d)
  .map((c) => ({ id: c.id, l: c.l, score: c.s + Math.log10(c.x.vc + 1) * 0.8 })).sort((a, b) => b.score - a.score);
const pick = new Set(scored.slice(0, 1500).map((c) => c.id));
for (const c of scored.filter((c) => c.l).slice(0, 500)) pick.add(c.id);
const wished = await all('2/4  Bridge films', IN.wish, async ([t, y]) => {
  const j = await api('/search/movie', { query: t, primary_release_year: y });
  const h = (j?.results || []).sort((a, b) => b.vote_count - a.vote_count)[0]; return h && { t, y, id: h.id, title: h.title };
});
for (const w of wished) pick.add(w.id);

const films = await all('3/4  Films', [...new Set([...pick, ...IN.films])], async (id) => {
  const m = await api('/movie/' + id, { append_to_response: 'credits,keywords' });
  if (!m || m.adult) return null;
  const old = known.has(id);
  return { id, t: m.title, o: m.original_title, d: m.release_date, b: m.budget, pop: m.popularity, v: m.vote_average, vc: m.vote_count, ps: m.poster_path, ol: m.original_language, rt: m.runtime,
    cc: (m.production_countries || []).map((c) => c.iso_3166_1), g: (m.genres || []).map((g) => g.name), kw: (m.keywords?.keywords || []).map((k) => k.name), col: m.belongs_to_collection && [m.belongs_to_collection.id, m.belongs_to_collection.name],
    ov: old ? undefined : m.overview,
    cr: old ? undefined : (m.credits?.crew || []).map((c) => [c.job === 'Executive Producer' ? 'e' : JOB[c.job], c.id, c.name]).filter((c) => c[0]),
    ca: old ? undefined : (m.credits?.cast || []).slice(0, 40).map((c) => [c.id, c.name, c.popularity, /uncredited|archive/i.test(c.character || '') ? 1 : 0]) };
});
fs.writeFileSync('data.json', JSON.stringify({ people, films, wished, at: new Date().toISOString() }));

// Small pictures for everything new
const cand = new Set(IN.cand), pics = [...films.filter((f) => !known.has(f.id) && f.ps).map((f) => ['m' + f.id, f.ps]), ...people.filter((p) => cand.has(p.id) && p.pf).map((p) => ['p' + p.id, p.pf])];
const out = fs.createWriteStream('pictures.bin'), index = []; let at = 0;
await all('4/4  Small pictures', pics, async ([k, p]) => {
  for (let i = 0; i < 4; i++) try {
    const r = await fetch(IMG + p, { signal: AbortSignal.timeout(20000) });
    if (r.status === 404) return 1;
    if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); index.push([k, at, b.length]); at += b.length; out.write(b); return 1; }
    await wait(1000);
  } catch { await wait(1000 * (i + 1)); }
  failed++; return 1;
}, 20);
await new Promise((r) => out.end(r));
fs.writeFileSync('pictures.json', JSON.stringify(index));
console.log(`\n  Done: ${people.length} people, ${films.length} films, ${index.length} pictures${failed ? `, ${failed} skipped` : ''}.\n  Tell Claude it finished. You can close this window.\n`);
