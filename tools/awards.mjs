// Which prizes did each film win? From Wikidata, no key needed. Run by GitHub once a month.
import fs from 'node:fs';
const at = (p) => new URL(p, import.meta.url), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = 'MoneyBallFilms/1.0 (https://moneyballfilms.com; https://github.com/EdyOWC/moneyball-films)';

/* ---------- what a prize is worth in the estimate: our own choice, not market data ---------- */
const TOP = { 'Academy Award for Best Picture': 'Best Picture Oscar', "Palme d'Or": "Palme d'Or", 'Golden Lion': 'Golden Lion', 'Golden Bear': 'Golden Bear' };
const BEST = { 'Academy Award for Best International Feature Film': 'International Feature Oscar', 'Academy Award for Best Animated Feature': 'Animated Feature Oscar', 'BAFTA Award for Best Film': 'BAFTA for Best Film', 'César Award for Best Film': 'César for Best Film',
  'Ophir Award for best feature film': 'Ophir Award for Best Film', 'European Film Award for Best Film': 'European Film Award', 'Golden Globe Award for Best Motion Picture – Drama': 'Golden Globe for Best Drama', 'Golden Globe Award for Best Motion Picture – Musical or Comedy': 'Golden Globe for Best Comedy or Musical' };
export function worth(list) {
  const top = list.filter((x) => TOP[x]), best = list.filter((x) => BEST[x]), oscars = list.filter((x) => /Academy Award/.test(x) && !/Student|Scientific/.test(x) && !TOP[x] && !BEST[x]).length;
  const x = Math.min(1.7, 1 + (top.length ? 0.35 + 0.1 * (top.length - 1) : 0) + (best.length ? 0.15 + 0.05 * (best.length - 1) : 0) + Math.min(0.2, oscars * 0.05));
  const names = [...top.map((n) => TOP[n]), ...best.map((n) => BEST[n])], os = top.some((n) => /Academy/.test(n)) || best.some((n) => /Academy/.test(n));
  if (oscars) names.push(`${oscars}${os ? ' more' : ''} Oscar${oscars > 1 ? 's' : ''}`);
  return x > 1 ? [+x.toFixed(2), names.join(', ')] : null;
}
if (!process.argv.includes('--only-worth')) await collect();
const all = JSON.parse(fs.readFileSync(at('data/awards.json'))), shown = {};
for (const k in all) { const w = worth(all[k]); if (w) shown[k] = w; }
fs.writeFileSync(at('../public/data/awards.json'), JSON.stringify(shown).replaceAll('],', '],\n') + '\n');
console.log(Object.keys(shown).length, 'films with a major prize');

async function collect() {
const films = JSON.parse(fs.readFileSync(at('data/graph.json'))).nodes.filter((n) => typeof n.id === 'number').map((n) => n.id), out = {};
for (let i = 0; i < films.length; i += 250) {
  const query = `SELECT ?id ?award ?name WHERE { VALUES ?id { ${films.slice(i, i + 250).map((x) => `"${x}"`).join(' ')} } ?item wdt:P4947 ?id ; wdt:P166 ?award . ?award rdfs:label ?name . FILTER(LANG(?name) = "en") }`;
  let j = null;
  for (let t = 0; t < 5 && !j; t++) {
    const r = await fetch('https://query.wikidata.org/sparql', { method: 'POST', body: new URLSearchParams({ query, format: 'json' }), headers: { 'user-agent': UA, accept: 'application/sparql-results+json' }, signal: AbortSignal.timeout(60000) }).catch(() => null);
    if (r?.ok) j = await r.json(); else await wait(5000 * (t + 1));
  }
  if (!j) throw new Error('Wikidata did not answer');
  for (const b of j.results.bindings) (out[b.id.value] ||= []).push(b.name.value);
  await wait(800);
}
for (const k in out) out[k] = [...new Set(out[k])].sort();
if (Object.keys(out).length < 400) throw new Error('Too few films with prizes, keeping the old list');
fs.writeFileSync(at('data/awards.json'), JSON.stringify(out).replaceAll('],', '],\n') + '\n');
console.log(Object.keys(out).length, 'films with prizes');
}
