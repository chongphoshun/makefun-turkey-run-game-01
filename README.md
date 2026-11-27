[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/chongphoshun/makefun-turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/chongphoshun/makefun-turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

# Gobble Dash — Thanksgiving Escape

Built for [Make the best turkey escape game](https://make.fun/bounty/turkey-run-game-01) on [make.fun](https://make.fun).

**Bounty:** `turkey-run-game-01` — "Make the best turkey escape game" ($250 pot, top 20 share, free entry)
**Title:** Gobble Dash — Thanksgiving Escape v1: a turkey outruns the farmer for 1000 m

A one-screen 2D endless runner in raw canvas (no library, no assets, no
network): you are the turkey, the farmer is right behind you with a
pitchfork, and the oven is already hot. Run 1000 m through three zones —
farmyard, cornfield, forest & river — and you escape Thanksgiving dinner.
Get caught three times and you are the main course. Static files only —
open `game/index.html` in desktop Chrome and play. The live board for this
bounty is blind (scores not visible) and the Feed is empty, so there is no
live top-10 to study; the build follows the density pattern of past game
winners instead (multi-zone campaign, power-ups, difficulty choice,
collectibles, live HUD).

## How to play

1. Pick a difficulty on the title screen: **Santai** (slow, sparse),
   **Normal**, or **Gila** (fast, dense). Keys 1/2/3 work too.
2. Run right. **↑ / W / Space** jumps (twice — double jump), **↓ / S**
   slams down fast, **Shift / X** dashes (briefly invulnerable),
   **P** pauses, **M** mutes, **R** restarts, **Enter** starts.
   Mouse: every button on screen is clickable.
3. Jump the **oven**, the fence, the hay bale, the farmer's net and the
   guard dog. Run **under** the floating **carving knife** — jumping into
   it is how turkeys get carved. A knife never spawns right after a ground
   obstacle, so the two demands never contradict each other.
4. Collect **corn** (+25, pushes the farmer back), **acorns** (+15) and
   **pumpkin slices** (+50). Grab a **feather shield** (absorbs one hit)
   or a **run boost** (+35% speed).
5. Reach **1000 m** and you escape. Three hits — or the farmer closing the
   gap to zero — and you are caught. Best distance persists in
   localStorage.

## Systems

- **3 zones** (one every 300 m), each with its own palette, scenery and
  obstacle mix: farmyard (barn, oven-heavy), cornfield (corn rows, knives,
  nets), forest & river (pines, river band, guard dogs).
- **6 obstacle kinds**: hot oven, fence, hay bale, farmer's net, floating
  carving knife, chasing guard dog — plus the farmer himself, whose gap bar
  shrinks on every hit and recovers while you run clean.
- **3 collectibles + 2 power-ups**, all with real effects (score, gap,
  shield, speed).
- **3 difficulties** with different speed, spawn density and farmer pressure.
- **Speed ramps** with distance; score reconciles exactly as
  `10 × distance + 25 × corn + 15 × acorn + 50 × pumpkin + 150 per zone`.
- **WebAudio sounds** synthesised in code (jump, coin, hit, gobble, win) —
  no audio files, mutable, persisted.
- **Deterministic screenshots** (`?shot=…&seed=1`): every shot plays the
  real rules forward with the game's own autopilot (the same inputs a
  player has), so the frame is what a real game really looks like.

## Screenshots (deterministic, `?shot=…&seed=1`)

| File | Scene |
| --- | --- |
| `1-start.jpg` | Title over a live farmyard: GOBBLE DASH, 3 difficulty pills, MULAI LARI, turkey mid-jump, farmer behind, hot oven ahead |
| `2-play.jpg` | Mid-run in the cornfield: SKOR 4225, JARAK 382 m, 2 hearts, PETANI gap 71%, feather shield active, oven + corn + pumpkins |
| `3-rush.jpg` | Forest at 689 m: farmer right behind (gap 32%), guard dog ahead, oven, pines, shield power-up floating |
| `4-end.jpg` | LOLOS!: escaped at 1000 m, SKOR 10845, 2 lives left, MAIN LAGI + MENU |

Each shot is a real render of this code, read back visually before submit:
no clipped labels, no overlapping text, HUD legible, turkey + farmer clear.

## Play-test results (seed 1 — observed, not claimed vs any live board)

Headless full-run test with the in-game autopilot (same inputs a player
has), Node, seed 1 — full log in `playtest-autopilot-seed1.txt`:

- **Normal, seed 1: ESCAPED at 1000 m, score 10845, 2 lives left.**
- **Santai, seed 1: ESCAPED at 1000 m.**
- Gila, seed 1: caught at 816 m; normal, seed 7: caught at 521 m.
- Autopilot escape rate, Normal, seeds 1–12: **6/12 escaped** (seeds 1, 2,
  5, 6, 11, 12) — winnable, still challenging; a human sees the whole
  screen and times jumps, the autopilot only reacts 280 px ahead.
- Score reconciliation: **score == expected score on every run** (distance,
  pickups and zone bonuses add up exactly).
- 3-hit caught end verified: lives 3 → 2 → 0, phase `caught`.
- Browser play-test (VM Chrome, CDP — `shoot.mjs`): title → Gila pill
  click → start → jump lifts the turkey (y 520 → 288) → 20 s live play on
  Gila reaches 886 m with 1 life → pause → resume → mute toggles →
  restart resets → 3 forced hits → `caught` → fresh autopilot run →
  `escaped` at 1000 m → MENU returns to title. Every control live.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

or open `game/index.html` directly. `main.ts` (Node 22, stdlib only) copies
`game/` + `screenshots/` to `/output` and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # exit 0
```
