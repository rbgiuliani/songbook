/* Chord names, chord shapes and song text parsing. No dependencies. */
(function (g) {
  'use strict';
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MIXED = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  const LET = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const pc = n => (LET[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0) + 12) % 12;

  /* ---- chord names ---- */
  const BODY = '(?:maj|min|dim|aug|sus|add|omit|no|m|M|º|°|ø|Δ|\\+|-|#|b|\\d|\\(|\\)|/(?=[\\db#+(-])|,)*';
  const CHORD = new RegExp('^[A-G][#b]?' + BODY + '(?:/[A-G][#b]?)?$');
  const balance = s => { // "(A7(4)" -> "A7(4)", "D)" -> "D"
    s = s.replace(/^[(\[{|]+/, '').replace(/[|,;:.]+$/, '');
    while (/[)\]}]$/.test(s) && (s.match(/[(\[{]/g) || []).length < (s.match(/[)\]}]/g) || []).length) s = s.slice(0, -1);
    return s;
  };
  const isChord = t => { const s = balance(t); return !!s && CHORD.test(s) && (s.match(/\(/g) || []).length === (s.match(/\)/g) || []).length; };

  function analyse(name) {
    let s = balance(name), root, bass = null, m;
    if (!CHORD.test(s)) return null;
    if ((m = /\/([A-G][#b]?)$/.exec(s))) { bass = pc(m[1]); s = s.slice(0, m.index); }
    m = /^([A-G][#b]?)(.*)$/.exec(s); root = pc(m[1]);
    let q = m[2].replace(/[(),]/g, '/'), third = 4, fifth = 7, sev = null, ext = [], power = false;
    if (/^5(?![+\-\d])/.test(q)) { power = true; q = q.slice(1); }
    const eat = (re, fn) => { const x = re.exec(q); if (x) { q = q.slice(0, x.index) + '/' + q.slice(x.index + x[0].length); fn(x); return true; } return false; };
    eat(/^min(?!\/?maj)|^m(?!aj)|^min/, () => third = 3);
    eat(/dim7|º7?|°7?/, () => { third = 3; fifth = 6; sev = 9; });
    eat(/dim/, () => { third = 3; fifth = 6; });
    eat(/ø7?/, () => { third = 3; fifth = 6; sev = 10; });
    eat(/maj9|M9/, () => { sev = 11; ext.push(2); });
    eat(/maj7|M7|7M|7\+|Δ7?|maj|M/, () => sev = 11);
    eat(/b5|5-|-5/, () => fifth = 6);
    eat(/#5|5\+|\+5|aug/, () => fifth = 8);
    eat(/#11|11\+|\+11/, () => ext.push(6));
    eat(/b13|13-/, () => ext.push(8));
    eat(/b9|9-|-9/, () => ext.push(1));
    eat(/#9|9\+|\+9/, () => ext.push(3));
    eat(/^\+/, () => fifth = 8);
    let sus = false;
    eat(/sus2/, () => { third = 2; sus = true; });
    eat(/sus4|sus/, () => { third = 5; sus = true; });
    eat(/13/, () => { ext.push(9); });
    eat(/add11|11/, () => ext.push(5));
    eat(/add9|add2|9/, () => ext.push(2));
    eat(/7/, () => { if (sev === null) sev = 10; });
    eat(/6/, () => ext.push(9));
    eat(/4/, () => { if (!sus) third = 5; });
    eat(/2/, () => { if (!sus) third = 2; });
    if (power) third = null;
    const iv = [0]; if (third !== null) iv.push(third); iv.push(fifth); if (sev !== null) iv.push(sev);
    ext.forEach(x => { if (!iv.includes(x)) iv.push(x); });
    const need = iv.filter(x => x !== 0 && !(x === 7 && iv.length > 3));
    return { root, bass, iv, need, key: root + ':' + iv.slice().sort((a, b) => a - b).join('.') + ':' + (bass === null || bass === root ? '' : bass) };
  }

  /* ---- shapes: familiar ones first, then worked out from the notes ---- */
  const TUNE = [4, 9, 2, 7, 11, 4];
  const KNOWN = {};
  ('C x32010|D xx0232|E 022100|F 133211|G 320003|A x02220|B x24442|Bb x13331|Cm x35543|Dm xx0231|Em 022000|Fm 133111|Gm 355333|Am x02210|Bm x24432|F# 244322|F#m 244222|C# x46664|C#m x46654|G# 466544|G#m 466444|Eb x68886|Ebm x68876|Bbm x13321|' +
   'C7 x32310|D7 xx0212|E7 020100|F7 131211|G7 320001|A7 x02020|B7 x21202|Bb7 x13131|F#7 242322|C#7 x46464|G#7 464544|Eb7 x68686|' +
   'CM7 x32000|DM7 xx0222|EM7 021100|FM7 xx3210|GM7 320002|AM7 x02120|BM7 x24342|BbM7 x13231|F#M7 243322|C#M7 x46564|G#M7 465544|EbM7 x68786|' +
   'Cm7 x35343|Dm7 xx0211|Em7 022030|Fm7 131111|Gm7 353333|Am7 x02010|Bm7 x24232|F#m7 242222|C#m7 x46454|G#m7 464444|Ebm7 x68676|Bbm7 x13121|' +
   'Csus4 x33011|Dsus4 xx0233|Esus4 022200|Fsus4 133311|Gsus4 330013|Asus4 x02230|Bsus4 x24452|D7sus4 xx0213|E7sus4 020200|G7sus4 330011|A7sus4 x02030|B7sus4 x24252|' +
   'Dsus2 xx0230|Asus2 x02200|Cadd9 x32030|Dadd9 xx4230x|Eadd9 024100|Gadd9 320203|Aadd9 x02420|C5 x355xx|D5 xx023x|E5 022xxx|F5 133xxx|G5 355xxx|A5 x022xx|B5 x244xx|Bb5 x133xx|Eb5 x688xx|C6 x32210|D6 xx0202|E6 022120|F6 13x231|G6 320000|A6 x02222|' +
   'C/E 032010|C/G 332010|C/B x22010|D/F# 2x0232|D/A x00232|E/G# 4x2400|F/A x03211|F/C x33211|G/B x20033|G/F# 2x0003|G/D xx0003|A/C# x42220|A/E 002220|A/G 3x222x|Am/G 3x2210|Am/E 002210|Em/D xx0000|Bb/D xx0331').split('|').forEach(e => {
    const [n, f] = e.split(' '); if (f.length !== 6) return; const a = analyse(n); KNOWN[a.key] = f;
  });
  const cache = {};
  function shape(name) {
    const a = analyse(name); if (!a) return null;
    if (cache[a.key] !== undefined) return cache[a.key];
    if (KNOWN[a.key]) return (cache[a.key] = [...KNOWN[a.key]].map(x => x === 'x' ? -1 : +x));
    const notes = new Set(a.iv.map(i => (a.root + i) % 12)), low = a.bass === null ? a.root : a.bass;
    const need = new Set(a.need.map(i => (a.root + i) % 12)); need.add(a.root); if (a.iv.length > 4 && a.bass !== null) need.delete(a.root);
    let best = null, bs = 1e9;
    for (let b = 1; b <= 10; b++) {
      const opt = TUNE.map(o => { const r = [-1]; if (notes.has(o)) r.push(0); for (let f = b; f < b + 4; f++) if (notes.has((o + f) % 12)) r.push(f); return r; });
      TUNE.slice(0, 4).forEach((o, i) => { for (let f = b; f < b + 4; f++) if ((o + f) % 12 === low && !opt[i].includes(f)) opt[i].push(f); if (o === low && !opt[i].includes(0)) opt[i].push(0); });
      const f = [];
      (function go(i, first) {
        if (i === 6) { const s = score(f, first); if (s < bs) { bs = s; best = f.slice(); } return; }
        for (const x of opt[i]) {
          const n = x < 0 ? null : (TUNE[i] + x) % 12;
          if (first < 0 && n !== null && n !== low) continue;
          if (first >= 0 && n !== null && !notes.has(n)) continue;
          if (first < 0 && x < 0 && i >= 3) continue;
          f[i] = x; go(i + 1, first < 0 && n !== null ? i : first);
        }
      })(0, -1);
    }
    function score(f, first) {
      const got = new Set(); let mute = 0, open = 0, n = 0, lo = 99, hi = 0;
      for (let i = 0; i < 6; i++) { if (f[i] >= 0) { got.add((TUNE[i] + f[i]) % 12); n++; if (f[i] === 0) open++; else { lo = Math.min(lo, f[i]); hi = Math.max(hi, f[i]); } } }
      for (const x of need) if (!got.has(x)) return 1e9;
      let last = 5; while (last > 0 && f[last] < 0) last--;
      for (let i = first; i < last; i++) if (f[i] < 0) mute++;
      if (n < 3 || (n < 4 && need.size > 2)) return 1e9;
      const fr = f.filter(x => x > 0), at = f.map((x, i) => x === lo ? i : -1).filter(i => i >= 0);
      let fing = fr.length;
      if (at.length > 1) { let ok = true; for (let i = at[0]; i <= at[at.length - 1]; i++) if (f[i] === 0) ok = false; if (ok) fing -= at.length - 1; }
      if (fing > 4) return 1e9;
      return fing * 1.1 + mute * 2.2 + (hi && hi - lo) * .8 + (fr.length ? lo * .45 : 0) + (5 - last) * .9 + first * .35 - open * .35 + (open && lo > 4 ? 3 : 0);
    }
    return (cache[a.key] = best);
  }

  /* ---- transpose ---- */
  const FLATKEYS = new Set([5, 10, 3, 8, 1]);
  function transpose(name, n, key) {
    if (!n) return name;
    let T = MIXED;
    if (key) { const r = /^([A-G][#b]?)(m(?!aj))?/.exec(key); if (r) { const k = (pc(r[1]) + n + (r[2] ? 3 : 0) + 24) % 12; T = FLATKEYS.has(k) ? FLAT : SHARP; } }
    return name.replace(/(^|\/|[(\[])([A-G][#b]?)/g, (_, a, r) => a + T[(pc(r) + n + 24) % 12]);
  }

  /* ---- song text ---- */
  const WORDS = 'intro\\w*|introdução|verses?|versos?|vers[ií]culo|chorus|refr[ãa]o|bridge|ponte|solo|outro|ending|final|fim|parte|part|pre-?\\s?chorus|post-?\\s?chorus|pr[ée]-?\\s?refr[ãa]o|dedilhado|riff|interlude|interl[úu]dio|primeira|segunda|terceira|quarta|coro|instrumental|coda|hook|tag|base|passagem|solinho|repete|repeat|violão';
  const SECT = new RegExp('^\\s*[\\[({]?\\s*(?:\\d+\\s*[ªºa]?\\s*)?(?:' + WORDS + ')(?![\\p{L}])', 'iu');
  const NOTE = /^(?:\(?\d+\s?x\)?|x\d+|\(?bis\)?|N\.?C\.?|[|%\-–—.,:;*/\\()[\]{}~>]+|[↓↑]+)$/i;
  const REP = /(?:^|[\s(\[])(\d+)\s?x(?=$|[\s)\]:,.])|(?:^|[\s(\[])x\s?(\d+)(?=$|[\s)\]:,.])/i;
  const repeats = s => { const m = REP.exec(s); const n = m ? +(m[1] || m[2]) : 1; return n > 1 && n < 9 ? n : 1; };
  const isTab = l => {
    const t = l.trim(); if ((t.match(/-/g) || []).length < 4) return false;
    const c = (t.match(/[-|\d\s~=]/g) || []).length; return c / t.length >= .72 && (/^[EBGDAebgda][#b]?\s*[|:\-\d]/.test(t) || /^\|/.test(t) || /-{4,}/.test(t));
  };
  const toks = l => { const r = []; let m; const re = /[^\s|]+/g; while ((m = re.exec(l))) r.push([m.index, m[0]]); return r; };
  function chordLine(l) {
    const t = toks(l); if (!t.length) return null;
    const k = t.map(x => isChord(x[1])), n = k.filter(Boolean).length; if (!n) return null;
    const rest = t.filter((x, i) => !k[i] && !NOTE.test(x[1]));
    if (rest.length && !(n >= 2 && rest.length <= n && rest.length <= 3 && /\s{2,}/.test(l))) return null;
    if (rest.length && rest.some(x => /[,!?'’]$/.test(x[1]))) return null;
    return t.map((x, i) => ({ at: x[0] + (k[i] ? x[1].indexOf(balance(x[1])) : 0), c: k[i] ? balance(x[1]) : null, x: k[i] ? null : x[1] })).filter(x => x.c || !/^[()[\]{}]+$/.test(x.x));
  }
  const expand = l => { let o = ''; for (const ch of l) o += ch === '\t' ? ' '.repeat(8 - o.length % 8) : ch; return o.replace(/\u00a0/g, ' ').replace(/\s+$/, ''); };

  function parse(text) {
    const L = String(text || '').replace(/\r\n?/g, '\n').split('\n').map(expand), out = [];
    let sec = null, blank = false; const push = b => { if (!sec) out.push(sec = { h: '', rep: 1, b: [] }); if (blank && sec.b.length) b.gap = true; blank = false; sec.b.push(b); };
    const open = h => { out.push(sec = { h: h, rep: repeats(h), b: [] }); };
    const kind = L.map(l => !l.trim() ? 'blank' : isTab(l) ? 'tab' : 'x');
    for (let i = 0; i < L.length; i++) {
      const l = L[i]; if (kind[i] === 'blank') { blank = true; continue; }
      // ChordPro directives
      let m = /^\s*\{\s*(\w+)\s*:?\s*([^}]*)\}\s*$/.exec(l);
      if (m) { const k = m[1].toLowerCase(); if (/^(soc|start_of_chorus)$/.test(k)) open('Chorus'); else if (/^(sov|start_of_verse)$/.test(k)) open('Verse'); else if (/^(c|comment)$/.test(k)) open(m[2]); continue; }
      const cl = kind[i] === 'x' ? chordLine(l) : null;
      // a tab block: the tab lines plus any chord or marking lines touching them
      let j = i, above = [];
      if (kind[i] !== 'tab') { while (j < L.length && kind[j] === 'x' && j - i < 3 && (chordLine(L[j]) || (/^[\s\dhpb/\\~^v↓↑PMx.*()|]+$/.test(L[j])))) j++; }
      if (kind[j] === 'tab') {
        const rows = []; let k = i, ch = [];
        for (; k < L.length && kind[k] !== 'blank'; k++) {
          if (kind[k] === 'tab') { rows.push({ t: L[k] }); continue; }
          const c = chordLine(L[k]);
          let nt = k; while (nt < L.length && kind[nt] === 'x' && nt - k < 3 && (chordLine(L[nt]) || /^[\s\dhpb/\\~^v↓↑PMx.*()|]+$/.test(L[nt]))) nt++;
          if (kind[nt] === 'tab' && nt > k) { rows.push({ t: L[k], c: c || undefined }); if (c) ch.push(...c); } else break;
        }
        if (rows.filter(r => !r.c).length >= 2) { push({ k: 'tab', rows, ch, rep: repeats(rows.map(r => r.t).join(' ')) }); i = k - 1; continue; }
      }
      // headings, with or without chords after them
      const whole = /^\s*[\[(](?!\s*[A-G][#b]?[^\p{Ll}]*[\])])([^\])]{2,40})[\])]\s*:?\s*$/u.exec(l);
      if (whole && !cl) { open(whole[1].trim()); continue; }
      if (SECT.test(l)) {
        const h = /^(\s*[\[(]?[^:\])]{2,34}[\])]?\s*:|\s*[\[(][^\])]{2,34}[\])])(.*)$/.exec(l), rest = h && h[2].trim(), rc = rest && chordLine(' '.repeat(h[1].length) + h[2]);
        if (h && !rest) { open(h[1].replace(/[\[\]():]/g, ' ').trim()); continue; }
        if (h && rc) { open(h[1].replace(/[\[\]():]/g, ' ').trim()); push({ k: 'ch', ch: rc, rep: repeats(rest) }); continue; }
        const t = toks(l), f = t.findIndex(x => isChord(x[1]));
        if (f > 0 && f <= 3 && t.slice(f).every(x => isChord(x[1]) || NOTE.test(x[1]))) { const c0 = chordLine(' '.repeat(t[f][0]) + l.slice(t[f][0])); open(l.slice(0, t[f][0]).replace(/[\[\]():]/g, ' ').trim()); push({ k: 'ch', ch: c0, rep: repeats(l.slice(t[f][0])) }); continue; }
        if (!h && l.trim().length <= 26 && t.length <= 4 && !/[,!?]$/.test(l.trim())) { open(l.trim().replace(/[\[\]():]/g, ' ').trim()); continue; }
      }
      // [C]inline chords
      const inl = l.match(/\[[A-G][^\]\s]{0,9}\]/g);
      if (inl && inl.some(x => isChord(x.slice(1, -1)))) {
        let t = '', ch = [], last = 0, re = /\[([A-G][^\]\s]{0,9})\]/g;
        while ((m = re.exec(l))) { if (!isChord(m[1])) continue; t += l.slice(last, m.index); ch.push({ at: t.length, c: m[1] }); last = re.lastIndex; }
        t += l.slice(last);
        if (!t.trim()) {
          const nx = L[i + 1];
          if (nx && kind[i + 1] === 'x' && !chordLine(nx) && !/\[[A-G]/.test(nx) && !SECT.test(nx)) { const sh = ch.map((c, q) => ({ at: c.at + ch.slice(0, q).reduce((s, d) => s + d.c.length + 2, 0), c: c.c })); push({ k: 'ly', ch: sh, t: nx, rep: repeats(nx) }); i++; }
          else push({ k: 'ch', ch, rep: repeats(l) });
        } else push({ k: 'ly', ch, t, rep: repeats(t) });
        continue;
      }
      if (cl) {
        const nx = L[i + 1];
        if (nx !== undefined && kind[i + 1] === 'x' && !chordLine(nx) && !/^\s*[\[({][^\])}]*[\])}]\s*$/.test(nx) && !(SECT.test(nx) && /:\s*$/.test(nx))) { push({ k: 'ly', ch: cl, t: nx, rep: Math.max(repeats(l), repeats(nx)) }); i++; }
        else push({ k: 'ch', ch: cl, rep: repeats(l) });
        continue;
      }
      if (kind[i] === 'tab') { push({ k: 'tab', rows: [{ t: l }], ch: [], rep: 1 }); continue; }
      push({ k: 'ly', ch: [], t: l, rep: repeats(l) });
    }
    // a file with an empty line after nearly every line has no verses to show
    const all = out.flatMap(s => s.b), gaps = all.filter(b => b.gap); if (gaps.length > all.length * .4) gaps.forEach(b => delete b.gap);
    return out.filter(s => s.h || s.b.length);
  }
  const chordsOf = p => { const s = new Set(); p.forEach(x => x.b.forEach(b => (b.ch || []).forEach(c => c.c && s.add(c.c)))); return [...s]; };

  /* text the way people paste it: optional title, artist, Key:, Capo: at the top */
  function readHeader(text) {
    const L = String(text || '').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').split('\n'), r = {}; let i = 0, plain = 0;
    for (; i < L.length && i < 14; i++) {
      const s = L[i].trim(); let m;
      if (!s) { if (plain) { let q = i; while (q < L.length && !L[q].trim()) q++; if (!/^(key|tom|capo|tempo|title|artist)\b/i.test((L[q] || '').trim())) break; } continue; }
      if ((m = /^\{?\s*(title|t|artist|subtitle|st|key|tom|capo|tempo|bpm|duration|time length)\s*:\s*(.*?)\s*\}?$/i.exec(s)) && !/^t$/i.test(m[1]) || (m = /^\{\s*(t)\s*:\s*(.*?)\s*\}$/i.exec(s))) {
        const k = m[1].toLowerCase(), v = m[2].replace(/^\[|\]$/g, '');
        if (/^t(itle)?$/.test(k)) r.title = v; else if (/artist|st|subtitle/.test(k)) r.artist = v; else if (/key|tom/.test(k)) { if (/^[A-G][#b]?m?$/.test(v)) r.key = v; } else if (k === 'capo') r.capo = parseInt(v, 10) || 0; else if (/tempo|bpm/.test(k)) r.tempo = parseInt(v, 10) || 0;
        plain = plain || 1; continue;
      }
      if (chordLine(L[i]) || isTab(L[i]) || SECT.test(s) || /^[\[({]/.test(s) || plain >= 2) break;
      if (!plain && !r.title) { r.title = s; plain = 1; } else if (!r.artist && plain === 1 && L[i - 1] && L[i - 1].trim()) { r.artist = s; plain = 2; } else break;
    }
    r.text = L.slice(i).join('\n').replace(/^\n+/, '').replace(/\s+$/, ''); return r;
  }
  /* "Am* = X 0 2 2 1 0 - (*Bm na forma de Am)": a song's own shapes, which also reveal the capo */
  function readShapes(text) {
    const shapes = {}, votes = {}, keep = [];
    String(text).split('\n').forEach(l => {
      const m = /^\s*([A-G]\S*?)\*?\s*=\s*((?:[xX\d]{1,2}\s+){5}[xX\d]{1,2}|[xX\d]{6})\s*(?:-\s*)?(?:\(\*?\s*([A-G]\S*)\s.*\))?\s*$/.exec(l);
      if (!m || !isChord(m[1])) { keep.push(l); return; }
      const f = (/\s/.test(m[2]) ? m[2].trim().split(/\s+/) : [...m[2]]).map(x => /x/i.test(x) ? -1 : +x);
      const an = analyse(m[1]), fits = f.every((x, i) => { const n = (TUNE[i] + x) % 12; return x < 0 || n === an.bass || an.iv.includes((n - an.root + 12) % 12); });
      if (fits) shapes[balance(m[1])] = f; // a mislabelled shape is worse than none
      if (m[3] && isChord(m[3])) { const d = (analyse(m[3]).root - analyse(m[1]).root + 12) % 12; votes[d] = (votes[d] || 0) + 1; }
    });
    const v = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
    return { text: keep.join('\n').replace(/\s+$/, ''), shapes, capo: v ? +v[0] : null };
  }
  g.Music = { readShapes, parse, analyse, shape, transpose, isChord, chordsOf, readHeader, pc, balance, chordLine, TUNE };
})(typeof window === 'undefined' ? globalThis : window);
