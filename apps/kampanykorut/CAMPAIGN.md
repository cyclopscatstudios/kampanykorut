## Campaign Data (JSON)

Each playable campaign lives under `apps/kampanykorut/public/campaigns/{route}/{partyId}/{candidateId}/` (e.g. `apps/kampanykorut/public/campaigns/2022_beke-vs-remeny/ellenzeki_osszefogas/marki_zay_peter/`) and is wired together by a campaign-root `manifest.json`. This guide documents the manifest, turn-by-turn questions/effects, strategies, advisor feedback, election configuration, events, political config, and newspapers.

### `manifest.json`

Entry point for a campaign folder (`CampaignManifest`, [shared/types/configs/campaign-manifest.ts](../../shared/types/configs/campaign-manifest.ts)).

- `schemaVersion`: numeric schema version (currently `1`; see [schema-changelog.md](schema-changelog.md)).
- `metadata` (optional): `{ version, author?, createdAt?, updatedAt? }`.
- `listing` (optional): campaign selector entry aggregated into `/assets/jsons/campaigns.json` at build/dev time (`id`, `label`, `description`, `year`, `tags`, `campaignBanner`, `thinCampaignBanner?`, `status: "draft" | "candidate" | "published"`, `addedAt?`, `defaultGameMode?: "classic" | "strategic"`). `defaultGameMode` sets the starting position of the mode switch in the campaign selector for campaigns that support both modes; it must be one of the campaign's available modes and defaults to `"classic"`. Note that `listing.id` is separate from the folder `route` name.
- `files`: relative paths inside the campaign folder. Required: `electionConfig`, `voterEnvironmentConfig`, `candidateListData`. Optional: `partyListData`, `regions`, `issues`, `customGroups`, `customPollsters`, `campaignEvents`, `politicalConfig`, `newspaper`, and `playableSides.<partyId>.<candidateId>` (`questions`, `answerEffect`, `campaignStrategies`, `advisorFeedback`, `advisorFeedbackAssets`, `endResults`, `politicalConfig`, `campaignEvents`).

### `{year}_questions.json`

An array of question objects, shown to the player one per turn. Corresponds to the `RawQuestion` type ([shared/types/question.ts](../../shared/types/question.ts)).

```json
[
  {
    "id": "2022_ogyv-1",
    "title": "Do you accept the joint candidacy?",
    "question": "Question text shown to the player...",
    "possibleAnswers": [
      { "id": "A", "label": "Answer A description" },
      { "id": "B", "label": "Answer B description" },
      { "id": "C", "label": "Answer C description" },
      { "id": "D", "label": "Answer D description" }
    ],
    "affects": [{ "id": "A" }, { "id": "C" }],
    "requires": [{ "questionId": "2022_ogyv-3", "answerId": "A" }],
    "blocks": [{ "questionId": "2022_ogyv-3", "answerId": "A" }]
  }
]
```

