import {
  ElectionConfig,
  ElectionType,
  MayoralElectionConfig,
  ParliamentaryElectionConfig,
  PlayerSide,
} from "@shared/types";

export function getElectionType(
  config?: Pick<ElectionConfig, "election">,
): ElectionType {
  return config?.election?.type ?? "parliamentary";
}

export function isMayoralElection(
  config: ElectionConfig,
): config is MayoralElectionConfig {
  return getElectionType(config) === "mayoral";
}

export function getParliamentaryConfig(
  config?: ElectionConfig,
): ParliamentaryElectionConfig | undefined {
  return config && !isMayoralElection(config) ? config : undefined;
}

export function getPlayerVoteKey(
  config: ElectionConfig | undefined,
  playerSide: PlayerSide | undefined,
): string | undefined {
  if (config && isMayoralElection(config)) {
    return playerSide?.candidateId;
  }
  return playerSide?.partyId;
}

export function isCityDistrictMap(
  config: Pick<ElectionConfig, "districtMap"> | undefined,
): boolean {
  return config?.districtMap === "budapest-districts";
}

// The capital inset only helps on maps that split Budapest into several districts.
export function hasCapitalInset(
  config: Pick<ElectionConfig, "districtMap"> | undefined,
): boolean {
  return (
    config?.districtMap === "2011" ||
    config?.districtMap === "2024" ||
    config?.districtMap === "1990"
  );
}

export function getConstituencySeats(
  config: Pick<ParliamentaryElectionConfig, "allSeats" | "listSeats">,
): number {
  return config.allSeats - config.listSeats;
}
