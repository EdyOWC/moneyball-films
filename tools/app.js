'use strict';
/* =========================================================================
   MoneyBall Films
   The galaxy is laid out in advance (tools/sim.mjs), so a visitor's browser
   only has to draw it. Data lives in /data. Nothing runs on a server.
   ========================================================================= */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const touch = matchMedia('(pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function showError(msg) {
  const t = $('errToast');
  t.textContent = '⚠ ' + msg;
  t.style.display = 'block';
  clearTimeout(showError.h);
  showError.h = setTimeout(() => { t.style.display = 'none'; }, 9000);
}
window.addEventListener('error', (e) => { if (e.filename && e.filename.startsWith(location.origin)) showError(e.message); });

/* ---------- vocabulary ---------- */
const TIER = {
  anchor:            { label: 'Anchor blockbuster',       color: '#f59e0b' },
  tier_1_classic:    { label: 'Tier 1 · Classic',         color: '#38bdf8' },
  tier_2_catalogue:  { label: 'Tier 2 · Catalogue title', color: '#a78bfa' },
  tier_3_mockbuster: { label: 'Tier 3 · Mockbuster',      color: '#f87171' },
  person:            { label: 'Person · connector',       color: '#fbbf24' },
  franchise_hub:     { label: 'Franchise · collection',   color: '#f1f5f9' },
  location_hub:      { label: 'Location · setting',       color: '#f59e0b' },
  topic_hub:         { label: 'Topic · genre / theme',    color: '#60a5fa' },
  book_hub:          { label: 'Book · about film',        color: '#e879f9' },
  source_hub:        { label: 'Story · shared source',    color: '#2dd4bf' },
};
const REASON = {
  director:        { color: '#4ade80', label: 'Directed by',  role: 'Director' },
  screenwriter:    { color: '#a3e635', label: 'Written by',   role: 'Screenwriter' },
  producer:        { color: '#bbf7d0', label: 'Produced by',  role: 'Producer' },
  cinematographer: { color: '#22d3ee', label: 'Shot by',      role: 'Cinematographer' },
  composer:        { color: '#c084fc', label: 'Scored by',    role: 'Composer' },
  cast:            { color: '#ef4444', label: 'Stars',        role: 'Actor' },
  location:        { color: '#f59e0b', label: 'Set in' },
  franchise:       { color: '#f1f5f9', label: 'Part of franchise' },
  topic:           { color: '#60a5fa', label: 'Genre / topic' },
  topical:         { color: '#fb923c', label: 'Topical / news-driven relevance' },
  algo:            { color: '#94a3b8', label: 'Catalogue adjacency' },
  book:            { color: '#e879f9', label: 'Discussed in book' },
  source:          { color: '#2dd4bf', label: 'Same story, remake or homage' },
};
const RANK = { franchise: 0, director: 1, screenwriter: 2, producer: 3, cast: 4, cinematographer: 5, composer: 6, topic: 7, location: 8, source: 9, book: 10, algo: 11, topical: 12 };
const isFilm = (n) => n.type in TIER && !n.type.endsWith('_hub') && n.type !== 'person';
const roleOf = (n) => REASON[n.role]?.role || 'Person';
const kindOf = (n) => (n.type === 'person' ? roleOf(n) : isFilm(n) ? (n.year || 'TBA') : TIER[n.type].label.split(' ·')[0]);

/* ---------- economics ---------- */
const TARGET_YEAR = new Date().getFullYear();
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const money = (n) => usd.format(Math.round(n));

/* ---------- relevance: who and what is being read about far more than usual ---------- */
let rising = new Map();          // node -> { x: price multiplier, times the usual readers now, at the peak, views a day, died, via }
const PULL = { director: 0.8, cast: 0.8, screenwriter: 0.5, composer: 0.4, cinematographer: 0.4, producer: 0.3 };   // how much of a person's moment reaches their films
const longDate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
function applyRelevance(d) {
  rising = new Map();
  for (const [id, [x, times, peak, views, died]] of Object.entries(d.up)) { const n = byId.get(/^\d+$/.test(id) ? +id : id); if (n && x >= 1.3) rising.set(n, { x, times, peak, views, died, via: null }); }
  for (const [p, u] of [...rising]) if (p.type === 'person' && u.x >= 1.6) for (const l of p.links) {     // four times the usual readers, or their films do not notice
    const f = l.s === p ? l.t : l.s, x = 1 + (u.x - 1) * (PULL[l.r] || 0), had = rising.get(f);
    if (isFilm(f) && x >= 1.2 && (!had || x > had.x)) rising.set(f, { x: +x.toFixed(2), times: u.times, peak: u.peak, views: u.views, died: u.died, via: p });
  }
  hot = new Set([...rising].filter(([n, u]) => !u.via && shownAsHot(n, u)).sort((a, b) => b[1].x - a[1].x || b[1].views - a[1].views).slice(0, 24).map(([n]) => n));
  risingDate = d.date;
  $('risingBtn').style.display = rising.size ? 'block' : 'none';
  view.touch();
}
let hot = new Set(), risingDate = '';
let prizes = {};                 // film id -> [price multiplier, what it won]
const shownAsHot = (n, u) => u.x >= 1.3 && u.views >= 300;
const timesText = (t) => (t >= 10 ? Math.round(t) : t.toFixed(1)) + '×';
/** One plain sentence on why this is up. */
function whyUp(n) {
  const u = rising.get(n); if (!u) return '';
  const who = u.via || n;
  return (u.died ? `${who.title} died on ${longDate(u.died)}. ` : '') + `Wikipedia readers of ${u.via || n.type === 'person' ? who.title : 'this film'}: ${u.peak > u.times * 1.3 ? `up to ${timesText(u.peak)} the usual recently, ${timesText(u.times)} this week` : `${timesText(u.times)} the usual this week`}.`;
}

/* ---------- public domain in the United States ----------
   A film is free there from January 1 of the 96th year after its release, so this list grows by itself every January.
   LAPSED lost its copyright earlier, by a missing renewal. PARTLY did too, but its story or music is still protected, so it keeps a price. */
const LAPSED = new Set([3085, 20246, 32574, 10165]);      // His Girl Friday, The Stranger, Meet John Doe, Fear and Desire
const PARTLY = new Set([4808, 1585]);                     // Charade, It's a Wonderful Life
const aged = (m) => m.year && TARGET_YEAR - m.year >= 96;
const isPublic = (m) => isFilm(m) && !!(aged(m) || LAPSED.has(m.id));
function publicCost(m) {
  return { mode: 'public', value: 1500, text: 'Public domain',          // the value only ranks it among the picks; it is never shown
    note: (aged(m) ? `Released in ${m.year}, so its U.S. copyright has ended.` : 'Its U.S. copyright was never renewed.') + ' No license is needed there. A restoration, a new score or new subtitles can still have rights of their own.' };
}

