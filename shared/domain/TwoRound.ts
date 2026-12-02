import type {
  CalculateResults,
  CampaignState,
  CandidateListData,
  DistrictWithdrawal,
  ElectionConfig,
  SecondRoundDeal,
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
export const DEAL_BASE_BONUS = 5;
export const DEAL_GIVE_BONUS = 10;
export const DEAL_ASK_COST = 1;
const RECOMMENDED_CHANCE = 60;
const RECOMMENDED_ASK_LEAD = 0.12;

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

export type PlanChoice = "stay" | "withdraw" | `ask:${string}`;
export type DistrictPlan = Record<string, PlanChoice>;

export const askedParty = (choice: PlanChoice | undefined) =>
  choice?.startsWith("ask:") ? choice.slice(4) : undefined;

const playerRunoffs = (
  results: Pick<CalculateResults, "twoRound"> | undefined,
  player: string,
) => runoffs(results).filter((d) => d.finalists.includes(player));

function getAskable(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  player: string,
  transfers: SecondRoundTransfers | undefined,
  deals: SecondRoundDeal[],
) {
  const dealt = new Set(deals.map((deal) => deal.party));
  const automatic = new Map<string, Set<string>>();
  const askable = new Map<string, string[]>();
  for (const d of playerRunoffs(results, player)) {
    const mine = d.finalists.indexOf(player);
    askable.set(
      districtKey(d),
      d.finalists
        .filter((party, i) => {
          if (i <= mine || dealt.has(party)) return false;
          if (!isDealPartner(player, party, transfers)) return false;
          if (!automatic.has(party)) {
            automatic.set(
              party,
              new Set(
                recommendWithdrawals(results, party, transfers, player).map(
                  districtKey,
                ),
              ),
            );
          }
          return !automatic.get(party)?.has(districtKey(d));
        })
        .sort(
          (a, b) =>
            getAffinity(player, b, transfers) -
            getAffinity(player, a, transfers),
        ),
    );
  }
  return askable;
}

export function getRecommendedPlan(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  player: string,
  transfers: SecondRoundTransfers | undefined,
  deals: SecondRoundDeal[] = [],
): DistrictPlan {
  const own = new Set(
    recommendWithdrawals(results, player, transfers).map(districtKey),
  );
  const askable = getAskable(results, player, transfers, deals);
  const plan: DistrictPlan = {};
  const asks = new Map<string, { key: string; lead: number }[]>();
  for (const d of playerRunoffs(results, player)) {
    const key = districtKey(d);
    plan[key] = own.has(key) ? "withdraw" : "stay";
    const partner = askable.get(key)?.[0];
    const lead = leadOf(d, player);
    const contested =
      d.finalists.indexOf(player) > 0 || lead < RECOMMENDED_ASK_LEAD;
    if (!own.has(key) && partner && contested) {
      asks.set(partner, [...(asks.get(partner) ?? []), { key, lead }]);
    }
  }
  for (const [partner, keys] of asks) {
    const limit = Math.max(
      1,
      getAffinity(player, partner, transfers) +
        DEAL_BASE_BONUS -
        RECOMMENDED_CHANCE,
    );
    keys
      .sort((a, b) => Math.abs(a.lead) - Math.abs(b.lead))
      .slice(0, limit / DEAL_ASK_COST)
      .forEach(({ key }) => (plan[key] = `ask:${partner}`));
  }
  return plan;
}

export function nextPlanChoice(
  current: PlanChoice,
  askable: string[],
): PlanChoice {
  if (current === "stay") return "withdraw";
  if (current === "withdraw" && askable.length) return `ask:${askable[0]}`;
  return "stay";
}

export function getPlanOffer(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  plan: DistrictPlan,
  player: string,
  partner: string,
): Pick<SecondRoundDeal, "theirs" | "ours"> {
  const theirs: DistrictWithdrawal[] = [];
  const ours: DistrictWithdrawal[] = [];
  for (const d of playerRunoffs(results, player)) {
    const choice = plan[districtKey(d)];
    const place = { megyekod: d.megyekod, oevk: d.oevk };
    if (askedParty(choice) === partner) {
      theirs.push({ ...place, party: partner });
    } else if (choice === "withdraw" && d.finalists.includes(partner)) {
      ours.push({ ...place, party: player });
    }
  }
  return { theirs, ours };
}

function shareOf(d: TwoRoundDistrictResult, party: string) {
  const votes = d.firstRound.votes;
  const total = Object.values(votes).reduce((sum, v) => sum + v, 0);
  return total > 0 ? (votes[party] ?? 0) / total : 0;
}

function leadOf(d: TwoRoundDistrictResult, player: string) {
  const rivals = d.finalists.filter((party) => party !== player);
  return shareOf(d, player) - Math.max(0, ...rivals.map((p) => shareOf(d, p)));
}

export function getAskCandidates(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  plan: DistrictPlan,
  player: string,
  partner: string,
  transfers: SecondRoundTransfers | undefined,
  deals: SecondRoundDeal[] = [],
): string[] {
  const askable = getAskable(results, player, transfers, deals);
  return playerRunoffs(results, player)
    .filter((d) => {
      const key = districtKey(d);
      return (
        askable.get(key)?.includes(partner) && askedParty(plan[key]) !== partner
      );
    })
    .sort((a, b) => Math.abs(leadOf(a, player)) - Math.abs(leadOf(b, player)))
    .map(districtKey);
}

export function getGiveCandidates(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  plan: DistrictPlan,
  player: string,
  partner: string,
): string[] {
  return playerRunoffs(results, player)
    .filter(
      (d) =>
        d.finalists.includes(partner) && plan[districtKey(d)] !== "withdraw",
    )
    .sort(
      (a, b) =>
        b.finalists.indexOf(player) - a.finalists.indexOf(player) ||
        leadOf(a, player) - leadOf(b, player),
    )
    .map(districtKey);
}

export interface BargainingRow {
  megyekod: number;
  oevk: number;
  name: string;
  seat: string;
  rank: number;
  lead: number;
  choice: PlanChoice;
  recommended: PlanChoice;
  askable: string[];
  lockedBy?: string;
  shares: { party: string; percent: number }[];
}

function firstRoundShares(district: TwoRoundDistrictResult, player: string) {
  return [
    player,
    ...district.finalists.filter((party) => party !== player),
  ].map((party) => ({ party, percent: shareOf(district, party) * 100 }));
}

export function getLockedPlan(deals: SecondRoundDeal[] = []): DistrictPlan {
  const locked: DistrictPlan = {};
  for (const deal of deals.filter((d) => d.accepted)) {
    for (const w of deal.ours) locked[districtKey(w)] = "withdraw";
    for (const w of deal.theirs) locked[districtKey(w)] = `ask:${deal.party}`;
  }
  return locked;
}

export function getBargainingRows(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  rows: CandidateListData[],
  player: string,
  transfers: SecondRoundTransfers | undefined,
  plan: DistrictPlan,
  deals: SecondRoundDeal[] = [],
): BargainingRow[] {
  const byKey = new Map(rows.map((r) => [districtKey(r), r]));
  const recommended = getRecommendedPlan(results, player, transfers, deals);
  const askable = getAskable(results, player, transfers, deals);
  const accepted = deals.filter((deal) => deal.accepted);
  const lockers = new Map<string, string>();
  for (const deal of accepted) {
    for (const w of [...deal.ours, ...deal.theirs]) {
      lockers.set(districtKey(w), deal.party);
    }
  }
  const locked = getLockedPlan(deals);
  return playerRunoffs(results, player).map((d) => {
    const key = districtKey(d);
    const row = byKey.get(key);
    return {
      megyekod: d.megyekod,
      oevk: d.oevk,
      name: `${row?.megye ?? d.megyekod} ${d.oevk}.`,
      seat: row?.telepules ?? "",
      rank: d.finalists.indexOf(player) + 1,
      lead: leadOf(d, player) * 100,
      choice: locked[key] ?? plan[key] ?? recommended[key] ?? "stay",
      recommended: recommended[key] ?? "stay",
      askable: askable.get(key) ?? [],
      lockedBy: lockers.get(key),
      shares: firstRoundShares(d, player),
    };
  });
}

export interface DealPartnerView {
  party: string;
  affinity: number;
  offer: Pick<SecondRoundDeal, "theirs" | "ours">;
  chance: number;
  canAskMore: boolean;
  canGiveMore: boolean;
  deal?: SecondRoundDeal;
}

export function getDealPartners(
  results: Pick<CalculateResults, "twoRound"> | undefined,
  player: string,
  transfers: SecondRoundTransfers | undefined,
  plan: DistrictPlan,
  deals: SecondRoundDeal[] = [],
): DealPartnerView[] {
  const partners = new Set<string>();
  for (const d of playerRunoffs(results, player)) {
    for (const party of d.finalists) {
      if (party !== player && isDealPartner(player, party, transfers)) {
        partners.add(party);
      }
    }
  }
  return [...partners]
    .map((party) => {
      const affinity = getAffinity(player, party, transfers);
      const deal = deals.find((d) => d.party === party);
      const offer = deal ?? getPlanOffer(results, plan, player, party);
      return {
        party,
        affinity,
        offer: { theirs: offer.theirs, ours: offer.ours },
        chance: getDealChance(affinity, {
          theirs: offer.theirs.length,
          ours: offer.ours.length,
        }),
        canAskMore:
          getAskCandidates(results, plan, player, party, transfers, deals)
            .length > 0,
        canGiveMore: getGiveCandidates(results, plan, player, party).length > 0,
        deal,
      };
    })
    .filter((p) => p.deal || p.offer.theirs.length || p.canAskMore)
    .sort((a, b) => b.affinity - a.affinity);
}

export function getPlanWithdrawals(
  rows: BargainingRow[],
  player: string,
): DistrictWithdrawal[] {
  return rows
    .filter((row) => row.choice === "withdraw" && !row.lockedBy)
    .map((row) => ({ megyekod: row.megyekod, oevk: row.oevk, party: player }));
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
