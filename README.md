# makefun-physics-sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Europeowz/makefun-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Europeowz/makefun-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleyard — an original 2D physics sandbox: build structures from beams, rods, balls, wheels, crates, ropes, pins and boom balls, then knock them down again. Four goals (star off its tower +50, ring the bell +40, park a wheel or ball in the golden ring +60, snap 5 beams in one collapse +30), a parts budget, wind and gravity controls, three loadable scenes (wobbly tower, bridge the gap, catapult), and synth sound effects. No libraries, no network: plain canvas + a hand-written Verlet engine, all art drawn in code.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Node 22.18 or later, standard library only. `main.ts` copies `game/` + `screenshots/` to the output directory and writes `dossier.json`; `node serve.ts` serves `game/` locally to play it in a desktop browser.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ghde83b6&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