function vodCost(m) {
  if (isPublic(m)) return publicCost(m);
  const c = baseCost(m), x = rising.get(m)?.x || 1;
  if (x === 1 || !c.value) return c;
  return { ...c, value: c.value * x, text: money(c.value * x), usual: c.text, x, note: c.note.replace(/( \+ \$[\d,]+ anchor-adjacency bonus)?$/, '') + (c.note.includes('anchor-adjacency') ? c.note.match(/ \+ \$[\d,]+ anchor-adjacency bonus$/)[0] : '') + `, all × ${x} relevance` };
}
function baseCost(m) {
  const BASE = 5000, ANCHOR_BONUS = 2500, WINDOW_DAYS = 270;
  const r2 = (x) => +x.toFixed(2), prize = prizes[m.id]?.[0] || 1, won = prize > 1 ? ` × ${prize} awards` : '';
  if (m.type === 'anchor') {
    const days = m.date ? (Date.now() - new Date(m.date)) / 864e5 : -Infinity;
    if (days < WINDOW_DAYS) return { mode: 'theatrical', text: 'Not for sale',
      note: 'Inside its theatrical window — studios will not license the event film of the year to VOD catalogues at any price. Check back when the window closes.' };
    const buzz = Math.min(2.5, 1 + Math.log10(1 + m.pop) * 0.5), star = Math.min(2, 1 + Math.log10(1 + m.star) * 0.35);
    const value = Math.max(250000, m.budget ? m.budget * 0.025 : 750000) * buzz * star * prize;
    return { mode: 'anchor', value, text: money(value), star: r2(star),
      note: `Post-theatrical license: ${m.budget ? '2.5% of ' + money(m.budget) + ' budget' : money(750000) + ' baseline (budget unreported)'} × ${r2(buzz)} buzz × ${r2(star)} star${won}` };
  }
  const age = m.year ? Math.max(0, TARGET_YEAR - m.year) : 0;
  const agePenalty = m.type === 'tier_1_classic' ? 1 : Math.max(0.3, 1 - age * 0.04);
  const quality = Math.max(0.25, m.vote / 5), buzz = 1 + Math.log10(1 + m.pop) * 0.5, star = 1 + Math.log10(1 + m.star) * 0.35;
  const bonus = ANCHOR_BONUS * m.anchorLinks, value = BASE * agePenalty * quality * buzz * star * prize + bonus;
  return { mode: 'catalogue', value, text: money(value), star: r2(star),
    note: `${money(BASE)} base × ${r2(agePenalty)} age × ${r2(quality)} quality × ${r2(buzz)} buzz × ${r2(star)} star${won}` + (bonus ? ` + ${money(bonus)} anchor-adjacency bonus` : '') };
}
function nodeSize(type, d) {
  const B = 7;
  if (type === 'anchor') return B * 4;
  if (type === 'person') return Math.min(B * 2, B * 1.1 + d * 0.35);
  if (type === 'franchise_hub') return Math.min(B * 2.2, B * 1.2 + d * 0.4);
  if (type === 'location_hub') return Math.min(B * 2.6, B * 1.3 + d * 0.3);
  if (type === 'topic_hub' || type === 'book_hub' || type === 'source_hub') return Math.min(B * 2.8, B * 1.4 + d * 0.3);
  return Math.min(B * 1.7, B * 0.8 + d * 1.1);
}

/* ---------- the graph ---------- */
let nodes = [], links = [], byId = new Map(), dataVersion = '';
const pairKey = (a, b) => (String(a) < String(b) ? a + '~' + b : b + '~' + a);
let linkKeys = new Map();

function relink() {              // rebuild everything that is derived from nodes + links
  byId = new Map(nodes.map((n) => [n.id, n]));
  linkKeys = new Map();
  for (const n of nodes) { n.links = []; n.anchorLinks = 0; }
  links = links.filter((l) => {
    const k = pairKey(l.s.id, l.t.id);
    if (byId.get(l.s.id) !== l.s || byId.get(l.t.id) !== l.t || linkKeys.has(k)) return false;
    linkKeys.set(k, l);
    l.anchor = l.s.type === 'anchor' || l.t.type === 'anchor';
    l.s.links.push(l); l.t.links.push(l);
    if (l.s.type === 'anchor') l.t.anchorLinks++;
    if (l.t.type === 'anchor') l.s.anchorLinks++;
    return true;
  });
  for (const n of nodes) n.val = nodeSize(n.type, n.links.length);
  nodes.sort((a, b) => (a.type === 'anchor') - (b.type === 'anchor')); // anchors draw on top
  buildGrid(); updateCounts(); view.touch();
}
function unpack(raw) {
  dataVersion = raw.v;
  nodes = raw.n.map(([id, t, title, year, poster, slot, x, y, pop, vote, star, budget, extra]) => {
    const type = raw.types[t];
    return { id, type, title, year, poster, slot, x, y, pop, vote, star, budget, links: [],
      date: type === 'anchor' ? extra || '' : '', role: type === 'person' ? extra || '' : '', author: type === 'book_hub' ? extra || '' : '' };
  });
  if (innerHeight > innerWidth) for (const n of nodes) [n.x, n.y] = [n.y, n.x];      // the galaxy is wide; stand it up on an upright phone
  links = [];
  for (let i = 0; i < raw.l.length; i += 3) links.push({ s: nodes[raw.l[i]], t: nodes[raw.l[i + 1]], r: raw.reasons[raw.l[i + 2]] });
  relink();
}

/* ---------- pictures: one sprite sheet first, sharper posters when you get close ---------- */
const SPRITE = { w: 20, h: 30, cols: 60, img: null };
const pics = new Map();
let picLoads = 0;
function picture(n, size) {
  const key = size + n.poster, hit = pics.get(key);
  if (hit) { pics.delete(key); pics.set(key, hit); return hit.complete && hit.naturalWidth ? hit : null; }
  if (picLoads >= 12) return null;      // a few at a time; the next frame asks again
  const img = new Image();
  picLoads++;
  img.decoding = 'async';
  img.onload = img.onerror = () => { picLoads--; view.touch(); };
  img.src = `https://image.tmdb.org/t/p/${size}/${n.poster}.jpg`;
  pics.set(key, img);
  if (pics.size > 500) pics.delete(pics.keys().next().value);
  return null;
}

/* ---------- camera + canvas ---------- */
const canvas = $('galaxy'), ctx = canvas.getContext('2d', { alpha: false });
const dotsCanvas = $('dots'), dtx = dotsCanvas.getContext('2d');
let W = 0, H = 0, DPR = 1;
const cam = { x: 0, y: 0, k: 0.05 };
const MIN_K = 0.006, MAX_K = 9;
const toScreen = (x, y) => [(x - cam.x) * cam.k + W / 2, (y - cam.y) * cam.k + H / 2];
const toWorld = (sx, sy) => [(sx - W / 2) / cam.k + cam.x, (sy - H / 2) / cam.k + cam.y];

const view = {
  dirty: true, anim: null, unfold: 1,
  touch() { this.dirty = true; wake(); },
  fly(x, y, k, ms = 700) {
    k = Math.min(MAX_K, Math.max(MIN_K, k));
    if (calm.matches || document.hidden) ms = 0;
    if (!ms) { Object.assign(cam, { x, y, k }); this.anim = null; this.touch(); return; }
    this.anim = { from: { ...cam }, to: { x, y, k }, t0: performance.now(), ms };
    wake();
  },
  fit(list, pad = 60, ms = 700) {
    if (!list.length) return;
    const q = (a, p) => a[Math.min(a.length - 1, Math.max(0, Math.round((a.length - 1) * p)))];
    const xs = list.map((n) => n.x).sort((a, b) => a - b), ys = list.map((n) => n.y).sort((a, b) => a - b);
    const p = list.length > 200 ? 0.005 : 0;         // ignore the few farthest stragglers
    const x0 = q(xs, p), x1 = q(xs, 1 - p), y0 = q(ys, p), y1 = q(ys, 1 - p);
    const L = W > 900 && !document.body.classList.contains('legend-collapsed') ? 290 : 0, T = W > 768 ? 96 : 84;
    const k = Math.min(3, (W - L - pad * 2) / Math.max(120, x1 - x0), (H - T - pad * 2) / Math.max(120, y1 - y0));
    this.fly((x0 + x1) / 2 - L / 2 / k, (y0 + y1) / 2 - T / 2 / k, k, ms);
  },
};

