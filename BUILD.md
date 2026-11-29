# Tumbleyard — best-physics-sandbox-game-20261129-0300

An original 2D physics sandbox: build structures from beams, rods, balls,
wheels, crates, ropes, pins and boom balls, then knock them down again.
Four goals (star off its tower +50, ring the bell +40, park a wheel or ball
in the golden ring +60, snap 5 beams in one collapse +30), a parts budget,
wind and gravity controls, three loadable scenes (wobbly tower, bridge the
gap, catapult), and synth sound effects. No libraries, no network: plain
canvas + a hand-written Verlet engine, all art drawn in code.

## What it is

- `game/src/physics.js` — Verlet point-and-link engine: particles,
  breakable links (wood snaps, steel and rope hold), circle-vs-circle,
  circle-vs-segment and circle-vs-link collisions, wind, speed cap.
- `game/src/parts.js` — the part catalog (beam, rod, ball, wheel, crate,
  rope, pin, boom ball, star, welded crate tower, seesaw) and their costs.
- `game/src/world.js` — the yard, its static ramps/pedestal/post, the
  goal scene, scoring, bombs, and the three preset scenes.
- `game/src/render.js` — canvas drawing: sky, hills, stone pedestal,
  materials with grain, stress cracks, sparks, floating score text.
- `game/src/input.js` — mouse + keyboard: drag to lay beams/rods/ropes,
  click to drop parts, grab-and-fling, eraser with refund.
- `game/src/audio.js` — WebAudio synth (thuds, snaps, bell, fanfare, boom).
- `game/src/shots.js` — the four deterministic screenshot scenes.
- `game/src/main.js` — boot, HUD, toolbar wiring, fixed-timestep loop.
- `main.ts` — Node 22 stdlib only: copies `game/` + `screenshots/` to
  `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the
  kit's vendored `vendor/makefun-game.ts`. `serve.ts` is a local dev server.

## Practice-set results (headless Node simulation, 60 steps/s)

| Check | Result |
|---|---|
| Default scene sits untouched 10 s | score 0, 0 snaps, star stays on its tower (578,495) |
| Bomb dropped on the tower | score 80 — star + demolish (29 beams snapped) |
| Ball dropped on the bell / kicked at it | score 40 — bell goal, both ways |
| Wheel kicked toward the golden ring | score 60 — ring goal (also the cover shot) |
| Tower / bridge / catapult scenes idle 10 s | score 0, 0 snaps — nothing falls on its own |
| Ball dropped on a beam spanning a gap | rests on the beam, beam holds |
| `main.ts` run twice to two output dirs | `diff -r` identical — deterministic |
| Screenshots (real renders, Playwright headless shell) | 4 JPEGs, 1280×900, 122–129 KiB each, no console errors |
| Network references in `game/` | none — every file local, no `http(s):` anywhere |
| Dossier | 742,363 bytes (cap 1.5 MiB); output total 1.3 MiB |

## Screenshot scenes (`?shot=`, staged then frozen)

- `1-cover.jpg` — tower + star + ball perched on it, rope hung between
  pins, wheel parked in the golden ring, bell just rung (score 100).
- `2-build.jpg` — workshop: crate row, planks, rope between pins, wheel
  rolling in, ball dropping (score 0, 0 snaps).
- `3-collapse.jpg` — boom ball detonates on the tower: star flying, bell
  ringing, 29 beams snapped (score 120).
- `4-flight.jpg` — catapult: bomb mid-air over the seesaw, ball on the
  arm, tower + star waiting (score 0, 1 rod snapped by the blast).

## Physics notes (what broke, and the fixes)

- Loose crates balance corner-on-corner and tip themselves over on
  rounding noise, so the goal tower is one welded part
  (`makeCrateTower`: shared corner particles, cross-braced cells) that
  stands like a table until it is hit or bombed.
- Parts must start exactly at their resting distance (5 px above a
  surface for a 5 px corner), or the first step shoves them at 300 px/s.
- Impact speeds are px per step, not px/s — the first impact thresholds
  (140 px/step) could never fire, so bombs never detonated and the bell
  never rang; thresholds are now 1.5–2.7 px/step.
- Resting contacts are inelastic below 1.2 px/step, or a stack jiggles
  itself apart one bounce at a time.
- The catapult was first pinned by its end and swung like a pendulum
  into the scenery; it is now a seesaw pivoted on its fixed middle
  particle (`makeSeesaw`).
- The bell is a real fixed particle, not just a drawing, so a ball
  thrown at it really hits it.
- The wheel was two particles joined by a rest-0 link that snapped on
  step 1; it is now a single rolling circle.
