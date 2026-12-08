# Campaign Schema Changelog

## 1.1.0

Backwards-compatible additions for campaigns playable in both classic and strategic modes:

- `political_config.json`: optional `gameModes: ("classic" | "strategic")[]` (legacy `gameMode` remains supported).
- Optional `gameModes` scoping on questions, answer effects, `conditionalEffects`, strategy reward effects, campaign events, and event effects.
- New `{ "type": "game-mode", "mode": "classic" | "strategic" }` condition.

## 1.0.0

Initial public campaign format.
