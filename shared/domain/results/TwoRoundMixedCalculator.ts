import type {
  CalculateResults,
  CandidateListData,
  DistrictWithdrawal,
  Mandate,
  ParliamentaryElectionConfig,
  PartyListData,
  PartyVotes,
  ProportionalRegion,
  RawParty,
  RegionSeatResult,
  SecondRoundTransfers,
  TwoRoundDistrictResult,
  TwoRoundMixedElectionDefinition,
  TwoRoundRules,
} from "@shared/types";
import { allocateDHondt } from "./ProportionalSeatCalculator";
import { calcPercentages } from "./ResultModifier.utils";

export const DEFAULT_TWO_ROUND_RULES: TwoRoundRules = {
  firstRoundTurnoutPercent: 50,
  majorityPercent: 50,
  qualifyPercent: 15,
  minFinalists: 3,
  secondRoundTurnoutPercent: 25,
  secondRoundTurnoutFactor: 0.7,
};

export type TwoRoundMixedConfig = ParliamentaryElectionConfig & {
  election: TwoRoundMixedElectionDefinition;
};

export interface TwoRoundOptions {
  withdrawals?: DistrictWithdrawal[];
  // Votes after the first round closed: the second round is projected from
  // these, while the first-round votes still decide fragments and finalists.
  secondRoundBasis?: CandidateListData[];
  secondRoundResults?: CandidateListData[];
}

export function isTwoRoundMixedElection(
  config: Pick<ParliamentaryElectionConfig, "election"> | undefined,
): config is TwoRoundMixedConfig {
  return config?.election?.type === "two-round-mixed";
}

export function getTwoRoundRules(
  election: Pick<TwoRoundMixedElectionDefinition, "rules">,
): TwoRoundRules {
  return { ...DEFAULT_TWO_ROUND_RULES, ...election.rules };
}

const isBallotParty = (party: string) => !party.startsWith("_");

export function cleanVotes(
  votes: Record<string, number | undefined>,
): PartyVotes {
  const out: PartyVotes = {};
  for (const [party, v] of Object.entries(votes)) {
    if (typeof v === "number" && Number.isFinite(v) && v > 0) {
      out[party] = v;
    }
  }
  return out;
}

const sum = (votes: PartyVotes) =>
  Object.values(votes).reduce((total, v) => total + v, 0);

function add(target: PartyVotes, party: string, votes: number) {
  target[party] = (target[party] ?? 0) + votes;
}