/* On-screen half-sizes. Far away, nodes stop shrinking so the galaxy stays readable. */
function halfSize(n) {
  const m = W < 768 ? 0.74 : 1;
  if (n.type === 'person') { const r = Math.max(n.val * 2.2 * cam.k, 1.5 * m); return [r, r]; }
  if (!isFilm(n)) { const r = Math.max(n.val * 2.3 * cam.k, 2.6 * m); return [r, r]; }
  const h = Math.max(n.val * 2.35 * cam.k, (n.type === 'anchor' ? 11 : 3.6) * m);
  return [h / 1.5, h];
}

const hiddenTiers = new Set(), hiddenReasons = new Set();
const shown = (n) => !hiddenTiers.has(n.type);
const linkShown = (l) => !hiddenReasons.has(l.r) && shown(l.s) && shown(l.t);

let hover = null, near = new Set(), path = null, glow = null;
const lit = (n) => (path ? path.nodes.has(n) : hover ? n === hover || near.has(n) : true);

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#080c14';
  ctx.fillRect(0, 0, W, H);
  const k = cam.k, u = view.unfold, ox = W / 2 - cam.x * k, oy = H / 2 - cam.y * k;
  for (const n of nodes) { n.sx = n.x * u * k + ox; n.sy = n.y * u * k + oy; }

  /* links, batched by colour so thousands cost a handful of strokes */
  const batch = new Map();
  const focus = path || hover, quiet = focus && links.length > 6000;   // on a big map the unlit lines are invisible anyway
  /* while the map moves, a quarter of the faint lines stand in for all of them; the full picture returns when it stops */
  const camKey = cam.x + '|' + cam.y + '|' + cam.k, fast = links.length > 6000 && !focus && camKey !== view.camKey && u === 1;
  view.camKey = camKey;
  if (fast) { clearTimeout(view.settle); view.settle = setTimeout(() => view.touch(), 130); }
  let odd = 0;
  for (const l of quiet ? (path ? path.links : hover.links) : links) {
    if (fast && !l.anchor && ++odd % 4) continue;
    if (!linkShown(l)) continue;
    const { sx: x1, sy: y1 } = l.s, { sx: x2, sy: y2 } = l.t;
    if ((x1 < 0 && x2 < 0) || (x1 > W && x2 > W) || (y1 < 0 && y2 < 0) || (y1 > H && y2 > H)) continue;
    const on = path ? path.links.has(l) : hover ? l.s === hover || l.t === hover : false;
    const key = l.r + (focus ? (on ? '|on' : '|off') : l.anchor ? '|a' : '|n');
    let p = batch.get(key);
    if (!p) batch.set(key, p = new Path2D());
    p.moveTo(x1, y1); p.lineTo(x2, y2);
  }
  const thin = Math.min(1, Math.sqrt(8000 / links.length) + Math.max(0, k - 0.1) * 1.5);      // a dense map needs quieter lines from afar
  const STYLE = { on: [1, path ? 4 : 3], off: [0.05 * thin, 0.4], a: [0.42, 1.1], n: [0.12 * thin * (fast ? 1.8 : 1), 0.6] };
  for (const pass of ['off', 'n', 'a', 'on']) for (const [key, p] of batch) {
    const [r, s] = key.split('|');
    if (s !== pass) continue;
    ctx.globalAlpha = STYLE[s][0] * u; ctx.lineWidth = STYLE[s][1]; ctx.strokeStyle = REASON[r].color;
    ctx.stroke(p);
  }

  /* nodes */
  const labels = [];
  let waiting = false;
  /* tiny dots share one path per color, which is far cheaper than thousands of single strokes */
  const dots = new Map();
  const share = (m, c, a) => { const k = c + '|' + a; let p = m.get(k); if (!p) m.set(k, p = new Path2D()); return p; };
  const flush = () => {
    for (const [k, p] of dots) { const [c, a] = k.split('|'); ctx.globalAlpha = +a; ctx.fillStyle = c; ctx.fill(p); }
    dots.clear(); ctx.globalAlpha = 1;
  };
  const paint = (n) => {
    if (!shown(n)) return;
    const [hw, hh] = halfSize(n), x = n.sx, y = n.sy;
    if (x + hw < -20 || x - hw > W + 20 || y + hh < -20 || y - hh > H + 40) return;
    const strong = n === hover || n === glow, c = TIER[n.type].color;
    const a = lit(n) || strong ? 1 : 0.16;
    ctx.globalAlpha = a;
    if (hot.has(n) && a === 1 && !strong) {                         // in the news: a green ring of light
      const g = Math.max(hh * 2.2, 13), gr = ctx.createRadialGradient(x, y, hh * 0.4, x, y, g);
      gr.addColorStop(0, '#4ade80aa'); gr.addColorStop(1, '#4ade8000'); ctx.fillStyle = gr; ctx.fillRect(x - g, y - g, g * 2, g * 2);
    }
    if ((n.type === 'anchor' && a === 1) || strong) {
      const g = Math.min(hh * (strong ? 2.6 : 2.1), hh + (strong ? 46 : 26));
      const gr = ctx.createRadialGradient(x, y, hh * 0.5, x, y, g);
      gr.addColorStop(0, c + (strong ? '88' : '4d')); gr.addColorStop(1, c + '00');
      ctx.fillStyle = gr; ctx.fillRect(x - g, y - g, g * 2, g * 2);
    }
    if (n.type === 'person') {
      if (hw < 5) { const p = share(dots, c, a); p.moveTo(x + hw * 0.85, y); p.arc(x, y, hw * 0.85, 0, 7); }
      else { ctx.save(); ctx.beginPath(); ctx.arc(x, y, hw, 0, 7); ctx.clip(); face(n, x, y, hw, hw * 1.5, c); ctx.restore();
        ctx.beginPath(); ctx.arc(x, y, hw, 0, 7); outline(c, n === hover ? 2.6 : Math.min(2, 0.8 + hw * 0.03)); }
    } else if (isFilm(n)) {
      if (hh < 7) { ctx.fillStyle = c; ctx.fillRect(x - hw - 0.4, y - hh - 0.4, hw * 2 + 0.8, hh * 2 + 0.8); face(n, x, y, hw - 0.3, hh - 0.3, c); }
      else { const r = Math.min(8, hw * 0.24);
        ctx.save(); ctx.beginPath(); ctx.roundRect(x - hw, y - hh, hw * 2, hh * 2, r); ctx.clip(); face(n, x, y, hw, hh, c); ctx.restore();
        ctx.beginPath(); ctx.roundRect(x - hw, y - hh, hw * 2, hh * 2, r); outline(c, strong ? 2.8 : n.type === 'anchor' ? 2.2 : 1.4); }
    } else hub(n, x, y, hw, c);
    ctx.globalAlpha = 1;

    const big = hh > (isFilm(n) ? 26 : 15);
    if (strong || big || (hot.has(n) && a === 1) || (n.type === 'anchor' && a === 1) || (focus && a === 1 && (path || near.size < 32)))
      labels.push([n, x, y + hh + 4, strong ? 0 : path && a === 1 ? 1 : n.type === 'anchor' ? 2 : hot.has(n) ? 2.5 : big ? 3 : 4, a]);
  };
  const face = (n, x, y, hw, hh, c) => {
    const px = hh * 2 * DPR;
    let img = null;
    if (n.poster && px > 46 && !view.anim) {
      img = picture(n, px > 330 ? 'w342' : px > 150 ? 'w185' : 'w92') || (px > 150 && picture(n, 'w92'));
      if (!img && picLoads >= 12) waiting = true;
    } else if (n.poster && px > 46) img = [...['w342', 'w185', 'w92']].map((s) => pics.get(s + n.poster)).find((i) => i?.complete && i.naturalWidth);
    if (img) { ctx.drawImage(img, x - hw, y - hh, hw * 2, hh * 2); return; }
    if (n.slot >= 0 && SPRITE.img) {
      ctx.drawImage(SPRITE.img, (n.slot % SPRITE.cols) * SPRITE.w, Math.floor(n.slot / SPRITE.cols) * SPRITE.h, SPRITE.w, SPRITE.h, x - hw, y - hh, hw * 2, hh * 2);
      return;
    }
    ctx.fillStyle = hh < 7 ? c + '77' : '#111827'; ctx.fillRect(x - hw, y - hh, hw * 2, hh * 2);
    if (hh >= 9) { ctx.fillStyle = c; ctx.font = `${Math.round(hw * 0.8)}px "DM Mono", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(n.title.split(' ').slice(0, 2).map((t) => t[0]).join(''), x, y); }
  };
  const outline = (c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); };
  const hub = (n, x, y, r, c) => {
    ctx.beginPath();
    if (n.type === 'location_hub') { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); }
    else if (n.type === 'topic_hub') { for (let i = 0; i < 6; i++) { const q = Math.PI / 6 + i * Math.PI / 3; ctx.lineTo(x + r * Math.cos(q), y + r * Math.sin(q)); } ctx.closePath(); }
    else if (n.type === 'source_hub') ctx.arc(x, y, r, 0, 7);
    else if (n.type === 'book_hub') ctx.roundRect(x - r * 0.85, y - r * 1.05, r * 1.7, r * 2.1, Math.min(4, r * 0.2));
    else ctx.roundRect(x - r, y - r, r * 2, r * 2, Math.min(5, r * 0.25));
    ctx.fillStyle = '#080c14'; ctx.fill(); ctx.fillStyle = c + '2e'; ctx.fill();
    outline(c, n === hover ? 2.4 : 1.3);
    if (r < 9) return;
    ctx.fillStyle = c; ctx.font = `${Math.round(r * 0.8)}px "DM Mono", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText({ location_hub: '◆', topic_hub: '#', book_hub: '¶', source_hub: '❡', franchise_hub: '▣' }[n.type], x, y + 1);
  };
  const late = [];
  for (const n of nodes) {
    if (n.type === 'anchor' && dots.size) flush();
    if (focus && lit(n)) late.push(n); else paint(n);
  }
  flush();
  for (const n of late) if (n !== hover) paint(n);
  flush();
  if (hover && (!path || path.nodes.has(hover))) paint(hover);
  flush();

  /* labels never sit on top of each other: the most important ones win */
  if (u === 1) {
    labels.sort((a, b) => a[3] - b[3] || b[0].links.length - a[0].links.length);
    const taken = [];
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineJoin = 'round';
    for (const [n, x, y, pri, a] of labels) {
      const fs = pri === 0 ? 13 : 11, t = (hot.has(n) ? '▲ ' : '') + (n.title.length > 34 ? n.title.slice(0, 32) + '…' : n.title);
      const w = t.length * fs * 0.61 / 2 + 3, box = [x - w, y - 1, x + w, y + fs + 2];
      if (pri && taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      taken.push(box);
      ctx.globalAlpha = a; ctx.font = `${pri === 0 ? 500 : 400} ${fs}px "DM Mono", monospace`;
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(8,12,20,0.85)'; ctx.strokeText(t, x, y);
      ctx.fillStyle = hot.has(n) && n !== glow ? '#86efac' : n.type === 'anchor' || n === glow ? '#fcd34d' : n.type === 'person' ? '#fbbf24' : '#e2e8f0'; ctx.fillText(t, x, y);
    }
    ctx.globalAlpha = 1;
  }
  if (waiting) setTimeout(() => view.touch(), 120);
}

/* ---------- moving dots: recommendation flow out of the anchors ---------- */
let dotsOn = false, dotsAt = 0;
const DOT = { trip: 12000, top: 40 };       // ms from end to end on short lines; pixels a second at most on long ones
function drawDots(t) {
  const dt = Math.min(100, t - dotsAt); dotsAt = t;
  dtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  dtx.clearRect(0, 0, W, H);
  dotsOn = false;
  if (calm.matches || view.unfold < 1 || blocked()) return;
  const set = path ? path.links : hover ? hover.links : null;
  const r = set ? 2.2 : cam.k < 0.1 ? 1 : 1.5, count = set ? 3 : 2;
  for (const l of set || links) {
    if (!set && !l.anchor || !linkShown(l)) continue;
    const a = l.t.type === 'anchor' && l.s.type !== 'anchor' ? l.t : l.s, b = a === l.s ? l.t : l.s;
    if ((a.sx < 0 && b.sx < 0) || (a.sx > W && b.sx > W) || (a.sy < 0 && b.sy < 0) || (a.sy > H && b.sy > H)) continue;
    dotsOn = true;
    dtx.fillStyle = REASON[l.r].color;
    l.phase = ((l.phase ?? Math.random()) + dt * Math.min(1 / DOT.trip, DOT.top / 1000 / Math.max(1, Math.hypot(b.sx - a.sx, b.sy - a.sy)))) % 1;
    for (let i = 0; i < count; i++) {
      const f = (l.phase + i / count) % 1, x = a.sx + (b.sx - a.sx) * f, y = a.sy + (b.sy - a.sy) * f;
      dtx.globalAlpha = Math.min(1, Math.min(f, 1 - f) * 8) * (set ? 1 : 0.8);
      dtx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
}

/* ---------- one loop, asleep whenever nothing moves ---------- */
let raf = 0, lastDots = 0;
function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(loop); }
function loop(t) {
  raf = 0;
  let more = false;
  if (view.anim) {
    const { from, to, t0, ms } = view.anim, p = Math.min(1, Math.max(0, (t - t0) / ms)), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
    cam.k = from.k * (to.k / from.k) ** e;
    const g = Math.abs(to.k - from.k) < 1e-6 ? e : (1 / from.k - 1 / cam.k) / (1 / from.k - 1 / to.k); // keeps the target steady while zooming
    cam.x = from.x + (to.x - from.x) * g; cam.y = from.y + (to.y - from.y) * g;
    if (p >= 1) { Object.assign(cam, to); view.anim = null; }
    view.dirty = true; more = true;
  }
  if (view.unfold < 1) {
    view.t0 ??= t;
    const p = Math.min(1, (t - view.t0) / 900);
    view.unfold = p >= 1 ? 1 : 0.35 + 0.65 * (1 - (1 - p) ** 3);
    view.dirty = true; more = true;
  }
  if (keys.size && !blocked()) { pan(); more = true; }
  if (view.dirty) { view.dirty = false; draw(); lastDots = 0; }
  if (t - lastDots > 32) { drawDots(t); lastDots = t; }
  if (more || dotsOn || view.dirty) wake();
}
document.addEventListener('visibilitychange', wake);

function resize() {
  const first = !W, cx = cam.x, cy = cam.y;
  W = innerWidth; H = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
  for (const c of [canvas, dotsCanvas]) { c.width = W * DPR; c.height = H * DPR; }
  if (!first) { cam.x = cx; cam.y = cy; }
  view.touch();
}
addEventListener('resize', resize);

/* ---------- finding what is under the pointer ---------- */
let grid = new Map();
const CELL = 400;
function buildGrid() {
  grid = new Map();
  for (const n of nodes) { const k = Math.floor(n.x / CELL) + ',' + Math.floor(n.y / CELL); (grid.get(k) || grid.set(k, []).get(k)).push(n); }
}
function hit(sx, sy, slack = touch ? 9 : 2) {
  const [wx, wy] = toWorld(sx, sy), reach = Math.max(80, (16 + slack) / cam.k);
  let best = null, bd = Infinity;
  for (let gx = Math.floor((wx - reach) / CELL); gx <= Math.floor((wx + reach) / CELL); gx++)
    for (let gy = Math.floor((wy - reach) / CELL); gy <= Math.floor((wy + reach) / CELL); gy++)
      for (const n of grid.get(gx + ',' + gy) || []) {
        if (!shown(n)) continue;
        const [hw, hh] = halfSize(n), [x, y] = toScreen(n.x, n.y), dx = Math.max(0, Math.abs(sx - x) - hw), dy = Math.max(0, Math.abs(sy - y) - hh);
        const d = Math.hypot(dx, dy);
        if (d > slack) continue;
        const score = d * 100 + Math.hypot(sx - x, sy - y) - (n.type === 'anchor' ? 6 : 0);
        if (score < bd) { bd = score; best = n; }
      }
  return best;
}
function setHover(n) {
  if (n === hover) return;
  hover = n; near = new Set();
  if (n) for (const l of n.links) if (linkShown(l)) near.add(l.s === n ? l.t : l.s);
  if (jump && jump.node !== n) endJump();
  canvas.style.cursor = n ? 'pointer' : 'grab';
  hoverCard(n);
  view.touch();
}
function hoverCard(n) {
  const hc = $('hoverCard');
  $('zHint').style.display = n && !jump && !touch ? 'block' : 'none';
  if (!n) { hc.style.display = 'none'; return; }
  hc.classList.toggle('atTop', touch && n.sy > H / 2);      // on a phone, keep clear of the finger
  const films = `${n.links.length} film${n.links.length === 1 ? '' : 's'}`;
  $('hcTitle').textContent = n.title;
  $('hcYear').textContent = isFilm(n) ? n.year || 'TBA' : '';
  let s;
  if (isFilm(n)) { const c = vodCost(n); s = `${TIER[n.type].label} · ${n.links.length} link${n.links.length === 1 ? '' : 's'} · ★${n.star ? n.star.toFixed(1) : '—'} · ${c.mode === 'theatrical' ? 'theatrical window, not for sale' : c.mode === 'public' ? 'public domain in the U.S.' : 'est. ' + c.text}`; }
  else s = `${TIER[n.type].label}${n.author ? ' · ' + n.author : ''} · ${films}${n.type === 'person' ? ' · ' + roleOf(n) : ''}`;
  $('hcSub').textContent = s; $('hcSub').style.color = TIER[n.type].color;
  hc.style.display = 'block';
}

/* ---------- pointer: drag the map, wheel or pinch to zoom, click to open ---------- */
const fingers = new Map();
let moved = 0, pinch = null, start = null, held = false, holdTimer = 0;
function zoomAt(sx, sy, k) {
  k = Math.min(MAX_K, Math.max(MIN_K, k));
  const [wx, wy] = toWorld(sx, sy);
  view.anim = null; cam.k = k; cam.x = wx - (sx - W / 2) / k; cam.y = wy - (sy - H / 2) / k;
  view.touch();
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  clearTimeout(holdTimer); held = false;
  if (fingers.size === 1) {
    moved = 0; start = [e.clientX, e.clientY];
    if (e.pointerType !== 'mouse') holdTimer = setTimeout(hold, 380);
  } else moved = 99;
  view.anim = null; pinch = null;
  document.activeElement?.blur?.();
});
canvas.addEventListener('pointermove', (e) => {
  const was = fingers.get(e.pointerId);
  if (!was) { if (e.pointerType === 'mouse') setHover(hit(e.clientX, e.clientY)); return; }
  const now = [e.clientX, e.clientY];
  fingers.set(e.pointerId, now);
  if (fingers.size === 1) {
    if (held) { const n = hit(now[0], now[1]); if (n) setHover(n); return; }       // keep holding and slide to scan
    const dx = now[0] - was[0], dy = now[1] - was[1];
    moved = Math.max(moved, Math.hypot(now[0] - start[0], now[1] - start[1]));
    if (moved < (e.pointerType === 'mouse' ? 4 : 9)) return;                         // a resting finger always trembles a little
    clearTimeout(holdTimer);
    canvas.style.cursor = 'grabbing';
    cam.x -= dx / cam.k; cam.y -= dy / cam.k; view.touch();
  } else if (fingers.size === 2) {
    const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (pinch) { cam.x -= (m[0] - pinch.m[0]) / cam.k; cam.y -= (m[1] - pinch.m[1]) / cam.k; zoomAt(m[0], m[1], cam.k * d / pinch.d); }
    pinch = { d, m };
  }
});
/* touch: press and hold does what hovering does with a mouse. The connections stay lit after the finger lifts, until a tap on empty space */
function hold() {
  const n = fingers.size === 1 && hit(start[0], start[1], 16);
  if (!n) return;
  held = true;
  setHover(n);
  navigator.vibrate?.(12);
  $('zHint').style.display = 'none'; store.set('mbf_hold_known', '1');
}
canvas.addEventListener('contextmenu', (e) => { if (fingers.size || e.pointerType === 'touch') e.preventDefault(); });
function release(e) {
  if (!fingers.delete(e.pointerId)) return;
  pinch = null; clearTimeout(holdTimer);
  if (held) { if (!fingers.size) held = false; return; }
  canvas.style.cursor = hover ? 'pointer' : 'grab';
  if (e.type === 'pointerup' && !fingers.size && moved < (e.pointerType === 'mouse' ? 4 : 9)) click(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerleave', (e) => { if (!fingers.size && e.pointerType === 'mouse') setHover(null); });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoomAt(e.clientX, e.clientY, cam.k * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.0016)));
}, { passive: false });
canvas.addEventListener('dblclick', (e) => { if (!hit(e.clientX, e.clientY)) { const [x, y] = toWorld(e.clientX, e.clientY); view.fly(x, y, cam.k * 2.2, 350); } });
function click(x, y) {
  const n = hit(x, y);
  if (n) openCard(n); else setHover(null);
}
$('zoomIn').onclick = () => view.fly(cam.x, cam.y, cam.k * 1.8, 250);
$('zoomOut').onclick = () => view.fly(cam.x, cam.y, cam.k / 1.8, 250);
$('zoomFit').onclick = () => view.fit(nodes, 30);

/* ---------- keyboard ---------- */
const keys = new Set();
const MOVES = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0], arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0] };
const LATIN = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyF: 'f', KeyZ: 'z', KeyX: 'x', KeyC: 'c' }; // works on a Hebrew layout too
const blocked = () => !!document.querySelector('.overlay.open');
function pan() { for (const k of keys) { cam.x += MOVES[k][0] * 13 / cam.k; cam.y += MOVES[k][1] * 13 / cam.k; } view.dirty = true; }
let jump = null;
function endJump() { jump = null; $('cHint').style.display = 'none'; }
function showJump() {
  const { all, page } = jump, pages = Math.ceil(all.length / 9);
  $('cHint').innerHTML = `<b>Jump to a link</b> — press a number${pages > 1 ? ` &nbsp;·&nbsp; set ${page + 1}/${pages} <span class="ck">+</span>/<span class="ck">−</span>` : ''}:<br>` +
    all.slice(page * 9, page * 9 + 9).map((x, i) => `<span class="ci">${i + 1}</span> ${esc(x.n.title)} <em>(${esc(REASON[x.r].label)})</em>`).join('<br>');
  $('cHint').style.display = 'block'; $('zHint').style.display = 'none';
}
const neighbours = (n) => n.links.filter(linkShown).map((l) => ({ n: l.s === n ? l.t : l.s, r: l.r }))
  .sort((a, b) => RANK[a.r] - RANK[b.r] || b.n.links.length - a.n.links.length);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeOverlays(); clearPath(); return; }
  if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName) && e.target.tagName !== 'BUTTON' || e.metaKey || e.ctrlKey || e.altKey || blocked()) return;
  const k = LATIN[e.code] || e.key.toLowerCase();
  if (MOVES[k]) { keys.add(k); view.anim = null; wake(); }
  else if (k === 'f') view.fit(nodes, 30);
  else if (k === 'z') view.fly(hover ? hover.x : cam.x, hover ? hover.y : cam.y, cam.k * 1.7, 350);
  else if (k === 'x') view.fly(cam.x, cam.y, cam.k / 1.7, 350);
  else if (k === 'c' && hover) { jump = { node: hover, all: neighbours(hover), page: 0 }; jump.all.length ? showJump() : endJump(); }
  else if (jump && (k === '+' || k === '=')) { jump.page = Math.min(Math.ceil(jump.all.length / 9) - 1, jump.page + 1); showJump(); }
  else if (jump && (k === '-' || k === '_')) { jump.page = Math.max(0, jump.page - 1); showJump(); }
  else if (jump && /^[1-9]$/.test(k)) { const x = jump.all[jump.page * 9 + +k - 1]; if (x) { endJump(); flyTo(x.n); } }
  else return;
  e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(LATIN[e.code] || e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

/* ---------- search + shortest path ---------- */
const flat = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase();
function find(q, n = 9) {
  q = flat(q.trim());
  if (!q) return [];
  const out = [];
  for (const x of nodes) {
    const t = x.flat ??= flat(x.title), i = t.indexOf(q);
    if (i < 0) continue;
    out.push([t === q ? 0 : i === 0 || (i === 4 && t.startsWith('the ')) ? 1 : /[^a-z0-9]/.test(t[i - 1]) ? 2 : 3, x]);
  }
  return out.sort((a, b) => a[0] - b[0] || (b[1].type === 'anchor') - (a[1].type === 'anchor') || b[1].links.length - a[1].links.length).slice(0, n).map((o) => o[1]);
}
function flyTo(n) {
  glow = n;
  view.fly(n.x, n.y, 2.6);
  clearTimeout(flyTo.h); flyTo.h = setTimeout(() => { glow = null; view.touch(); }, 4000);
}
let pathMode = false;
const vsBox = $('vsResults');
let vsList = [], vsAt = 0, vsPick = null;
function suggest(input, pick) {
  vsList = find(input.value); vsAt = 0; vsPick = pick;
  vsBox.style.top = input.offsetTop + input.offsetHeight + 'px';
  if (!input.value.trim()) { vsBox.classList.remove('open'); return; }
  vsBox.innerHTML = vsList.length ? vsList.map((n, i) => `<div class="vsItem${i ? '' : ' at'}" data-i="${i}"><span>${esc(n.title)}</span><span class="yr">${esc(kindOf(n))}</span></div>`).join('')
    : '<div class="vsItem none"><span>No match in the network</span></div>';
  vsBox.classList.add('open');
}
vsBox.addEventListener('pointerdown', (e) => { const el = e.target.closest('[data-i]'); if (el) { e.preventDefault(); choose(+el.dataset.i); } });
function choose(i) { const n = vsList[i]; vsBox.classList.remove('open'); if (n) vsPick(n); }
for (const id of ['vsInput', 'vsPathB']) {
  const el = $(id);
  const pick = (n) => { el.value = n.title; el.node = n; if (id === 'vsInput' && !pathMode) { el.blur(); flyTo(n); } else if (id === 'vsInput') $('vsPathB').focus(); else { el.blur(); tracePath(); } };
  el.addEventListener('input', () => { el.node = null; suggest(el, pick); });
  el.addEventListener('blur', () => setTimeout(() => vsBox.classList.remove('open'), 120));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { if (vsBox.classList.contains('open')) choose(vsAt); else if (pathMode) tracePath(); }
    else if (e.key === 'Escape') { vsBox.classList.remove('open'); el.blur(); }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && vsList.length) {
      e.preventDefault(); vsAt = (vsAt + (e.key === 'ArrowDown' ? 1 : -1) + vsList.length) % vsList.length;
      vsBox.querySelectorAll('.vsItem').forEach((x, i) => x.classList.toggle('at', i === vsAt));
    }
  });
}
function shortestPath(a, b) {        // never routes through topic or location hubs
  const skip = (n) => n.type === 'topic_hub' || n.type === 'location_hub', prev = new Map([[a, null]]), q = [a];
  for (let i = 0; i < q.length && !prev.has(b); i++) for (const l of q[i].links) {
    const o = l.s === q[i] ? l.t : l.s;
    if (!prev.has(o) && !skip(o)) { prev.set(o, l); q.push(o); }
  }
  if (!prev.has(b)) return null;
  const seq = [b], ls = [];
  for (let n = b; n !== a;) { const l = prev.get(n); ls.unshift(l); n = l.s === n ? l.t : l.s; seq.unshift(n); }
  return { seq, nodes: new Set(seq), links: new Set(ls) };
}
function tracePath() {
  const get = (el) => el.node || find(el.value, 1)[0], a = get($('vsInput')), b = get($('vsPathB')), msg = $('vsPathMsg'), hop = (n) => `<span class="hop">${esc(n.title)}</span>`;
  if (!a || !b) { msg.textContent = 'Type two entities that exist in the graph.'; return; }
  if (a === b) { msg.textContent = 'Pick two different entities.'; return; }
  const bad = [a, b].find((n) => n.type === 'topic_hub' || n.type === 'location_hub');
  if (bad) { msg.innerHTML = `${hop(bad)} is a ${bad.type === 'topic_hub' ? 'topic' : 'location'} hub, so it can't be a path endpoint. Pick a film, person, or franchise.`; return; }
  const res = shortestPath(a, b);
  if (!res) { msg.innerHTML = `${hop(a)} and ${hop(b)} aren't connected.`; return; }
  path = res; setHover(null);
  msg.innerHTML = `${res.links.size} hop${res.links.size === 1 ? '' : 's'}: ${res.seq.map(hop).join(' → ')}`;
  view.fit(res.seq, Math.min(W, H) * 0.24, 900);
}
function clearPath() { path = null; $('vsPathMsg').textContent = ''; view.touch(); }
$('vsModeBtn').onclick = () => {
  pathMode = !pathMode;
  $('vsPathBox').classList.toggle('open', pathMode); $('vsModeBtn').classList.toggle('on', pathMode); $('vsModeTip').classList.remove('show');
  $('vsInput').placeholder = pathMode ? 'First entity…' : 'Find a film or person…';
  if (!pathMode) clearPath();
  $('vsInput').focus();
};
if (!touch) { $('vsModeBtn').onmouseenter = () => $('vsModeTip').classList.add('show'); $('vsModeBtn').onmouseleave = () => $('vsModeTip').classList.remove('show'); }
$('vsPathGo').onclick = tracePath;
$('vsPathClear').onclick = () => { clearPath(); $('vsPathB').value = ''; $('vsPathB').node = null; };

