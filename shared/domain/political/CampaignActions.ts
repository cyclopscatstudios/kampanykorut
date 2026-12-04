import {
  CampaignAction,
  CampaignConfig,
  CampaignState,
  Condition,
} from "@shared/types";
import { initialsOf } from "./Races";

export interface ActionChoiceView {
    actionId: string;
    actionTitle: string;
    optionId: string;
    title: string;
    caption: string;
    description: string;
    opponent?: {
        name: string;
        initials: string;
        color: string;
    };
}

export interface ActionOverview {
    hasActions: boolean;
    chosen?: ActionChoiceView;
}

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

export function buildActionOverview(
    state: CampaignState,
    config:
        | (Pick<CampaignConfig, "politicalConfig"> &
            Partial<Pick<CampaignConfig, "electionConfig">>)
        | undefined,
): ActionOverview {
    const actions = getActions(config);
    if (actions.length === 0) {
        return { hasActions: false };
    }
    const recorded = state.politicalDashboard?.actions ?? {};
    const picked = actions
        .flatMap((action) => {
            const entry = recorded[action.id];
            const option = entry
                ? action.options.find((o) => o.id === entry.optionId)
                : undefined;
            return entry && option
                ? [{ action, option, chosenAtTurn: entry.chosenAtTurn }]
                : [];
        })
        .sort((a, b) => b.chosenAtTurn - a.chosenAtTurn)[0];

    if (!picked) {
        return { hasActions: true };
    }

    const opponent = picked.option.opponent;
    const partyColor = opponent?.partyId
        ? config?.electionConfig?.parties.find((p) => p.id === opponent.partyId)
            ?.color
        : undefined;

    return {
        hasActions: true,
        chosen: {
            actionId: picked.action.id,
            actionTitle: picked.action.title,
            optionId: picked.option.id,
            title: picked.option.title,
            caption: picked.option.caption,
            description: picked.option.description,
            opponent: opponent
                ? {
                    name: opponent.name,
                    initials: opponent.initials ?? initialsOf(opponent.name),
                    color: opponent.color ?? partyColor ?? "#64748b",
                }
                : undefined,
        },
    };
}
