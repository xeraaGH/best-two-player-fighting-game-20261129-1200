# Tide & Ember — a two-player fighting game

[![make.fun bounty](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/xeraaGH/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/xeraaGH/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

An entry for the [make.fun bounty: Make the best two-player fighting game](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).

## The game

**Tide & Ember** — a duel on a tidal causeway at dusk. Two original fighters,
one keyboard:

- **BRINE, the Tide-Caller** — tall, slow, and long: a trident that out-ranges
  everything, a tidal-wave special that rolls down the causeway.
- **CINDER, the Ember Dancer** — short, fast, and close: quick jabs, a lunging
  ember-dash special, and the speed to slip inside the trident.

Best of 3 rounds, 60-second timer, hitstop, readable blocks, a special meter
that fills as you hit and block, and a K.O. banner when a round ends.

## Controls

| | P1 (Brine) | P2 (Cinder) |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S (or hold away) | ↓ (or hold away) |
| Jab | F | , |
| Heavy | G | . |
| Special (needs half meter) | H | / |
| Sweep | S + G | ↓ + . |
| Uppercut | W + G | ↑ + . |

Press **C** on the title screen to toggle a CPU opponent for P2, **M** to mute,
**R** for a rematch after the match ends.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No network, no build step — vanilla canvas + WebAudio, all art drawn
in code.

## Layout

- `game/` — the game: `index.html`, `css/style.css`, and `js/` split by job
  (`fighters.js` movesets, `combat.js` rules, `input.js` keys + CPU,
  `audio.js` synth SFX, `render.js` stage/fighters/HUD, `main.js` loop).
- `screenshots/` — 4 real renders from a headless-Chromium playtest.
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
