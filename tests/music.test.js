require('../music.js'); const M = globalThis.Music, A = require('assert');
const ok = n => { const s = M.shape(n), a = M.analyse(n); if (!s) return 'none'; const fl = s.map((f, i) => f < 0 ? null : (M.TUNE[i] + f) % 12).filter(x => x !== null);
  const set = new Set(a.iv.map(i => (a.root + i) % 12)); if (a.bass !== null) set.add(a.bass); const low = a.bass === null ? a.root : a.bass;
  if (fl[0] !== low) return 'bass'; if (fl.some(x => !set.has(x))) return 'extra'; for (const i of a.need) if (!fl.includes((a.root + i) % 12)) return 'missing ' + i;
  const p = s.filter(x => x > 0); if (p.length && Math.max(...p) - Math.min(...p) > 3) return 'stretch'; return ''; };
const iv = (n, e) => A.deepStrictEqual(M.analyse(n).iv.slice().sort((a, b) => a - b), e, n);
iv('C', [0, 4, 7]); iv('F7M', [0, 4, 7, 11]); iv('A7+', [0, 4, 7, 11]); iv('AM7', [0, 4, 7, 11]); iv('C#m7+', [0, 3, 7, 11]); iv('Abº', [0, 3, 6, 9]); iv('E7(4)', [0, 5, 7, 10]); iv('E7(4/9)', [0, 2, 5, 7, 10]);
iv('C7(b9)', [0, 1, 4, 7, 10]); iv('C7(9-)', [0, 1, 4, 7, 10]); iv('D7/9+', [0, 3, 4, 7, 10]); iv('G7+', [0, 4, 7, 11]); iv('E9/7', [0, 2, 4, 7, 10]); iv('A7/6', [0, 4, 7, 9, 10]); iv('D5(9)', [0, 2, 7]); iv('D5(7M/9)', [0, 2, 7, 11]);
iv('Ab7(11+)', [0, 4, 6, 7, 10]); iv('G7(13)', [0, 4, 7, 9, 10]); iv('D#5-', [0, 4, 6]); iv('Bm7(b5)', [0, 3, 6, 10]); iv('F7(b9/13)', [0, 1, 4, 7, 9, 10]); iv('D6/9', [0, 2, 4, 7, 9]); iv('Esus4', [0, 5, 7]); iv('C9', [0, 2, 4, 7]); iv('Eaug', [0, 4, 8]);
A.strictEqual(M.analyse('E7/9').bass, null); A.strictEqual(M.analyse('Bbm7/Eb').bass, 3); A.strictEqual(M.transpose('D/F#', 2, 'D'), 'E/G#'); A.strictEqual(M.transpose('C', 3, 'C'), 'Eb'); A.strictEqual(M.transpose('E7(4)', -4, 'E'), 'C7(4)');
for (const w of ['Ela', 'Amor', 'Dad', 'Baby', 'Eu', 'Go', 'Ah']) A(!M.isChord(w), w);
let p = M.parse('[Verse 1]\nC      G\nla la la la\n\nIntro 2x: D  G  A7\n\nE|--0--2--|\nB|--1--3--|\n\n(refrão)\nEm\noh oh\n[C]la [G7]la'); A.deepStrictEqual(p.map(s => [s.h, s.rep, s.b.map(b => b.k).join()]), [['Verse 1', 1, 'ly'], ['Intro 2x', 2, 'ch,tab'], ['refrão', 1, 'ly,ly']]);
let h = M.readHeader('My Song\nSome One\nKey: G\nCapo: 2\n\nG   D\nla la'); A.deepStrictEqual([h.title, h.artist, h.key, h.capo, h.text], ['My Song', 'Some One', 'G', 2, 'G   D\nla la']);
const roots = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'Ab', 'A', 'Bb', 'B'], bad = [];
for (const r of roots) for (const q of ['', 'm', '7', 'm7', '7M', 'm7+', 'sus4', '7(4)', '4', '9', 'm9', '7(9)', '7(b9)', '7(#9)', '7(13)', '6', 'm6', 'º', '5', 'm7(b5)', '7(4/9)', '6/9', 'aug', 'm7(11)', '7(11+)', '7M(9)']) { const e = ok(r + q); if (e) bad.push(r + q + ' ' + e); }
for (const r of roots) for (const b of ['C', 'D', 'E', 'F#', 'G#', 'Bb', 'B', 'F', 'G', 'A']) for (const q of ['', 'm', '7']) { const e = ok(r + q + '/' + b); if (e) bad.push(r + q + '/' + b + ' ' + e); }
console.log('shape problems', bad.length, bad.slice(0, 20)); module.exports = { ok };
console.log(['C#m7+', 'G4/B', 'A5(9)', 'E7(4/9)', 'D7/9+', 'Bbm7/Eb', 'F7M/A', 'G7/9+', 'A#°', 'C9', 'Em/F', 'A7(4)', 'C7(b9)', 'Ab7(11+)', 'F6', 'A7/G'].map(c => c + ' ' + (M.shape(c) || []).map(x => x < 0 ? 'x' : x).join('')).join(' | '));
