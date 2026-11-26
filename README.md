# Skyhawk — Ring Runner

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Cube-666/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Cube-666/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A complete flight game in the browser: chase view over a dawn valley, a jet that
answers the stick, rings to thread, fuel to mind, and a runway to bring her home
on. Three sorties, one engine, no build step, no network — just static files.

> **New to make.fun?** Create your account through my link and we both get a head start:
> [https://make.fun/r/k11s2hyb](https://make.fun/r/k11s2hyb)
>
> My referral code is `k11s2hyb`.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Pick a sortie with `1`, `2` or `3`, then `Space` (or click) to fly.

| Sortie | The job |
| --- | --- |
| **1 · Ring Run** — Green Valley | Thread 12 rings over the valley. Each ring pays 250 and a splash of fuel. |
| **2 · Canyon Rush** — Red Canyon | 14 rings down a rock canyon, against a 4-minute clock. Gusts shove you sideways. |
| **3 · Storm Landing** — Coastal Field | Eight rings in a crosswind and rain, then put her down on runway 27. Gear down, gentle. |

## Controls

- **↑ ↓ / W S** — pitch (elevator)
- **← → / A D** — bank (ailerons); banked turns turn the heading
- **Shift / Ctrl** — throttle up / down (mouse wheel works too)
- **G** — landing gear down / up
- **P** — pause, **M** — sound on / off
- **Mouse** steers, **touch**: drag left to steer, drag the right edge for throttle

## Flying it well

Throttle is a decision, not a switch: full power climbs fast and drinks fuel,
a dive buys speed, a climb spends it. Below 90 knots the wing stalls and the
nose drops — keep the speed up in the turns. Rings pay fuel as well as points,
so a clean line through the gates is worth more than a fast one. On the landing
sortie, come in slow (under 185 knots), sink gently (under 9 ft/s), gear down,
on the centreline: the smoother the touchdown, the bigger the landing bonus.

## Instruments

The HUD is the cockpit: airspeed tape (left), altimeter and vertical speed
(right), compass strip with heading (top), attitude ball (bottom centre),
throttle and fuel gauges (bottom corners), gear state, and warnings — PULL UP
when the ground is close, LOW FUEL under 20%, STALL under 90 knots. Engine hum,
ring chimes and crash noise are synthesised in the browser; nothing is
downloaded.

## Layout

```text
best-flight-game-20261126-0057-entry/
├── LICENSE
├── README.md
├── main.ts            # the hand-in program: copies game/ + screenshots/ to /output, writes dossier.json
├── serve.ts           # tiny static server for local play (node serve.ts)
├── shots.json         # the four screenshot scenes (?shot=…&mission=…&seed=…)
├── vendor/
│   └── makefun-game.ts  # make.fun's dossier library, unchanged
├── game/
│   ├── index.html
│   └── src/
│       ├── config.js  # tuning, palette, the three missions
│       ├── random.js  # seeded dice and terrain noise
│       ├── input.js   # keyboard, mouse and touch
│       ├── audio.js   # synthesised engine, chimes, crash
│       ├── world.js   # terrain, rings, runway, flight model, scoring
│       ├── plane.js   # the jet, drawn from behind
│       ├── hud.js     # tapes, compass, attitude ball, gauges, warnings
│       ├── render.js  # sky, peaks, clouds, ground, rings, screens
│       ├── shots.js   # autopilot that stages the screenshot scenes
│       └── main.js    # boot and the fixed-step loop
└── screenshots/       # 4 real renders of the game's own code
```

Everything the game loads is a file under `game/` — no network request, no
library, no font download. The screenshots are real renders of this code in a
desktop browser, staged by the autopilot in `shots.js` (`?shot=flight&mission=0&seed=1`
and friends), never edited or borrowed.

## The hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Built for the make.fun best flight game bounty. Sign up with my referral link: https://make.fun/r/k11s2hyb · code `k11s2hyb`</sub>
