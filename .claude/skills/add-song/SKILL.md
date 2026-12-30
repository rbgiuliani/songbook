---
name: add-song
description: Turn a photo, screenshot or pasted text of a song into a block Ricardo pastes into Songbook. Use when he sends a picture of a song, a songbook page or a chord sheet, or says "add this song".
---

# Add a song

He sends a picture. He gets back one block to copy, and a line or two on anything you weren't sure of.

## 1. Read it

Photos are often sideways and curved. Rotate them, then crop and enlarge each part, and read the enlarged parts: the title, the fingering diagrams, then the chords and words a few lines at a time. Two photos can be one song; go by the page numbers and the text, and ask only if you can't tell.

Copy only what is on the page. If a word or chord can't be read, don't fill it in from memory: mark your best reading and tell him.

## 2. Write the sheet

In a temporary folder outside this repository (`mktemp -d`), one text file per song:

```
title: Song Title
artist: Artist
key: G
capo: 2
notes: From the songbook, page 12.
shapes:
Bm7 x2423x
G6 3x243x
---
[Verse 1]
La la [Bm7]la la, la la [G6]la

[Chorus]
[Bm7]Oh, oh
```

- **Each chord goes right before the syllable it sits over**, inside the word if needed: `sam[Bb7(9)]binha`. A chord after the last word goes at the end of the line. Follow the page, not the melody: a chord printed at the start of a word stays there.
- Leave out what the page doesn't give: `key`, `capo`, `tempo`, `length` (3:25), `intro` (0:12), `notes`, `shapes`.
- `artist` is who the page or he names; if it gives only composers, use them. `key` may come from the key signature and the last chord. A song with two titles is `First Title (Second Title)`.
- Break lines by phrase, not where the page ran out of room. Join words the page stretched with dashes. Keep an empty line between verses.
- Beat marks (`/ / /`) stay out of the text. Put the timing in the notes in one sentence.
- Stacked chord names go on one line: 7 over 4 with a 9 is `A7(4/9)`; 6 over 9 is `Bb6(9)`. If the page prints one chord two ways, use one name for both.
- `shapes` are the fingerings printed on the page, low E to high e, `x` for a string not played. A roman numeral beside a diagram is the fret of its first row.
- Two languages: one song, a section for each.
- Staff notation is left out; the app can't show it. Say so. If it has repeat or coda signs, put the playing order in the notes.

## 3. Check it

`node tools/song.js sheet.txt > block.json`. Fix every `FIX`. A shape with a wrong note nearly always means the diagram was misread, so look at the picture again. Then compare your sheet with the enlarged picture once more, chord by chord.

## 4. Hand it over

Put the contents of `block.json` in one `json` code block, exactly as the tool wrote it, so he can copy it with one tap. Then: in Songbook, **Add**, **Paste a song**. Say what you weren't sure of, and what you left out. Pasting a corrected block again updates the same song.

Several songs go in one block: give the tool all the sheets.

Then delete the temporary folder. Never commit a sheet, a block or a picture.
