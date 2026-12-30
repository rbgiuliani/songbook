#!/usr/bin/env node
/* Run before every push to main. This repository is public, so nothing but the app may be in it. */
const { execSync } = require('child_process'), sh = c => execSync(c, { encoding: 'utf8' }).trim();
const ALLOWED = /^(\.gitignore|README\.md|CLAUDE\.md|index\.html|style\.css|app\.js|music\.js|sw\.js|manifest\.webmanifest|icon-(180|192|512)\.png|tools\/[\w-]+\.js|tests\/[\w.-]+\.(js|py)|\.claude\/skills\/[\w-]+\/SKILL\.md)$/;
const flaws = [], files = sh('git ls-files --cached --others --exclude-standard').split('\n');
files.filter(f => !ALLOWED.test(f)).forEach(f => flaws.push('not part of the app: ' + f + ' (a song, a picture of one, or a stray file?)'));
for (const f of ['app.js', 'music.js', 'sw.js']) try { sh('node --check ' + f); } catch (e) { flaws.push(f + ' has a syntax error'); }
if (!/shape problems 0 /.test(sh('node tests/music.test.js'))) flaws.push('chord shapes: see node tests/music.test.js');
try { const changed = sh('git diff --name-only origin/main -- index.html style.css app.js music.js manifest.webmanifest icon-180.png icon-192.png icon-512.png'), v = t => (/VERSION = '([^']+)'/.exec(t) || [])[1]; if (changed && v(sh('git show origin/main:sw.js')) === v(sh('cat sw.js'))) flaws.push('the app changed but VERSION in sw.js didn’t, so his iPad won’t be offered the update'); } catch (e) { flaws.push('couldn’t compare with origin/main: run git fetch first'); }
console.log(flaws.length ? flaws.map(x => 'FIX  ' + x).join('\n') : 'OK to publish'); process.exit(flaws.length ? 1 : 0);
