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
  // The branch belongs to the path on which this campaign event has run.
  requiresEvent?: string;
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

export interface PoliticalConfig {
  gameMode?: GameMode;
  gameModes?: GameMode[];
  focuses?: PoliticalFocus[];
  focusBranches?: FocusBranch[];
  relationGroups?: RelationGroup[];
  relations?: Relation[];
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
}

export type FocusStatus =
  | "available"
  | "selected"
  | "completed"
  | "failed"
  | "excluded"
  | "upcoming";
