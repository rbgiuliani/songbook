(function () {
  'use strict';
  const M = window.Music, $ = i => document.getElementById(i);
  const el = (k, c, x) => { const e = document.createElement(k); if (c) e.className = c; if (x !== undefined && x !== null) e.textContent = x; return e; };
  const fm = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const pad = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  /* ---------- storage ---------- */
  let db; const mem = new Map();
  const openDb = () => new Promise((ok, no) => { const r = indexedDB.open('songbook', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = (mode, fn) => new Promise((ok, no) => { const t = db.transaction('songs', mode), s = t.objectStore('songs'); const r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); });
  const setting = (k, v) => { try { if (v === undefined) { const x = localStorage.getItem('sb.' + k); return x === null ? null : JSON.parse(x); } localStorage.setItem('sb.' + k, JSON.stringify(v)); } catch (e) { } return v; };
  async function put(list, own) {
    await tx('readwrite', s => { list.forEach(x => s.put(x)); }); list.forEach(x => mem.set(x.id, x));
    if (own) setting('unsaved', (setting('unsaved') || 0) + 1);
  }
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  let toastT; function toast(msg, label, fn, stay) { const t = $('toast'); t.textContent = msg; if (label) { const b = el('button', '', label); b.onclick = () => { t.hidden = true; fn(); }; t.append(b); } t.hidden = false; clearTimeout(toastT); if (!stay) toastT = setTimeout(() => t.hidden = true, 5000); }

  /* ---------- song list ---------- */
  let filter = setting('filter') || 'all';
  const fold = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const lists = () => [...new Set([...mem.values()].flatMap(s => s.lists || []))].sort();
  function drawList() {
    const all = [...mem.values()], q = fold($('q').value.trim()), by = $('sort').value;
    if (filter !== 'all' && filter !== 'fav' && !lists().includes(filter)) filter = 'all';
    const ch = $('chips'); ch.textContent = ''; ch.hidden = !all.length;
    [['all', 'All ' + all.length], ['fav', 'Favourites'], ...lists().map(l => [l, l])].forEach(([k, n]) => { const b = el('button', '', n); b.setAttribute('aria-pressed', filter === k); b.onclick = () => { filter = setting('filter', k); drawList(); }; ch.append(b); });
    $('find').hidden = !all.length;
    let r = all.filter(s => (filter === 'all' || (filter === 'fav' ? s.fav : (s.lists || []).includes(filter))) && (!q || fold(s.title + ' ' + s.artist).includes(q)));
    const cmp = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
    r.sort(by === 'recent' ? (a, b) => (b.played || 0) - (a.played || 0) || cmp(a.title, b.title) : by === 'artist' ? (a, b) => cmp(a.artist || '~', b.artist || '~') || cmp(a.title, b.title) : (a, b) => cmp(a.title, b.title));
    const box = $('rows'); box.textContent = '';
    if (!all.length) { const e = el('div', 'empty'); e.append(el('h2', '', 'No songs here yet'), el('p', '', 'Open your song file to bring in your library, or paste a song from a website.')); const b = el('button', 'main', 'Open a song file'); b.onclick = () => $('file').click(); e.append(b); box.append(e); }
    else if (!r.length) box.append(el('p', 'empty', q ? 'No songs match that search.' : 'No songs in this list yet.'));
    else { const u = el('ul'); r.forEach(s => { const li = el('li'), a = el('button', 'row1'), st = el('button', 'star' + (s.fav ? ' on' : ''), s.fav ? '★' : '☆'); a.append(el('b', '', s.title), el('span', '', [s.artist, s.capo ? 'Capo ' + s.capo : ''].filter(Boolean).join(' · '))); a.onclick = () => { location.hash = 's=' + encodeURIComponent(s.id); }; st.setAttribute('aria-label', (s.fav ? 'Remove from' : 'Add to') + ' favourites: ' + s.title); st.onclick = () => fav(s); li.append(a, st); u.append(li); }); box.append(u); }
    banner();
  }
  async function fav(s) { s.fav = !s.fav; s.updated = Date.now(); await put([s], true); cur === s ? starry() : drawList(); }
  function banner() {
    const b = $('banner'); b.hidden = true; b.textContent = '';
    if (ios && !pad) { b.textContent = 'Install first: in Safari, tap Share, then Add to Home Screen. Open Songbook from the new icon before adding songs, because songs added here in Safari won’t appear there.'; b.hidden = false; return; }
    const n = setting('unsaved') || 0, last = setting('backup') || 0;
    if (mem.size && n >= 5 && Date.now() - last > 7 * 864e5) { b.append(el('div', '', 'You’ve changed your songs since the last backup.')); const x = el('button', '', 'Back up now'); x.onclick = backup; b.append(x); b.hidden = false; }
  }

  /* ---------- backup, restore, add ---------- */
  async function backup() {
    const d = new Date(), name = 'Songbook backup ' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
    const f = new File([JSON.stringify({ app: 'songbook', format: 1, exported: d.toISOString(), songs: [...mem.values()] })], name, { type: 'application/json' });
    const done = () => { setting('backup', Date.now()); setting('unsaved', 0); banner(); toast('Backup made with ' + mem.size + ' songs.'); };
    if (ios && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); done(); } catch (e) { if (e.name !== 'AbortError') save(); } } else save();
    function save() { const a = el('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); done(); }
  }
  const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '', num = (x, a, b) => Number.isFinite(+x) ? clamp(+x, a, b) : 0;
  function clean(s) {
    if (!s || typeof s !== 'object' || typeof s.text !== 'string') return null;
    const shapes = {}; Object.entries(s.shapes || {}).slice(0, 80).forEach(([k, f]) => { if (typeof f === 'string' && /^[x\d]{6}$/i.test(f)) f = [...f].map(x => /x/i.test(x) ? -1 : +x); if (M.isChord(k) && Array.isArray(f) && f.length === 6 && f.every(x => Number.isInteger(x) && x >= -1 && x < 25)) shapes[k] = f; });
    return { id: str(s.id, 80) || uid(), title: str(s.title, 200).trim() || 'Untitled', artist: str(s.artist, 200).trim(), key: /^[A-G][#b]?m?$/.test(s.key) ? s.key : '', capo: Math.round(num(s.capo, 0, 11)), length: num(s.length, 0, 3600), tempo: Math.round(num(s.tempo, 0, 400)), intro: s.intro === null || s.intro === undefined || s.intro === '' ? null : num(s.intro, 0, 300), tr: Math.round(num(s.tr, -11, 11)), fav: !!s.fav, lists: Array.isArray(s.lists) ? s.lists.map(x => str(x, 60).trim()).filter(Boolean).slice(0, 30) : [], notes: str(s.notes, 20000), shapes, text: s.text.slice(0, 200000), played: num(s.played, 0, 4e12), updated: num(s.updated, 0, 4e12) || Date.now() };
  }
  function fromText(t, name) { const h = M.readHeader(t), x = M.readShapes(h.text); return clean({ title: h.title || name, artist: h.artist, key: h.key, capo: h.capo || x.capo || 0, tempo: h.tempo, shapes: x.shapes, text: x.text }); }
  /* a copied song block, with or without other text around it; null when it's ordinary text */
  function fromBlock(t) {
    const a = t.indexOf('{'), z = t.lastIndexOf('}');
    if (a < 0 || !/["“]\s*(songs|text|app)\s*["”]\s*:/.test(t)) return null;
    const cut = z > a ? t.slice(a, z + 1) : ''; let j;
    try { j = JSON.parse(cut); } catch (e) { try { j = JSON.parse(cut.replace(/[“”]/g, '"')); } catch (e2) { throw new Error('incomplete'); } }
    const got = (Array.isArray(j.songs) ? j.songs : [j]).map(clean).filter(Boolean); if (!got.length) throw new Error('incomplete'); return got;
  }
  async function addSongs(got) {
    const n = { add: 0, upd: 0, same: 0 };
    const w = got.filter(s => { const o = mem.get(s.id); if (!o) { n.add++; return true; } if (s.updated > o.updated) { n.upd++; return true; } n.same++; return false; });
    if (w.length) await put(w); return n;
  }
  const tell = (n, fail) => toast([n.add && n.add + (n.add === 1 ? ' song added' : ' songs added'), n.upd && n.upd + ' updated', n.same && n.same + ' already here', fail && fail + (fail === 1 ? ' file couldn’t be read' : ' files couldn’t be read')].filter(Boolean).join(', ') + '.');
  async function addBlock(got) {
    const n = await addSongs(got); if (n.add + n.upd) setting('unsaved', (setting('unsaved') || 0) + n.add + n.upd);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    drawList(); if (got.length === 1) location.hash = 's=' + encodeURIComponent(got[0].id); tell(n);
  }
  const BROKEN = 'Part of that song is missing. Copy the whole block and paste again.';
  async function pasteSong() {
    let t = ''; shutSheet();
    try { t = await navigator.clipboard.readText(); } catch (e) { }
    if (!t.trim()) { editor(null); toast('Paste the song into the large box, then tap Save.'); return; }
    let got; try { got = fromBlock(t); } catch (e) { toast(BROKEN); return; }
    if (got) await addBlock(got); else editor(null, t);
  }
  async function openFiles(files) {
    const n = { add: 0, upd: 0, same: 0 }; let fail = 0;
    for (const f of files) {
      try {
        const buf = await f.arrayBuffer(), u = new Uint8Array(buf);
        if (u[0] === 80 && u[1] === 75) { fail++; continue; }
        const t = new TextDecoder(u[0] === 255 && u[1] === 254 ? 'utf-16le' : u[0] === 254 && u[1] === 255 ? 'utf-16be' : 'utf-8').decode(buf);
        if (/[\x00-\x08]/.test(t) || !t.trim()) throw 0;
        const block = fromBlock(t), got = block || [fromText(t, f.name.replace(/\.[^.]+$/, ''))], r = await addSongs(got);
        n.add += r.add; n.upd += r.upd; n.same += r.same;
        if (block && mem.size === got.length) { setting('backup', Date.now()); setting('unsaved', 0); }
      } catch (e) { fail++; }
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    drawList(); tell(n, fail);
  }
  $('file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; shutSheet(); if (f.length) openFiles(f); };
  function sheet(title, fill) { shut(); const s = $('sheet'); s.textContent = ''; const t = el('div', 'top'), b = el('button', '', 'Done'); b.onclick = shutSheet; t.append(el('b', '', title), b); s.append(t); fill(s); s.hidden = false; s.scrollTop = 0; s.dataset.t = title; }
  const shutSheet = () => { $('sheet').hidden = true; $('sheet').dataset.t = ''; };
  const swap = (t, f) => $('sheet').dataset.t === t ? shutSheet() : sheet(t, f);
  const stack = (s, items) => { const d = el('div', 'stack'); items.forEach(([n, f, c]) => { const b = el('button', c || '', n); b.onclick = f; d.append(b); }); s.append(d); };
  $('add').onclick = () => swap('Add a song', s => stack(s, [['Paste a song', pasteSong, 'main'], ['Type a song', () => { shutSheet(); editor(null); }], ['Open a song file', () => $('file').click()]]));
  $('more').onclick = () => swap('Backup', s => {
    const last = setting('backup'); s.append(el('p', '', 'Your songs are stored only on this device. Deleting the app icon can delete them, so keep a recent backup in Files or iCloud Drive.'), el('small', '', last ? 'Last backup: ' + new Date(last).toLocaleDateString() : 'No backup made yet.'));
    stack(s, [['Back up all songs', backup, 'main'], ['Restore from a backup', () => $('file').click()], [document.documentElement.dataset.theme === 'dark' ? 'Use light screen' : 'Use dark screen', () => { theme(); shutSheet(); }]]);
    s.append(el('p', '', ''), el('small', '', 'Restoring adds songs and keeps the newest version of each. It never deletes any.'));
  });
  ['input', 'search'].forEach(e => $('q').addEventListener(e, drawList)); $('sort').value = setting('sort') || 'title'; $('sort').onchange = () => { setting('sort', $('sort').value); drawList(); };

  /* ---------- editor ---------- */
  function editor(s, pasted) {
    const E = $('edit'); E.textContent = ''; const h = el('header'), x = el('button', '', 'Cancel'), sv = el('button', 'main', 'Save'), f = el('form');
    h.append(x, el('div', 'ti'), sv); h.children[1].append(el('b', '', s ? 'Edit song' : 'New song'));
    const fld = (id, n, v, wide, area, ph) => { const l = el('label', wide ? 'wide' : '', n), i = el(area ? 'textarea' : 'input'); i.id = id; i.value = v || ''; if (ph) i.placeholder = ph; if (area) { i.spellcheck = false; i.setAttribute('autocapitalize', 'off'); i.setAttribute('autocorrect', 'off'); } l.append(i); f.append(l); return i; };
    const o = s || {}, T = fld('fTitle', 'Title', o.title, 0, 0, s ? '' : 'Taken from the first line if empty'), A = fld('fArtist', 'Artist', o.artist), C = fld('fCapo', 'Capo fret', o.capo || ''), L = fld('fLen', 'Length, like 3:25', o.length ? fm(o.length) : ''), B = fld('fTempo', 'Tempo, beats per minute', o.tempo || ''), G = fld('fLists', 'Lists, separated by commas', (o.lists || []).join(', ')), X = fld('fText', 'Chords and words. Put each line of chords above its words.', s ? o.text : pasted, 1, 1), N = fld('fNotes', 'Notes: strumming, links, reminders', o.notes, 1, 1);
    C.inputMode = B.inputMode = 'numeric';
    if (s) { const d = el('button', 'wide warn', 'Delete this song'); d.type = 'button'; let sure = false; d.onclick = async () => { if (!sure) { sure = true; d.textContent = 'Tap again to delete for good'; return; } await tx('readwrite', q => q.delete(s.id)); mem.delete(s.id); setting('unsaved', (setting('unsaved') || 0) + 1); E.hidden = true; cur = null; location.hash = ''; route(); toast('Song deleted.'); }; f.append(d); }
    const go = async () => {
      if (!X.value.trim()) { toast('Add the chords and words first.'); X.focus(); return; }
      if (!s) { let got; try { got = fromBlock(X.value); } catch (e) { toast(BROKEN); return; } if (got) { E.hidden = true; await addBlock(got); return; } }
      const m = /^\s*(\d+)(?::(\d{1,2}))?\s*$/.exec(L.value), len = m ? (m[2] !== undefined ? +m[1] * 60 + +m[2] : +m[1]) : 0;
      let base = s ? Object.assign({}, s, { text: X.value.replace(/\s+$/, '') }) : fromText(X.value, '');
      base = clean(Object.assign(base, { title: T.value.trim() || base.title, artist: A.value.trim() || (s ? '' : base.artist), capo: C.value.trim() ? C.value : s ? 0 : base.capo, length: len, tempo: B.value.trim() ? B.value : s ? 0 : base.tempo, lists: G.value.split(','), notes: N.value.trim(), updated: Date.now() }));
      await put([base], true); E.hidden = true; cur = null; const hs = 's=' + encodeURIComponent(base.id); if (location.hash.slice(1) === hs) route(); else location.hash = hs;
    };
    f.onsubmit = e => { e.preventDefault(); go(); }; sv.onclick = go; x.onclick = () => { E.hidden = true; }; E.append(h, f); E.hidden = false; if (!s && !pasted) X.focus();
  }

  /* ---------- reader ---------- */
  let intro = null, lead0 = 0, rec = null;
  let cur = null, P = null, tr = 0, len = 180, guess = false, rate = 1, t = 0, on = false, last = 0, map = null, wake = null, size = setting('size') || (innerWidth <= 560 ? 19 : 23), tabs = setting('tabs') !== false;
  const css = () => document.documentElement.style.setProperty('--size', size + 'px');
  function theme(v) { const d = v || (document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); document.documentElement.dataset.theme = d; setting('theme', d); document.querySelector('meta[name=theme-color]').content = d === 'dark' ? '#171e28' : '#ffffff'; }
  const tp = c => M.transpose(c, tr, cur.key || (M.chordsOf(P)[0] || ''));
  const shapeOf = c => { if (!tr && cur.shapes && cur.shapes[c]) return cur.shapes[c]; return M.shape(tp(c)); };
  function openSong(s) {
    cur = s; P = M.parse(s.text); tr = s.tr || 0; rate = 1; t = 0; on = false; guess = !s.length;
    if (guess) { let w = 14; P.forEach(x => x.b.forEach(b => { w += (b.k === 'ly' ? 4.2 : b.k === 'ch' ? 5 : 0) * b.rep * x.rep; })); len = clamp(Math.round(w / 5) * 5, 100, 420); } else len = s.length;
    intro = typeof s.intro === 'number' ? s.intro : null; rec = null;
    $('list').hidden = true; $('read').hidden = false; $('ttl').textContent = s.title; starry(); draw(); $('pg').scrollTop = 0;
    s.played = Date.now(); put([s]);
  }
  const starry = () => { const b = $('star'); b.textContent = cur.fav ? '★' : '☆'; b.className = 'star' + (cur.fav ? ' on' : ''); b.setAttribute('aria-pressed', cur.fav); };
  const btn = c => { const b = el('button', 'c', tp(c.c)); b.type = 'button'; b.dataset.c = c.c; return b; };
  const mark = c => c.c ? btn(c) : el('span', 'c x', c.x);
  function lyric(b) {
    const d = el('div', 'ln'), T = b.t.padEnd(Math.max(b.t.length, ...b.ch.map(c => c.at + 1)));
    if (!b.ch.length) { const s = el('span', 't solo', b.t.trim()); s.style.whiteSpace = 'pre-wrap'; d.append(s); return d; }
    // a chord written one space early belongs to the word it touches
    const ch = b.ch.map(c => /\s/.test(T[c.at]) && /\S/.test(T[c.at + 1] || ' ') && !b.ch.some(o => o.at === c.at + 1) ? Object.assign({}, c, { at: c.at + 1 }) : c);
    const re = /\S+|\s+/g, words = []; let m, held = null;
    while ((m = re.exec(T))) { if (/\S/.test(m[0])) words.push([m.index, re.lastIndex]); else ch.filter(c => c.at >= m.index && c.at < re.lastIndex).forEach(c => words.push([c.at, c.at + 1])); }
    words.forEach(([a, z]) => { const w = el('span', 'w'), cs = ch.filter(c => c.at >= a && c.at < z), cut = [...new Set([a, ...cs.map(c => c.at), z])]; for (let i = 0; i < cut.length - 1; i++) { const g = el('span', 's'), h = cs.find(c => c.at === cut[i]); if (h) g.append(mark(h)); g.append(el('span', 't', T.slice(cut[i], cut[i + 1]))); w.append(g); }
      // a chord after the last word stays on that word's line
      if (a >= b.t.trimEnd().length && d.lastChild) { let k = d.lastChild; if (!k.classList.contains('keep')) { k = el('span', 'keep'); d.replaceChild(k, d.lastChild); k.append(held); } k.append(w); } else d.append(w);
      held = w; });
    return d;
  }
  function draw() {
    shut(); const r = $('song'); r.textContent = ''; map = null;
    P.forEach(s => {
      const x = el('section', 'sec'); if (s.h) x.append(el('h2', '', s.h));
      s.b.forEach(b => {
        let d;
        if (b.k === 'ly') d = lyric(b);
        else if (b.k === 'ch' || !tabs) { if (!b.ch.length) return; d = el('div', 'ln only'); b.ch.forEach(c => d.append(mark(c))); }
        else {
          d = el('div', 'tab'); d.dataset.w = Math.max(...b.rows.map(q => q.t.length));
          b.rows.forEach((q, i) => { if (i) d.append('\n'); if (!q.c) { d.append(q.t); return; } let p = 0; q.c.forEach(c => { if (c.at > p) d.append(' '.repeat(c.at - p)); const n = c.c ? tp(c.c) : c.x; d.append(mark(c)); p = Math.max(p, c.at) + n.length; }); });
        }
        d.dataset.rep = b.rep * s.rep; if (b.gap) d.classList.add('gap'); if (b.k === 'ly' && b.ch.length) d.dataset.sung = 1; x.append(d);
      });
      r.append(x);
    });
    const sound = cur.key ? M.transpose(cur.key, tr + (cur.capo || 0), cur.key) : '';
    $('bC').textContent = cur.capo ? 'Capo ' + cur.capo : 'No capo';
    $('meta').textContent = [sound && 'Key ' + sound, cur.artist].filter(Boolean).join(' · ');
    if (cur.capo) $('meta').prepend(el('span', 'slim', 'Capo ' + cur.capo + ($('meta').textContent ? ' · ' : ''))); fit(); place();
  }
  /* Chords hang over the words after them. Room is made only where two chords would meet. */
  function hang() {
    const clear = size * .5;
    document.querySelectorAll('#song .ln').forEach(d => {
      const cs = [...d.querySelectorAll('.s>.c')]; if (!cs.length) return;
      d.querySelectorAll('.w').forEach(w => { w.style.marginLeft = ''; }); d.querySelectorAll('.s').forEach(s => { s.style.minWidth = ''; s.classList.remove('join'); });
      cs.forEach((c, i) => {
        let r = c.getBoundingClientRect(); const s = c.parentNode, edge = d.getBoundingClientRect().right;
        if (r.right > edge + .5) { s.style.minWidth = r.width + 'px'; r = c.getBoundingClientRect(); }
        const n = cs[i + 1]; if (!n) return; const q = n.getBoundingClientRect(); if (Math.abs(q.top - r.top) > 4) return;
        const more = r.right + clear - q.left; if (more <= .5) return;
        const w = n.closest('.w');
        if (w !== s.parentNode) w.style.marginLeft = more + 'px'; else { const p = n.parentNode.previousSibling; p.style.minWidth = p.getBoundingClientRect().width + more + 'px'; if (more > size * .6) p.classList.add('join'); }
      });
      // a first row without chords gives back the empty chord space above it
      const f = d.querySelector('.w'); d.classList.toggle('bare', cs[0].getBoundingClientRect().top - f.getBoundingClientRect().top > size * .8);
    });
  }
  const lead = v => { document.documentElement.style.setProperty('--lead', v + 'em'); return v; };
  let air = lead(setting('air') || .8);
  function fit() { css(); hang(); const w = $('song').clientWidth - (innerWidth <= 560 ? 32 : 56); document.querySelectorAll('.tab').forEach(d => { d.style.fontSize = clamp(w / (d.dataset.w * .604), 10.5, size * .78) + 'px'; }); map = null; }
  /* Seconds to position. What comes before the first sung line takes the intro's time, and the rest shares what is left.
     A line marked "2x" gets twice the time. */
  function build() {
    const o = $('song').getBoundingClientRect().top, L = [...document.querySelectorAll('#song .ln,#song .tab')], first = Math.max(0, L.findIndex(d => d.dataset.sung));
    let T = 0, Ta = 0, m = [[0, 0]], at = 1;
    L.forEach((d, i) => { const q = d.getBoundingClientRect(), a = q.top - o, b = q.bottom - o; if (m.length > 1) T += Math.max(0, a - m[m.length - 1][1]) * .35; m.push([T, a]); if (i === first) { Ta = T; at = m.length - 1; } T += q.height * d.dataset.rep * (d.classList.contains('tab') ? .6 : 1); m.push([T, b]); });
    lead0 = intro !== null ? Math.min(intro, len * .8) : Math.min(Math.max(8, T ? len * Ta / T : 0), len * .4);
    const rest = T - Ta || 1; map = m.map(([w, y], i) => [i < at ? (Ta ? w / Ta * lead0 : 0) : lead0 + (w - Ta) / rest * (len - lead0), y]);
    if (map.length < 2) map = [[0, 0], [len, 1]];
  }
  const walk = (v, a, b) => { let i = 1; while (i < map.length - 1 && map[i][a] < v) i++; const p = map[i - 1], q = map[i], d = q[a] - p[a]; return d ? p[b] + (q[b] - p[b]) * clamp((v - p[a]) / d, 0, 1) : q[b]; };
  function ui() { $('fill').style.width = t / len * 100 + '%'; if (performance.now() > hush) $('tm').textContent = on && t < lead0 ? 'Intro ' + fm(Math.ceil(lead0 - t)) : fm(t) + ' / ' + (guess ? '~' : '') + fm(len); $('sing').hidden = !(on && (t < lead0 || (intro === null && t < 60))); $('play').textContent = on ? 'Pause' : t >= len ? 'Again' : 'Play'; }
  let hush = 0;
  const EYE = .5; // the page waits until the line being sung reaches the middle of the screen
  function place() { if (!map) build(); $('pg').scrollTop = Math.max(0, walk(t, 0, 1) - $('pg').clientHeight * EYE); ui(); }
  function sync() { if (!map) build(); const top = $('pg').scrollTop, off = $('pg').clientHeight * EYE; t = top < 2 ? 0 : clamp(walk(top + off, 1, 0), 0, len); ui(); }
  function tick(n) { if (!on) return; t = Math.min(len, t + Math.min(.25, (n - last) / 1000) * rate); last = n; if (t >= len) stop(); place(); if (on) requestAnimationFrame(tick); }
  async function awake(y) { try { if (y && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => wake = null); } else if (!y && wake) { await wake.release(); wake = null; } } catch (e) { wake = null; } }
  const stop = () => { on = false; ui(); };
  function toggle() { if (t >= len && !on) t = 0; on = !on; last = performance.now(); ui(); if (on) requestAnimationFrame(tick); }
  let hand = 0; ['wheel', 'touchmove'].forEach(e => $('pg').addEventListener(e, x => { if (x.target.closest && x.target.closest('.tab') && Math.abs(x.deltaX || 0) > Math.abs(x.deltaY || 0)) return; hand = performance.now(); if (on) stop(); }, { passive: true }));
  $('pg').addEventListener('scroll', () => { if (!on && performance.now() - hand < 1500) { hand = Math.max(hand, performance.now() - 1000); sync(); } }, { passive: true });
  $('bar').onclick = e => { const q = $('bar').getBoundingClientRect(); t = clamp((e.clientX - q.left) / q.width, 0, 1) * len; place(); };
  $('play').onclick = toggle; const sp = d => { rate = clamp(+(rate + d).toFixed(2), .4, 2); hush = performance.now() + 1200; $('tm').textContent = 'Speed ' + Math.round(rate * 100) + '%'; setTimeout(ui, 1250); }; $('slow').onclick = () => sp(-.05); $('fast').onclick = () => sp(.05);
  $('sing').onclick = () => { intro = Math.round(t * 10) / 10; map = null; place(); keep(); hush = performance.now() + 1600; $('tm').textContent = 'Intro saved'; };
  $('back').onclick = () => { location.hash = ''; }; $('star').onclick = () => fav(cur);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (on) stop(); } else if (cur) awake(true); });
  document.addEventListener('keydown', e => { if (!cur || !$('edit').hidden || /INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)) return; if (e.key === ' ') { e.preventDefault(); toggle(); } if (e.key === 'PageDown' || e.key === 'PageUp') { e.preventDefault(); stop(); $('pg').scrollTop += (e.key === 'PageDown' ? .8 : -.8) * $('pg').clientHeight; sync(); } if (e.key === 'Escape') { shut(); shutSheet(); } });

  /* ---------- chord shapes ---------- */
  function dia(name, f) {
    const X = i => 17 + i * 12, esc = name.replace(/[<>&"]/g, ''); let s = `<svg viewBox="0 0 94 118" role="img" aria-label="${esc}: ${f ? f.map(x => x < 0 ? 'x' : x).join(' ') : 'no shape'}"><text x="47" y="13" text-anchor="middle" font-weight="700" font-size="${name.length > 9 ? 10 : 14}">${esc}</text>`;
    if (!f) return s + '<text x="47" y="60" text-anchor="middle" font-size="10">No shape</text></svg>';
    const y0 = f.filter(x => x > 0), hi = Math.max(0, ...y0), lo = y0.length ? Math.min(...y0) : 1, b = hi > 4 ? lo : 1;
    for (let i = 0; i < 6; i++) s += `<path d="M${X(i)} 32V96" stroke="currentColor" opacity=".45"/>`;
    for (let i = 0; i < 5; i++) s += `<path d="M17 ${32 + i * 16}H77" stroke="currentColor" stroke-width="${i || b > 1 ? 1 : 3}" opacity="${i || b > 1 ? .45 : 1}"/>`;
    if (b > 1) s += `<text x="12" y="43" text-anchor="end" font-size="9">${b}</text>`;
    const at = f.map((x, i) => x === lo ? i : -1).filter(i => i >= 0);
    if (at.length > 1 && y0.length > 3 && !f.slice(at[0], at[at.length - 1] + 1).includes(0)) s += `<path d="M${X(at[0])} ${40 + (lo - b) * 16}H${X(at[at.length - 1])}" stroke="var(--ch)" stroke-width="10" stroke-linecap="round"/>`;
    f.forEach((v, i) => { s += v < 1 ? `<text x="${X(i)}" y="27" text-anchor="middle" font-size="10">${v < 0 ? '×' : '○'}</text>` : `<circle cx="${X(i)}" cy="${40 + (v - b) * 16}" r="5" fill="var(--ch)"/>`; s += `<text x="${X(i)}" y="110" text-anchor="middle" font-size="8" opacity=".7">${'EADGBe'[i]}</text>`; });
    return s + '</svg>';
  }
  let sel = null; function shut() { if ($('pop')) $('pop').remove(); if (sel) sel.classList.remove('sel'); sel = null; }
  function peek(c) {
    const same = sel === c; shut(); if (same) return; sel = c; c.classList.add('sel');
    const p = el('div'); p.id = 'pop'; p.innerHTML = dia(tp(c.dataset.c), shapeOf(c.dataset.c)); if (cur.capo) p.append('Frets from the capo'); $('song').append(p);
    const S = $('song').getBoundingClientRect(), q = c.getBoundingClientRect(), v = $('pg').getBoundingClientRect(), h = p.offsetHeight, up = q.top - v.top > h + 16;
    p.style.left = clamp(q.left - S.left + q.width / 2 - 88, 8, S.width - 184) + 'px'; p.style.top = (up ? q.top - S.top - h - 12 : q.bottom - S.top + size * 1.6) + 'px';
  }
  $('song').onclick = e => { const c = e.target.closest('button.c'); if (c) peek(c); else if (sel) shut(); else toggle(); };

  /* ---------- side panels ---------- */
  let keepT; const keep = () => { cur.tr = tr; if (!guess) cur.length = len; cur.intro = intro; cur.updated = Date.now(); clearTimeout(keepT); const s = cur; keepT = setTimeout(() => put([s], true), 400); };
  const step = (s, n, val, dn, up) => { const r = el('div', 'row'), d = el('div'), a = el('button', '', '−'), b = el('button', '', '+'), o = el('output', '', val()); a.setAttribute('aria-label', n + ' down'); b.setAttribute('aria-label', n + ' up'); a.onclick = () => { dn(); o.textContent = val(); }; b.onclick = () => { up(); o.textContent = val(); }; d.append(a, o, b); r.append(el('span', '', n), d); s.append(r); return o; };
  const onoff = (s, n, val, fn) => { const r = el('div', 'row'), b = el('button', '', val() ? 'Turn off' : 'Turn on'); b.onclick = () => { fn(); b.textContent = val() ? 'Turn off' : 'Turn on'; }; r.append(el('span', '', n), b); s.append(r); };
  /* what the capo does to this song, in one sentence */
  function hears() {
    const k = cur.key || M.chordsOf(P)[0]; if (!k) return 'Transpose changes the chord names. The capo doesn’t.';
    const play = M.transpose(k, tr, k), out = M.transpose(k, tr + cur.capo, k), what = cur.key ? 'You play in ' + play : 'The first chord is ' + play;
    return cur.capo ? what + '. With the capo on fret ' + cur.capo + ', it sounds as ' + out + '.' : what + '. With no capo, that is also how it sounds.';
  }
  const view = () => swap('View', s => {
    s.append(el('h3', '', 'Key and capo')); const say = el('p'), told = () => { say.textContent = hears(); };
    const k = d => { tr = tr + d; if (tr > 11 || tr < -11) tr = 0; draw(); keep(); told(); }; step(s, 'Transpose the chords', () => (tr > 0 ? '+' : '') + tr, () => k(-1), () => k(1));
    const q = d => { cur.capo = clamp(cur.capo + d, 0, 11); draw(); keep(); told(); }; step(s, 'Capo', () => cur.capo ? 'Fret ' + cur.capo : 'None', () => q(-1), () => q(1));
    told(); s.append(say, el('small', '', 'Both are saved with this song. Moving the capo changes the sound, not the chords you play.'), el('h3', '', 'Page and scroll'));
    const z = d => { size = setting('size', clamp(size + d, 13, 44)); fit(); shut(); place(); }; step(s, 'Text size', () => size, () => z(-2), () => z(2));
    const a = d => { air = setting('air', lead(clamp(+(air + d).toFixed(1), .2, 1.6))); map = null; shut(); place(); }; step(s, 'Line spacing', () => Math.round(air * 10), () => a(-.2), () => a(.2));
    const l = d => { const p = t / len; len = clamp(len + d, 30, 1200); t = p * len; guess = false; map = null; place(); keep(); }; const lo = step(s, 'Song length', () => (guess ? '~' : '') + fm(len), () => l(-5), () => l(5));
    if (!map) build(); const v = d => { intro = clamp(Math.round((intro === null ? lead0 : intro) + d), 0, 300); map = null; place(); keep(); }; const io = step(s, 'Intro before singing', () => (intro === null ? '~' : '') + fm(intro === null ? lead0 : intro), () => v(-1), () => v(1));
    const r = el('div', 'row'), b = el('button'), name = () => { b.textContent = !rec ? 'Start' : rec.sung === null ? 'Singing starts' : 'Song ends'; }; name();
    b.onclick = () => {
      const n = rec ? (Date.now() - rec.t0) / 1000 : 0;
      if (!rec) { rec = { t0: Date.now(), sung: null }; stop(); toast('Start the recording now. Tap again when the singing starts, then once more when the song ends.'); }
      else if (rec.sung === null) rec.sung = n;
      else { const g = rec.sung; rec = null; if (n < 30) toast('That was under 30 seconds, so I kept the old times.'); else { len = Math.round(n); intro = Math.round(g * 10) / 10; guess = false; t = 0; map = null; lo.textContent = fm(len); io.textContent = fm(intro); place(); keep(); toast('Saved: singing starts at ' + fm(intro) + ', song ends at ' + fm(len) + '.'); } }
      name();
    }; r.append(el('span', '', 'Time a recording'), b); s.append(r);
    if (P.some(x => x.b.some(q => q.k === 'tab'))) onoff(s, 'Show tab', () => tabs, () => { tabs = setting('tabs', !tabs); draw(); });
    onoff(s, 'Dark screen', () => document.documentElement.dataset.theme === 'dark', () => theme());
    if (guess || intro === null) s.append(el('p', '', ''), el('small', '', 'Times marked ~ are estimates. Set them once and they’re remembered for this song.'));
    if (tr && P.some(x => x.b.some(q => q.k === 'tab'))) s.append(el('p', '', ''), el('small', '', 'Tab stays in the original key. Only the chords are transposed.'));
    stack(s, [['Edit this song', () => { shutSheet(); stop(); editor(cur); }]]);
  });
  $('bV').onclick = $('bC').onclick = view;
  $('bN').onclick = () => swap('Notes', s => {
    if (cur.notes) { s.append(el('h3', '', 'Your notes')); const p = el('p'); cur.notes.split(/(https?:\/\/[^\s<>"]+)/).forEach((x, i) => { if (i % 2) { const a = el('a', '', x.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)); a.href = x; a.target = '_blank'; a.rel = 'noopener'; p.append(a); } else p.append(x); }); s.append(p); }
    if (cur.tempo) s.append(el('h3', '', 'Tempo'), el('p', '', cur.tempo + ' beats per minute'));
    const c = M.chordsOf(P); s.append(el('h3', '', 'Every chord in this song'));
    if (!c.length) s.append(el('p', '', 'This song has no chords yet. You can add them from View, then Edit this song.'));
    else { const g = el('div', 'dg'); g.innerHTML = c.map(x => dia(tp(x), shapeOf(x))).join(''); s.append(g); if (cur.capo) s.append(el('small', '', 'Frets are counted from the capo.')); }
  });

  /* ---------- start ---------- */
  function route() {
    const m = /^#s=(.+)$/.exec(location.hash), s = m && mem.get(decodeURIComponent(m[1])); shutSheet(); shut();
    if (s) { if (cur !== s) openSong(s); awake(true); } else { on = false; cur = null; awake(false); $('read').hidden = true; $('list').hidden = false; drawList(); }
  }
  addEventListener('hashchange', route);
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (cur) { shut(); fit(); place(); } }, 120); });
  (async () => {
    theme(setting('theme') || 'light'); css();
    try { db = await openDb(); (await tx('readonly', s => s.getAll())).forEach(s => mem.set(s.id, s)); } catch (e) { toast('This browser isn’t letting the app save songs. Private browsing can cause that.', null, null, true); }
    route(); document.documentElement.dataset.ready = '1';
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      const had = !!navigator.serviceWorker.controller; let once = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once) { once = true; location.reload(); } });
      navigator.serviceWorker.register('sw.js').then(r => { const ask = w => toast('An update is ready.', 'Use it now', () => w.postMessage('go'), true); if (r.waiting && had) ask(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ask(w); }); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => { }); }); }).catch(() => { });
    }
  })();
})();
