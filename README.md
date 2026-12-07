# Starfall Frontier

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/fmx951066688-rgb/make-fun-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/fmx951066688-rgb/make-fun-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A complete space exploration game, entered in [make.fun's best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). It runs offline in a desktop browser from static files — no build step, no network requests.

## The game

Pilot the survey ship **Wayfarer** across the Helios system. Chart all seven worlds, mine their ore, uncover the derelict freighter, the ancient artifact and the comet drifting between them — and bring the survey home to Meridian Station before your fuel runs out.

- **Fly with inertia**: WASD or arrow keys thrust, the ship drifts; click anywhere (or on a planet, station or anomaly) to set an autopilot course.
- **Survey**: hold **E** near an uncharted world to scan it. Each world is a different kind of place — ocean, desert, ice, volcanic, gas giant, rocky, toxic, jungle.
- **Mine**: hold **Space** near a charted world that still holds ore.
- **Survive**: fuel drains on thrust (scoop it from a gas giant's atmosphere, or refuel at a station), asteroids damage the hull, and the star's corona burns.
- **Trade**: dock at a station (**D**, or drift in slowly) to refuel, repair and sell ore for credits.
- **Win**: chart all seven worlds, then dock at Meridian Station to file the survey. **Lose**: hull breach, or adrift out of fuel.
- A ship log records everything found; a system map, fuel/hull bars, survey progress and mission clock are always on screen. Sounds are synthesized live with WebAudio (**M** toggles them); **P** pauses.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static server and open `game/index.html`.

## Shots

The screenshots in `screenshots/` are real renders of the game's own code, staged by `game/src/shots.js` behind `?shot=start|cruise|scan|victory` (fixed seed `starfall-7`, the autopilot playing the real rules forward):

| file | scene |
| --- | --- |
| `1-title.jpg` | title screen over the live system |
| `2-cruise.jpg` | mid-run: two worlds charted, en route to the next |
| `3-scan.jpg` | a scan ring mid-sweep over a volcanic world |
| `4-victory.jpg` | mission complete — all seven worlds charted |

## Layout

- `main.ts` — the entry program (Node 22): copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `game/index.html` — the page; `game/src/` holds the game, one file per job: `config.js` (tuning and names), `random.js` (seeded RNG), `world.js` (system generation and orbits), `ship.js` (physics and stores), `input.js` (keyboard and mouse), `audio.js` (synthesized sound), `game.js` (rules, objectives, log), `render.js` (all drawing), `shots.js` (screenshot scenes), `main.js` (bootstrap).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — the four entry screenshots.
- `serve.ts` — a tiny static server for local play-testing.

## License

MIT — see [LICENSE](LICENSE).
