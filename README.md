# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zevabagus-spec/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zevabagus-spec/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

ASHENVALE — Keeper of the Last Hearth. A complete survival game that runs entirely in the browser from static files. You keep the last hearth of a pine vale that has gone cold and hungry: gather pinewood, flint, emberberries, chanterelles and meat by day, build before dusk, and hold the firelight through the night. Four meters decide whether you live — health, hunger, warmth, stamina — and three different beasts test them: ember wolves that hunt in packs and will not cross firelight, ash boars that graze by day and charge when crowded, and hollow wraiths that drift in from the third night and fear only the light. Survive five dawns to win.

## How it plays

- **Gather** — hold E beside a pine, a flint rock, an emberberry bush or a chanterelle patch; a ring fills, the node yields, and a floater names what you took. Nodes regrow.
- **Build and cook** — press C for the crafting board: campfire, torch, palisade, snare trap, ember stew, roast meat, poultice. Every recipe spends one resource to answer one danger — wood answers the cold, stone answers teeth, a fire turns raw kills into real food.
- **Fight** — the axe swings where the mouse points (click), and a landed hit knocks a beast back a step. Wolves drop meat; a snare holds the first hunter that steps in it; palisades must be chewed through before teeth reach you.
- **Endure the weather** — most days bring one rain front, some of them storms: rain shrinks every fire's light, soaks your warmth away, and lightning splits the dusk. Fog lingers on the low ground after.
- **Read the screen** — the HUD is painted in the vale's own bark and ember: four labelled meters, a five-slot pack with eat-keys, a day dial, and toasts that say what just happened. Night is a sheet of dark with holes cut where the light is.

## Approach

Plain 2D canvas, no library, no network request: every sprite is drawn in code and every sound is synthesized with WebAudio. The source is split into one-job files — `config.js` the tuning, `random.js` the seeded dice, `input.js` the controls, `audio.js` the synthesized sound bank, `world.js` the vale and its buildings, `player.js` the keeper and the four needs, `creatures.js` the wolves, boars, wraiths and fireflies, `crafting.js` the recipes and the axe, `effects.js` the particles, floaters, rain and shake, `render.js` the painting and the darkness, `hud.js` the interface, `shots.js` the staged screenshot scenes, `main.js` the clock and the state machine. The screenshots are real renders of the game's own code, staged through `?shot=hearth|night|craft|storm`.

## Run it

```sh
node serve.ts
# open http://127.0.0.1:8000/game/
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=pkrtjm47&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
