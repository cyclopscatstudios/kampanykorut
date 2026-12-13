import type {
  CalculateResults,
  CampaignState,
  DistrictWithdrawal,
  ElectionConfig,
  Relation,
  SecondRoundDeal,
  SecondRoundTransfers,
  TwoRoundState,
} from "@shared/types";
import { getParliamentaryConfig } from "./ElectionType";
import { isTwoRoundMixedElection } from "./TwoRoundMixedCalculator";

export const ALLY_TRANSFER_PERCENT = 30;
export const DEAL_BASE_BONUS = 5;
export const DEAL_GIVE_BONUS = 10;
export const DEAL_ASK_COST = 1;

export function getSecondRoundTransfers(
  electionConfig: ElectionConfig | undefined,
): SecondRoundTransfers | undefined {
  const config = getParliamentaryConfig(electionConfig);
  return isTwoRoundMixedElection(config)
    ? (config.election.transfers ?? {})
    : undefined;
}

export function getBargainingTransfers(
  transfers: SecondRoundTransfers | undefined,
  state: Pick<CampaignState, "playerSide" | "politicalDashboard">,
  relations: Pick<Relation, "id" | "tone" | "partyId" | "bargaining">[] = [],
): SecondRoundTransfers | undefined {
  const player = state.playerSide?.partyId;
  if (!transfers || !player) {
    return transfers;
  }
  let next = transfers;
  for (const { id, tone, partyId, bargaining } of relations) {
    const current = state.politicalDashboard?.relations?.[id]?.tone ?? tone;
    const bonus = bargaining?.[current] ?? 0;
    if (!partyId || partyId === player || !bonus) {
      continue;
    }
    const shift = (row: Record<string, number> = {}, to: string) => ({
      ...row,
      [to]: Math.min(Math.max((row[to] ?? 0) + bonus, 0), 100),
    });
    next = { ...next, [partyId]: shift(next[partyId], player) };
    if (next[player]?.[partyId] !== undefined) {
      next = { ...next, [player]: shift(next[player], partyId) };
    }
  }
  return next;
}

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
  ignore?: string,
): DistrictWithdrawal[] {
  const allies = new Set(
    getAllies(party, transfers).filter((ally) => ally !== ignore),
  );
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
    .flatMap((party) =>
      recommendWithdrawals(results, party, transfers, playerParty),
    );
}

export const districtKey = (d: Pick<DistrictWithdrawal, "megyekod" | "oevk">) =>
  `${d.megyekod}-${d.oevk}`;

export const withdrawalKey = (w: DistrictWithdrawal) =>
  `${districtKey(w)}-${w.party}`;

function uniqueWithdrawals(list: DistrictWithdrawal[]) {
  return [...new Map(list.map((w) => [withdrawalKey(w), w])).values()];
}

export const runoffs = (
  results: Pick<CalculateResults, "twoRound"> | undefined,
) => (results?.twoRound?.districts ?? []).filter((d) => d.secondRound);

export function getAffinity(
  party: string,
  other: string,
  transfers: SecondRoundTransfers = {},
) {
  return Math.max(
    transfers[party]?.[other] ?? 0,
    transfers[other]?.[party] ?? 0,
  );
}

export function isDealPartner(
  player: string,
  party: string,
  transfers?: SecondRoundTransfers,
) {
  return getAffinity(player, party, transfers) >= ALLY_TRANSFER_PERCENT;
}

export function getDealChance(
  affinity: number,
  offer: { theirs: number; ours: number },
) {
  if (!offer.theirs) return 0;
  const chance =
    affinity +
    DEAL_BASE_BONUS +
    DEAL_GIVE_BONUS * offer.ours -
    DEAL_ASK_COST * offer.theirs;
  return Math.round(Math.min(Math.max(chance, 5), 95));
}

export function getDealWithdrawals(deals: SecondRoundDeal[] = []) {
  return deals
    .filter((deal) => deal.accepted)
    .flatMap((deal) => [...deal.theirs, ...deal.ours]);
}

export function collectSecondRoundWithdrawals(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  player: string | undefined,
  playerWithdrawals: DistrictWithdrawal[] | undefined,
  transfers: SecondRoundTransfers | undefined,
  deals?: SecondRoundDeal[],
): DistrictWithdrawal[] {
  const dealt = getDealWithdrawals(deals);
  const helped = new Set(
    dealt.filter((w) => w.party !== player).map(districtKey),
  );
  const own = (
    playerWithdrawals ?? recommendWithdrawals(results, player ?? "", transfers)
  ).filter((w) => w.party === player && !helped.has(districtKey(w)));
  return uniqueWithdrawals([
    ...own,
    ...dealt,
    ...recommendRivalWithdrawals(results, player, transfers),
  ]);
}

export function getPactDeals(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  player: string,
  pacts: { partyId: string; against: string }[],
): SecondRoundDeal[] {
  return pacts.flatMap(({ partyId, against }) => {
    const theirs: DistrictWithdrawal[] = [];
    const ours: DistrictWithdrawal[] = [];
    for (const d of runoffs(results)) {
      const mine = d.finalists.indexOf(player);
      const partner = d.finalists.indexOf(partyId);
      if (mine < 0 || partner < 0 || !d.finalists.includes(against)) continue;
      const place = { megyekod: d.megyekod, oevk: d.oevk };
      if (partner > mine) theirs.push({ ...place, party: partyId });
      else ours.push({ ...place, party: player });
    }
    if (!theirs.length && !ours.length) return [];
    return [
      {
        party: partyId,
        mode: ours.length && theirs.length ? "mutual" : "oneSided",
        accepted: true,
        pact: true,
        theirs,
        ours,
      },
    ];
  });
}
