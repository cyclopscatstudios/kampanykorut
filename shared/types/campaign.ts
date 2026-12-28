import { Answer } from "./answer";
import { AnswerFeedback } from "./answer-feedback";
import { District } from "./district";
import { ConditionalRawEffect, RawEffect } from "./effects";
import { IssuePositions } from "./issue";
import { Mandate, PartyVotes } from "./mandate";
import { MayoralResult } from "./mayoral-result";
import { NewspaperState } from "./newspaper";
import { CoalitionState, GameMode, PoliticalDashboardState } from "./political";
import { QuestionVariants, RawQuestion } from "./question";

export interface CampaignState {
  activeCampaignId: string;
  gameMode?: GameMode;
  playerSide?: PlayerSide;
  turn: number;
  currentQuestion?: RawQuestion;
  answerEffects?: Answer[];
  candidateListData?: CandidateListData[];
  partyListData?: PartyListData[];
  partyListVotes?: PartyListVotes;
  results?: CalculateResults;
  mayoralResult?: MayoralResult;
  candidates?: Record<string, CandidateCampaignState>;
  districtWithdrawals?: Record<string, DistrictRef[]>;
  // Party positions on issues that moved away from the configured ones.
  issuePositions?: IssuePositions;
  campaignEvents?: CampaignEventState;
  politicalDashboard?: PoliticalDashboardState;
  coalition?: CoalitionState;
  newspaper?: NewspaperState;
  introSeen?: boolean;
  campaignConfigVersion?: string;
  questionCursor?: number;
  questionVariants?: QuestionVariants;
  decisionCount?: number;
  isEnded: boolean;
  earlyEnd?: { endingId: string; turn: number };
  secededMegyekods?: number[];
  advisorFeedback?: AnswerFeedback;
  pollingOpnions?: PollingOpinions;
  campaignView?: CampaignView;
  isBaseResultsAlreadyApplied: boolean;
  twoRound?: TwoRoundState;
}

export interface DistrictWithdrawal {
  megyekod: number;
  oevk: number;
  party: string;
}

// Between the rounds the first-round votes are frozen: they decide the
// finalists and the fragment votes, while later answers move the second round.
export interface TwoRoundState {
  round: 1 | 2;
  awaitingSecondRound?: boolean;
  firstRound?: Pick<
    CampaignState,
    "candidateListData" | "partyListData" | "partyListVotes"
  >;
  withdrawals: DistrictWithdrawal[];
  deals?: SecondRoundDeal[];
}

export type SecondRoundDealMode = "mutual" | "oneSided";

export interface SecondRoundDeal {
  party: string;
  mode: SecondRoundDealMode;
  accepted: boolean;
  theirs: DistrictWithdrawal[];
  ours: DistrictWithdrawal[];
  // Agreed before the bargaining through a relation pact.
  pact?: boolean;
}

// "dormant": a party that only enters the race through a split-party event.
export type CandidateStatus = "active" | "inactive" | "dormant";

export type CandidateInactiveReason =
  | "withdrawal"
  | "disqualification"
  // Every vote went to a party split from it (split-party with share 1).
  | "merged"
  | "other";

export interface CandidateCampaignState {
  status: CandidateStatus;
  inactiveReason?: CandidateInactiveReason;
  endorsedCandidateId?: string;
  splitFromIds?: string[];
  changedAtTurn?: number;
}

export interface CampaignEventState {
  triggeredEventIds: string[];
  pendingAnnouncementIds: string[];
  triggeredAtTurn?: Record<string, number>;
}

export type CurrentView = "MapView" | "QuestionView" | "VoteCountingView";

export type DistrictRef = Pick<CandidateListData, "megyekod" | "oevk">;

export interface CampaignView {
  type: CurrentView;
  district?: Pick<CandidateListData, "megyekod" | "oevk">;
}

export interface PollingOpinions {
  candidateListData?: CandidateListData[];
  partyListData?: PartyListData[];
  percentages?: PartyResults;
  selectedPollsterId?: string;
  polls?: Record<string, number>;
}

export type PlayerSide = {
  partyId: string;
  candidateId?: string;
  // The candidate who fronts the campaign after a replace-player-candidate
  // event; candidateId keeps naming the chosen side and its files.
  activeCandidateId?: string;
  slogan?: string;
};

export interface CandidateListData {
  megyekod: number;
  megye: string;
  oevk: number;
  telepules: string;
  valasztopolgar: number;
  partok: Record<string, number | undefined>;
  jeloltek?: Record<string, string[] | undefined>;
}

export interface PartyListData {
  megyekod: number;
  megye: string;
  oevk: number;
  partok: Record<string, number | undefined>;
}

export type PartyListVotes = Record<string, number>;

export interface CalculateResults {
  totals: PartyResults;
  mandates: Mandate[];
  constituencySeats: Record<string, number>;
  listSeats: Record<string, number>;
  compensation: {
    losingVotes: PartyVotes;
    winnerCompensation: PartyVotes;
    total: PartyVotes;
  };
  percentages: PartyResults;
  regions?: RegionSeatResult[];
  twoRound?: TwoRoundResult;
}

export interface RegionSeatResult {
  id: string;
  name: string;
  seats: number;
  votes: PartyVotes;
  allocation: Record<string, number>;
  unfilled?: number;
}

export interface TwoRoundDistrictResult {
  megyekod: number;
  oevk: number;
  firstRound: { votes: PartyVotes; turnout: number; valid: boolean };
  finalists: string[];
  secondRound?: { votes: PartyVotes; turnout: number; valid: boolean };
  winner: string | null;
}

export interface TwoRoundResult {
  districts: TwoRoundDistrictResult[];
  vacantSeats: number;
  nationalSeats: number;
  thresholdParties: string[];
}

export interface PartyResults {
  candidateListResults: Record<string, number>;
  partyListResults: Record<string, number>;
}

export interface Decision {
  questionId: string;
  answerId: string;
  effects: RawEffect[];
  conditionalEffects?: ConditionalRawEffect[];
  selectedDistrict?: District | null;
}

export interface PendingTurn {
  newGameState: CampaignState;
  decision: Decision;
  rawAnswer: string;
}
