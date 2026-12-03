import {
  CampaignConfig,
  CampaignState,
  GameMode,
  PlayerSide,
} from "@shared/types";

// A playable candidate may bring its own political config (focuses, relations,
// coalition, epilogues), which then replaces the campaign-wide one.
export function forPlayerSide<
  T extends Pick<CampaignConfig, "politicalConfig" | "playableSides">,
>(config: T, playerSide: PlayerSide | undefined): T {
  const own = playerSide?.candidateId
    ? config.playableSides?.[playerSide.partyId]?.[playerSide.candidateId]
    : undefined;
  if (!own?.politicalConfig && !own?.campaignEvents) {
    return config;
  }
  return {
    ...config,
    ...(own.politicalConfig && { politicalConfig: own.politicalConfig }),
    ...(own.campaignEvents && { campaignEvents: own.campaignEvents }),
  };
}

export function getGameMode(
  config?: Pick<CampaignConfig, "politicalConfig">,
): GameMode {
  return config?.politicalConfig?.gameMode ?? "classic";
}

export function isStrategicMode(
  config?: Pick<CampaignConfig, "politicalConfig">,
): boolean {
  return getGameMode(config) === "strategic";
}

export function getTotalTurns(
  state: Pick<CampaignState, "decisionCount" | "playerSide">,
  config: Pick<CampaignConfig, "playableSides">,
): number {
  const { partyId = "", candidateId = "" } = state.playerSide ?? {};
  return (
    state.decisionCount ??
    config.playableSides?.[partyId]?.[candidateId]?.questions?.length ??
    0
  );
}
