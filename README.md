# When the Mountain Calls — ASCII Roguelike

[![make.fun bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/coffteaaa03/when-the-mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/coffteaaa03/when-the-mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser ASCII roguelike. One adventurer (`@`) crosses a
seeded mountain pass of **nine connected regions**, one keyboard turn at a
time. Each seed sets exactly one quest — recover the Sun Relic, break the
Wind Curse, or drive out the Beast — and a clue stone in region 2 tells the
truth about where it waits and which gear to take first.

## How it plays

- **Gear gates danger.** Crampons cross icefalls (`I`), rope crosses deep
  fords (`:`), a lantern sees through the night that falls on the way back,
  an iron pick breaks avalanche rubble, a storm cloak turns wind and chill,
  ember flasks burst for 6 in a 3×3. Pack holds **4** — choose.
- **Ordinary encounters are priced choices.** Heavy enemy moves telegraph a
  turn ahead (red tiles + `!`): brace to halve 7 to 4, shove a wolf into
  meltwater for 6 and a slow, spend a flask charge, or retreat over ice
  your crampons make safe and wolves slip on. The panel quotes every option
  with the exact numbers the engine will use.
- **The pass changes behind you.** Finish the quest and night falls, an
  avalanche blocks the Narrows, meltwater drowns the bridge, and fresh
  wolves hunt the way back to the trailhead (`<`).
- **Death ends the run** with an outcome report: seed, quest, cause, turns,
  regions seen, gear carried. `R` retries the seed, `N` rolls a new quest.

Controls: arrows/WASD/hjkl move + bump-attack · `B` brace · `F`+direction
shove · `1`–`4` use gear · `E` interact · `.` wait · `?` help.

## Run it

Static files, no build step, no network: open `game/index.html`, or

```sh
node serve.ts          # http://localhost:8080  (?seed=pass-7 picks a seed)
node tests/playtest.mjs  # seeded checks: connectivity, clue truth, gates, death
MAKEFUN_OUTPUT_DIR=out node main.ts  # hand-in: game/ + screenshots/ + dossier.json
```

Source is split by job: `game/src/rng.js` (seeded RNG), `data.js` (regions,
gear, enemies, quests), `world.js` (pass generation), `engine.js` (turns,
telegraphed combat, return-phase changes), `render.js` (ASCII canvas),
`input.js` (keyboard), `shots.js` (deterministic screenshot states),
`main.js` (boot). Art is original ASCII glyphs drawn in code — no external
assets. MIT licensed.
