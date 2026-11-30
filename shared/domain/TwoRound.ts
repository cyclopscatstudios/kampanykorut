import type {
  CalculateResults,
  CampaignState,
  CandidateListData,
  DistrictWithdrawal,
  ElectionConfig,
  SecondRoundTransfers,
  TwoRoundState,
} from "@shared/types";
import { getParliamentaryConfig } from "./ElectionType";
import { isTwoRoundMixedElection } from "./TwoRoundMixedCalculator";

export const ALLY_TRANSFER_PERCENT = 30;

export function getInitialTwoRoundState(
  electionConfig: ElectionConfig | undefined,
): TwoRoundState | undefined {
  return isTwoRoundMixedElection(getParliamentaryConfig(electionConfig))
    ? { round: 1, withdrawals: [] }
    : undefined;
}

export function isAwaitingSecondRound(state: Pick<CampaignState, "twoRound">) {
  return Boolean(state.twoRound?.awaitingSecondRound);
}

export function getAllies(
  party: string,
  transfers: SecondRoundTransfers = {},
): string[] {
  return Object.entries(transfers[party] ?? {})
    .filter(
      ([ally, pct]) =>
        ally !== party && ally !== "_abstain" && pct >= ALLY_TRANSFER_PERCENT,
    )
    .map(([ally]) => ally);
}

// Withdraw where the party is third or lower in the run-off and an ally is
// ahead of it, so its voters can carry the ally over the line.
export function recommendWithdrawals(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  party: string,
  transfers?: SecondRoundTransfers,
): DistrictWithdrawal[] {
  const allies = new Set(getAllies(party, transfers));
  if (!allies.size) return [];
  return (results?.twoRound?.districts ?? []).flatMap((district) => {
    if (!district.secondRound) return [];
    const rank = district.finalists.indexOf(party);
    const allyAhead = district.finalists
      .slice(0, Math.max(rank, 0))
      .some((other) => allies.has(other));
    return rank >= 2 && allyAhead
      ? [{ megyekod: district.megyekod, oevk: district.oevk, party }]
      : [];
  });
}

export function recommendRivalWithdrawals(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  playerParty: string | undefined,
  transfers?: SecondRoundTransfers,
): DistrictWithdrawal[] {
  const parties = new Set(
    (results?.twoRound?.districts ?? []).flatMap((d) => d.finalists),
  );
  return [...parties]
    .filter((party) => party !== playerParty)
    .flatMap((party) => recommendWithdrawals(results, party, transfers));
}

export function isWithdrawn(
  withdrawals: DistrictWithdrawal[] | undefined,
  district: Pick<DistrictWithdrawal, "megyekod" | "oevk">,
  party: string,
) {
  return (withdrawals ?? []).some(
    (w) =>
      w.megyekod === district.megyekod &&
      w.oevk === district.oevk &&
      w.party === party,
  );
}

export const VACANT_DISTRICT = "_vacant";

export function getDecidingRoundRows(
  rows: CandidateListData[],
  results: Pick<CalculateResults, "twoRound"> | undefined,
): CandidateListData[] {
  const districts = results?.twoRound?.districts;
  if (!districts) return rows;
  const index = new Map(districts.map((d) => [`${d.megyekod}-${d.oevk}`, d]));
  return rows.map((row) => {
    const district = index.get(`${row.megyekod}-${row.oevk}`);
    if (!district) return row;
    const votes = district.secondRound?.votes ?? district.firstRound.votes;
    return { ...row, partok: { ...votes } };
  });
}

export function getWinnerMapRows(
  rows: CandidateListData[],
  results: Pick<CalculateResults, "twoRound"> | undefined,
): CandidateListData[] {
  const districts = results?.twoRound?.districts;
  if (!districts) return rows;
  const vacant = new Set(
    districts.filter((d) => !d.winner).map((d) => `${d.megyekod}-${d.oevk}`),
  );
  return getDecidingRoundRows(rows, results).map((row) =>
    vacant.has(`${row.megyekod}-${row.oevk}`)
      ? { ...row, partok: { [VACANT_DISTRICT]: 0 } }
      : row,
  );
}

export interface RoundBreakSummary {
  decided: number;
  won: number;
  runoffs: number;
  withdrawals: number;
}

export function getRoundBreakSummary(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  party: string | undefined,
  withdrawals: DistrictWithdrawal[],
): RoundBreakSummary {
  const districts = results?.twoRound?.districts ?? [];
  const decided = districts.filter((d) => !d.secondRound);
  return {
    decided: decided.length,
    won: decided.filter((d) => d.winner === party).length,
    runoffs: districts.filter(
      (d) => d.secondRound && party && d.finalists.includes(party),
    ).length,
    withdrawals: withdrawals.length,
  };
}
