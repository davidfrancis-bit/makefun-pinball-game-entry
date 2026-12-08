# Lantern Alley Pinball

[![make.fun](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/davidfrancis-bit/makefun-pinball-game-entry/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/davidfrancis-bit/makefun-pinball-game-entry/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)

An original neon night-market pinball game, built for the
[make.fun "Make the best pinball game" bounty](https://make.fun/bounty/best-pinball-game-20261208-1600).
It runs entirely offline in a desktop browser from static files — no network
requests, no libraries, plain canvas 2D and WebAudio bleeps generated in code.

## How to play

Open `game/index.html` (or serve `game/` with any static server) and press
Enter to start.

- **Z / ←** — left flipper · **/ / →** — right flipper (mouse/touch: press the
  left or right half of the table)
- **Hold SPACE** to charge the plunger, release to launch (full power can hit
  the 1000-point skill shot at the top of the lane)
- **3 balls per game**, with an 8-second ball save on each fresh ball

## The table

- **3 pop bumpers** (100 pts each) and **2 slingshots** above the flippers
- **5 paper-lantern targets** — light them all to start **Festival
  Multiball** (3 balls, 5000-point jackpot on the ramps)
- **Dragon and Phoenix ramps** (500 pts) — chain them within 6 seconds for
  combo bonuses and to raise the multiplier up to 4x
- **3 rollover lanes** — light all three to raise the multiplier
- **Spinner**, inlane/outlane guides, and a drain that ends the ball

## Layout

- `game/index.html` — the page; `game/src/main.js` — game loop and state
  machine; `physics.js` — ball, flipper and collision math; `table.js` —
  table geometry; `scoring.js` — points, combos, multiball and ball save;
  `render.js` — canvas drawing; `input.js` — keyboard/mouse/touch;
  `audio.js` — synthesized WebAudio sounds; `shots.js` — deterministic
  screenshot states
- `tests/` — logic tests, run with `node --test tests/*.test.js`
- `tools/screenshot.mjs` — serves `game/` and captures the screenshots in
  `screenshots/` with headless Chrome (Playwright)
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `/output/dossier.json` (run: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`)

## License

MIT — see [LICENSE](LICENSE).
