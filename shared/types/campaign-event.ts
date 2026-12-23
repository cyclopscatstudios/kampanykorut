import { CandidateInactiveReason } from "./campaign";
import { Condition } from "./condition";
import { RawEffect } from "./effects";
import { BootstrapIcon } from "./icon";
import { GameModeScoped, RelationStanding } from "./political";

export const ABSTAIN_KEY = "_abstain";

export interface WithdrawCandidateEffect {
  type: "withdraw-candidate";
  candidateId: string;
  endorsedCandidateId?: string;
  reason?: CandidateInactiveReason;
  redistribution: Record<string, number>;
}

// Withdraws the party's candidate only in districts where the two named parties
// are within `maxGapPercent` points of each other; its list stays in the race.
export interface WithdrawDistrictCandidatesEffect {
  type: "withdraw-district-candidates";
  partyId: string;
  closeRace: { between: [string, string]; maxGapPercent: number };
  redistribution: Record<string, number>;
}

// `from` is the share of each source party's votes the new party takes in every
// district; `fromByMegye` overrides it county by county (keyed by megyekod).
export interface SplitPartyEffect {
  type: "split-party";
  partyId: string;
  from: Record<string, number>;
  fromByMegye?: Record<string, Record<string, number>>;
}

export interface ReplacePlayerCandidateEffect {
  type: "replace-player-candidate";
  candidateId: string;
}

// Swaps the slogan image shown beside the player's portrait.
export interface SetSloganEffect {
  type: "set-slogan";
  slogan: string;
}

export interface SetRelationEffect extends RelationStanding {
  type: "set-relation";
  relationId: string;
}

export interface ShiftRelationEffect {
  type: "shift-relation";
  relationId: string;
  steps: number;
  description: string;
}

export type RelationEffect = SetRelationEffect | ShiftRelationEffect;

export interface SetMeterEffect {
  type: "set-meter";
  meterId: string;
  value: number;
}

export interface ShiftMeterEffect {
  type: "shift-meter";
  meterId: string;
  delta: number;
}

export interface ResolveMeterEffect {
  type: "resolve-meter";
  meterId: string;
}

// Ends the campaign at once, without an election. The ending's text is in
// the side's end results under `earlyEndings`.
export interface EndCampaignEffect {
  type: "end-campaign";
  endingId: string;
}

export interface SetCountyStatusEffect {
  type: "set-county-status";
  megyekods: number[];
  status: "seceded" | "active";
}

export interface ShiftRaceEffect {
  type: "shift-race";
  raceId: string;
  candidateId: string;
  delta: number;
}

export type MeterEffect =
  | SetMeterEffect
  | ShiftMeterEffect
  | ResolveMeterEffect;

export type CampaignEventEffect =
  | RawEffect
  | ((
      | WithdrawCandidateEffect
      | WithdrawDistrictCandidatesEffect
      | SplitPartyEffect
      | ReplacePlayerCandidateEffect
      | SetSloganEffect
      | RelationEffect
      | MeterEffect
      | ShiftRaceEffect
      | EndCampaignEffect
      | SetCountyStatusEffect
    ) &
      GameModeScoped);

export interface CampaignEventBranch {
  if: Condition;
  effects: CampaignEventEffect[];
}

export interface CampaignEventAnnouncement {
  title: string;
  body: string;
  imageUri?: string;
  icon?: BootstrapIcon;
  // Major events get a larger node in the chronicle.
  major?: boolean;
}

export interface CampaignEvent extends GameModeScoped {
  id: string;
  label?: string;
  once?: boolean;
  priority?: number;
  conditions: CampaignEventBranch[];
  announcement?: CampaignEventAnnouncement;
}
