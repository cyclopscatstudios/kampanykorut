import {
  CalculateResults,
  CampaignConfig,
  CandidateListData,
  DistrictWithdrawal,
  RegionSeatResult,
} from "@shared/types";

export type VotePercentage = {
  votes?: number;
  percentage: number;
  isWinner?: boolean;
  candidates?: string[];
};

export function calculateVotePercentages(
  votes?: Record<string, number | undefined>,
  candidates?: Record<string, string[] | undefined>,
): Record<string, VotePercentage> | undefined {
  if (!votes) {
    return;
  }

  const totalVotes = Object.values(votes).reduce(
    (sum, value) => (sum ?? 0) + (value ?? 0),
    0,
  );

  const maxVotes = Math.max(...Object.values(votes).map((v) => v ?? 0));

  return Object.fromEntries(
    Object.entries(votes).map(([party, voteCount]) => [
      party,
      {
        votes: voteCount ?? 0,
        percentage: Number(
          (((voteCount ?? 0) / (totalVotes ?? 0)) * 100).toFixed(2),
        ),
        isWinner: (voteCount ?? 0) === maxVotes,
        candidates: candidates?.[party],
      },
    ]),
  );
}

export interface Candidate {
  name: string;
  party: string;
  votes: number;
  percentage: number;
  isWinner: boolean;
  seats?: number;
  withdrawn?: boolean;
}

export function getCandidates(
  candidates: Record<string, string[] | undefined> | undefined,
  votePercentage: Record<string, VotePercentage> | undefined,
): Candidate[] {
  if (!candidates || !votePercentage) {
    return [];
  }

  return Object.entries(candidates)
    .flatMap(([party, candidateList]) =>
      (candidateList ?? []).map((candidate) => ({
        name: candidate,
        party,
        votes: votePercentage[party]?.votes ?? 0,
        percentage: votePercentage[party]?.percentage ?? 0,
        isWinner: votePercentage[party]?.isWinner ?? false,
      })),
    )
    .sort((a, b) => b.votes - a.votes);
}

// A list election names no district candidate, so each party row shows its
// leader and the seats it won in the district's region.
export function getPartyRows(
  votePercentage: Record<string, VotePercentage> | undefined,
  config: CampaignConfig,
  region?: RegionSeatResult,
): Candidate[] {
  if (!votePercentage) {
    return [];
  }
  return Object.entries(votePercentage)
    .filter(([party, result]) => party !== "_other" && (result.votes ?? 0) > 0)
    .map(([party, result]) => {
      const info = getPartyById(party, config);
      return {
        name: info?.leader ?? info?.name ?? party,
        party,
        votes: result.votes ?? 0,
        percentage: result.percentage,
        isWinner: result.isWinner ?? false,
        seats: region ? (region.allocation[party] ?? 0) : undefined,
      };
    })
    .sort((a, b) => b.votes - a.votes);
}

export function getDistrictRegion(
  district: Pick<CandidateListData, "megyekod"> | null,
  config: CampaignConfig,
  results?: Pick<CalculateResults, "regions">,
): RegionSeatResult | undefined {
  if (!district) {
    return undefined;
  }
  const election = config.electionConfig.election;
  const regions = election && "regions" in election ? election.regions : [];
  const region = regions.find((r) => r.megyekods.includes(district.megyekod));
  return results?.regions?.find((r) => r.id === region?.id);
}

export function getResultTitle(
  district: Pick<CandidateListData, "megye" | "oevk" | "telepules">,
): string {
  return district.telepules === district.megye
    ? district.megye
    : `${district.megye} ${district.oevk}`;
}

export function getPartyById(id: string, config: CampaignConfig) {
  const parties = config.electionConfig.parties;
  return parties.find((party) => party.id === id);
}

export interface TwoRoundPanel {
  rounds: { round: 1 | 2; candidates: Candidate[] }[];
  decidingRound: 1 | 2;
  vacant: boolean;
}

export function getTwoRoundPanel(
  district:
    | (Pick<CandidateListData, "megyekod" | "oevk"> & {
        jeloltek?: Record<string, string[] | undefined>;
      })
    | null,
  results: Pick<CalculateResults, "twoRound"> | undefined,
  withdrawals: DistrictWithdrawal[] | undefined,
  config: CampaignConfig,
): TwoRoundPanel | undefined {
  const row = district
    ? results?.twoRound?.districts.find(
        (d) => d.megyekod === district.megyekod && d.oevk === district.oevk,
      )
    : undefined;
  if (!row) return undefined;
  const withdrawn = new Set(
    (withdrawals ?? [])
      .filter((w) => w.megyekod === row.megyekod && w.oevk === row.oevk)
      .map((w) => w.party),
  );
  const decidingRound = row.secondRound ? 2 : 1;
  const candidates = (
    votes: Record<string, number>,
    round: 1 | 2,
  ): Candidate[] =>
    getPartyRows(calculateVotePercentages(votes), config).map((c) => ({
      ...c,
      name: district?.jeloltek?.[c.party]?.join(", ") || c.name,
      isWinner: round === decidingRound && c.party === row.winner,
      withdrawn: round === 1 && withdrawn.has(c.party),
    }));
  return {
    rounds: [
      { round: 1, candidates: candidates(row.firstRound.votes, 1) },
      ...(row.secondRound
        ? [
            {
              round: 2 as const,
              candidates: candidates(row.secondRound.votes, 2),
            },
          ]
        : []),
    ],
    decidingRound,
    vacant: !row.winner,
  };
}
