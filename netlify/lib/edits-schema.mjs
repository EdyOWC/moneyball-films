// The only shape of data the editor may store. Everything else is dropped.
const REASONS = new Set(['director', 'screenwriter', 'producer', 'cinematographer', 'composer', 'cast',
  'location', 'franchise', 'topic', 'topical', 'algo', 'book', 'source']);
const TIERS = new Set(['anchor', 'tier_1_classic', 'tier_2_catalogue', 'tier_3_mockbuster']);
const ID = /^(\d{1,9}|p\d{1,9}|c\d{1,9}|tv\d{1,9}|(loc|topic|book|src)_[a-z0-9_]{1,60})$/;

const id = (v) => (ID.test(String(v)) ? (/^\d+$/.test(String(v)) ? Number(v) : String(v)) : null);
const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, n) : '');
const num = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0);
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
const poster = (v) => (/^[A-Za-z0-9]{10,60}$/.test(v || '') ? v : '');

function node(a) {
  const nid = id(a?.id), person = String(nid).startsWith('p');
  if (nid === null || !(person || TIERS.has(a.type))) return null;
  const title = str(a.title, 200);
  if (!title) return null;
  return {
    id: nid, type: person ? 'person' : a.type, title,
    year: num(a.year, 0, 2100), poster: poster(a.poster),
    x: Math.round(num(a.x, -40000, 40000)), y: Math.round(num(a.y, -40000, 40000)),
    pop: num(a.pop, 0, 1e5), vote: num(a.vote, 0, 10), star: num(a.star, 0, 1e4), budget: num(a.budget, 0, 1e10),
    date: /^\d{4}-\d\d-\d\d$/.test(a.date || '') ? a.date : '',
    role: REASONS.has(a.role) ? a.role : '',
    overview: str(a.overview, 1200), cast: list(a.cast, 3).map((c) => str(c, 80)),
    countries: list(a.countries, 2).map((c) => str(c, 3)), director: str(a.director, 120),
    imdb: /^nm\d{5,10}$/.test(a.imdb || '') ? a.imdb : '',
  };
}
const pair = (l) => { const a = id(l?.[0]), b = id(l?.[1]); return a !== null && b !== null && a !== b ? [a, b] : null; };

export function cleanEdits(b) {
  b = b && typeof b === 'object' ? b : {};
  return {
    base: str(b.base, 40),
    added: list(b.added, 500).map(node).filter(Boolean),
    links: list(b.links, 4000).map((l) => { const p = pair(l); return p && REASONS.has(l[2]) ? [...p, l[2]] : null; }).filter(Boolean),
    removed: list(b.removed, 2000).map(id).filter((x) => x !== null),
    removedLinks: list(b.removedLinks, 4000).map(pair).filter(Boolean),
  };
}