function ranked(votes: PartyVotes): [string, number][] {
  return Object.entries(votes)
    .filter(([party]) => isBallotParty(party))
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

function pluralityWinner(votes: PartyVotes): string | null {
  const [leader, runnerUp] = ranked(votes);
  if (!leader || leader[1] <= 0) return null;
  return runnerUp && runnerUp[1] === leader[1] ? null : leader[0];
}

export interface FirstRound {
  turnout: number;
  valid: boolean;
  winner: string | null;
}

export function resolveFirstRound(
  votes: PartyVotes,
  eligibleVoters: number,
  rules: TwoRoundRules,
): FirstRound {
  const cast = sum(votes);
  const turnout = eligibleVoters > 0 ? (cast / eligibleVoters) * 100 : 0;
  const valid = turnout > rules.firstRoundTurnoutPercent;
  const [leader] = ranked(votes);
  const winner =
    valid &&
    leader &&
    cast > 0 &&
    (leader[1] / cast) * 100 > rules.majorityPercent
      ? leader[0]
      : null;
  return { turnout, valid, winner };
}

export function qualifyForSecondRound(
  votes: PartyVotes,
  firstRoundValid: boolean,
  rules: TwoRoundRules,
  withdrawn: Set<string> = new Set(),
): string[] {
  const order = ranked(votes);
  let finalists: string[];
  if (!firstRoundValid) {
    finalists = order.map(([party]) => party);
  } else {
    const cast = sum(votes);
    finalists = order
      .filter(([, v]) => cast > 0 && (v / cast) * 100 >= rules.qualifyPercent)
      .map(([party]) => party);
    if (finalists.length < rules.minFinalists) {
      finalists = order.slice(0, rules.minFinalists).map(([party]) => party);
    }
  }
  return finalists.filter((party) => !withdrawn.has(party));
}

export function projectSecondRound(
  votes: PartyVotes,
  finalists: string[],
  transfers: SecondRoundTransfers,
  turnoutFactor: number,
): PartyVotes {
  const present = new Set(finalists);
  const result: PartyVotes = Object.fromEntries(
    finalists.map((party) => [party, (votes[party] ?? 0) * turnoutFactor]),
  );

  for (const [party, v] of Object.entries(votes)) {
    if (present.has(party)) continue;
    const row = transfers[party] ?? {};
    const moving = Object.entries(row).filter(
      ([target]) => target !== "_abstain" && target !== party,
    );
    const share = moving.reduce((total, [, pct]) => total + pct, 0);
    if (share <= 0) continue;
    const scale = share > 100 ? 100 / share : 1;
    for (const [target, pct] of moving) {
      if (present.has(target)) {
        add(result, target, (v * turnoutFactor * pct * scale) / 100);
      }
    }
  }

  return Object.fromEntries(
    Object.entries(result).map(([party, v]) => [party, Math.round(v)]),
  );
}

export interface TerritoryAllocation {
  quota: number;
  allocation: Record<string, number>;
  unfilled: number;
  fragments: PartyVotes;
  deductions: PartyVotes;
}

export function allocateTerritory(
  votes: PartyVotes,
  eligible: Set<string>,
  seats: number,
): TerritoryAllocation {
  const quota = sum(votes) / (seats + 1);
  const allocation: Record<string, number> = {};
  const fragments: PartyVotes = {};
  const deductions: PartyVotes = {};
  const remainders: [string, number][] = [];
  let assigned = 0;

  for (const [party, v] of Object.entries(votes)) {
    if (!eligible.has(party)) continue;
    const full =
      quota > 0 ? Math.min(Math.floor(v / quota), seats - assigned) : 0;
    assigned += full;
    if (full > 0) allocation[party] = full;
    const remainder = v - full * quota;
    fragments[party] = remainder;
    remainders.push([party, remainder]);
  }

  remainders.sort(
    (a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0),
  );
  for (const [party, remainder] of remainders) {
    if (assigned >= seats) break;
    if (remainder <= (quota * 2) / 3) break;
    allocation[party] = (allocation[party] ?? 0) + 1;
    assigned += 1;
    fragments[party] = 0;
    deductions[party] = quota - remainder;
  }

  return {
    quota,
    allocation,
    unfilled: seats - assigned,
    fragments,
    deductions,
  };
}

function key(row: { megyekod: number; oevk: number }) {
  return `${row.megyekod}-${row.oevk}`;
}

function territorialVotes(
  candidateListData: CandidateListData[],
  partyListData: PartyListData[] | undefined,
  nonListParties: Set<string>,
): Map<number, PartyVotes> {
  const rows = partyListData?.length ? partyListData : candidateListData;
  const byCounty = new Map<number, PartyVotes>();
  for (const row of rows) {
    const county = byCounty.get(row.megyekod) ?? {};
    for (const [party, v] of Object.entries(cleanVotes(row.partok))) {
      if (nonListParties.has(party)) continue;
      add(county, party, v);
    }
    byCounty.set(row.megyekod, county);
  }
  return byCounty;
}

function regionVotes(
  byCounty: Map<number, PartyVotes>,
  region: ProportionalRegion,
): PartyVotes {
  const votes: PartyVotes = {};
  for (const county of region.megyekods) {
    for (const [party, v] of Object.entries(byCounty.get(county) ?? {})) {
      add(votes, party, v);
    }
  }
  return votes;
}

function partyIndex(parties: RawParty[] | undefined) {
  return new Map((parties ?? []).map((party) => [party.id, party]));
}

export function calculateTwoRoundMixedResults(
  candidateListData: CandidateListData[],
  partyListData: PartyListData[] | undefined,
  config: TwoRoundMixedConfig,
  options: TwoRoundOptions = {},
): CalculateResults {
  const rules = getTwoRoundRules(config.election);
  const transfers = config.election.transfers ?? {};
  const parties = partyIndex(config.parties);
  const nonListParties = new Set(
    [...parties.values()]
      .filter((party) => party.independent || party.jointOf)
      .map((party) => party.id),
  );
  const withdrawals = new Map<string, Set<string>>();
  for (const w of options.withdrawals ?? []) {
    const set = withdrawals.get(key(w)) ?? new Set<string>();
    set.add(w.party);
    withdrawals.set(key(w), set);
  }

  const basis = new Map(
    (options.secondRoundBasis ?? []).map((row) => [
      key(row),
      cleanVotes(row.partok),
    ]),
  );
  const actualSecondRounds = new Map(
    (options.secondRoundResults ?? []).map((row) => [key(row), row]),
  );
  const districtSeats: Record<string, number> = {};
  const districtFragments: PartyVotes = {};
  const districts: TwoRoundDistrictResult[] = [];
  let vacantSeats = 0;

  for (const row of candidateListData) {
    const votes = cleanVotes(row.partok);
    const first = resolveFirstRound(votes, row.valasztopolgar, rules);
    let winner = first.winner;
    let finalists: string[] = [];
    let secondRound: TwoRoundDistrictResult["secondRound"];
    let fragmentVotes: PartyVotes | undefined = first.valid ? votes : undefined;

    if (!winner) {
      const supplied = actualSecondRounds.get(key(row));
      const actual = supplied && cleanVotes(supplied.partok);
      finalists = actual
        ? ranked(actual).map(([party]) => party)
        : qualifyForSecondRound(
            votes,
            first.valid,
            rules,
            withdrawals.get(key(row)),
          );
      const second =
        actual ??
        projectSecondRound(
          basis.get(key(row)) ?? votes,
          finalists,
          transfers,
          rules.secondRoundTurnoutFactor,
        );
      const electorate = supplied?.valasztopolgar || row.valasztopolgar;
      const turnout = electorate > 0 ? (sum(second) / electorate) * 100 : 0;
      const valid = turnout > rules.secondRoundTurnoutPercent;
      secondRound = { votes: second, turnout, valid };
      winner = valid ? pluralityWinner(second) : null;
      if (!first.valid && valid) fragmentVotes = second;
    }

    if (winner) {
      districtSeats[winner] = (districtSeats[winner] ?? 0) + 1;
    } else {
      vacantSeats += 1;
    }

    for (const [party, v] of Object.entries(fragmentVotes ?? {})) {
      if (party === winner || !isBallotParty(party)) continue;
      const info = parties.get(party);
      if (info?.independent) continue;
      if (info?.jointOf) {
        for (const [member, pct] of Object.entries(info.jointOf)) {
          add(districtFragments, member, (v * pct) / 100);
        }
      } else {
        add(districtFragments, party, v);
      }
    }

    districts.push({
      megyekod: row.megyekod,
      oevk: row.oevk,
      firstRound: { votes, turnout: first.turnout, valid: first.valid },
      finalists,
      secondRound,
      winner,
    });
  }

  const byCounty = territorialVotes(
    candidateListData,
    partyListData,
    nonListParties,
  );
  const nationalListVotes: PartyVotes = {};
  for (const county of byCounty.values()) {
    for (const [party, v] of Object.entries(county))
      add(nationalListVotes, party, v);
  }
  const nationalListTotal = sum(nationalListVotes);
  const eligible = new Set(
    Object.entries(nationalListVotes)
      .filter(
        ([party, v]) =>
          isBallotParty(party) &&
          nationalListTotal > 0 &&
          (v / nationalListTotal) * 100 > config.thresholdPercent,
      )
      .map(([party]) => party),
  );

  const territorialSeats: Record<string, number> = {};
  const listFragments: PartyVotes = {};
  const deductions: PartyVotes = {};
  let unfilled = 0;
  const regions: RegionSeatResult[] = config.election.regions.map((region) => {
    const votes = regionVotes(byCounty, region);
    const territory = allocateTerritory(votes, eligible, region.seats);
    unfilled += territory.unfilled;
    for (const [party, seats] of Object.entries(territory.allocation)) {
      territorialSeats[party] = (territorialSeats[party] ?? 0) + seats;
    }
    for (const [party, v] of Object.entries(territory.fragments))
      add(listFragments, party, v);
    for (const [party, v] of Object.entries(territory.deductions))
      add(deductions, party, v);
    return {
      id: region.id,
      name: region.name,
      seats: region.seats,
      votes,
      allocation: territory.allocation,
      unfilled: territory.unfilled,
    };
  });

  const nationalFragments: PartyVotes = {};
  for (const party of eligible) {
    const total =
      (districtFragments[party] ?? 0) +
      (listFragments[party] ?? 0) -
      (deductions[party] ?? 0);
    if (total > 0) nationalFragments[party] = Math.round(total);
  }
  const nationalSeatCount = config.listSeats + unfilled;
  const { allocation: nationalSeats } = allocateDHondt(
    nationalFragments,
    nationalSeatCount,
  );

  const mandateParties = new Set([
    ...Object.keys(districtSeats),
    ...Object.keys(territorialSeats),
    ...Object.keys(nationalSeats),
    ...[...eligible],
  ]);
  const mandates: Mandate[] = [...mandateParties].map((party) => {
    const district = districtSeats[party] ?? 0;
    const territorial = territorialSeats[party] ?? 0;
    const national = nationalSeats[party] ?? 0;
    return {
      party,
      constituencySeats: district,
      territorialSeats: territorial,
      listSeats: national,
      totalSeats: district + territorial + national,
    };
  });

  const candidateTotals: Record<string, number> = { _total: 0 };
  for (const district of districts) {
    for (const [party, v] of Object.entries(district.firstRound.votes)) {
      add(candidateTotals, party, v);
      candidateTotals._total += v;
    }
  }
  const listTotals = { ...nationalListVotes, _total: nationalListTotal };

  return {
    totals: {
      candidateListResults: candidateTotals,
      partyListResults: listTotals,
    },
    percentages: {
      candidateListResults: calcPercentages(candidateTotals),
      partyListResults: calcPercentages(listTotals),
    },
    mandates,
    constituencySeats: districtSeats,
    listSeats: nationalSeats,
    compensation: {
      losingVotes: districtFragments,
      winnerCompensation: {},
      total: nationalFragments,
    },
    regions,
    twoRound: {
      districts,
      vacantSeats,
      nationalSeats: nationalSeatCount,
      thresholdParties: [...eligible],
    },
  };
}
