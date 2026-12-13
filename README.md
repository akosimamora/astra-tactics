# astra-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/akosimamora/astra-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/akosimamora/astra-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# Astra Tactics — Magic Knights vs Dark Mages

A complete **3D** turn-based tactics game in one static file (Three.js r187 bundled locally, zero network). Chibi anime knights with floating grimoires battle on a floating isometric island — orbit/zoom camera, glowing move/attack ranges, particles and synth sound. Command Ren, wielder of
the anti-magic blade, and his grimoire squad — Mira (Wind Blade archer), Lyra
(Shadow Bind mage), Kael (Light Heal lancer) — against dark knights, a
Lightning Boots assassin, void cultists and **LORD VEX** across 3 battlefields.

- 10×8 grid, gold move range + red attack range, turn-order bar, HP bars
- Terrain that matters: pine forests (+2 DEF, slow), rivers, stone walls, star shrines (heal)
- Counterattacks, splash magic, healing, enemy AI that hunts kills and uses cover
- Anime portraits, floating grimoires, elemental auras, damage numbers, screen shake, synth sound
- **Surprises that keep tension**: dark-portal reinforcement waves (with a one-turn warning), LORD VEX rages below 50% HP (+3 ATK, faster, bigger), and a knight below 40% HP awakens their grimoire once per map (+5 ATK, +8 HP)
- **Low-friction UX**: one click = one decision, hover damage/counter preview before attacking, End Turn pulses when everyone has acted and warns about idle units, Tab/1–4 unit select, hover tile lift, portrait slide-in
- Keyboard + mouse, drag to orbit, wheel to zoom, fully offline, zero network requests

## Play

Open `game/index.html` in desktop Chrome. Click a knight, click a gold tile to
move, hover a red-ringed enemy to preview damage, click to attack. `Tab`/`1–4` select units, `E` ends the turn, drag orbits the 3D camera.

## Develop

- `src/logic.js` — pure game logic (pathfinding, ranges, AI, simulation)
- `src/app.js` — Three.js 3D renderer, input, enemy-phase animation
- `pacing.mjs` — per-turn pacing analysis from bot simulations
- `python3 build.py` — bundles Three.js (pinned local) + logic + app into `game/index.html`
- `node test-logic.mjs` — 1,800+ logic assertions incl. full-battle simulations
- `python3 shot.py` — Playwright playthrough + screenshots

MIT licensed. All names, art and code are original.
