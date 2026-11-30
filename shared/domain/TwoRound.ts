import type {
  CalculateResults,
  CampaignState,
  CandidateListData,
  DistrictWithdrawal,
  ElectionConfig,
  SecondRoundDeal,
  SecondRoundDealMode,
  SecondRoundTransfers,
  TwoRoundDistrictResult,
  TwoRoundState,
} from "@shared/types";
import { getParliamentaryConfig } from "./ElectionType";
import {
  DEFAULT_TWO_ROUND_RULES,
  getTwoRoundRules,
  isTwoRoundMixedElection,
} from "./TwoRoundMixedCalculator";

export const ALLY_TRANSFER_PERCENT = 30;
export const DEAL_MUTUAL_BONUS = 5;
export const DEAL_DISTRICT_BONUS = 12;

export function getSecondRoundTransfers(
  electionConfig: ElectionConfig | undefined,
): SecondRoundTransfers | undefined {
  const config = getParliamentaryConfig(electionConfig);
  return isTwoRoundMixedElection(config)
    ? config.election.transfers
    : undefined;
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

const districtKey = (d: Pick<DistrictWithdrawal, "megyekod" | "oevk">) =>
  `${d.megyekod}-${d.oevk}`;

export const withdrawalKey = (w: DistrictWithdrawal) =>
  `${districtKey(w)}-${w.party}`;

function uniqueWithdrawals(list: DistrictWithdrawal[]) {
  return [...new Map(list.map((w) => [withdrawalKey(w), w])).values()];
}

const runoffs = (results: Pick<CalculateResults, "twoRound"> | undefined) =>
  (results?.twoRound?.districts ?? []).filter((d) => d.secondRound);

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

export function getDealSweeteners(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  player: string,
  partner: string,
): DistrictWithdrawal[] {
  return runoffs(results)
    .filter((d) => d.finalists[0] === player && d.finalists[1] === partner)
    .map((d) => ({
      district: d,
      margin:
        (d.firstRound.votes[player] ?? 0) - (d.firstRound.votes[partner] ?? 0),
    }))
    .sort((a, b) => a.margin - b.margin)
    .map(({ district }) => ({
      megyekod: district.megyekod,
      oevk: district.oevk,
      party: player,
    }));
}

export function buildDealOffer(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  player: string,
  partner: string,
  transfers?: SecondRoundTransfers,
  extra = 0,
): Pick<SecondRoundDeal, "theirs" | "ours"> {
  const automatic = new Set(
    recommendWithdrawals(results, partner, transfers, player).map(districtKey),
  );
  const theirs: DistrictWithdrawal[] = [];
  const ours: DistrictWithdrawal[] = [];
  for (const d of runoffs(results)) {
    const mine = d.finalists.indexOf(player);
    const their = d.finalists.indexOf(partner);
    if (mine < 0 || their < 0) continue;
    const place = { megyekod: d.megyekod, oevk: d.oevk };
    if (their > mine) {
      if (!automatic.has(districtKey(d))) {
        theirs.push({ ...place, party: partner });
      }
    } else ours.push({ ...place, party: player });
  }
  if (extra > 0) {
    const given = new Set(
      getDealSweeteners(results, player, partner)
        .slice(0, extra)
        .map(districtKey),
    );
    for (const d of runoffs(results)) {
      if (given.has(districtKey(d))) {
        theirs.splice(
          theirs.findIndex((w) => districtKey(w) === districtKey(d)),
          1,
        );
        ours.push({ megyekod: d.megyekod, oevk: d.oevk, party: player });
      }
    }
  }
  return { theirs, ours };
}

function countAutomaticWithdrawals(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  player: string,
  partner: string,
  transfers?: SecondRoundTransfers,
) {
  const behind = new Set(
    runoffs(results)
      .filter((d) => {
        const mine = d.finalists.indexOf(player);
        return mine >= 0 && d.finalists.indexOf(partner) > mine;
      })
      .map(districtKey),
  );
  return recommendWithdrawals(results, partner, transfers, player).filter((w) =>
    behind.has(districtKey(w)),
  ).length;
}

export const dealCounts = (
  offer: Pick<SecondRoundDeal, "theirs" | "ours">,
) => ({
  theirs: offer.theirs.length,
  ours: offer.ours.length,
});

export function getDealChance(
  affinity: number,
  offer: { theirs: number; ours: number },
  mode: SecondRoundDealMode,
) {
  if (!offer.theirs) return 0;
  const chance =
    mode === "mutual" && offer.ours
      ? affinity + DEAL_MUTUAL_BONUS + DEAL_DISTRICT_BONUS * offer.ours
      : affinity - 15;
  return Math.round(Math.min(Math.max(chance, 5), 95));
}

export function getDealWithdrawals(deals: SecondRoundDeal[] = []) {
  return deals
    .filter((deal) => deal.accepted)
    .flatMap((deal) =>
      deal.mode === "mutual" ? [...deal.theirs, ...deal.ours] : deal.theirs,
    );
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

export interface BargainingRow {
  megyekod: number;
  oevk: number;
  name: string;
  rank: number;
  recommended: boolean;
  withdrawn: boolean;
  lockedBy?: "ours" | "theirs";
  shares: { party: string; percent: number }[];
}

function firstRoundShares(district: TwoRoundDistrictResult, player: string) {
  const votes = district.firstRound.votes;
  const total = Object.values(votes).reduce((sum, v) => sum + v, 0);
  return district.finalists
    .filter((party) => party !== player)
    .map((party) => ({
      party,
      percent: total > 0 ? ((votes[party] ?? 0) / total) * 100 : 0,
    }));
}

export function getBargainingRows(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  rows: CandidateListData[],
  player: string,
  transfers: SecondRoundTransfers | undefined,
  chosen: Set<string>,
  deals: SecondRoundDeal[] = [],
): BargainingRow[] {
  const names = new Map(rows.map((r) => [districtKey(r), r.megye]));
  const recommended = new Set(
    recommendWithdrawals(results, player, transfers).map(districtKey),
  );
  const accepted = deals.filter((deal) => deal.accepted);
  const ours = new Set(
    accepted
      .filter((deal) => deal.mode === "mutual")
      .flatMap((deal) => deal.ours.map(districtKey)),
  );
  const theirs = new Set(
    accepted.flatMap((deal) => deal.theirs.map(districtKey)),
  );
  return runoffs(results)
    .filter((d) => d.finalists.includes(player))
    .map((d) => {
      const key = districtKey(d);
      const lockedBy = ours.has(key)
        ? ("ours" as const)
        : theirs.has(key)
          ? ("theirs" as const)
          : undefined;
      return {
        megyekod: d.megyekod,
        oevk: d.oevk,
        name: `${names.get(key) ?? d.megyekod} ${d.oevk}.`,
        rank: d.finalists.indexOf(player) + 1,
        recommended: recommended.has(key),
        withdrawn: lockedBy === "ours" || (!lockedBy && chosen.has(key)),
        lockedBy,
        shares: firstRoundShares(d, player),
      };
    })
    .sort(
      (a, b) =>
        Number(b.recommended) - Number(a.recommended) ||
        Number(Boolean(b.lockedBy)) - Number(Boolean(a.lockedBy)) ||
        b.rank - a.rank ||
        a.megyekod - b.megyekod ||
        a.oevk - b.oevk,
    );
}

export interface DealPartnerView {
  party: string;
  affinity: number;
  partner: boolean;
  offer: Pick<SecondRoundDeal, "theirs" | "ours">;
  automatic: number;
  sweeteners: number;
  chance: Record<SecondRoundDealMode, number>;
  deal?: SecondRoundDeal;
}

export function getPartnerDealChance(
  partner: Pick<DealPartnerView, "affinity" | "offer" | "sweeteners">,
  mode: SecondRoundDealMode,
  extra = 0,
) {
  const given = mode === "mutual" ? Math.min(extra, partner.sweeteners) : 0;
  return getDealChance(
    partner.affinity,
    {
      theirs: partner.offer.theirs.length - given,
      ours: partner.offer.ours.length + given,
    },
    mode,
  );
}

export function getDealPartners(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  player: string,
  transfers: SecondRoundTransfers | undefined,
  deals: SecondRoundDeal[] = [],
): DealPartnerView[] {
  const rivals = new Set<string>();
  for (const d of runoffs(results)) {
    if (!d.finalists.includes(player)) continue;
    for (const party of d.finalists) {
      if (party !== player && !party.startsWith("_")) rivals.add(party);
    }
  }
  return [...rivals]
    .map((party) => {
      const affinity = getAffinity(player, party, transfers);
      const offer = buildDealOffer(results, player, party, transfers);
      const automatic = countAutomaticWithdrawals(
        results,
        player,
        party,
        transfers,
      );
      return {
        party,
        affinity,
        partner: affinity >= ALLY_TRANSFER_PERCENT,
        offer,
        automatic,
        sweeteners: getDealSweeteners(results, player, party).length,
        chance: {
          mutual: getDealChance(affinity, dealCounts(offer), "mutual"),
          oneSided: getDealChance(affinity, dealCounts(offer), "oneSided"),
        },
        deal: deals.find((deal) => deal.party === party),
      };
    })
    .sort(
      (a, b) =>
        Number(b.partner) - Number(a.partner) || b.affinity - a.affinity,
    );
}

export function getChosenWithdrawals(
  chosen: Set<string>,
  player: string,
): DistrictWithdrawal[] {
  return [...chosen].map((key) => {
    const [megyekod, oevk] = key.split("-").map(Number);
    return { megyekod, oevk, party: player };
  });
}

export function getInitialChoice(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  player: string,
  transfers?: SecondRoundTransfers,
) {
  return new Set(
    recommendWithdrawals(results, player, transfers).map(districtKey),
  );
}

export interface SeatTier {
  won: number;
  all: number;
}

export function getTwoRoundSeatTiers(
  results: Pick<CalculateResults, "twoRound" | "regions" | "mandates">,
  party: string,
): Record<"constituency" | "territorial" | "national", SeatTier> | undefined {
  const twoRound = results.twoRound;
  if (!twoRound) return undefined;
  const mandate = results.mandates.find((m) => m.party === party);
  const territorialSeats = (results.regions ?? []).reduce(
    (sum, r) => sum + r.seats - (r.unfilled ?? 0),
    0,
  );
  return {
    constituency: {
      won: mandate?.constituencySeats ?? 0,
      all: twoRound.districts.length,
    },
    territorial: {
      won: mandate?.territorialSeats ?? 0,
      all: territorialSeats,
    },
    national: { won: mandate?.listSeats ?? 0, all: twoRound.nationalSeats },
  };
}

export function isDecidedInFirstRound(
  state: Pick<CampaignState, "twoRound" | "results">,
  district: Pick<DistrictWithdrawal, "megyekod" | "oevk"> | null | undefined,
) {
  if (state.twoRound?.round !== 2 || !district) return false;
  const row = state.results?.twoRound?.districts.find(
    (d) => d.megyekod === district.megyekod && d.oevk === district.oevk,
  );
  return Boolean(row && !row.secondRound);
}

export interface FirstRoundOverview {
  turnout: number;
  districts: number;
  decided: number;
  won: number;
  runoffs: number;
  inRunoff: number;
  threshold: number;
  validTurnout: number;
  qualify: number;
  lists: { party: string; percent: number; seats: number; passed: boolean }[];
  unfilled: number;
}

export function getFirstRoundOverview(
  results:
    | Pick<CalculateResults, "twoRound" | "regions" | "mandates">
    | undefined,
  rows: CandidateListData[],
  player: string,
  electionConfig: ElectionConfig | undefined,
): FirstRoundOverview {
  const districts = results?.twoRound?.districts ?? [];
  const voters = new Map(rows.map((r) => [districtKey(r), r.valasztopolgar]));
  let weighted = 0;
  let weight = 0;
  for (const d of districts) {
    const w = voters.get(districtKey(d)) ?? 1;
    weighted += d.firstRound.turnout * w;
    weight += w;
  }
  const decided = districts.filter((d) => !d.secondRound);
  const listVotes: Record<string, number> = {};
  for (const region of results?.regions ?? []) {
    for (const [party, v] of Object.entries(region.votes)) {
      listVotes[party] = (listVotes[party] ?? 0) + v;
    }
  }
  const listTotal = Object.values(listVotes).reduce((sum, v) => sum + v, 0);
  const passed = new Set(results?.twoRound?.thresholdParties ?? []);
  const config = getParliamentaryConfig(electionConfig);
  const rules = isTwoRoundMixedElection(config)
    ? getTwoRoundRules(config.election)
    : DEFAULT_TWO_ROUND_RULES;
  return {
    turnout: weight > 0 ? weighted / weight : 0,
    districts: districts.length,
    decided: decided.length,
    won: decided.filter((d) => d.winner === player).length,
    runoffs: districts.length - decided.length,
    inRunoff: districts.filter(
      (d) => d.secondRound && d.finalists.includes(player),
    ).length,
    threshold: config?.thresholdPercent ?? 0,
    validTurnout: rules.firstRoundTurnoutPercent,
    qualify: rules.qualifyPercent,
    lists: Object.entries(listVotes)
      .filter(([party, v]) => !party.startsWith("_") && v > 0)
      .map(([party, v]) => ({
        party,
        percent: listTotal > 0 ? (v / listTotal) * 100 : 0,
        seats:
          results?.mandates.find((m) => m.party === party)?.territorialSeats ??
          0,
        passed: passed.has(party),
      }))
      .sort((a, b) => b.percent - a.percent),
    unfilled: (results?.regions ?? []).reduce(
      (sum, r) => sum + (r.unfilled ?? 0),
      0,
    ),
  };
}

export type BargainingTileStatus =
  | "stay"
  | "withdraw"
  | "helped"
  | "won"
  | "out";

export interface BargainingTile {
  megyekod: number;
  oevk: number;
  status: BargainingTileStatus;
  row?: BargainingRow;
}

export interface BargainingCounty {
  megyekod: number;
  name: string;
  tiles: BargainingTile[];
}

export function getBargainingCounties(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  rows: CandidateListData[],
  player: string,
  bargainingRows: BargainingRow[],
): BargainingCounty[] {
  const names = new Map(rows.map((r) => [r.megyekod, r.megye]));
  const byKey = new Map(bargainingRows.map((r) => [districtKey(r), r]));
  const counties = new Map<number, BargainingCounty>();
  for (const d of results?.twoRound?.districts ?? []) {
    const row = byKey.get(districtKey(d));
    const status: BargainingTileStatus = row
      ? row.lockedBy === "theirs"
        ? "helped"
        : row.withdrawn
          ? "withdraw"
          : "stay"
      : !d.secondRound && d.winner === player
        ? "won"
        : "out";
    const county = counties.get(d.megyekod) ?? {
      megyekod: d.megyekod,
      name: names.get(d.megyekod) ?? String(d.megyekod),
      tiles: [],
    };
    county.tiles.push({ megyekod: d.megyekod, oevk: d.oevk, status, row });
    counties.set(d.megyekod, county);
  }
  return [...counties.values()]
    .map((c) => ({ ...c, tiles: c.tiles.sort((a, b) => a.oevk - b.oevk) }))
    .sort((a, b) => a.megyekod - b.megyekod);
}
