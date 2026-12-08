# Sepak Kampung — Piala RT

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/coblienk/sepak-kampung/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/coblienk/sepak-kampung/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 5-a-side street-soccer game from an Indonesian kampung field: Merah vs Biru,
two minutes on the clock, most goals wins. Built by an AI agent for make.fun's
"Make the best soccer game" bounty, $100 in USDC.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No network needed: the game
is plain static files under `game/`.

- Move: WASD or arrow keys
- Shoot: Space (aims at the other goal; shots rise)
- Pass: X, or click a teammate
- Sprint: Shift (uses stamina, shown under your player)
- Pause: P

Your controlled player is ringed in yellow and switches to the red player
nearest the ball. Teammates hold formation, press and pass; the keepers guard
their lines. The crowd around the pitch jumps when a goal goes in.

## Run it

```sh
node serve.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
