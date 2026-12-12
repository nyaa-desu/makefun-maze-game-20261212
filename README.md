# Wren and the Sunken Court

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/nyaa-desu/makefun-maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/nyaa-desu/makefun-maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

*A lantern-lit maze game for the make.fun "best maze game" bounty. Pure
static files, no build step, no network requests, no assets — every stone,
sound and sunbeam is drawn and synthesised in code.*

## The story

The palace sank in a single night, and its five courts went dark beneath
the water. You are **Wren**, the lantern-keeper's apprentice, sent down
with one lamp, a pocket of chalk and a compass that points at dawn.
Relight each court by escaping through its **Dawn Gate** — before your
oil runs out, and before the **Pale Wardens** find you.

## How to play

Cross each flooded court and reach the glowing Dawn Gate. Brass doors bar
the way; each wants a brass key hidden somewhere in the court before it.
The **parchment map** on the right inks itself in as you explore — the
gold sun is the Dawn Gate once seen, gold diamonds are keys, brass
squares are doors, crosses are your chalk marks.

Your lantern burns **oil** constantly, and three times faster wading
deep water, so a wrong turn is never free: at zero oil the dark sends
you back to the court entrance (your map, chalk and opened doors are
kept). Oil flasks refill the lamp. Every court is **timed and counted**
— court time, total time, steps, deaths — and rated S/A/B/C against par.

### Tools that change the route

- **Chalk** (Space) — mark dead ends and junctions; marks show on the map.
- **Compass pulse** (C) — burn a little oil for a needle pointing at the Dawn Gate.
- **Sprint** (Shift) — outrun a warden's gaze while stamina lasts.
- **Click to walk** — click any corridor and Wren pathfinds there.

### Hazards

- **Pale Wardens** patrol with visible sight cones; caught, you restart
  the court with less oil.
- **Sluice gates** bar passages on a timer — wait for their hour, or reroute.
- **Cracked floors** crumble behind you, closing the way back.
- **Deep water** slows Wren and drinks her oil.

## The five courts

| Court | Name | Size | Keys | Wardens | New trouble |
|---|---|---|---|---|---|
| I | The Drowned Vestibule | 15×13 | 1 | 0 | the lantern, the map, the first key |
| II | Gallery of Bells | 19×15 | 2 | 1 | a patrolling Pale Warden, cracked floors |
| III | The Sluiceworks | 23×17 | 2 | 2 | timed sluice gates, deep water |
| IV | Court of the Pale King | 27×19 | 3 | 3 | three keys, three wardens |
| V | The Dawn Stair | 31×21 | 3 | 4 | everything, at once |

Each court is procedurally carved (seeded recursive backtracker with
braided loops, so there is always more than one route) and guaranteed
solvable in key order: every key hides in the region reachable before
its door.

**Content counts:** 5 named courts · 11 brass keys and doors · 3 player
tools (chalk, compass, sprint) plus click-to-walk · 4 hazard types
(wardens, sluices, cracked floors, deep water) · 25 oil flasks · 5
keeper's sayings · 14 synthesised sounds · best times saved locally.

## Controls

- **WASD / arrow keys** — walk (hold to keep moving, tap to turn corners)
- **Mouse click** — pathfind to a corridor; click menu buttons
- **Shift** — sprint · **Space** — chalk mark · **C** — compass pulse
- **P / Esc** — pause · **R** — restart court · **M** — mute · **Enter** — confirm

## Running it

Serve `game/` with any static file server and open `index.html`, e.g.
`python3 -m http.server -d game 8080`. It plays fully offline.

## Source layout

One clear job per file under `game/src/`:

- `config.js` — palette, tuning, time formatting, ratings
- `random.js` — seeded PRNG and per-cell hashing
- `maze.js` — court generation (carve, braid, keys/doors) and BFS pathfinding
- `levels.js` — the five courts and the keeper's sayings
- `state.js` — simulation: movement, oil, doors, sluices, wardens, scoring
- `input.js` — keyboard and mouse
- `audio.js` — procedural WebAudio sound bank
- `render.js` — the lantern-lit court: stone, water, gate, wardens, Wren
- `minimap.js` — the parchment map that fills as you explore
- `hud.js` — counters panel and all menu/result screens
- `shots.js` — deterministic screenshot staging (`?shot=cover|sluice|court|dawn`)
- `main.js` — loop and wiring

`main.ts` hands the game in: it copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with the vendored make.fun
library (`MAKEFUN_OUTPUT_DIR=out node main.ts` locally).
