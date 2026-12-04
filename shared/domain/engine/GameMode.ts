import {
  Answer,
  CampaignConfig,
  CampaignState,
  GAME_MODES,
  GameMode,
  GameModeScoped,
  PlayerSide,
  PoliticalConfig,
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
  state?: Pick<CampaignState, "gameMode"> | null,
): GameMode {
  return getStateGameMode(state, config?.politicalConfig);
}

export function isStrategicMode(
  config?: Pick<CampaignConfig, "politicalConfig">,
  state?: Pick<CampaignState, "gameMode"> | null,
): boolean {
  return getGameMode(config, state) === "strategic";
}

export function getTotalTurns(
    state: Pick<CampaignState, "decisionCount" | "playerSide"> &
        Partial<Pick<CampaignState, "isEnded" | "earlyEnd">>,
    config: Pick<CampaignConfig, "playableSides"> &
        Partial<Pick<CampaignConfig, "politicalConfig">>,
): number {
  const { partyId = "", candidateId = "" } = state.playerSide ?? {};
    const side = config.playableSides?.[partyId]?.[candidateId];
    const configured =
        side?.politicalConfig?.totalTurns ?? config.politicalConfig?.totalTurns;
    const live = state.decisionCount;
    if (configured !== undefined && (!state.isEnded || state.earlyEnd)) {
        return live !== undefined ? Math.max(configured, live) : configured;
    }
    return live ?? side?.questions?.length ?? 0;
}

type ModeConfig = Pick<PoliticalConfig, "gameMode" | "gameModes">;

export function getAvailableGameModes(
  politicalConfig?: ModeConfig,
): GameMode[] {
  const listed = politicalConfig?.gameModes;
  if (listed?.length) {
    const valid = GAME_MODES.filter((mode) => listed.includes(mode));
    if (valid.length) {
      return valid;
    }
  }
  return [politicalConfig?.gameMode ?? "classic"];
}

// A side playable in both modes starts in classic unless the player opts in.
export function getDefaultGameMode(politicalConfig?: ModeConfig): GameMode {
  const modes = getAvailableGameModes(politicalConfig);
  return modes.includes("classic") ? "classic" : modes[0];
}

export function resolveGameMode(
  requested: GameMode | undefined,
  politicalConfig?: ModeConfig,
): GameMode {
  return requested && getAvailableGameModes(politicalConfig).includes(requested)
    ? requested
    : getDefaultGameMode(politicalConfig);
}

export function getStateGameMode(
  state: Pick<CampaignState, "gameMode"> | null | undefined,
  politicalConfig?: ModeConfig,
): GameMode {
  return resolveGameMode(state?.gameMode, politicalConfig);
}

export function isInGameMode(item: GameModeScoped, mode: GameMode): boolean {
  return !item.gameModes?.length || item.gameModes.includes(mode);
}

export function filterByGameMode<T extends GameModeScoped>(
  items: T[],
  mode: GameMode,
): T[] {
  return items.filter((item) => isInGameMode(item, mode));
}

const STRATEGIC_EFFECT_TYPES = new Set<string>([
  "issue-stance",
  "set-relation",
  "shift-relation",
]);

export function effectsForGameMode<T extends GameModeScoped & { type: string }>(
  effects: T[],
  mode: GameMode,
): T[] {
  return effects.filter(
    (effect) =>
      isInGameMode(effect, mode) &&
      (mode === "strategic" || !STRATEGIC_EFFECT_TYPES.has(effect.type)),
  );
}

export function answerForGameMode(answer: Answer, mode: GameMode): Answer {
  return {
    ...answer,
    effects: effectsForGameMode(answer.effects, mode),
    ...(answer.conditionalEffects && {
      conditionalEffects: filterByGameMode(answer.conditionalEffects, mode).map(
        (conditional) => ({
          ...conditional,
          effects: effectsForGameMode(conditional.effects, mode),
        }),
      ),
    }),
  };
}
