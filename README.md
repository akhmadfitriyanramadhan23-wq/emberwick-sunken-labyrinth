# emberwick-sunken-labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/akhmadfitriyanramadhan23-wq/emberwick-sunken-labyrinth/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/akhmadfitriyanramadhan23-wq/emberwick-sunken-labyrinth/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**EMBERWICK: The Sunken Labyrinth** — a lantern-lit maze campaign. Six flooded
mazes, one lantern, and every warden in the dark wants both. Steal the coloured
keys, mind the vision cones, and reach the green exit gate before your oil and
your clock run out.

![Mid-chase in the Lantern-Eater's Court](screenshots/1-chase.jpg)

## The campaign, counted

- **6 named levels**, growing 21×15 → 33×21, each with its own palette and objective:
  The Drowned Vestibule, The Silt Galleries, The Lantern-Eater's Court,
  The Bell Cisterns, The Ember Vaults, The Sunken Throne.
- **17 named wardens** (Warden Pell, Sister Vex, the Lantern-Eater, Captain Mire…)
  with patrol / suspicious / chase states, vision cones, a filling detection eye,
  hearing, memory, and spoken barks. Hounds smell your sprint; the Lantern-Eater
  drinks your oil while it watches you.
- **3 coloured keys + matching doors** per deep level — the exit gate stays locked
  until you hold every key, and keys are spread so each forces a different route.
- **Fog of war + a minimap that fills as you explore** (M for the big map), lantern
  radius and oil that drain in real time, refilled from oil flasks.
- **A timed, counted run**: level clock, run clock, score, coins (144 across the
  campaign), gems, decoys, shield, map % — all on a dense side HUD with the warden
  roster, live states, boons and an event log.
- **9 boons, draft 1 of 3 between levels**: Bright Wick, Silent Slippers, Thief's
  Compass, Aegis of Ash, Swift Boots, Deep Pockets, Endless Flask, Hourglass
  Heart, Pocket Fireflies. They stack — build your thief.
- **Tools that change the route**: click to throw a firefly decoy (wardens
  investigate it, +60 per warden fooled), hourglasses freeze every warden for 5s,
  sprinting is fast but loud, spike grates cost 6 seconds and make noise, flood
  currents drag you downstream.
- **A finish that lands**: graded ending (S/A/B/C/D) with 9 run statistics and a
  best-play line; getting caught or running out of time ends the run for real.

![Fog exploration in the Drowned Vestibule](screenshots/2-fog.jpg)
![Drafting a boon between levels](screenshots/3-boon.jpg)
![Grade S — the Throne Gate opens](screenshots/4-win.jpg)

## How to play

| Input | Action |
|---|---|
| WASD / arrow keys | Move (smooth, interpolated) |
| SHIFT | Sprint — fast, but wardens hear it |
| E | Open a coloured door (also opens on touch with the key) |
| Mouse click | Throw a firefly decoy at that tile (max 9 tiles) |
| M | Big map · P pause · R restart level · N mute |
| 1 / 2 / 3 or click | Pick a boon between levels |
| ENTER | Start / run it again |

## Thief's notes

- Watch the detection eye above a warden: it fills faster the closer you stand,
  and breaking line-of-sight lets it drain — a corner is worth more than speed.
- Sprint only on straight, empty corridors. Hounds track the noise, not the
  sight of you, so a quiet walk past a hound beats a loud dash around it.
- Save firefly decoys for the key rooms. One decoy that pulls two wardens off a
  door is worth more than three that pull one warden off a corridor.
- Oil is a clock too. If the lantern radius shrinks below the next doorway,
  detour for a flask before you commit to a key route, not after.
- Draft boons for the level ahead, not the one behind: Silent Slippers before
  the hound-heavy galleries, Bright Wick before the fog closes in, and Aegis
  of Ash once the Lantern-Eater starts drinking your oil on sight.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

The game is plain static files under `game/` — no build step, no library, no
network request, no external assets. Every wall, figure, particle and sound is
drawn or synthesised in code (canvas + WebAudio). `main.ts` (Node 22, standard
library only) copies `game/` and `screenshots/` to `/output` and writes
`dossier.json` with the vendored make.fun library.

Source layout, one job per file: `game/src/config.js` (campaign data),
`maze.js` (generation, BFS, line-of-sight), `world.js` (state, keys, doors,
fog), `enemies.js` (warden brains), `render.js` (canvas, HUD, minimap),
`screens.js` (title, boon draft, graded endings), `input.js`, `audio.js`,
`random.js` (seeded determinism), `shots.js` (deterministic screenshot staging),
`main.js` (loop and rules).

---

<sub>Entered on [make.fun](https://make.fun/?ref=4g7knchf&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