/* ---------- the ledger ---------- */
let details = null, detailsWait = null;
const loadDetails = () => (detailsWait ??= fetch(FILES.details).then((r) => { if (!r.ok) throw 0; return r.json(); }).then((d) => (details = d)).catch(() => { detailsWait = null; return {}; }));
let cardNode = null;
const RIDES = 6;

/** For an anchor: affordable titles that ride its hype, one shared person, franchise or theme away. */
function ridesFor(a) {
  const W8 = { director: 5, franchise: 5, screenwriter: 3.5, cast: 3, producer: 1.6, composer: 1.6, cinematographer: 1.6, topic: 2.5, algo: 4, location: 1, book: 0, topical: 3, source: 3.5 }, seen = new Map();
  const add = (f, s, via) => { if (f === a || !isFilm(f) || f.type === 'anchor') return; const c = seen.get(f); if (c) { c.score += s; if (s > c.best) { c.best = s; c.via = via; } } else seen.set(f, { f, score: s, best: s, via }); };
  for (const { n: m, r } of neighbours(a)) {
    if (isFilm(m)) { add(m, 8, REASON[r].label.toLowerCase()); continue; }
    for (const { n: f, r: r2 } of neighbours(m)) add(f, Math.min(W8[r], W8[r2]) + 0.4 * Math.max(W8[r], W8[r2]), m.title + (m.type === 'franchise_hub' ? ' franchise' : m.type === 'topic_hub' ? ' theme' : m.type === 'location_hub' ? ' setting' : ''));
  }
  return [...seen.values()].map((x) => ({ ...x, cost: vodCost(x.f) }))
    .map((x) => ({ ...x, rank: x.score * (rising.get(x.f)?.x || 1) * (prizes[x.f.id]?.[0] || 1) * (0.35 + x.f.vote / 10) / Math.sqrt(x.cost.value / 5000) })).sort((x, y) => y.rank - x.rank)
    .filter(function (x) { this[x.via] = (this[x.via] || 0) + 1; return this[x.via] <= 2; }, {}).slice(0, RIDES);   // a mix, not one person's whole filmography
}
async function openCard(n) {
  cardNode = n; setHover(null);
  const film = isFilm(n), t = TIER[n.type], p = $('modalPoster');
  p.classList.toggle('has', !!n.poster);
  p.removeAttribute('src');
  if (n.poster) { p.src = `https://image.tmdb.org/t/p/w342/${n.poster}.jpg`; p.alt = n.title; }
  $('modalTier').textContent = t.label; $('modalTier').style.color = t.color;
  const sub = film ? [n.year || 'TBA'] : [n.type === 'person' ? roleOf(n) : n.author, `${n.links.length} film${n.links.length === 1 ? '' : 's'} in this graph`];
  const title = (extra = []) => { $('modalTitle').innerHTML = `${esc(n.title)} <span>${sub.concat(extra).filter(Boolean).map(esc).join(' · ')}</span>`; };
  title();
  $('modalFacts').style.display = $('costBox').style.display = film ? '' : 'none';
  $('mImdb').style.display = 'none';
  $('modalOverview').textContent = details || n.extra ? '' : '…';

  const nb = neighbours(n), groups = new Map();
  for (const x of nb) (groups.get(x.r) || groups.set(x.r, []).get(x.r)).push(x.n);
  const chip = (x) => `<button class="chip" data-go="${esc(x.id)}" style="--c:${TIER[x.type].color}">${esc(x.title)}${isFilm(x) && x.year ? ` <i>${x.year}</i>` : ''}</button>`;
  $('mLinks').innerHTML = [...groups].map(([r, list]) => `<div class="lg"><b style="color:${REASON[r].color}">${esc(REASON[r].label)}</b>${list.slice(0, 40).map(chip).join('')}</div>`).join('');

  const rides = n.type === 'anchor' ? ridesFor(n) : [];
  $('mRides').style.display = rides.length ? '' : 'none';
  $('mRidesList').innerHTML = rides.map((x) => `<button class="ride" data-go="${esc(x.f.id)}"><span>${esc(x.f.title)} <i>${x.f.year || ''}</i></span><em>via ${esc(x.via)}</em><b>${esc(x.cost.text)}</b></button>`).join('');

  if (film) {
    const c = vodCost(n);
    $('mScores').textContent = `${n.vote.toFixed(1)} / ${n.pop.toFixed(0)}`;
    $('mGraph').textContent = `${n.links.length} link${n.links.length === 1 ? '' : 's'} · ${n.anchorLinks} anchor link${n.anchorLinks === 1 ? '' : 's'}`;
    $('mStar').textContent = n.star ? n.star.toFixed(1) + (c.star ? ` → ×${c.star}` : '') : '—';
    $('mBudget').textContent = n.budget ? money(n.budget) : 'Not reported';
    $('mInflated').textContent = n.budget && n.year ? money(n.budget * 1.03 ** Math.max(0, TARGET_YEAR - n.year)) : '—';
    $('mCast').textContent = '—';
    $('mAwards').textContent = prizes[n.id]?.[1] || ''; $('mAwardsRow').style.display = prizes[n.id] ? '' : 'none';
    $('mCost').textContent = c.text; $('mFormula').textContent = c.note + (PARTLY.has(n.id) ? '. The film itself lost its U.S. copyright, but its story and music are still protected.' : '');
    const scope = document.querySelector('#costBox .scope'), free = c.mode === 'public';
    scope.style.display = c.mode === 'catalogue' || free ? '' : 'none';
    scope.textContent = free ? 'In the United States. Other countries have their own rules, so check before showing it elsewhere' : 'Assumes a non-exclusive license for 1 year in one small market, such as Israel';
    $('costBox').classList.toggle('free', free); document.querySelector('#costBox .label').textContent = free ? 'License' : 'Est. VOD acquisition cost';
  }
  const u = rising.get(n), c2 = film && u ? vodCost(n) : null;
  $('mUp').style.display = u ? '' : 'none';
  if (u) $('mUp').innerHTML = `<b>▲ ${c2?.usual ? `+${Math.round((c2.x - 1) * 100)}% on relevance, usually ${esc(c2.usual)}` : film ? 'In the news' : `Films up to +${Math.round((u.x - 1) * 80)}% while this lasts`}</b><span>${esc(whyUp(n))}</span>`;
  $('modalOverlay').classList.add('open'); $('modalBody').scrollTop = 0;

  const d = n.extra || (details || await loadDetails())[n.id];
  if (cardNode !== n) return;
  $('modalOverview').textContent = d?.[0] || (n.type === 'person' ? 'No biography on file.' : 'No overview on file.');
  if (film && d) { $('mCast').textContent = d[1]?.length ? d[1].join(', ') : '—'; title([d[3] && 'dir. ' + d[3], d[2]?.join('/')]); }
  if (n.type === 'person' && d?.[1]) { $('mImdb').href = `https://www.imdb.com/name/${encodeURIComponent(d[1])}/`; $('mImdb').style.display = 'inline-block'; }
}
$('modalBody').addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]'); if (!b) return;
  const n = nodes.find((x) => String(x.id) === b.dataset.go); if (!n) return;
  Object.assign(cam, { x: n.x, y: n.y, k: Math.max(cam.k, 1.2) }); view.touch(); openCard(n);
});
$('mShow').onclick = () => { const n = cardNode; closeOverlays(); if (n) { const around = [n, ...neighbours(n).map((x) => x.n)]; glow = n; view.fit(around, Math.min(W, H) * 0.14); setTimeout(() => { if (glow === n) { glow = null; view.touch(); } }, 5000); } };
function closeOverlays() { document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open')); cardNode = null; wake(); }
document.querySelectorAll('.overlay').forEach((o) => o.addEventListener('click', (e) => { if (e.target === o || e.target.closest('[data-close]')) closeOverlays(); }));
$('aboutBtn').onclick = () => $('aboutOverlay').classList.add('open');
$('kbdBtn').onclick = () => $('kbdOverlay').classList.add('open');

/* ---------- rising now ---------- */
$('risingBtn').onclick = () => {
  const row = (n) => { const u = rising.get(n), c = isFilm(n) ? vodCost(n) : null;
    return `<button class="ride" data-id="${esc(n.id)}"><span>${esc(n.title)} <i>${esc(isFilm(n) ? n.year || '' : roleOf(n))}</i></span><em>${esc(whyUp(n))}</em><b>${c?.value ? esc(c.text) : ''} ▲${Math.round((u.x - 1) * 100)}%</b></button>`; };
  const films = [...rising].filter(([n, u]) => isFilm(n) && vodCost(n).value && !isPublic(n) && n.type !== 'anchor').sort((a, b) => b[1].x - a[1].x || b[0].vote - a[0].vote), seen = {};
  const mixed = films.filter(([, u]) => { const k = u.via?.id || Math.random(); return (seen[k] = (seen[k] || 0) + 1) <= 3; }).slice(0, 10).map(([n]) => n);
  const who = [...hot].filter((n) => n.type === 'person').slice(0, 8);
  $('risingList').innerHTML = (who.length ? '<div class="cardHead">People</div>' + who.map(row).join('') : '') + (mixed.length ? '<div class="cardHead">Films whose estimate is up</div>' + mixed.map(row).join('') : '');
  $('risingWhen').textContent = `Updated ${longDate(risingDate)}`;
  $('risingOverlay').classList.add('open'); $('risingBox').scrollTop = 0;
};
$('pdBtn').onclick = () => {
  const list = nodes.filter(isPublic).sort((a, b) => b.vote - a.vote);
  const row = (n) => `<button class="ride" data-id="${esc(n.id)}"><span>${esc(n.title)} <i>${n.year}</i></span><em>${aged(n) ? (TARGET_YEAR - n.year === 96 ? `New: free in the U.S. since January 1, ${TARGET_YEAR}` : 'Copyright ended') : 'Copyright not renewed'}</em><b>★ ${n.vote.toFixed(1)}</b></button>`;
  const fresh = list.filter((n) => TARGET_YEAR - n.year === 96), rest = list.filter((n) => !fresh.includes(n));
  $('pdList').innerHTML = (fresh.length ? `<div class="cardHead">New in ${TARGET_YEAR}</div>` + fresh.map(row).join('') : '') + `<div class="cardHead">${fresh.length ? 'Earlier' : 'Films'}</div>` + rest.map(row).join('');
  $('pdOverlay').classList.add('open'); $('pdOverlay').firstElementChild.scrollTop = 0;
};
for (const id of ['risingList', 'pdList']) $(id).addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]'), n = b && nodes.find((x) => String(x.id) === b.dataset.id); if (!n) return;
  closeOverlays(); Object.assign(cam, { x: n.x, y: n.y, k: Math.max(cam.k, 1.2) }); view.touch(); openCard(n);
});

