# Songbook

A guitar songbook for the iPad. It installs from Safari, works offline and keeps every song on the device.

This repository holds only the app. It contains no songs, and `.gitignore` keeps song files out.

## Install on an iPad

1. Open the app's address in Safari.
2. Tap Share, then **Add to Home Screen**.
3. Open Songbook from the new icon, then open your song file.

Install before adding songs. Safari and the Home Screen app keep separate storage.

## Files

- `music.js`: reads chord names, works out chord shapes, transposes and parses song text
- `app.js`: song list, reader, editor, backup
- `sw.js`: offline copy and updates
- `tests/`: `node tests/music.test.js` and `python3 tests/app_test.py`

## Release an update

Change `VERSION` in `sw.js` in the same commit. Installed copies then offer the update. Songs are stored separately and aren't touched.
