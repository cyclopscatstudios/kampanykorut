import {
  getMajorityThresholds,
  isProportionalElection,
  isTwoRoundMixedElection,
} from "@shared/domain";
import {
  CalculateResults,
  CandidateListData,
  Mandate,
  ParliamentaryElectionConfig,
  ProportionalRegion,
} from "@shared/types";

export const VACANT_SEAT = "_vacant";

export interface SeatCountRegion {
  id: string;
  name: string;
  seats: number;
  // One entry per seat, grouped by party in the overall seat order.
  dots: string[];
  districtDots?: string[];
}

export interface SeatCountParty {
  party: string;
  regional: number;
  national: number;
  total: number;
}

export interface SeatCountView {
  kind: "proportional" | "mixed";
  regions: SeatCountRegion[];
  parties: SeatCountParty[];
  allSeats: number;
  nationalSeats: number;
  majority: number;
}

export interface MajorityStatus {
  leader?: Mandate;
  majority: number;
  // Seats the leading party still lacks for a majority; 0 when it has one.
  missing: number;
}

function isBallotParty(mandate: Mandate) {
  return !mandate.party.startsWith("_");
}

function bySeats(a: Mandate, b: Mandate) {
  return (
    b.totalSeats - a.totalSeats ||
    (a.party < b.party ? -1 : a.party > b.party ? 1 : 0)
  );
}

export function buildSeatCountView(
  results: Pick<CalculateResults, "mandates" | "regions">,
  allSeats: number,
  nationalSeats: number,
): SeatCountView {
  const ranked = results.mandates.filter(isBallotParty).sort(bySeats);
  const order = ranked.map((m) => m.party);
  return {
    kind: "proportional",
    regions: (results.regions ?? []).map((region) => ({
      id: region.id,
      name: region.name,
      seats: region.seats,
      dots: order.flatMap((party) =>
        Array.from({ length: region.allocation[party] ?? 0 }, () => party),
      ),
    })),
    parties: ranked.map((m) => ({
      party: m.party,
      regional: m.constituencySeats,
      national: m.listSeats,
      total: m.totalSeats,
    })),
    allSeats,
    nationalSeats,
    majority: getMajorityThresholds(allSeats).simple,
  };
}

// Seats counted so far while the regions are revealed one by one; once every
// region is in, the national seats are added too.
export function tallyRevealedSeats(
  view: SeatCountView,
  revealedRegions: number,
): Record<string, number> {
  const tally: Record<string, number> = Object.fromEntries(
    view.parties.map((p) => [p.party, 0]),
  );
  for (const region of view.regions.slice(0, revealedRegions)) {
    for (const party of [...(region.districtDots ?? []), ...region.dots]) {
      if (party in tally) tally[party] += 1;
    }
  }
  if (revealedRegions >= view.regions.length) {
    for (const p of view.parties) {
      tally[p.party] = (tally[p.party] ?? 0) + p.national;
    }
  }
  return tally;
}

export interface SeatCountUnit {
  id: string;
  name: string;
  districts: (string | null)[];
  list?: Record<string, number>;
  listSeats?: number;
}

export function buildMixedSeatCountView(
  units: SeatCountUnit[],
  mandates: Mandate[],
  allSeats: number,
): SeatCountView {
  const ranked = mandates.filter(isBallotParty).sort(bySeats);
  const order = ranked.map((m) => m.party);
  const inOrder = (parties: string[]) =>
    [...parties].sort(
      (a, b) =>
        (order.indexOf(a) + 1 || Infinity) - (order.indexOf(b) + 1 || Infinity),
    );
  const counted: Record<string, number> = {};
  const regions = units.map((unit) => {
    const districtDots = inOrder(
      unit.districts.map((winner) => winner ?? VACANT_SEAT),
    );
    const dots = order.flatMap((party) =>
      Array.from({ length: unit.list?.[party] ?? 0 }, () => party),
    );
    for (const party of [...districtDots, ...dots]) {
      counted[party] = (counted[party] ?? 0) + 1;
    }
    return {
      id: unit.id,
      name: unit.name,
      seats: unit.districts.length + (unit.listSeats ?? dots.length),
      dots,
      districtDots,
    };
  });
  const parties = ranked.map((m) => {
    const regional = Math.min(m.totalSeats, counted[m.party] ?? 0);
    return {
      party: m.party,
      regional,
      national: m.totalSeats - regional,
      total: m.totalSeats,
    };
  });
  return {
    kind: "mixed",
    regions,
    parties,
    allSeats,
    nationalSeats: parties.reduce((sum, p) => sum + p.national, 0),
    majority: getMajorityThresholds(allSeats).simple,
  };
}

export function getTwoRoundSeatUnits(
  results: Pick<CalculateResults, "regions" | "twoRound">,
  regions: ProportionalRegion[],
): SeatCountUnit[] {
  const territorial = new Map((results.regions ?? []).map((r) => [r.id, r]));
  const districts = results.twoRound?.districts ?? [];
  return regions.map((region) => {
    const list = territorial.get(region.id);
    return {
      id: region.id,
      name: region.name,
      districts: districts
        .filter((d) => region.megyekods.includes(d.megyekod))
        .map((d) => d.winner),
      list: list?.allocation,
      listSeats: list ? list.seats - (list.unfilled ?? 0) : 0,
    };
  });
}

export function getCountySeatUnits(rows: CandidateListData[]): SeatCountUnit[] {
  const units = new Map<string, SeatCountUnit>();
  for (const row of rows) {
    const id = String(row.megyekod);
    const unit = units.get(id) ?? { id, name: row.megye, districts: [] };
    unit.districts.push(pluralityWinner(row.partok));
    units.set(id, unit);
  }
  return [...units.values()];
}

function pluralityWinner(votes: Record<string, number | undefined>) {
  const [first, second] = Object.entries(votes)
    .flatMap(([party, v]) =>
      !party.startsWith("_") && v && v > 0 ? [[party, v] as const] : [],
    )
    .sort((a, b) => b[1] - a[1]);
  if (!first || (second && second[1] === first[1])) return null;
  return first[0];
}

export function getMajorityStatus(
  mandates: Mandate[],
  allSeats: number,
): MajorityStatus {
  const leader = mandates.filter(isBallotParty).sort(bySeats)[0];
  const majority = getMajorityThresholds(allSeats).simple;
  return {
    leader,
    majority,
    missing: Math.max(0, majority - (leader?.totalSeats ?? 0)),
  };
}

export function getSeatCountView(
  config: ParliamentaryElectionConfig | undefined,
  results: CalculateResults | undefined,
  rows: CandidateListData[] | undefined,
): SeatCountView | undefined {
  if (!config || !results) return undefined;
  if (isProportionalElection(config)) {
    return buildSeatCountView(results, config.allSeats, config.listSeats);
  }
  if (isTwoRoundMixedElection(config)) {
    return buildMixedSeatCountView(
      getTwoRoundSeatUnits(results, config.election.regions),
      results.mandates,
      config.allSeats,
    );
  }
  if (!rows?.length || !config.allSeats) return undefined;
  return buildMixedSeatCountView(
    getCountySeatUnits(rows),
    results.mandates,
    config.allSeats,
  );
}
