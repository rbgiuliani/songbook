#!/usr/bin/env node
/* Turns a song sheet into the block Songbook accepts, and checks it. See .claude/skills/add-song/SKILL.md for the sheet format.
   node tools/song.js sheet.txt [more.txt] > block.json     (the report goes to the screen, the block to the file) */
require('../music.js');
const M = globalThis.Music, fs = require('fs'), say = (...a) => console.error(...a);
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const secs = v => { const m = /^(?:(\d+):)?(\d+)$/.exec(v || ''); return m ? (+m[1] || 0) * 60 + +m[2] : 0; };
let bad = 0; const songs = [];
for (const file of process.argv.slice(2)) {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n'), cut = raw.indexOf('\n---\n');
  if (cut < 0) { say(file + ': no --- line between the details and the song'); bad++; continue; }
  const d = { shapes: {}, notes: [] }; let into = null;
  raw.slice(0, cut).split('\n').forEach(l => {
    const m = /^(title|artist|key|capo|tempo|length|intro|notes|shapes):\s*(.*)$/i.exec(l);
    if (m) { into = m[1].toLowerCase(); if (into === 'notes') { if (m[2]) d.notes.push(m[2]); } else if (into !== 'shapes') d[into] = m[2].trim(); }
    else if (into === 'notes') d.notes.push(l); else if (into === 'shapes' && l.trim()) { const [c, f] = l.trim().split(/\s+/); d.shapes[c] = f; }
  });
  const text = raw.slice(cut + 5).replace(/^\n+|\s+$/g, ''), P = M.parse(text), used = M.chordsOf(P), flaws = [], look = [];
  if (!d.title) flaws.push('no title');
  if (!used.length) flaws.push('no chords found');
  const inside = text.split('\n').filter(l => !/^\s*\[[^\]]*\]\s*$/.test(l) || M.isChord(l.trim().slice(1, -1))).flatMap(l => [...l.matchAll(/\[([^\]]+)\]/g)].map(m => m[1])).filter(c => !M.isChord(c));
  if (inside.length) flaws.push('chord names it can’t read: ' + [...new Set(inside)].join(', '));
  used.forEach(c => { if (!M.shape(c) && !d.shapes[c]) flaws.push('no shape for ' + c); });
  for (const [c, f] of Object.entries(d.shapes)) {
    if (!M.isChord(c) || !/^[x\d]{6}$/i.test(f || '')) { flaws.push('shape line not understood: ' + c + ' ' + f); continue; }
    const a = M.analyse(c), n = [...f].map((x, i) => /x/i.test(x) ? null : (M.TUNE[i] + +x) % 12), out = n.filter(x => x !== null && x !== a.bass && !a.iv.includes((x - a.root + 12) % 12));
    if (out.length) flaws.push('the shape for ' + c + ' (' + f + ') has a note that isn’t in the chord: read it again');
    if (!used.includes(c)) look.push('shape given but never used: ' + c);
  }
  const lines = P.flatMap(s => s.b).filter(b => b.k === 'ly'), bare = lines.filter(b => !b.ch.length).length;
  if (bare) look.push(bare + ' of ' + lines.length + ' sung lines have no chord: check that’s right');
  say('\n' + (d.title || file) + (d.artist ? ', ' + d.artist : '')); say('  ' + used.length + ' different chords, ' + P.reduce((n, s) => n + s.b.reduce((k, b) => k + b.ch.filter(c => c.c).length, 0), 0) + ' placed, ' + lines.length + ' sung lines, sections: ' + (P.map(s => s.h).filter(Boolean).join(' / ') || 'none'));
  flaws.forEach(x => say('  FIX  ' + x)); look.forEach(x => say('  LOOK ' + x)); if (!flaws.length) say('  OK'); bad += flaws.length;
  const s = { id: slug((d.title || '') + ' ' + (d.artist || '')), title: d.title, artist: d.artist || '', key: d.key || '', capo: parseInt(d.capo, 10) || 0, tempo: parseInt(d.tempo, 10) || 0, length: secs(d.length), notes: d.notes.join('\n').trim(), shapes: d.shapes, text, updated: Date.now() };
  if (d.intro) s.intro = secs(d.intro); songs.push(s);
}
if (!songs.length || bad) { say('\nNo block written: ' + (bad || 'nothing') + ' to fix.'); process.exit(1); }
console.log(JSON.stringify({ app: 'songbook', songs }));
