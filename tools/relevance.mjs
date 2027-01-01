// How much more attention than usual is each person and film getting?
// Runs every day on GitHub (.github/workflows/publish.yml). Needs no keys.
//   Wikidata            TMDB number -> Wikipedia article, and date of death
//   Wikimedia pageviews how many people read that article each day
// Result: public/data/relevance.json, with only the ones that are up.
import fs from 'node:fs';

const at = (p) => new URL(p, import.meta.url);
const UA = process.env.MBF_UA || 'MoneyBallFilms/1.0 (https://moneyballfilms.com; https://github.com/EdyOWC/moneyball-films)';
const WD = process.env.MBF_WD || 'https://query.wikidata.org/sparql', WP = process.env.MBF_WP || 'https://en.wikipedia.org/w/api.php', PV = process.env.MBF_PV || 'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user';
const PER_MINUTE = +(process.env.MBF_RATE || 150);               // Wikimedia allows 200 to an identified client
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const day = (d) => new Date(d).toISOString().slice(0, 10);
const now = process.env.MBF_NOW ? Date.parse(process.env.MBF_NOW) : Date.now();

const graph = JSON.parse(fs.readFileSync(at('data/graph.json')));
const people = graph.nodes.filter((n) => n.t === 'person').map((n) => n.id), films = graph.nodes.filter((n) => typeof n.id === 'number').map((n) => n.id);

async function get(url, opt = {}) {
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(url, { ...opt, headers: { 'user-agent': UA, accept: 'application/json', ...opt.headers }, signal: AbortSignal.timeout(60000) });
      if (r.ok) return await r.json();
      if (r.status === 404) return null;                          // no article, or nobody read it
      await wait(r.status === 429 ? 1000 * Math.min(120, +r.headers.get('retry-after') || 30) : 2000 * (i + 1));
    } catch { await wait(2000 * (i + 1)); }
  }
  throw new Error('no answer from ' + new URL(url).host);
}

/* ---------- which article belongs to whom ---------- */
async function articles() {
  const out = {};
  for (const [prop, ids, key] of [['P4985', people, (x) => 'p' + x], ['P4947', films, (x) => x]]) {
    for (let i = 0; i < ids.length; i += 300) {
      const values = ids.slice(i, i + 300).map((x) => `"${String(x).replace(/^p/, '')}"`).join(' ');
      const query = `SELECT ?id ?title ?died WHERE { VALUES ?id { ${values} } ?item wdt:${prop} ?id . ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title . OPTIONAL { ?item wdt:P570 ?died } }`;
      const j = await get(WD, { method: 'POST', body: new URLSearchParams({ query, format: 'json' }), headers: { accept: 'application/sparql-results+json' } });
      for (const b of j?.results?.bindings || []) {
        const d = b.died?.value?.slice(0, 10);
        out[key(b.id.value)] = [b.title.value, ...(d && /^\d{4}-\d\d-\d\d$/.test(d) ? [d] : [])];
      }
      await wait(700);
    }
  }
  return out;
}

/* ---------- two checks before anything is said out loud ---------- */
const bare = (s) => s.replace(/\s*\([^)]*\)$/, '');
/** Older names of the same article. A renamed page starts from zero and would look like a sudden sensation. */
async function oldNames(title) {
  const j = await get(`${WP}?${new URLSearchParams({ action: 'query', prop: 'redirects', titles: title, rdlimit: '500', rdnamespace: '0', format: 'json', formatversion: '2' })}`);
  return (j?.query?.pages?.[0]?.redirects || []).map((x) => x.title).filter((x) => bare(x) === bare(title)).slice(0, 8);
}
/** A death is only mentioned when Wikidata has the date, it is not brand new, and Wikipedia no longer lists the person among the living. */
async function reallyDied(title, died) {
  if (now - Date.parse(died) < 2 * 864e5) return false;
  const j = await get(`${WP}?${new URLSearchParams({ action: 'query', prop: 'categories', titles: title, clcategories: 'Category:Living people|Category:2026 deaths|Category:2027 deaths|Category:2028 deaths|Category:2029 deaths|Category:2030 deaths', redirects: '1', format: 'json', formatversion: '2' })}`);
  const c = (j?.query?.pages?.[0]?.categories || []).map((x) => x.title);
  return !c.includes('Category:Living people') && c.includes(`Category:${died.slice(0, 4)} deaths`);
}

