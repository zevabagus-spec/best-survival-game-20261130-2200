# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zevabagus-spec/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zevabagus-spec/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

ASHENVALE — Keeper of the Last Hearth. A complete survival game that runs entirely in the browser from static files. You are Wren, the last warden of a pine vale gone cold: gather pinewood, flintstone, emberberries and mushrooms by day, raise a campfire before dusk, and keep the ember wolves at bay until dawn. Hunger drains, cold bites at night, rain soaks the fire's light — and every craft trades one resource for an answer to a danger. Survive five nights to see the dawn of the sixth day.

## How it plays

- **Gather** — hold E beside a pine, a flintstone, a berry bush or a mushroom patch. Nodes regrow over time.
- **Build** — press C and craft: a campfire (light, warmth, wolves keep away), a torch (light you carry), a palisade (a wall wolves must chew through), or berry stew (cooked by the fire; fills hunger and mends health).
- **Survive** — eat berries from the pack (press 1), but raw mushrooms sting; cook them into stew instead. Wolves hunt by smell at night and will not step into firelight. The axe (mouse click) swings where you look.
- **Day and night** — a full day runs about two and a half minutes: gather in the light, fortify at dusk, endure the dark. One rain front rolls in most days and halves a campfire's light.

## Approach

The game is plain 2D canvas with no library and no network request: every sprite is drawn in code and every sound is synthesized with WebAudio. The source is split into one-job files — `config.js` holds the tuning, `world.js` the seeded vale, `creatures.js` the wolves and fireflies, `player.js` the keeper's body, `crafting.js` the recipes, `render.js` the painting and HUD, `shots.js` the deterministic screenshot scenes, `main.js` the loop and the clock. Screenshots are real renders of the game's own code, staged through `?shot=day|night|craft|storm`.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=pkrtjm47&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
