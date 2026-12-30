# Songbook

Ricardo's own guitar song app for his iPad. Live at https://rbgiuliani.github.io/songbook/, published from `main` within a minute or two of a push.

## What did he bring?

| He brings | Do this |
|---|---|
| A photo, screenshot or link of a song | the `add-song` skill. He gets back a block to paste into the app. No commit, no pull request |
| Something in the app that bothers him | find the cause, fix it, test it, publish it. § Changing the app |
| An idea | save it as an idea in kido (`projects/p_music/` in `rbgiuliani/kido-os`), say so, and stop there until he picks it |
| A change to how a screen looks | show him a before and after picture and wait for his yes. In kido, `core/teams/design/CLAUDE.md` is his design team |

## What never changes

- **This repository is public. No song goes in it:** no lyrics, no song file, no screenshot that shows one, no real song in a test. Work on songs in a temporary folder outside the repository.
- **His songs live only on his iPad** and in the backups he makes. An update must never touch them.
- **He plays with the iPad on a stand, singing, both hands busy.** Judge every screen from there.
- He reads chords and words. Full note-by-note tab is too complex for him.
- Many of his songs are Brazilian. `F7M`, `A7+`, `Abº`, `C7(9-)` and `A7(4/9)` are normal names.

## Changing the app

1. `git fetch`, then change the code. Plain HTML, CSS and JavaScript; no build step.
2. Raise `VERSION` in `sw.js`. That is what offers him the update.
3. `node tools/release-check.js` and `python3 tests/app_test.py` (needs Playwright with Chromium; run in Safari's engine too when you can get it). Both must pass.
4. Get it onto `main` (from a thread: a pull request you merge once the checks pass), then check that the Pages deployment for that commit succeeded.
5. Tell him: close the app, open it again, tap **Use it now**. Say what you couldn't test on a real iPad.

## Where things are

- `music.js`: chord names, chord shapes, transposing, reading song text
- `app.js`: song list, reader, scroll timing (`build`), chord spacing (`hang`), editor, backup, pasting
- `style.css`, `index.html`, `sw.js` (offline copy and updates)
- `tools/song.js`: checks a song sheet and makes the block he pastes

The project's direction, decisions and open ideas are in kido, `projects/p_music/`.
