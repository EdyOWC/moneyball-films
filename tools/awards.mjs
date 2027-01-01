// Which prizes did each film win? From Wikidata, no key needed. Run by GitHub once a month.
import fs from 'node:fs';
const at = (p) => new URL(p, import.meta.url), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = 'MoneyBallFilms/1.0 (https://moneyballfilms.com; https://github.com/EdyOWC/moneyball-films)';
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