/* ---------- attention now against attention as usual ---------- */
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
export function measure(views) {                                  // daily views, oldest first
  if (views.length < 90) return null;
  const usual = Math.max(25, median(views.slice(0, -60)));         // what was normal until two months ago
  const week = (e) => mean(views.slice(e - 7, e)), end = views.length, now = week(end);
  let peak = now, level = now;
  for (let age = 1; age <= 53; age++) { const w = week(end - age); peak = Math.max(peak, w); level = Math.max(level, w * Math.exp(-age / 12)); }   // a big moment fades over weeks, not overnight
  return { now: now / usual, peak: peak / usual, times: level / usual, views: now };
}
export const multiplier = (times) => (times < 1.5 ? 1 : Math.min(3, 1 + Math.log10(times)));   // 2 times the readers = x1.3, 10 times = x2, 100 times = x3

async function main() {
  const file = at('data/articles.json');
  let art = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : null;
  try { const a = await articles(); if (Object.keys(a).length > 1500 || process.env.MBF_WD) { art = a; fs.writeFileSync(file, JSON.stringify(a).replaceAll('],', '],\n') + '\n'); } }
  catch (e) { if (!art) throw e; console.log('Wikidata did not answer, using the saved list:', e.message); }
  const list = Object.entries(art); console.log(list.length, 'of', people.length + films.length, 'have an article');

  const from = day(now - 185 * 864e5).replaceAll('-', ''), to = day(now - 864e5).replaceAll('-', '');
  const up = {}; let i = 0, done = 0, missing = 0, renamed = 0;
  const gap = 60000 / PER_MINUTE; let next = Date.now();
  const turn = async () => { const at = next = Math.max(next + gap, Date.now()); await wait(at - Date.now()); };
  const read = async (title) => { await turn(); const j = await get(`${PV}/${encodeURIComponent(title.replaceAll(' ', '_'))}/daily/${from}/${to}`); return new Map((j?.items || []).map((x) => [x.timestamp.slice(0, 8), x.views])); };
  const series = (maps) => { const days = []; for (let t = now - 185 * 864e5; t <= now - 864e5; t += 864e5) days.push(day(t).replaceAll('-', ''));
    const last = days.findLastIndex((d) => maps.some((m) => m.has(d))); return days.slice(0, last + 1).map((d) => maps.reduce((s, m) => s + (m.get(d) || 0), 0)); };
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (i < list.length) {
      const [id, [title, died]] = list[i++];
      try {
        const own = await read(title); if (++done % 500 === 0) console.log(done, 'read');
        if (!own.size) continue;
        let m = measure(series([own])); if (!m || multiplier(m.times) === 1) continue;
        if (m.peak >= 4) {
          await turn(); const names = await oldNames(title), more = [];
          for (const n of names) more.push(await read(n));
          if (more.length) { const before = m.times; m = measure(series([own, ...more])); if (m.times < before / 2) renamed++; }
        }
        const x = multiplier(m.times); if (x === 1) continue;
        let gone = 0;
        if (died && now - Date.parse(died) < 90 * 864e5 && Date.parse(died) <= now && m.peak >= 4) { await turn(); if (await reallyDied(title, died)) gone = died; }
        if (m.views >= 100 || gone) up[id] = [+x.toFixed(2), +m.now.toFixed(1), +m.peak.toFixed(1), Math.round(m.views), gone];
      } catch { missing++; }
    }
  }));
  console.log(renamed, 'were only renamed');
  if (missing > list.length * 0.2) throw new Error(`too many articles did not answer (${missing})`);
  const sorted = Object.fromEntries(Object.entries(up).sort((a, b) => b[1][0] - a[1][0]));
  fs.writeFileSync(at('../public/data/relevance.json'), JSON.stringify({ date: day(now), up: sorted }).replaceAll('],', '],\n') + '\n');
  console.log(Object.keys(up).length, 'are up. Highest:', Object.entries(sorted).slice(0, 8).map(([k, v]) => `${art[k][0]} x${v[0]} (${v[1]} now, ${v[2]} at peak)`).join(', '));
}
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) await main();