| Field             | Required | Type                              | Description                                                                                                                                                                                                                       |
| ----------------- | -------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`              | yes      | `string`                          | Unique question id. Convention: `{year}_{electionShortName}-{questionNumber}`, e.g. `2022_ogyv-1`.                                                                                                                                |
| `question`        | yes      | `string`                          | The question text shown to the player. ⚠️ Planned to be renamed to `label`; a max character length is not yet defined.                                                                                                            |
| `possibleAnswers` | yes      | `{ id: string, label: string }[]` | Non-empty list of answer options (conventionally 4).                                                                                                                                                                              |
| `title`           | no       | `string`                          | Short topic/category label shown above the question.                                                                                                                                                                              |
| `affects`         | no       | `{ id: string }[]`                | Ids (from `possibleAnswers`) of answers to _this_ question that unlock a `conditionalEffects` block on a _later_ question — see [answer effects](#yearanswer_effectsjson) below.                                                  |
| `requires`        | no       | `{ questionId, answerId }[]`      | This question is only shown if **every** referenced answer was selected before (or on the current turn).                                                                                                                          |
| `blocks`          | no       | `{ questionId, answerId }[]`      | This question is skipped if **any** referenced answer was selected before (or on the current turn).                                                                                                                               |
| `visibleIf`       | no       | `Condition`                       | This question is only shown while the [condition](#conditions) is met, e.g. `{ "type": "candidate-status", "candidateId": "szentkiralyi_alexandra", "status": "active" }`. Combined with `requires` and `blocks` (all must hold). |
| `gameModes`       | no       | `("classic" \| "strategic")[]`    | Restricts the question to the listed game mode(s). Omitted means both modes.                                                                                                                                                      |
| `alternativeTo`   | no       | `string`                          | Id of a main question this variant may randomly replace; when drawn for a playthrough, it is shown at the main question's position.                                                                                               |
| `round`           | no       | `1 \| 2`                          | For `two-round-mixed` elections: `2` marks questions asked between the first and second rounds (after all first-round questions).                                                                                                 |

Questions are shown in file order. After every answer (and the campaign events of that turn) the next shown question is the first one **after the current position** whose `visibleIf`, `requires` and `blocks` hold for the state at that moment; a skipped question is never revisited. The campaign ends when no eligible question is left. The turn counter in the header shows the decisions made so far plus the eligible questions still ahead.

**Every branch must show the same number of decisions.** A campaign can have any number of questions, but if a branch skips some, it must add exactly as many replacement questions — e.g. `question_25` with `"visibleIf": { "type": "candidate-status", …, "status": "active" }` and `question_25_after_withdrawal` with `"status": "inactive"`. For questions whose conditions only use `candidate-status` (combined with `and`/`or`/`not`), the validator counts the shown questions for every combination of candidate statuses and warns (`question-count-differs`) if they differ; branches that depend on answers, support, turns or events cannot be checked statically and need a playthrough test.

### `{year}_answer_effects.json`

An array with one entry per question, mapping each of its possible answers to the gameplay effects it triggers. Corresponds to `Answer` / `RawAnsweEffectProps` ([shared/types/answer.ts](../../shared/types/answer.ts), [shared/types/effects.ts](../../shared/types/effects.ts)).

```json
[
  {
    "id": "2022_ogyv-6",
    "answers": [
      {
        "id": "D",
        "effects": [
          {
            "type": "uniform-swing",
            "params": { "ellenzeki_osszefogas": 0.2, "fidesz": -0.2 }
          }
        ],
        "conditionalEffects": [
          {
            "if": [{ "questionId": "2022_ogyv-3", "answerId": "C" }],
            "mode": "replace",
            "effects": [
              {
                "type": "district-vote-transfer",
                "params": [
                  {
                    "groupId": "billego_korzetek",
                    "targetParty": "ellenzeki_osszefogas",
                    "amount": 1200,
                    "from": { "type": "party", "party": "fidesz" }
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
]
```

| Field                          | Required | Type                  | Description                                                                                                                                                                                                                                                                                                                          |
| ------------------------------ | -------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`                           | yes      | `string`              | Id of the question this entry belongs to.                                                                                                                                                                                                                                                                                            |
| `answers`                      | yes      | `Answer[]`            | One entry per answer id, each with `effects` and optionally `conditionalEffects`.                                                                                                                                                                                                                                                    |
| `answers[].effects`            | yes      | `Effect[]`            | Effects applied unconditionally when this answer is chosen.                                                                                                                                                                                                                                                                          |
| `answers[].conditionalEffects` | no       | `ConditionalEffect[]` | Extra effects, applied only if earlier answers match `if`. Each entry is `{ if: { questionId, answerId }[], mode: "merge" \| "replace", effects: Effect[], gameModes?: ("classic" \| "strategic")[] }`. `merge` appends `effects` to the base list; `replace` discards the base `effects` entirely in favor of the conditional ones. |

#### Effect types

Every `Effect` has the shape `{ type: string, params: ..., gameModes?: ("classic" | "strategic")[] }`. Omitted `gameModes` applies in both modes, except strategic-only effect types (`issue-stance`, `set-relation`, `shift-relation`), which are always skipped in classic mode. Strategy reward effects are filtered by game mode the same way. Five answer effect types exist today:

| `type`                   | `params` shape                                                                                                                                                                                                                                                                                                              | Behavior                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `uniform-swing`          | `Record<partyId, number>`                                                                                                                                                                                                                                                                                                   | Shifts each listed party's national vote share by the given number of percentage points, e.g. `{ "ellenzeki_osszefogas": 2.5, "fidesz": -2.5 }`.                                                                                                                                                                                                                                                                                                                                                                                        |
| `vote-allocation`        | `{ newVotes: number, share: Record<partyId, number> }`                                                                                                                                                                                                                                                                      | Adds `newVotes` brand-new votes to the electorate, distributed across parties according to `share`.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `district-vote-transfer` | `DistrictTarget[] \| DistrictTargetGroup[]` (group shape: `{ groupId: string, targetParty: string, amount: number, from?: { type: "party", party: string } \| { type: "bizonytalan" }, isCustomGroup?: boolean }[]`; direct shape: `{ megyekod: number, oevk: number, targetParty: string, amount: number, from?: ... }[]`) | Moves up to `amount` votes to `targetParty` in each targeted district (either by `groupId` or directly by `megyekod`/`oevk`), sourced from a named rival party or from `bizonytalan` (undecided eligible voters). `groupId` refers to built-in [`DefaultGroups`](../../shared/domain/defaults/DefaultGroups.ts) (`osszes_oevk`, `nagyvarosok`, `billego_korzetek`, `kis_telepulesek`, `vegyes_oevk`, `nyugati_megyek`, `keleti_megyek`, `eszaki_megyek`, `deli_megyek`, …) or the campaign's `custom_groups.json`.                      |
| `turnout-change`         | `Record<partyId, number>`                                                                                                                                                                                                                                                                                                   | Adjusts a party's supporter turnout/motivation. ⚠️ Currently being reworked — not actively used by any shipped answer-effect file yet.                                                                                                                                                                                                                                                                                                                                                                                                  |
| `issue-stance`           | `{ issueId: string, shift?: number, position?: number, party?: partyId }`                                                                                                                                                                                                                                                   | Moves a party's position on an issue (see [Issues](#issues)) by `shift`, or to `position`; give exactly one. Without `party` it moves the player's party. Positions stay within -2..2. Votes then move district by district: where the party got closer to the local opinion it gains, where it moved away it loses, by `distance change × strength × 2%` of its votes there. Leaving voters go mostly to the parties closest to the local opinion, arriving voters come mostly from the furthest ones. Also usable in campaign events. |

> **Known inconsistency (TODO):** `params` is an object for `uniform-swing`, `vote-allocation`, `turnout-change`, and `issue-stance`, but an array for `district-vote-transfer`. The plan is to unify every effect type on an array-based `params` shape.

#### Campaign strategies

`{year}_campaign_strategies.json`

Optional. Unlike `answer_effects`, strategies aren't resolved turn by turn — they're evaluated once, right after the last question has been answered: each strategy counts how many of its `conditions` match answers actually given over the course of the game, then applies the effects of the highest-tier `reward` whose `minMatches` threshold is met. Corresponds to the `Strategy` type ([shared/types/strategy.ts](../../shared/types/strategy.ts)); resolved in `CampaignEngine.applyStrategy` ([shared/domain/engine/CampaignEngine.ts](../../shared/domain/engine/CampaignEngine.ts)).

```json
[
  {
    "id": "strategy-1",
    "label": "Above the parties",
    "target": {
      "party": "ellenzeki_osszefogas",
      "candidate": "marki_zay_peter"
    },
    "conditions": [
      { "questionId": "2022_ogyv-1", "answerId": "A" },
      { "questionId": "2022_ogyv-7", "answerId": "D" },
      { "questionId": "2022_ogyv-18", "answerId": "B" }
    ],
    "rewards": [
      {
        "minMatches": 3,
        "effects": [
          {
            "type": "uniform-swing",
            "params": {
              "ellenzeki_osszefogas": 2.5,
              "fidesz": -1.5,
              "mkkp": -1
            }
          }
        ]
      }
    ],
    "asset": { "badge": "/images/2022/badge-partok-felett.svg" }
  }
]
```

| Field        | Required | Type                                          | Description                                                                                                                                                        |
| ------------ | -------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`         | yes      | `string`                                      | Unique strategy id.                                                                                                                                                |
| `label`      | yes      | `string`                                      | Display name of the strategy/playstyle, e.g. shown on the reward badge.                                                                                            |
| `target`     | yes      | `{ party: string, candidate: string }`        | The party/candidate this strategy applies to.                                                                                                                      |
| `conditions` | yes      | `{ questionId, answerId }[]`                  | The full set of "ideal" answers for this strategy. Every one that matches an answer the player actually gave counts as one match.                                  |
| `rewards`    | yes      | `{ minMatches: number, effects: Effect[] }[]` | Tiers of effects, unlocked once the match count reaches `minMatches`. Only the effects of the _highest_ satisfied tier are applied — lower tiers are not combined. |
| `asset`      | no       | `{ badge?: string }`                          | Optional badge image path shown when the strategy is fulfilled.                                                                                                    |

> **Note:** a strategy whose `conditions` array is empty can never be fulfilled unless a reward's `minMatches` is `0` — the match count is always `0` regardless of the player's answers. `strategy-2` in `2022_campaign_strategies.json` currently ships this way and never triggers.

#### Advisor feedback

`advisor_feedback.json`

Optional data set. Reacts to any of the possible answers to a given question: it evaluates the answer that was picked and can also offer guidance for answering upcoming questions. Corresponds to the `AdvisorFeedback` type ([shared/types/answer-feedback.ts](../../shared/types/answer-feedback.ts)); resolved in `CampaignEngine.getAdivsorFeedback` ([shared/domain/engine/CampaignEngine.ts](../../shared/domain/engine/CampaignEngine.ts)). Only surfaced to the player while the `showAdvisorFeedback` game setting is enabled (on by default).

```json
[
  {
    "questionId": "2022_ogyv-6",
    "conditionalAnswers": [
      {
        "if": [{ "questionId": "2022_ogyv-3", "answerId": "C" }],
        "answer": {
          "answerId": "D",
          "text": "Feedback to D, shown instead of its entry below"
        }
      }
    ],
    "answers": [
      { "answerId": "A", "text": "Feedback to A" },
      { "answerId": "B", "text": "Feedback to B" },
      { "answerId": "C", "text": "Feedback to C" },
      { "answerId": "D", "text": "Feedback to D" }
    ]
  }
]
```

| Field                | Required | Type                                                               | Description                                                                                                                                                                                                                                                                  |
| -------------------- | -------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `questionId`         | yes      | `string`                                                           | Id of the question this entry belongs to.                                                                                                                                                                                                                                    |
| `answers`            | yes      | `{ answerId: string, text: string }[]`                             | One feedback text per possible answer of the question, keyed by `answerId`.                                                                                                                                                                                                  |
| `conditionalAnswers` | no       | `{ if: { questionId, answerId }[], answer: { answerId, text } }[]` | Alternate feedback for a single answer (`answer.answerId`), shown instead of that answer's entry in `answers` when `answer.answerId` matches the picked answer and every condition in `if` matches an earlier answer. Checked in order; the first fully-matching entry wins. |

### Not party-related data

#### Election config

`election_config.json`

Describes the election itself: seat math, the real-world party list, and which parties/candidates the player can choose from. Loaded once per campaign, independent of turn/question progression. Corresponds to the `ElectionConfig` type ([shared/types/configs/election-config.ts](../../shared/types/configs/election-config.ts)); consumed by `MandateCalculator` ([shared/domain/results/MandateCalculator.ts](../../shared/domain/results/MandateCalculator.ts)), `ProportionalSeatCalculator`, `TwoRoundMixedCalculator`, and `MayoralResultCalculator`.

```json
{
  "title": "Béke vs Remény",
  "year": "2022",
  "listSeats": 93,
  "allSeats": 199,
  "thresholdPercent": 5,
  "districtMap": "2011",
  "districtBoost": true,
  "baseResults": {
    "ellenzeki_osszefogas": { "ellenzeki_osszefogas": 3, "fidesz": -3 }
  },
  "parties": [{ "id": "fidesz", "name": "Fidesz–KDNP", "color": "#F28E2B" }],
  "partyListVotes": {
    "fidesz": 2809238,
    "ellenzeki_osszefogas": 1936297,
    "_other": 30635
  },
  "playableSides": [
    {
      "id": "ellenzeki_osszefogas",
      "label": "Egységben Magyarországért",
      "description": "Coalition description shown to the player...",
      "mainCandidates": [
        {
          "id": "marki_zay_peter",
          "label": "Márki-Zay Péter",
          "description": "Candidate bio shown to the player..."
        }
      ],
      "playableCandidates": ["marki_zay_peter"]
    }
  ],
  "electionAssets": [
    {
      "id": "ellenzeki_osszefogas",
      "party_logo": "/images/2022/ellenzeki-osszefogas.png",
      "candidateAssets": [
        {
          "id": "marki_zay_peter",
          "portrait": "/images/2022/mzp-portrait.png",
          "slogan": "/images/2022/ellenzeki_osszefogas_2022_kampany_szoveg.png"
        }
      ]
    }
  ]
}
```

| Field                                | Required                                       | Type                                                                                            | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------ | ---------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`                              | yes                                            | `string`                                                                                        | Display name of the election, e.g. shown as the campaign's title.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `year`                               | yes                                            | `string`                                                                                        | The election year, e.g. `"2022"`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `intro`                              | no                                             | `{ title?: string, subtitle?: string, text: string }`                                           | Optional intro screen copy shown before the first turn.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `background`                         | no                                             | `string`                                                                                        | Optional public path to a campaign-specific backdrop image.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `election`                           | no                                             | `{ type: "parliamentary" \| "mayoral" \| "proportional" \| "two-round-mixed", ... }`            | Election kind. Omitted means `"parliamentary"`. `"mayoral"` describes a single city-wide office decided by plurality (`MayoralResultCalculator`); every vote key (`partok`, effect params, `baseResults`) is a **candidate id** and every `playableSides[].mainCandidates[].id` must appear in `parties`. `"proportional"` allocates multi-member `regions` + national `listSeats` via D'Hondt (see [Proportional regions](#proportional-regions)). `"two-round-mixed"` models the 1990–2010 system with two-round single-member districts, territorial `regions`, `rules`, and `transfers` (see [Two-round mixed elections](#two-round-mixed-elections)). |
| `listSeats`                          | parliamentary                                  | `number`                                                                                        | Number of seats distributed by national party-list compensation, allocated with a D'Hondt-style divisor method (`MandateCalculator.allocateListSeats`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `allSeats`                           | parliamentary                                  | `number`                                                                                        | Total number of seats in the parliament being contested. The number of individual-constituency seats is derived as `allSeats - listSeats` (used e.g. by the end-of-game statistics screen).                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `thresholdPercent`                   | parliamentary                                  | `number`                                                                                        | Minimum share of national party-list votes (in percent) a party needs to qualify for list-seat compensation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `districtMap`                        | yes                                            | `"2011" \| "2024" \| "budapest-districts" \| "1945" \| "1990"`                                  | Map geometry from `public/assets/jsons/shared/`: `"2011"` / `"2024"` (106 OEVK constituencies + Budapest inset), `"budapest-districts"` (23 Budapest districts, `megyekod: 1`, `oevk: 1`–`23`, OpenStreetMap ODbL attribution shown on map), `"1945"` (16 multi-member districts, `megyekod: 1`–`16`, `oevk: 1`), `"1990"` (176 single-member districts of 1990–2011, `megyekod: 1`–`20`).                                                                                                                                                                                                                                                                 |
| `districtBoost`                      | no                                             | `boolean`                                                                                       | When `true`, every even-numbered turn where the player has a district selected grants their party a bonus transfer of 500 undecided ("bizonytalan") votes in that district — see `EffectApplier.getBoosterEffect`.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `allowDeadlock`                      | no                                             | `boolean`                                                                                       | Default `true`. When `false`, the end screen never tells the `deadlock` story: a hung parliament or a failed coalition counts as `playerSideDefeat`, so the game ends in victory (alone or in coalition) or defeat.                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `randomAnswerOrder`                  | no                                             | `boolean`                                                                                       | Default `false`. When `true`, the possible answers of each question are shown in random order (stable for the question within a game session, including after loading a save). The A/B/C/D letter follows the displayed position; answer ids and effects are unchanged.                                                                                                                                                                                                                                                                                                                                                                                    |
| `baseResults`                        | no                                             | `Record<playerPartyId, Record<partyId, number>>`                                                | Per-playable-side one-off `uniform-swing`-style adjustment (percentage points per party) applied once before the first question to seed the starting poll numbers for that side.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `parties`                            | yes                                            | `{ id, name, shortName?, color, leader?, leaderImageUri?, dormant?, independent?, jointOf? }[]` | Every party/ballot line competing in the election. `leader` / `leaderImageUri` name and depict the list leader when no district candidate is listed. `dormant: true` hides a party until a `split-party` event activates it. `independent: true` runs district candidates only (no list, fragment votes, or threshold). `jointOf` maps partner party ids to percentages for splitting a joint district candidate's fragment votes.                                                                                                                                                                                                                         |
| `partyListVotes`                     | parliamentary / proportional / two-round-mixed | `Record<partyId, number>`                                                                       | The real/base national party-list vote counts, used as the starting point before any in-game effects are applied (optional for `mayoral`). The `_other` key groups votes for parties not listed individually.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `playableSides`                      | yes                                            | `PlayableSide[]`                                                                                | The sides (parties/coalitions) offered on the campaign's start screen.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `playableSides[].mainCandidates`     | yes                                            | `{ id: string, label: string, description?: string }[]`                                         | Candidates shown for this side on the start screen.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `playableSides[].playableCandidates` | no (required to start)                         | `string[]`                                                                                      | Ids (from `mainCandidates`) the player can pick in the side selector (`useSideSelectorMenu`). Optional in the type, but a candidate missing here cannot be selected, so a side without this field cannot be started.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `electionAssets`                     | yes                                            | `ElectionAsset[]`                                                                               | Image assets (logo, portraits, campaign slogans), keyed by the matching `playableSides[].id` and `mainCandidates[].id`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `electionAssets[].candidateAssets`   | yes                                            | `{ id: string, portrait: string, slogan: string }[]`                                            | Portrait and campaign-slogan image paths per candidate.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

#### Proportional regions

An election with `"election": { "type": "proportional" }` keeps its multi-member regions in a separate file, pointed at by the manifest's `files.regions` (e.g. `regions.json`), and loaded into `election.regions`:

```json
[{ "id": "vk01", "name": "Budapest", "seats": 63, "megyekods": [1] }]
```

Every `megyekod` of the candidate data must belong to exactly one region, and the region seats plus `listSeats` must equal `allSeats`.

#### Two-round mixed elections

An election with `"election": { "type": "two-round-mixed" }` models the 1990–2010 Hungarian electoral system: two-round single-member districts, territorial quota lists (`files.regions`), and national compensation seats (`listSeats` plus unfilled territorial seats, allocated via D'Hondt over fragment votes).

- `election.rules` (optional overrides of `TwoRoundRules`): `firstRoundTurnoutPercent`, `majorityPercent`, `qualifyPercent`, `minFinalists`, `secondRoundTurnoutPercent`, `secondRoundTurnoutFactor`.
- `election.transfers`: `Record<sourcePartyId, Record<targetPartyId, number>>` — percentage of a party's voters transferring to another party when its candidate is not on the second-round ballot (the remainder stays home). Second-round bargaining can shift these affinities via `political_config.json` relations (`partyId` + `bargaining`).
- Between the two rounds, questions marked with `"round": 2` are asked and the player can negotiate district withdrawals on the bargaining table.

#### Issues

`issues.json` (manifest key `files.issues`), loaded into `electionConfig.issues`. Optional; a strategic-mode feature for now. Issues are a finer way to move votes than naming the parties that win and lose: an answer moves the party on an issue (`issue-stance` effect), and the electorate of each area decides who gains.

```json
[
  {
    "id": "forradalom",
    "name": "A forradalom megítélése",
    "icon": "fire",
    "description": "Pozitív: a forradalom vívmányainak védelme.",
    "default": { "strength": 1, "opinion": 1 },
    "areas": { "vk01": { "strength": 3, "opinion": 2 } },
    "positions": { "mszmp": 1, "fkgp": 2, "kadar_part": -2 }
  }
]
```

| Field         | Required | Type                                                  | Meaning                                                                                                                                                  |
| ------------- | -------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `name`  | yes      | `string`                                              | Identifier and display name.                                                                                                                             |
| `icon`        | no       | Bootstrap icon name                                   | Shown on the issue chip of the map panel.                                                                                                                |
| `description` | no       | `string`                                              | Tooltip text; say what the positive end of the scale means.                                                                                              |
| `default`     | no       | `{ strength, opinion }`                               | Applies to every area without its own entry. Without it such areas ignore the issue.                                                                     |
| `areas`       | no       | `Record<regionId \| megyekod, { strength, opinion }>` | `strength` 0–3: how much the issue moves voters there. `opinion` -2..2: strongly against … strongly for.                                                 |
| `positions`   | yes      | `Record<partyId, number>`                             | Each party's starting position, -2..2. A party without one counts as 0. Answers and events move them; the state keeps the moved ones (`issuePositions`). |

Clicking an area on the map lists its issues (strength 1+) with their strength and the local opinion. The effect of an answer is not previewed; the question text should make the stakes clear.

#### Campaign events

`campaign_events.json` (manifest key `files.campaignEvents`)

Optional. Campaign-wide by default (shared by every playable side); a playable candidate can have its own file (`files.playableSides.<partyId>.<candidateId>.campaignEvents`), which replaces the campaign-wide one while that side is played, so one side's events never run for another. Events are evaluated at the end of every answered turn, after the answer's effects (and, on the last turn, the campaign strategies) have been applied and the results recalculated. Corresponds to the `CampaignEvent` type ([shared/types/campaign-event.ts](../../shared/types/campaign-event.ts)); evaluated by `CampaignEventEngine` ([shared/domain/engine/CampaignEventEngine.ts](../../shared/domain/engine/CampaignEventEngine.ts)).

```json
[
  {
    "id": "szentkiralyi_alexandra_withdrawal",
    "label": "Szentkirályi Alexandra Withdrawal",
    "once": true,
    "priority": 100,
    "conditions": [
      {
        "if": {
          "and": [
            { "type": "turn", "min": 18, "max": 32 },
            {
              "type": "candidate-support",
              "candidateId": "szentkiralyi_alexandra",
              "operator": "<",
              "value": 0.3
            },
            {
              "type": "answer-selected",
              "questionId": "question_12",
              "answerId": "answer_3"
            }
          ]
        },
        "effects": [
          { "type": "uniform-swing", "params": { "vitezy_david": 2 } }
        ]
      }
    ],
    "announcement": {
      "title": "Szentkirályi Alexandra visszalép",
      "body": "A főpolgármester-választási mezőny megváltozott."
    }
  }
]
```

| Field          | Required | Type                                                                                 | Description                                                                                                                                                                                                                                                                                                                                 |
| -------------- | -------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`           | yes      | `string`                                                                             | Unique, stable event id. It is stored in saved games, so **never rename an id once the campaign is published** — a renamed event would run again in games that already triggered it.                                                                                                                                                        |
| `label`        | no       | `string`                                                                             | Name for authors and logs.                                                                                                                                                                                                                                                                                                                  |
| `once`         | no       | `boolean`                                                                            | Defaults to `true`: the event runs at most once per game. `false` re-evaluates it every turn.                                                                                                                                                                                                                                               |
| `priority`     | no       | `number`                                                                             | Defaults to `0`. Higher runs first; ties keep their order in the file.                                                                                                                                                                                                                                                                      |
| `gameModes`    | no       | `("classic" \| "strategic")[]`                                                       | Restricts the event to the listed game mode(s). Individual effects inside `conditions[].effects` also accept optional `gameModes`. Omitted means both modes.                                                                                                                                                                                |
| `conditions`   | yes      | `{ if: Condition, effects: CampaignEventEffect[] }[]`                                | Alternative branches in order. The effects of the **first** branch whose `if` is met are applied, then the event counts as triggered. `effects` use the answer effect types above plus event-only effects (`withdraw-candidate`, `withdraw-district-candidates`, `split-party`, `shift-relation`, `set-relation`).                          |
| `announcement` | no       | `{ title: string, body: string, imageUri?: string, icon?: string, major?: boolean }` | Queued the first time the event runs — a `once: false` event announces only once, its later runs stay silent — and shown to the player in a dialog after the turn (not after the last turn); closing it removes it from the queue, also in the save. `icon` selects a Bootstrap icon; `major: true` renders a larger node in the chronicle. |

Every event is evaluated once per turn, in priority order, against the state left by the events before it — so a later event can react to an earlier one in the same turn, but the list is never re-run within a turn. Evaluation is deterministic: the same campaign data and the same answers always trigger the same events.

##### Candidate withdrawal

Besides the answer effect types, an event branch may contain a `withdraw-candidate` effect (mayoral elections only, never as an answer effect):

```json
{
  "type": "withdraw-candidate",
  "candidateId": "szentkiralyi_alexandra",
  "endorsedCandidateId": "vitezy_david",
  "reason": "withdrawal",
  "redistribution": {
    "vitezy_david": 0.8,
    "karacsony_gergely": 0.1,
    "_abstain": 0.1
  }
}
```

In one step it marks the candidate `inactive` (with `reason`, default `"withdrawal"`, the optional `endorsedCandidateId` and the turn) and moves the candidate's votes **in every district** by the `redistribution` shares. `_abstain` is not a candidate: those votes return to the undecided ("bizonytalan") pool, so the number of eligible voters stays the same while the number of valid votes can drop. Shares must be between 0 and 1 and add up to 1; targets must be other candidates in `parties`. Votes are rounded per district with the largest remainder method (ties go to the target that comes first alphabetically), so no voter is created or lost.

From then on the candidate cannot win, receives no votes from answer effects, strategy rewards or later events (their keys are dropped from those effects), and is left out of the polls. The player's own candidate is never withdrawn: a branch that withdraws a playable candidate must exclude the player with `{ "not": { "type": "player-candidate", "candidateId": … } }` directly in the branch condition or in its top-level `and`, otherwise the validator reports `withdraw-playable-candidate`. The engine also skips such a withdrawal if it would hit the player's candidate. The ratios in the example above are a design placeholder, not historical data.

##### Selective district withdrawals & party splits

Event branches also support two parliamentary/mixed event-only effects:

- **`withdraw-district-candidates`**: `{ type: "withdraw-district-candidates", partyId, closeRace: { between: [partyA, partyB], maxGapPercent }, redistribution }` — withdraws `partyId`'s individual candidate only in districts where `partyA` and `partyB` are within `maxGapPercent` points of each other, redistributing their district votes according to `redistribution` while keeping the party's list in the race.
- **`split-party`**: `{ type: "split-party", partyId, from: Record<sourcePartyId, number>, fromByMegye?: Record<megyekod, Record<sourcePartyId, number>> }` — activates a `dormant: true` party from `election_config.json` and splits off the specified share (`0..1`) of each source party's votes in every district (with optional per-county overrides in `fromByMegye`).

##### Replacing the player's candidate

A `replace-player-candidate` effect hands the player's campaign to another main candidate of the same side, for example when a party replaces its candidate for prime minister mid-campaign:

```json
{ "type": "replace-player-candidate", "candidateId": "orban_viktor" }
```

`candidateId` must be one of the side's `mainCandidates`; it does not need to be in `playableCandidates`, so the new face cannot be picked in the menu. From then on the portrait, the slogan, the campaign badge and the share card show the new candidate (`playerSide.activeCandidateId` in the saved state). The questions, events, advisors and end results keep coming from the originally chosen candidate's files, and the `player-candidate` condition still matches the chosen candidate: branch later content with an `event-triggered` condition on the event that made the swap.

##### Swapping the campaign slogan

A `set-slogan` effect replaces the player's campaign slogan image mid-campaign, for example after a poster or messaging question:

```json
{
  "type": "set-slogan",
  "slogan": "/images/1990_rendszervaltas/szdsz_szlogen_tudjuk.webp"
}
```

`slogan` must be a valid public image path (supports optional `gameModes`). From then on the gameplay banner displays the new slogan (`playerSide.slogan` in the saved state), overriding the candidate's default `electionAssets[].candidateAssets[].slogan`.

##### Relation changes

An event branch can change a relation from the political config. Most changes should add up, so a `shift-relation` moves the relation's hidden score by `steps` instead of replacing it:

```json
{
  "type": "shift-relation",
  "relationId": "gazdak",
  "steps": 2,
  "description": "A gazdakörök örülnek a döntésnek."
}
```

The score runs from -6 to 6, and the tone comes from it: `good` from 3, `calm` from 0, `tense` from -3, `bad` below that. A relation starts at the score of its tone (good 4, calm 1, tense -2, bad -5), so one `+3` lifts a `bad` relation only to `tense`. The shown label is the relation's `labels` entry for the new tone (`"labels": { "good": "…", "calm": "…", "tense": "…", "bad": "…" }`); without one the previous label stays. `description` replaces the relation's text.

A `set-relation` (`tone`, `label`, `description`) replaces the standing outright and resets the score to that tone. Use it only for strong turning points, such as a split.

In a two-round election a relation can also move second-round bargaining. `partyId` names the party the relation stands for, and `bargaining` maps tones to a change of that party's transfer affinity towards the player (`"bargaining": { "good": 35, "tense": -10, "bad": -30 }`, in transfer percentage points, kept within 0–100). The current tone decides it, so the deal chance, the deal partners (affinity of 30 or more) and the automatic withdrawals all follow the relation. The actual vote transfers in the run-off stay as `transfers` sets them.

A relation with a `partyId` can also carry a `pact` against a common rival: `"pact": { "against": "mszp", "when": { "type": "focus-selected", "focusId": "nagykoalicio" } }`. When the first round closes in strategic mode and `when` holds (or is missing), the two parties give way to each other in every run-off that the rival also reached: whichever of the player and the partner placed lower in the first round withdraws. The pact shows on the bargaining table as an already accepted deal with that partner.

##### Conditions

A `Condition` ([shared/types/condition.ts](../../shared/types/condition.ts)) is either a logical combination or a single check; combinations can be nested freely.

| Shape                                                                                                                           | Met when                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{ "and": Condition[] }` / `{ "or": Condition[] }` / `{ "not": Condition }`                                                     | every child / at least one child / the child is not met. `and` and `or` must not be empty.                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `{ "type": "turn", "min"?: number, "max"?: number }`                                                                            | the number of answered decisions is within `min`–`max`, both ends included. At least one bound is required.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `{ "type": "candidate-support", "candidateId", "operator", "value" }`                                                           | the candidate's current city-wide (mayoral) or candidate-list (parliamentary) share compares to `value` (a share between 0 and 1) with `<`, `<=`, `>`, `>=`. A candidate without valid votes has 0; an id that is not in `parties` is an error, never 0.                                                                                                                                                                                                                                                                      |
| `{ "type": "candidate-rank", "candidateId", "min"?: number, "max"?: number, "minGapBehind"?: number, "maxGapBehind"?: number }` | the candidate's place among the active candidates, ranked by the same share as `candidate-support` (1 = leading, ties broken by id), is within `min`–`max`. At least one bound is required. With `minGapBehind`, the candidate must also trail the one a place ahead by at least that share (0.03 = 3 points); a leader never meets it. With `maxGapBehind`, the candidate must trail the one a place ahead by at most that share; a leader always meets it. An inactive candidate has no place, so the condition is not met. |
| `{ "type": "answer-selected", "questionId", "answerId" }`                                                                       | that answer was given to that question, including on the current turn.                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `{ "type": "candidate-status", "candidateId", "status": "active" \| "inactive" \| "dormant" }`                                  | the candidate/party currently has that status (`"dormant"` until activated by a `split-party` event).                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `{ "type": "player-candidate", "candidateId" }`                                                                                 | the player plays this candidate (the side chosen in the menu).                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `{ "type": "event-triggered", "eventId" }`                                                                                      | that event has already run.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `{ "type": "focus-selected", "focusId" }`                                                                                       | the player has chosen that focus.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `{ "type": "relation", "relationId", "tone": ("good" \| "calm" \| "tense" \| "bad")[] }`                                        | the relation currently has one of these tones: its tone after the `shift-relation` and `set-relation` changes so far, otherwise its starting tone from the political config.                                                                                                                                                                                                                                                                                                                                                  |
| `{ "type": "issue-position", "issueId", "party"?, "min"?: number, "max"?: number }`                                             | the party's current position on the issue (see [Issues](#issues)) is within `min`–`max`, both ends included. `party` defaults to the player's party.                                                                                                                                                                                                                                                                                                                                                                          |
| `{ "type": "coalition-partner", "partyId" }`                                                                                    | `partyId` accepted a coalition offer and is part of the player's governing coalition (useful in epilogues).                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `{ "type": "game-mode", "mode": "classic" \| "strategic" }`                                                                     | the game is played in that mode. A side playable in both modes can use it to give, for example, a coalition partner different terms in each mode.                                                                                                                                                                                                                                                                                                                                                                             |
| `{ "type": "list-threshold", "partyId", "passed": boolean }`                                                                    | the party's list did (`true`) or did not (`false`) pass the national threshold in the final result. In a two-round election this is the list of parties that may take territorial and national seats. Use it in epilogues, for example for an ending where a party is left out of parliament.                                                                                                                                                                                                                                 |

The campaign validator reports unknown questions, answers, candidates, events, focuses, relations and issues inside conditions, as well as malformed conditions.

#### Political config

`political_config.json` ([shared/types/political.ts](../../shared/types/political.ts)) configures game modes and strategic-mode mechanics: `gameModes` (non-empty array of `"classic" | "strategic"`, e.g. `["classic", "strategic"]` for a dual-mode side that defaults to classic unless the player opts into strategic) or legacy single `gameMode` (`"classic" | "strategic"`), `focuses` (each with `id`, `title`, `summary`, `description`, optional `icon`, `completeWhen`, `failWhen`, `failEffects`), `focusBranches`, `relationGroups` (`{ id, title, icon? }[]`), `relations` (`{ id, name, groupId, icon?, tone, label, description, labels?, partyId?, bargaining?, pact? }[]`), `coalition` (`{ partners: { partyId, acceptWhen?, acceptReason, rejectReason, weight?, weightWhen? }[], maxStrongPartners? }`), and `epilogues` (`{ id, title, body, icon?, outcomes?: ("single-majority" | "coalition" | "weak-coalition" | "failed" | "opposition")[], when? }[]`). It can be campaign-wide (`files.politicalConfig`) or belong to one playable candidate (`files.playableSides.<partyId>.<candidateId>.politicalConfig`). A candidate's own file replaces the campaign-wide one while that side is played, so another side never sees its focuses or game modes.

The coalition phase opens only when the player's party has the most seats but no majority. Every accepted partner shares power: with one partner the outcome is `"coalition"`, with two or more it is `"weak-coalition"`, which the end screen shows as a weak government. `coalition.maxStrongPartners` (a whole number, default 1) raises that limit for one side: with `2`, a government of two partners is still `"coalition"` and only three or more make it weak. Each partner counts as `weight` partners (default 1), so an ideologically distant one can weaken the government alone. `weightWhen` overrides it: the first entry whose `when` condition holds gives the weight (`"weightWhen": [{ "when": { "type": "focus-selected", "focusId": "kozos_program" }, "weight": 1 }]`). The weight is fixed when the offer is made. Epilogues can target either outcome.

`focusBranches` makes the focuses a tree. Each branch is a fork: the player picks one of its focuses. The choice can still be changed until the next turn is played, then it is final. Every chosen focus stays, so the player's path is the list of choices. Branches open one at a time in the listed order; the next one opens at the earliest in the turn after the previous choice. Turns count from 1 (the first question is turn 1).

```json
"focusBranches": [
  { "id": "irany", "title": "Merre viszed a pártot?",
    "focuses": ["lassu_reformok", "forradalom_partja"],
    "availableFromTurn": 1, "requiredBeforeTurn": 2 },
  { "id": "igazsagtetel", "requires": "forradalom_partja",
    "focuses": ["megtorlas", "amnesztia"], "availableFromTurn": 3 }
]
```

- `focuses`: at least two focus ids; a focus belongs to one branch only.
- `requires`: a focus of an earlier branch. The branch is on the path only if that focus was chosen, otherwise it is skipped.
- `availableFromTurn`: the branch can be decided from this turn on (default 1).
- `requiredBeforeTurn`: while the branch is undecided, no district can be visited from this turn on. Left out, the choice is never forced.

Without `focusBranches`, all focuses form one branch open from turn 1. A `focus-selected` condition holds for any chosen focus.

A focus is completed when its `completeWhen` holds and failed when its `failWhen` holds. If exactly one focus of an open branch is already completed, it is chosen for the player and locked. A chosen focus that is not completed by the end counts as failed, and its optional `failEffects` (the same effects as an answer's `effects`) are applied once after the last turn:

```json
{
  "id": "forradalom_partja",
  "title": "…",
  "summary": "…",
  "description": "…",
  "completeWhen": { "type": "event-triggered", "eventId": "corvin_kiallas" },
  "failEffects": [{ "type": "uniform-swing", "params": { "mszmp": -2 } }]
}
```

#### Newspaper

A strategic-mode campaign (`politicalConfig.gameMode: "strategic"` or `politicalConfig.gameModes` containing `"strategic"`, active only when played in strategic mode) can run a newspaper of pre-written flavour stories: fun facts and easter eggs that never affect votes. Point the manifest's optional `files.newspaper` at the file (e.g. `newspaper.json`):

```json
{
  "cadence": { "minTurns": 2, "maxTurns": 3 },
  "papers": [
    {
      "id": "nephang",
      "name": "NÉPHANG",
      "subtitle": "Független politikai napilap",
      "logo": "/images/<route>/newspaper/nephang-logo.svg",
      "price": "Ára: 4,80 Ft"
    }
  ],
  "items": [
    {
      "id": "szivartartok",
      "paper": "nephang",
      "headline": "Szivartartók a Parlament folyosóján",
      "lead": "A felsőházi ülésterem előtt számozott réztartók sorakoznak…",
      "image": "/images/<route>/newspaper/szivartarto.jpg",
      "imageCredit": "Fotó: …",
      "when": { "type": "turn", "min": 3 },
      "weight": 1
    }
  ]
}
```

- **Papers**: each has an `id` and a `name` (the masthead), and optionally a `subtitle`, a `price` line and a `logo` shown beside the name. Each paper numbers its own issues.
- **Items**: `id`, `headline` and `lead` are required; keep the lead to two or three sentences. `paper` picks the paper (the first one when left out). `image` is a public path, shown in greyscale, with an optional `imageCredit`.
- **Timing**: after every answered decision, once `cadence.minTurns`–`maxTurns` turns have passed since the last edition (2–3 by default; the first edition comes after `minTurns`), one story is printed. Only stories not printed yet and whose `when` condition holds are eligible (see [Conditions](#conditions)). An eligible `"priority": "pinned"` story always comes first; otherwise the pick is weighted by `weight` (default 1; 0 leaves the story out unless it is pinned) and seeded, so a reloaded session prints the same story. With nothing eligible, the next turn tries again.
- **In the game**: a new edition opens by itself on the map. Event announcements also come up only on the map, after any advisor feedback. An edition printed in a turn that brought an event announcement does not open by itself: only the newspaper button's dot and strip show it. Otherwise it opens with "Elolvastam" and "Nem kérek több értesítést". The latter turns the pop-up off for every campaign (it can be turned back on in Settings); from then on the newspaper button in the map's top-left corner gets a dot and a short "Rendkívüli kiadás!" strip instead. The button also pages back through every edition so far.

The campaign validator checks the shape, unknown papers, duplicate ids, missing images and logos, and the conditions; it warns when the campaign is not in strategic mode.

#### Completion-gated focus branches, meters, early endings, secession, actions, and races

Strategic-mode campaigns also support:

- **Completion-gated focus branches**: set `"requiresCompleted": true` on a `focusBranches` entry so it only opens after `requires` reaches `"completed"` (never if it failed). Use `{ "type": "focus-status", "focusId": "...", "status": "completed" | "failed" }` in conditions to branch fallback questions/events.
- **Explicit total turn count (`politicalConfig.totalTurns`)**: optional positive integer for branching campaigns whose later slots unlock only after mandatory focuses or actions, so the HUD displays the full turn count (e.g. `0 / 24`) from turn 0.
- **Meters (`politicalConfig.meters[]`)**: visible 0–100 gauges (`id`, `title`, `description`, optional `icon`, `min`, `max`, `initialValue`). Setting `initialValue` shows the gauge on the dashboard from turn 0; otherwise it appears once an event touches it. Events modify them via `set-meter`, `shift-meter`, and `resolve-meter` (the roll is drawn once on start and persisted across reloads; resolved meters ignore further changes). Check them with `{ "type": "meter", "meterId": "...", "min"?, "max"?, "outcome"?: "hit" | "miss" | "open" }`.
- **Early endings (`end-campaign`) & county secession (`set-county-status`)**:
  - `{ "type": "end-campaign", "endingId": "..." }` ends the campaign immediately without an election or coalition offer, displaying `endResults.earlyEndings[endingId]`.
  - `{ "type": "set-county-status", "megyekods": [8, 9], "status": "seceded" | "active" }` removes or restores counties from the election; regional seats and majority thresholds shrink when all counties of a proportional region secede.
- **Post-focus actions (`politicalConfig.actions[]`)**: a one-off, permanent choice (`id`, `title`, `afterFocus`, `options[]`) shown on the map once `afterFocus` completes. Each option accepts `title`, `caption`, `description`, `imageUri`, optional `opponent`, `tone` (`"good" | "even" | "bad"`), and `toneWhen` (`[{ when, tone }]`). Choosing an action immediately runs matching campaign events and snapshots active races. Check selections with `{ "type": "action-selected", "actionId": "...", "optionId"? }`.
- **Head-to-head races (`politicalConfig.races[]`)**: parallel races (e.g. direct presidential elections) computed from party vote shares × `candidate.support` weights plus event `shift-race` bonuses, normalized to 100%. Set `"decidesOutcome": true` when the race determines the main victory/defeat headline and share card (with optional `endResults.raceEndings[raceId].won / .lost`). Check standings with `{ "type": "race", "raceId": "...", "min"?, "max"?, "outcome"?: "won" | "lost" }`.
- **1848 district map**: `"districtMap": "1848"` loads `valasztokerulet_1848.json` (24 historical regions).
