# wordrop

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/nycthyraxo-oss/wordrop/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/nycthyraxo-oss/wordrop/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Wordrop — letters rain from the sky; catch them, stack them, spell words
before the tower reaches the top. A complete word game for make.fun's
"Build a Word Game People Want to Play" bounty ($100, deadline 7 Dec 2026
03:00 WIB).

## How to play

- A letter tile falls from the sky, one at a time. Steer it with **← →**
  (or **A / D**), or click a column to send it there. **↓ / S** drops it faster.
- When a tile lands it locks and stacks. Click landed tiles to pick them for
  a word: taps must touch the last picked tile (up, down, left, right), 3 to
  7 letters. Tap the last picked tile again to undo it.
- Press **Enter** (or the SUBMIT button) to spell the word. A real word pops
  its tiles off the tower and scores: longer words and rarer letters pay
  more. Clearing words back-to-back grows a combo multiplier (up to x2.5).
  A word that is not in the dictionary shakes, costs your combo, and the
  tiles stay.
- Every 5 words the level rises and the letters fall faster.
- If the tower touches the red **TOP LINE**, the game is over.

Vowels glow amber, consonants glow teal, so the shape of a word is visible
at a glance. Sounds are synthesized WebAudio blips (M mutes). H opens the
how-to panel, Esc clears your pick, R restarts after game over.

## Files

- `game/index.html` — the page; canvas only, system fonts, zero network requests.
- `game/src/main.js` — boot, fixed-step loop, screen flow, selftest (`?selftest=1`).
- `game/src/board.js` — game state: grid, falling tile, selection, submit/score/combo/level, game over, autopilot word finder.
- `game/src/letters.js` — letter rain: weighted draw (Scrabble-like frequencies) and vowel test.
- `game/src/words.js` — bundled dictionary: 1,430 common English words, 3–7 letters, plus scoring.
- `game/src/input.js` — keyboard and pointer controls, hit-tested against the drawn layout.
- `game/src/render.js` — all Canvas 2D drawing, layout math, and clear/land effects.
- `game/src/sound.js` — synthesized WebAudio blips, no audio files.
- `game/src/shots.js` — screenshot staging: plays the real rules forward with an autopilot.
- `game/src/config.js` — tuning: board size, fall speed, scoring, palette.
- `game/src/random.js` — seeded RNG (mulberry32).
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots: `?shot=cover|howto|action|end` (add `&seed=N` to fix the rain).
Rules check: open `?selftest=1` and read `window.__selftest`.

## Build the dossier

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node cli/makefun.mjs check --kit <kit> --repo <repo>
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=275f2ky9&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
