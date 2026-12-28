import { PartyListVotes } from "../campaign";
import { Issue } from "../issue";

export type ElectionType =
  | "parliamentary"
  | "mayoral"
  | "proportional"
  | "two-round-mixed";

export type ElectionResultRule = "plurality";

export interface ParliamentaryElectionDefinition {
  type: "parliamentary";
}

// One multi-member region of a proportional election. Its votes are the sum of
// the candidate list rows of the listed counties (megyekod).
export interface ProportionalRegion {
  id: string;
  name: string;
  seats: number;
  megyekods: number[];
}

// Regional seats go by D'Hondt per region; the national `listSeats` go by
// D'Hondt over the votes each party did not turn into a regional seat.
export interface ProportionalElectionDefinition {
  type: "proportional";
  regions: ProportionalRegion[];
}

export interface TwoRoundRules {
  firstRoundTurnoutPercent: number;
  majorityPercent: number;
  qualifyPercent: number;
  minFinalists: number;
  secondRoundTurnoutPercent: number;
  secondRoundTurnoutFactor: number;
}

// Percent of a party's voters going to each other party when its candidate is
// not on the second-round ballot; the rest stay home.
export type SecondRoundTransfers = Record<string, Record<string, number>>;

// The 1990-2010 Hungarian system: single-member districts in two rounds,
// territorial lists by quota (`regions`), and `listSeats` national seats plus
// the territorial seats left unfilled, by D'Hondt over the fragment votes.
export interface TwoRoundMixedElectionDefinition {
  type: "two-round-mixed";
  regions: ProportionalRegion[];
  rules?: Partial<TwoRoundRules>;
  transfers?: SecondRoundTransfers;
}

export interface MayoralElectionDefinition {
  type: "mayoral";
  resultRule?: ElectionResultRule;
}

export type ElectionDefinition =
  | ParliamentaryElectionDefinition
  | ProportionalElectionDefinition
  | TwoRoundMixedElectionDefinition
  | MayoralElectionDefinition;

export interface CampaignIntro {
  title?: string;
  subtitle?: string;
  text: string;
}

interface ElectionConfigBase {
  title: string;
  year: string;
  intro?: CampaignIntro;
  background?: string;
  districtBoost?: boolean;
  allowDeadlock?: boolean;
  randomAnswerOrder?: boolean;
  baseResults?: Record<string, Record<string, number>>;
  parties: RawParty[];
  playableSides: PlayableSide[];
  electionAssets: ElectionAsset[];
  districtMap: DistrictMapType;
  // Strategic mode: issues that answers and events move votes by.
  issues?: Issue[];
}

export interface ParliamentaryElectionConfig extends ElectionConfigBase {
  election?:
    | ParliamentaryElectionDefinition
    | ProportionalElectionDefinition
    | TwoRoundMixedElectionDefinition;
  listSeats: number;
  allSeats: number;
  thresholdPercent: number;
  partyListVotes: PartyListVotes;
}

export interface MayoralElectionConfig extends ElectionConfigBase {
  election: MayoralElectionDefinition;
  partyListVotes?: PartyListVotes;
}

export type ElectionConfig =
  | ParliamentaryElectionConfig
  | MayoralElectionConfig;

// "2011" / "2024": OEVK map by the year it was adopted; "budapest-districts": the 23 Budapest districts;
// "1848": 24 multi-member districts of the 1848 counties, Transylvania included and Croatia-Slavonia left out, keyed as megyekod 1-24, oevk 1.
// "1945": 16 multi-member districts modelled on the 1945 election, keyed as megyekod 1-16, oevk 1.
// "1990": the 176 single-member districts of 1990-2011 (2/1990. MT rendelet), keyed by county code and district number.
export type DistrictMapType =
  | "2011"
  | "2024"
  | "budapest-districts"
  | "1945"
  | "1848"
  | "1990";

export type RawParty = {
  id: string;
  name: string;
  shortName?: string;
  color: string;
  // The face of the party list, shown where no district candidate is named.
  leader?: string;
  leaderImageUri?: string;
  // Hidden and voteless until a split-party event brings it into the race.
  dormant?: boolean;
  // Runs district candidates only: no list, no fragment votes, no threshold.
  independent?: boolean;
  // A joint district candidate; its fragment votes are split by these percents.
  jointOf?: Record<string, number>;
};

export interface PlayableSide {
  id: string;
  label: string;
  description?: string;
  mainCandidates: Candidate[];
  playableCandidates?: string[];
}

export interface Candidate {
  id: string;
  label: string;
  description?: string;
}

export interface ElectionAsset {
  id: string;
  party_logo: string;
  candidateAssets: CandidateAsset[];
}

export interface CandidateAsset {
  id: string;
  portrait: string;
  slogan: string;
}
