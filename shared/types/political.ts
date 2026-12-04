import { Condition } from "./condition";
import { RawEffect } from "./effects";
import { IconName } from "./icon";

export type GameMode = "classic" | "strategic";

export const GAME_MODES: readonly GameMode[] = ["classic", "strategic"];

export interface GameModeScoped {
  gameModes?: GameMode[];
}

export interface PoliticalFocus {
  id: string;
  title: string;
  summary: string;
  description: string;
  icon?: IconName;
  completeWhen?: Condition;
  failWhen?: Condition;
  failEffects?: RawEffect[];
}

export interface FocusBranch {
  id: string;
  title?: string;
  focuses: string[];
  requires?: string;
  // Opens only once the `requires` focus has completed; a failed one keeps
  // the branch closed for good.
  requiresCompleted?: boolean;
  availableFromTurn?: number;
  requiredBeforeTurn?: number;
}

export type RelationTone = "good" | "calm" | "tense" | "bad";

export const RELATION_TONES: readonly RelationTone[] = [
  "good",
  "calm",
  "tense",
  "bad",
];

export interface RelationStanding {
  tone: RelationTone;
  label: string;
  description: string;
}

export interface RelationGroup {
  id: string;
  title: string;
  icon?: IconName;
}

export interface Relation extends RelationStanding {
  id: string;
  name: string;
  groupId: string;
  icon?: IconName;
  labels?: Partial<Record<RelationTone, string>>;
  // The party this relation stands for in second-round bargaining.
  partyId?: string;
  // Added to the party's transfer affinity towards the player, by tone.
  bargaining?: Partial<Record<RelationTone, number>>;
  // While `when` holds, the party and the player give way to each other in
  // the runoffs the common rival also reached: the one placed lower withdraws.
  pact?: { against: string; when?: Condition };
}

export type FocusOutcome = "completed" | "failed";

// A visible 0–100 gauge, such as the chance of war. Event effects move it, and
// `resolve-meter` draws against it once with the roll stored when it started.
export interface Meter {
  id: string;
  title: string;
  description: string;
  icon?: IconName;
  min?: number;
  max?: number;
  initialValue?: number;
}

export type MeterOutcome = "hit" | "miss";

export interface MeterState {
  value: number;
  roll: number;
  changedAtTurn: number;
  outcome?: MeterOutcome;
}

export type ActionTone = "good" | "even" | "bad";

export const ACTION_TONES: readonly ActionTone[] = ["good", "even", "bad"];

export interface ActionOpponent {
  name: string;
  partyId?: string;
  initials?: string;
  color?: string;
}

export interface CampaignActionOption {
  id: string;
  title: string;
  caption: string;
  description: string;
  imageUri: string;
  opponent?: ActionOpponent;
  tone?: ActionTone;
  // The first matching entry overrides the tone, so it can follow earlier
  // choices.
  toneWhen?: { when: Condition; tone: ActionTone }[];
}

// A one-off, final choice that pops up as soon as `afterFocus` completes.
export interface CampaignAction {
  id: string;
  title: string;
  afterFocus: string;
  options: CampaignActionOption[];
}

// A head-to-head vote held beside the parliamentary election, such as a
// presidential one. Each candidate gets the listed share of every party's
// votes, plus the points events add with `shift-race`.
export interface RaceCandidate {
  id: string;
  name: string;
  initials?: string;
  color?: string;
  partyId?: string;
  player?: boolean;
  when?: Condition;
  support: Record<string, number>;
}

export interface Race {
  id: string;
  title: string;
  description: string;
  icon?: IconName;
  activeWhen?: Condition;
  decidesOutcome?: boolean;
  candidates: RaceCandidate[];
}

export interface RaceState {
  bonus?: Record<string, number>;
  playerId?: string;
  candidateIds?: string[];
  shares?: Record<string, number>;
  history?: { turn: number; share: number }[];
}

export type RaceOutcome = "won" | "lost";

export interface PoliticalConfig {
  gameMode?: GameMode;
  gameModes?: GameMode[];
  // Explicit turn count for branching campaigns whose later slots unlock only
  // after mandatory focuses or actions are chosen (so turn 0 shows e.g. 0/24).
  totalTurns?: number;
  focuses?: PoliticalFocus[];
  focusBranches?: FocusBranch[];
  relationGroups?: RelationGroup[];
  relations?: Relation[];
  meters?: Meter[];
  actions?: CampaignAction[];
  races?: Race[];
  coalition?: CoalitionConfig;
  epilogues?: Epilogue[];
}

export interface CoalitionPartner {
  partyId: string;
  acceptWhen?: Condition;
  acceptReason: string;
  rejectReason: string;
  // An ideologically distant partner counts as more than one.
  weight?: number;
  // The first matching entry overrides the weight.
  weightWhen?: { when: Condition; weight: number }[];
}

export interface CoalitionConfig {
  partners: CoalitionPartner[];
  // Compared with the summed partner weights.
  maxStrongPartners?: number;
}

export type GovernmentOutcome =
  | "single-majority"
  | "coalition"
  | "weak-coalition"
  | "failed"
  | "opposition";

export const GOVERNMENT_OUTCOMES: readonly GovernmentOutcome[] = [
  "single-majority",
  "coalition",
  "weak-coalition",
  "failed",
  "opposition",
];

export interface Epilogue {
  id: string;
  title: string;
  body: string;
  icon?: IconName;
  outcomes?: GovernmentOutcome[];
  when?: Condition;
}

export interface CoalitionResponse {
  partyId: string;
  accepted: boolean;
  weight?: number;
}

export interface CoalitionState {
  responses: CoalitionResponse[];
}

export interface PoliticalDashboardState {
  seenEventIds: string[];
  selectedFocusIds?: string[];
  focusChosenAtTurn?: number;
  focusLocked?: boolean;
  selectedFocusId?: string;
  relations?: Record<
    string,
    RelationStanding & { changedAtTurn: number; score?: number }
  >;
  seenRelationIds?: string[];
  seenFocusStatus?: string;
  focusOutcomes?: Record<string, FocusOutcome>;
    appliedFailEffectFocusIds?: string[];
  meters?: Record<string, MeterState>;
  actions?: Record<string, { optionId: string; chosenAtTurn: number }>;
  races?: Record<string, RaceState>;
}

export type FocusStatus =
  | "available"
  | "selected"
  | "completed"
  | "failed"
  | "excluded"
  | "upcoming";