/* ---------- legend ---------- */
$('legendList').innerHTML = Object.entries(TIER).map(([k, t]) => `<li data-tier="${k}"><span class="swatch" style="border-color:${t.color};background:${t.color}22"></span>${esc(t.label)}<span class="n" data-tn="${k}"></span></li>`).join('');
$('legendEdges').innerHTML = Object.entries(REASON).map(([k, r]) => `<li data-reason="${k}"><span class="dash" style="background:${r.color}"></span>${esc(r.label)}<span class="n" data-rn="${k}"></span></li>`).join('');
function updateCounts() {
  const c = {};
  for (const n of nodes) c[n.type] = (c[n.type] || 0) + 1;
  for (const l of links) c['r' + l.r] = (c['r' + l.r] || 0) + 1;
  document.querySelectorAll('[data-tn]').forEach((e) => { e.textContent = c[e.dataset.tn] || 0; });
  document.querySelectorAll('[data-rn]').forEach((e) => { const k = c['r' + e.dataset.rn] || 0; e.textContent = k; e.parentElement.style.display = k ? '' : 'none'; });
}
$('legend').addEventListener('click', (e) => {
  const li = e.target.closest('li'), set = li?.dataset.tier ? hiddenTiers : hiddenReasons, k = li?.dataset.tier || li?.dataset.reason;
  if (e.target.id === 'edgeReset') { hiddenTiers.clear(); hiddenReasons.clear(); document.querySelectorAll('#legend li.off').forEach((x) => x.classList.remove('off')); }
  else if (k) li.classList.toggle('off', set.has(k) ? !set.delete(k) : !!set.add(k));
  $('edgeReset').style.display = hiddenTiers.size || hiddenReasons.size ? 'block' : 'none';
  setHover(null); view.touch();
});
function legendOpen(on, save) { document.body.classList.toggle('legend-collapsed', !on); if (save) store.set('mbf_legend_collapsed', on ? '0' : '1'); }
{ const pref = store.get('mbf_legend_collapsed'); legendOpen(innerWidth > 768 && (pref ? pref === '0' : innerHeight >= 760)); }
/* the key never covers the search boxes, whatever the screen height */
function fitLegend() {
  if (innerWidth <= 768) { $('legend').style.maxHeight = ''; return; }
  const free = innerHeight - $('viewerSearch').getBoundingClientRect().bottom - 40;
  if (free < 150) legendOpen(false); else $('legend').style.maxHeight = free + 'px';
}
new ResizeObserver(fitLegend).observe($('viewerSearch')); addEventListener('resize', fitLegend);
$('legendMin').onclick = () => legendOpen(false, true);
$('legendToggle').onclick = () => { legendOpen(true, true); fitLegend(); };

