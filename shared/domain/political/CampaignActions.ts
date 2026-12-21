import {
  CampaignAction,
  CampaignConfig,
  CampaignState,
  Condition,
} from "@shared/types";

export function getActions(
  config: Pick<CampaignConfig, "politicalConfig"> | undefined,
): CampaignAction[] {
  return config?.politicalConfig?.actions ?? [];
}

export function getChosenOption(
  state: CampaignState,
  actionId: string,
): string | undefined {
  return state.politicalDashboard?.actions?.[actionId]?.optionId;
}

export function getPendingAction(
  state: CampaignState,
  config: Pick<CampaignConfig, "politicalConfig"> | undefined,
): CampaignAction | undefined {
  if (state.isEnded) {
    return undefined;
  }
  const outcomes = state.politicalDashboard?.focusOutcomes ?? {};
  return getActions(config).find(
    (action) =>
      outcomes[action.afterFocus] === "completed" &&
      getChosenOption(state, action.id) === undefined,
  );
}

export function chooseAction(
  state: CampaignState,
  config: Pick<CampaignConfig, "politicalConfig"> | undefined,
  actionId: string,
  optionId: string,
): CampaignState {
  const action = getPendingAction(state, config);
  if (
    action?.id !== actionId ||
    !action.options.some((option) => option.id === optionId)
  ) {
    return state;
  }
  const dashboard = state.politicalDashboard ?? { seenEventIds: [] };
  return {
    ...state,
    politicalDashboard: {
      ...dashboard,
      actions: {
        ...dashboard.actions,
        [actionId]: { optionId, chosenAtTurn: state.turn },
      },
    },
  };
}

export function resolveActionTones(
  action: CampaignAction,
  check: (condition: Condition) => boolean,
): CampaignAction {
  return {
    ...action,
    options: action.options.map((option) => {
      const { toneWhen, ...rest } = option;
      const matched = toneWhen?.find((entry) => check(entry.when));
      return matched ? { ...rest, tone: matched.tone } : rest;
    }),
  };
}
