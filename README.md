# tumbleworks-physics-sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/jikakuwe-byte/tumbleworks-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/jikakuwe-byte/tumbleworks-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleworks — a physics sandbox that plays offline in a desktop browser. Build with planks, crates, balls and wheels on a small verlet engine written for this entry: planks snap, crates tumble, bridges sag. Bridge the canyon and roll the marble onto the golden pad, topple the crate tower off its shelf, or just drop the wrecking ball and watch the workshop fall apart.

- A build/spawn toolbar (grab, balls, bouncy ball, crates, drag-to-draw planks, wheels, bombs, wrecking ball, pins, erase), a gravity slider, pause, and three modes: Free Play, Bridge the Gap, Topple the Tower.
- Weight that reads true: parts stack, roll, swing and break; a bomb goes off with a boom; a finished challenge ends in confetti.
- Synthesized WebAudio sounds (no sound files) and all art drawn in code on canvas — no image, font or network requests at all.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` from any static server. Play with mouse / touch (drag parts, draw planks) or keyboard (1–0 tools, Space pauses, C clears, R resets, M mutes).

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=7ap5s6yb&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