/* ---------- start ---------- */
(async function start() {
  resize();
  const relevance = fetch(`${FILES.relevance}?${new Date().toISOString().slice(0, 10)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const sprite = new Image(); sprite.src = FILES.atlas;
  sprite.decode().then(() => createImageBitmap(sprite)).then((b) => { SPRITE.img = b; view.touch(); }).catch(() => {});
  try {
    const r = await GRAPH;
    if (!r.ok) throw new Error('data ' + r.status);
    unpack(await r.json());
  } catch (e) { $('statusText').textContent = 'The network could not be loaded. Please refresh the page.'; $('status').classList.add('bad'); console.error(e); return; }
  view.fit(nodes, Math.min(W, H) * 0.035, 0);
  if (W < 768) cam.k *= 1.5;              // a phone opens closer in; the frame button shows the whole galaxy
  $('status').remove();
  document.body.classList.add('ready');
  relevance.then((d) => { if (d?.up) applyRelevance(d); });
  fetch(FILES.awards).then((r) => (r.ok ? r.json() : {})).then((d) => { prizes = d; }).catch(() => {});
  if (!calm.matches) { view.unfold = 0.35; view.t0 = undefined; }
  view.touch();
  if (touch && !store.get('mbf_hold_known')) {                    // shown until the visitor has tried it once
    const z = $('zHint'); z.textContent = 'Hold to see connections';
    setTimeout(() => { if (!hover) z.style.display = 'block'; }, 1200); setTimeout(() => { z.style.display = 'none'; }, 8000);
  }
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200));
  idle(() => loadDetails(), { timeout: 4000 });
  setTimeout(() => { const a = document.createElement('script'); a.async = true; a.crossOrigin = 'anonymous';
    a.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3963618786590448'; document.head.append(a); }, 2500);
})();
