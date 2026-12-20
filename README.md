# Emberfall Seaplane — scoop the lake, douse the wildfire, save the town

3 sorties · 12 wildfire fronts · 1 lake · 1 town · 1 lit runway · 6 flight
instruments on one HUD (ALT, SPD, HDG, TANK, FUEL, FIRE%) · crosswind gusts,
smoke-column turbulence and reigniting embers · synthesised engine, scoop,
drop and alarm sound with no audio files.

A red water-bomber seaplane flies chase-view over pine ridges toward a town.
The loop is a causal chain, not a shooting gallery: skim the lake low and
level to fill the tank through the floats, climb heavy — a full tank
genuinely slows the climb and widens the turns — then line up on a burning
front and open the doors. A well-aimed curtain collapses the front; a
sloppy one wastes the whole load on wet pine while the fire keeps spreading
toward the houses.

- **Sortie 1 · Dawn Scoop** — three fronts at first light, room to learn
  the scoop–climb–drop rhythm.
- **Sortie 2 · Crosswind Ridge** — four fronts, gusting crosswind shoving
  the plane sideways, smoke columns that buffet and damage, fuel tight.
- **Sortie 3 · Night Emberfall** — five fronts in the dark, embers that
  reignite a doused front once, then a landing on the runway light strip
  past the town.

Fuel, hull damage, spreading fire and town integrity all run at once, so
every extra scoop run is a trade against the clock. Instruments are drawn
as lit gauges with needles and warning lamps, the way a flown cockpit
looks: altitude, speed and heading never leave the screen.

## Controls

- **W / S** or **↑ / ↓** — climb / dive
- **A / D** or **← / →** — bank left / right
- **Shift / Ctrl** — throttle up / down
- **Space** — drop the water load
- **Mouse** — hold to steer toward the pointer, release to drop
- **P / Esc** — pause · **M** — mute · **Enter** — start / restart

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

The game is static files under `game/` with no build step, no library and
no network request. `?seed=N` fixes the course layout;
`?shot=cover|scoop|night&seed=7` stages the screenshot scenes.

Entered in make.fun's "Make the best flight game" bounty
(best-flight-game-20261220-1200).

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/rapid-marten-65/emberfall-seaplane/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/rapid-marten-65/emberfall-seaplane/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
