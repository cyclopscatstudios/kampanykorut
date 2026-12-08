# Campaign Schema Changelog

## 1.2.0

Backwards-compatible addition for mid-campaign candidate swaps:

- Campaign event effects: new `{ "type": "replace-player-candidate", "candidateId": "<id>" }` effect (supports optional `gameModes`), updating `playerSide.activeCandidateId` to another `mainCandidates` entry of the same playable side without changing the chosen side's content files.

## 1.1.0

Backwards-compatible additions for campaigns playable in both classic and strategic modes:

- `political_config.json`: optional `gameModes: ("classic" | "strategic")[]` (legacy `gameMode` remains supported).
- Optional `gameModes` scoping on questions, answer effects, `conditionalEffects`, strategy reward effects, campaign events, and event effects.
- New `{ "type": "game-mode", "mode": "classic" | "strategic" }` condition.

## 1.0.0

Initial public campaign format.
