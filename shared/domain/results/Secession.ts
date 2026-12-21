import { getParliamentaryConfig } from "@shared/domain/results/ElectionType";
import { isProportionalElection } from "@shared/domain/results/ProportionalSeatCalculator";
import {
  CampaignState,
  CandidateListData,
  ElectionConfig,
  SetCountyStatusEffect,
} from "@shared/types";

export function getSecededMegyekods(
  state: Pick<CampaignState, "secededMegyekods"> | undefined,
): number[] {
  return state?.secededMegyekods ?? [];
}

export function withoutSecededRows<T extends { megyekod: number }>(
  rows: T[] | undefined,
  seceded: number[],
): T[] | undefined {
  if (!rows || seceded.length === 0) {
    return rows;
  }
  const out = new Set(seceded);
  return rows.filter((row) => !out.has(row.megyekod));
}

// Seats of seceded counties are not elected, so the house and its majority
// shrink with them. A proportional region loses its seats only when every
// one of its counties has left.
export function applySecession<T extends ElectionConfig | undefined>(
  electionConfig: T,
  seceded: number[],
  candidateListData: Pick<CandidateListData, "megyekod">[] = [],
): T {
  const parliamentary = getParliamentaryConfig(electionConfig);
  if (!electionConfig || !parliamentary || seceded.length === 0) {
    return electionConfig;
  }
  const out = new Set(seceded);
  if (isProportionalElection(parliamentary)) {
    const regions = parliamentary.election.regions.flatMap((region) => {
      const kept = region.megyekods.filter((m) => !out.has(m));
      return kept.length > 0 ? [{ ...region, megyekods: kept }] : [];
    });
    const lostSeats = parliamentary.election.regions
      .filter((region) => region.megyekods.every((m) => out.has(m)))
      .reduce((sum, region) => sum + region.seats, 0);
    return {
      ...electionConfig,
      allSeats: parliamentary.allSeats - lostSeats,
      election: { ...parliamentary.election, regions },
    } as T;
  }
  const lostSeats = candidateListData.filter((row) =>
    out.has(row.megyekod),
  ).length;
  return {
    ...electionConfig,
    allSeats: parliamentary.allSeats - lostSeats,
  } as T;
}

export function getSeatedElectionConfig<T extends ElectionConfig | undefined>(
  electionConfig: T,
  state:
    | Pick<CampaignState, "secededMegyekods" | "candidateListData">
    | undefined,
): T {
  return applySecession(
    electionConfig,
    getSecededMegyekods(state),
    state?.candidateListData,
  );
}

export function setCountyStatus(
  state: CampaignState,
  effect: Pick<SetCountyStatusEffect, "megyekods" | "status">,
): CampaignState {
  const current = new Set(getSecededMegyekods(state));
  for (const megyekod of effect.megyekods) {
    if (effect.status === "seceded") {
      current.add(megyekod);
    } else {
      current.delete(megyekod);
    }
  }
  const secededMegyekods = [...current].sort((a, b) => a - b);
  return {
    ...state,
    secededMegyekods: secededMegyekods.length ? secededMegyekods : undefined,
  };
}
