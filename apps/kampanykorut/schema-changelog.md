# Campaign Schema Changelog

## 1.5.0

Backwards-compatible additions for branching campaign progressions, risk meters, early endings, county secession, post-focus actions, head-to-head races, and the 1848 district map:

- `election_config.json`: new `districtMap: "1848"` (24 historical regions).
- `political_config.json`:
  - `totalTurns`: optional positive integer declaring the campaign's full turn count from turn 0 when mandatory focuses/actions unlock later slots.
  - `focusBranches[]`: optional `requiresCompleted: boolean` (opens only after `requires` completes; failed focus keeps it closed).
  - `meters[]`: visible 0–100 gauges (`id`, `title`, `description`, optional `icon`, `min`, `max`, `initialValue`).
  - `actions[]`: one-off final choices triggered after `afterFocus` completes (`id`, `title`, `afterFocus`, `options[]` with optional `opponent`, `tone`, and conditional `toneWhen`).
  - `races[]`: head-to-head votes tracked alongside parliamentary elections (`id`, `title`, `description`, optional `icon`, `activeWhen`, `decidesOutcome`, `candidates[]` with `support` party weights and optional `when`).
- Campaign event effects: `set-meter`, `shift-meter`, `resolve-meter`, `shift-race`, `end-campaign` (`endingId`), `set-county-status` (`megyekods`, `"seceded" | "active"`).
- Conditions: `focus-status` (`"completed" | "failed"`), `action-selected` (`actionId`, optional `optionId`), `meter` (`meterId`, optional `min`/`max`/`outcome`), `race` (`raceId`, optional `min`/`max`/`outcome`).
- `end_results.json`: optional `earlyEndings` (keyed by `endingId`) and `raceEndings` (keyed by `raceId`, `{ won, lost }`).

## 1.4.0

Backwards-compatible addition for mid-campaign slogan swaps:

- Campaign event effects: new `{ "type": "set-slogan", "slogan": "<imagePath>" }` effect (supports optional `gameModes`), setting `playerSide.slogan` to override the candidate's default slogan image from `electionAssets`.

## 1.3.0

Backwards-compatible additions for two-round alliances:

- `political_config.json` relations: optional `pact: { against: "<partyId>", when?: Condition }`. In strategic mode the player and the relation's party give way to each other in the run-offs the rival also reached.
- New `{ "type": "list-threshold", "partyId": "<id>", "passed": boolean }` condition.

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
