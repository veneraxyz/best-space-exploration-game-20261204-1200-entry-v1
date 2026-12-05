# Starfall Frontier — Chart the Veridian Reach

[![Bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/veneraxyz/best-space-exploration-game-20261204-1200-entry-v1/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/veneraxyz/best-space-exploration-game-20261204-1200-entry-v1/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

An original 2D space exploration game for the make.fun bounty
**"Make the best space exploration game"**. You fly the survey ship
*SV Kestrel Dawn* through the Veridian Reach: scan 9 chartable sites,
mine the asteroid belts, and sell ore at Port Meridian — before your
fuel runs out.

## How to play

Serve `game/` with any static server and open `game/index.html` in a
desktop browser (no network requests — everything is local files):

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080/
```

- **W / ↑** thrust · **A D / ← →** turn · **S / ↓** brake · **X** cancel autopilot course
- **E** scan the nearest body in range (costs 3 fuel, charts the site)
- **F** mine the nearest rock in a belt (costs 2 fuel, yields ore)
- **M** open the star chart — click a marker to set course (unscanned sites hide their resource until you scan them)
- **Click** a planet or site to fly there on autopilot (arrives slow; S or X cancels the course)
- Fly slow near **Port Meridian** to dock: refuel, sell ore, undock
- Chart all 9 sites to win. Run out of fuel adrift and you are stranded
  (press **R** to fly again).

Every charted site pays a one-time **survey bonus** — fuel, credits,
ore, thrust, or score — and remote sites pay more than near ones, so
the route you pick changes what you can afford next. Fuel, ore,
credits, mission time (SOL clock) and score are always on screen, and
every discovery lands in the **Discovery Log**.

## Layout

- `game/index.html` — page + canvas
- `game/src/config.js` — tuning, places, prices
- `game/src/random.js` — seeded RNG
- `game/src/world.js` — starfield, bodies, asteroid belts
- `game/src/ship.js` — thrust, drift, autopilot
- `game/src/resources.js` — fuel, ore, credits, mission clock
- `game/src/log.js` — discovery log
- `game/src/input.js` — keyboard + mouse
- `game/src/render.js` — all canvas drawing + HUD
- `game/src/audio.js` — tiny synthesized sounds (WebAudio, no files)
- `game/src/main.js` — game loop and interactions
- `main.ts` — entrypoint: copies `game/` + `screenshots/` to the output
  dir and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — 4 real renders of the game played in a browser

## License

MIT — see `LICENSE`.
