// Editor tools. Loaded only after the server has accepted a sign-in; every save is checked
// again by /api/edits, so holding this file gives a visitor no power over the site.
export async function start(app) {
  const { $, esc, api, editorMsg, view, find, pairKey, neighbours, isFilm, REASON } = app;
  const first = await api('/api/edits?fresh=1');
  const sameBase = first.edits.base === app.version || !first.edits.base;
  app.rev = first.rev;
  app.edits = sameBase ? { ...app.blank(), ...first.edits, base: app.version } : app.blank();

  /* ---- saving: automatic, a moment after the last change ---- */
  let timer = 0, saving = false, again = false;
  const status = (t, bad) => { $('syncStatus').textContent = t; $('syncStatus').className = 'hint' + (bad ? ' bad' : ''); };
  const count = () => app.edits.added.length + app.edits.links.length + app.edits.removed.length + app.edits.removedLinks.length;
  const idleText = () => status(count() ? `☁ Saved. ${count()} change${count() === 1 ? '' : 's'} on top of the built-in data, live for every visitor.` : '☁ Connected. Changes save by themselves and go live for every visitor.');
  function changed() { app.relink(); status('Saving…'); clearTimeout(timer); timer = setTimeout(save, 900); }
  async function save() {
    clearTimeout(timer); timer = 0;
    if (saving) { again = true; return; }
    saving = true;
    try { app.rev = (await api('/api/edits', 'PUT', { rev: app.rev, edits: app.edits })).rev; idleText(); }
    catch (e) { status('Not saved: ' + e.message, true); editorMsg(e.message, true); }
    saving = false;
    if (again) { again = false; save(); }
  }
  addEventListener('beforeunload', (e) => { if (timer || saving) e.preventDefault(); });
  idleText();

  /* ---- where a new node goes: the nearest free spot ---- */
  function freeSpot(x, y, val = 12) {
    for (let i = 0; i < 400; i++) {
      const a = i * 2.39996, r = 60 + 26 * Math.sqrt(i), px = Math.round(x + r * Math.cos(a)), py = Math.round(y + r * Math.sin(a));
      if (!app.nodes.some((n) => Math.hypot(n.x - px, n.y - py) < (n.val + val) * 3)) return [px, py];
    }
    return [Math.round(x), Math.round(y)];
  }
  const settle = (n, target) => {           // a newly added film moves next to the first thing it is linked to
    const rec = app.edits.added.find((a) => a.id === n.id);
    if (!rec || n.links.length) return;
    [rec.x, rec.y] = [n.x, n.y] = freeSpot(target.x, target.y, n.val);
  };

  function link(a, b, r) {
    const k = pairKey(a.id, b.id), old = app.linkKeys.get(k);
    app.edits.removedLinks = app.edits.removedLinks.filter(([x, y]) => pairKey(x, y) !== k);
    app.edits.links = app.edits.links.filter(([x, y]) => pairKey(x, y) !== k);
    app.edits.links.push([a.id, b.id, r]);
    if (old) old.r = r; else { settle(a, b); settle(b, a); app.links = app.links.concat({ s: a, t: b, r }); }
    app.relink();
    return !old;
  }
  function unlink(l) {
    const k = pairKey(l.s.id, l.t.id);
    app.edits.links = app.edits.links.filter(([x, y]) => pairKey(x, y) !== k);
    app.edits.removedLinks.push([l.s.id, l.t.id]);
    app.links = app.links.filter((x) => x !== l);
  }
  const reason = () => $('edLinkReason').value;

  /* ---- link / unlink modes ---- */
  function mode(m) {
    app.editMode = app.editMode === m ? null : m; app.linkFirst = null;
    $('edLinkMode').textContent = `Link mode: ${app.editMode === 'link' ? 'ON' : 'off'}`; $('edLinkMode').classList.toggle('on', app.editMode === 'link');
    $('edUnlinkMode').textContent = `Unlink mode: ${app.editMode === 'unlink' ? 'ON' : 'off'}`; $('edUnlinkMode').classList.toggle('on', app.editMode === 'unlink');
    editorMsg({ link: 'Click two nodes to connect them, or a line to change its reason.', unlink: 'Click a line to cut it.' }[app.editMode] || '');
  }
  $('edLinkMode').onclick = () => mode('link');
  $('edUnlinkMode').onclick = () => mode('unlink');
  app.Editor = { click(n, l) {
    if (app.editMode === 'unlink') {
      if (l) { unlink(l); changed(); editorMsg(`Unlinked ${l.s.title} and ${l.t.title}.`); }
      return !!l;
    }
    if (l) { link(l.s, l.t, reason()); changed(); editorMsg(`${l.s.title} and ${l.t.title}: now "${REASON[reason()].label}".`); return true; }
    if (!n) return false;
    if (!app.linkFirst) { app.linkFirst = n; editorMsg(`Link: ${n.title} → click a second node.`); return true; }
    if (app.linkFirst === n) { app.linkFirst = null; editorMsg('Link cancelled.'); return true; }
    const a = app.linkFirst, made = link(a, n, reason());
    app.linkFirst = null; changed();
    editorMsg(`${made ? 'Linked' : 'Changed'} ${a.title} and ${n.title}: ${REASON[reason()].label}.`);
    return true;
  } };

  /* ---- add a film ---- */
  const tmdb = (path, q = {}) => api('/api/tmdb?' + new URLSearchParams({ path, ...q }));
  const file = (p) => (p || '').replace(/^\//, '').replace(/\.\w+$/, '');
  let picked = null;
  $('edSearch').onclick = async () => {
    const query = $('edQuery').value.trim(), y = $('edYear').value.trim(), box = $('searchResults');
    if (!query) { editorMsg('Type a title first.', true); return; }
    editorMsg('Searching…'); picked = null;
    try {
      const res = (await tmdb('/search/movie', { query, ...(y && { primary_release_year: y }) })).results.slice(0, 6);
      box.innerHTML = res.map((r, i) => `<div class="sr" data-i="${i}">${r.poster_path ? `<img src="https://image.tmdb.org/t/p/w92/${esc(file(r.poster_path))}.jpg" alt="">` : '<img alt="">'}<div><div class="ti">${esc(r.title)}</div><div class="yr">${esc((r.release_date || 'TBA').slice(0, 4))}${app.byId.has(r.id) ? ' · already in the graph' : ''}</div></div></div>`).join('');
      editorMsg(res.length ? 'Pick the right one. Check the year.' : 'No results on TMDB.', !res.length);
      box.onclick = (e) => { const el = e.target.closest('.sr'); if (!el) return; box.querySelectorAll('.sr').forEach((x) => x.classList.toggle('sel', x === el)); picked = res[+el.dataset.i]; editorMsg(`Selected: ${picked.title}. Choose a tier and add.`); };
    } catch (e) { editorMsg(e.message, true); }
  };
  for (const id of ['edQuery', 'edYear']) $(id).onkeydown = (e) => { if (e.key === 'Enter') $('edSearch').click(); };

  const JOB = { Director: 'director', Screenplay: 'screenwriter', Writer: 'screenwriter', Producer: 'producer', 'Director of Photography': 'cinematographer', 'Original Music Composer': 'composer' };
  $('edAdd').onclick = async () => {
    if (!picked) { editorMsg('Search and select a film first.', true); return; }
    if (app.byId.has(picked.id)) { app.flyTo(app.byId.get(picked.id)); editorMsg('That film is already in the graph.', true); return; }
    editorMsg('Fetching details…');
    try {
      const m = await tmdb('/movie/' + picked.id, { append_to_response: 'credits' }), top = m.credits.cast.slice(0, 3);
      const [x, y] = freeSpot(app.cam.x, app.cam.y);
      const rec = { id: m.id, type: $('edTier').value, title: m.title, year: +(m.release_date || '').slice(0, 4) || 0, date: m.release_date || '', poster: file(m.poster_path), x, y,
        pop: m.popularity || 0, vote: m.vote_average || 0, star: top.reduce((s, c) => s + c.popularity, 0) / (top.length || 1), budget: m.budget || 0, role: '',
        overview: m.overview || '', cast: top.map((c) => c.name), countries: m.production_countries.map((c) => c.iso_3166_1).slice(0, 2), director: m.credits.crew.filter((c) => c.job === 'Director').map((c) => c.name).join(', '), imdb: '' };
      app.edits.removed = app.edits.removed.filter((i) => i !== m.id);
      app.edits.added.push(rec);
      const node = app.addNode(rec);
      app.relink();
      // connect it straight away to the people already in the graph who really worked on it
      const who = new Map();
      for (const c of m.credits.crew) if (JOB[c.job] && !who.has(c.id)) who.set(c.id, JOB[c.job]);
      for (const c of m.credits.cast.slice(0, 12)) if (!who.has(c.id)) who.set(c.id, 'cast');
      const linked = [];
      for (const [pid, r] of who) { const p = app.byId.get('p' + pid); if (p) { link(node, p, r); linked.push(p.title); } }
      changed(); app.flyTo(node); $('searchResults').innerHTML = ''; picked = null;
      editorMsg(linked.length ? `Added ${node.title} and linked it to ${linked.slice(0, 5).join(', ')}${linked.length > 5 ? ' and more' : ''}.` : `Added ${node.title}. Nobody in the graph worked on it, so use link mode to weave it in.`);
    } catch (e) { editorMsg(e.message, true); }
  };

  /* ---- link by person ---- */
  const people = $('edPersonResults');
  $('edPersonSearch').onclick = async () => {
    const query = $('edPersonName').value.trim();
    if (!query) { editorMsg('Type a person\'s name.', true); return; }
    editorMsg('Searching…');
    try {
      const res = (await tmdb('/search/person', { query })).results.slice(0, 5);
      people.innerHTML = res.map((p) => `<button class="pbtn" data-pid="${+p.id}">${esc(p.name)} · ${esc(p.known_for_department || '?')}<i>${esc((p.known_for || []).map((k) => k.title || k.name).filter(Boolean).slice(0, 2).join(', '))}</i></button>`).join('');
      editorMsg(res.length ? 'Pick the right person. Namesakes are common, so check the films.' : 'Nobody found.', !res.length);
    } catch (e) { editorMsg(e.message, true); }
  };
  $('edPersonName').onkeydown = (e) => { if (e.key === 'Enter') $('edPersonSearch').click(); };
  people.onclick = async (e) => {
    const b = e.target.closest('[data-pid]'); if (!b) return;
    editorMsg('Matching their films with the graph…');
    try {
      const p = await tmdb('/person/' + b.dataset.pid, { append_to_response: 'movie_credits' }), roles = new Map();
      for (const c of p.movie_credits.crew) { const r = JOB[c.job], old = roles.get(c.id); if (r && (!old || Object.values(JOB).indexOf(r) < Object.values(JOB).indexOf(old))) roles.set(c.id, r); }
      for (const c of p.movie_credits.cast) if (!roles.has(c.id)) roles.set(c.id, 'cast');
      const films = app.nodes.filter((n) => isFilm(n) && roles.has(n.id));
      if (!films.length) { editorMsg(`None of ${p.name}'s films are in the graph.`, true); return; }
      people.innerHTML = films.map((f) => `<label class="prow"><input type="checkbox" checked data-f="${esc(f.id)}"> ${esc(f.title)} (${f.year || '?'}) · ${esc(REASON[roles.get(f.id)].label.toLowerCase())}</label>`).join('') + `<button class="pbtn go">★ Connect ${esc(p.name)} to the ticked films</button>`;
      editorMsg('Untick anything that does not belong.');
      people.querySelector('.go').onclick = (ev) => {
        ev.stopPropagation();
        const on = films.filter((f) => people.querySelector(`[data-f="${f.id}"]`).checked);
        if (!on.length) { editorMsg('Tick at least one film.', true); return; }
        const pid = 'p' + p.id; let node = app.byId.get(pid);
        if (!node) {
          const [x, y] = freeSpot(on.reduce((s, f) => s + f.x, 0) / on.length, on.reduce((s, f) => s + f.y, 0) / on.length);
          const rec = { id: pid, type: 'person', title: p.name, year: 0, poster: file(p.profile_path), x, y, role: roles.get(on[0].id), overview: (p.biography || '').slice(0, 600), imdb: p.imdb_id || '' };
          app.edits.removed = app.edits.removed.filter((i) => i !== pid);
          app.edits.added.push(rec); node = app.addNode(rec); app.relink(); node.links.length = 0;
          on.forEach((f) => link(node, f, roles.get(f.id)));
          [node.x, node.y] = [rec.x, rec.y] = [x, y];
        } else on.forEach((f) => { if (!app.linkKeys.has(pairKey(pid, f.id))) link(node, f, roles.get(f.id)); });
        changed(); people.innerHTML = ''; $('edPersonName').value = ''; app.flyTo(node);
        editorMsg(`${p.name} now connects ${node.links.length} films.`);
      };
    } catch (err) { editorMsg(err.message, true); }
  };

  /* ---- remove, restore, export ---- */
  $('modalRemove').onclick = () => {
    const n = app.cardNode; if (!n || !confirm(`Remove "${n.title}" and its ${n.links.length} links from the public graph?`)) return;
    const mine = app.edits.added.some((a) => a.id === n.id);
    app.edits.added = app.edits.added.filter((a) => a.id !== n.id);
    app.edits.links = app.edits.links.filter(([a, b]) => a !== n.id && b !== n.id);
    if (!mine) app.edits.removed.push(n.id);
    app.nodes = app.nodes.filter((x) => x !== n); app.closeOverlays(); changed(); editorMsg(`Removed ${n.title}.`);
  };
  $('edHistory').onclick = async () => {
    const box = $('historyList');
    if (box.innerHTML) { box.innerHTML = ''; return; }
    try {
      const { versions } = await api('/api/edits?fresh=1&history=1');
      box.innerHTML = versions.length ? versions.map((v) => `<button class="pbtn" data-v="${esc(v)}">${esc(new Date(v.replace(/T(\d\d)-(\d\d)-/, 'T$1:$2:')).toLocaleString())}</button>`).join('') : '<div class="hint">No earlier versions yet.</div>';
    } catch (e) { editorMsg(e.message, true); }
  };
  $('historyList').onclick = async (e) => {
    const v = e.target.dataset.v; if (!v || !confirm('Bring back this earlier version for every visitor? The current one stays in the list.')) return;
    try { app.edits = (await api('/api/edits?fresh=1&version=' + encodeURIComponent(v))).edits; await save(); location.reload(); } catch (err) { editorMsg(err.message, true); }
  };
  $('edReset').onclick = async () => {
    if (!confirm('Go back to the built-in dataset for every visitor? You can still restore today\'s version from "Earlier versions".')) return;
    app.edits = app.blank(); await save(); location.reload();
  };
  $('edExport').onclick = async () => {
    const det = await app.details(), id = (n) => n.id, img = (n, s) => (n.poster ? `https://image.tmdb.org/t/p/${s}/${n.poster}.jpg` : null);
    const hub = (type, key) => app.nodes.filter((n) => n.type === type).map((n) => ({ [key]: type === 'franchise_hub' ? +n.id.slice(1) : n.id, name: n.title, author: n.author || undefined, blurb: det[n.id]?.[0], x: n.x, y: n.y, links: neighbours(n).map((o) => [o.n.id, o.r]) }));
    const done = new Set();
    const out = { _project: 'MoneyBall Films', _exported: new Date().toISOString(), _seedVersion: app.version + (count() ? '+edits' : ''),
      people: app.nodes.filter((n) => n.type === 'person').map((n) => ({ pid: +n.id.slice(1), name: n.title, x: n.x, y: n.y, _hy: { photoUrl: img(n, 'w185') }, links: neighbours(n).map((o) => [o.n.id, o.r]) })),
      franchises: hub('franchise_hub', 'cid'), locations: hub('location_hub', 'locId'), topics: hub('topic_hub', 'topicId'), books: hub('book_hub', 'bookId'),
      movies: app.nodes.filter(isFilm).map((n) => { const d = n.extra || det[n.id] || []; return { [typeof n.id === 'number' ? 'tmdb_id' : 'key']: id(n), node_type: n.type, x: n.x, y: n.y, _label: `${n.title} (${n.year || '—'})`,
        connected_to: n.links.filter((l) => !done.has(l) && done.add(l)).map((l) => [(l.s === n ? l.t : l.s).id, l.r]),
        _hy: { title: n.title, releaseYear: n.year || null, releaseDate: n.date || null, posterUrl: img(n, 'w185'), posterUrlLarge: img(n, 'w342'), overview: d[0], budget: n.budget, popularity: n.pop, voteAverage: n.vote, starPower: n.star, topCast: d[1] || [], countries: d[2] || [], director: d[3] || '' } }; }) };
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' })), download: 'moneyball-films-seed.json' });
    a.click(); URL.revokeObjectURL(a.href); editorMsg('Seed JSON downloaded.');
  };
  $('edLogout').onclick = async () => { if (timer) await save(); await api('/api/session', 'DELETE').catch(() => {}); try { localStorage.removeItem('mbf_was_editor'); } catch { /* fine */ } location.reload(); };
}
