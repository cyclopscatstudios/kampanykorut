import {
  CampaignConfig,
  CampaignState,
  Meter,
  MeterEffect,
  MeterState,
} from "@shared/types";

const DEFAULT_MIN = 0;
const DEFAULT_MAX = 100;

export interface MeterView {
  id: string;
  title: string;
  description: string;
  icon?: Meter["icon"];
  value: number;
  min: number;
  max: number;
  outcome?: MeterState["outcome"];
}

export function getMeters(
  config: Pick<CampaignConfig, "politicalConfig">,
): Meter[] {
  return config.politicalConfig?.meters ?? [];
}

function clamp(value: number, meter: Meter | undefined) {
  const min = meter?.min ?? DEFAULT_MIN;
  const max = meter?.max ?? DEFAULT_MAX;
  return Math.min(max, Math.max(min, value));
}

// The roll is drawn when the meter starts and kept, so a reload with the same
// decisions resolves the same way.
export function applyMeterEffects(
  state: CampaignState,
  effects: MeterEffect[],
  definitions: Meter[] = [],
  random: () => number = () => 0,
): CampaignState {
  if (effects.length === 0) {
    return state;
  }
  const meters = { ...state.politicalDashboard?.meters };
  for (const effect of effects) {
    const definition = definitions.find((m) => m.id === effect.meterId);
    const current = meters[effect.meterId];
    if (current?.outcome) {
      continue;
    }
    const min = definition?.min ?? DEFAULT_MIN;
    const max = definition?.max ?? DEFAULT_MAX;
    const span = Math.max(1, max - min);
    const start = current ?? {
            value: clamp(definition?.initialValue ?? min, definition),
      roll:
        min +
        Math.floor(Math.min(0.999999999999, Math.max(0, random())) * span),
      changedAtTurn: state.turn,
    };
    if (effect.type === "resolve-meter") {
      meters[effect.meterId] = {
        ...start,
        outcome: start.roll < start.value ? "hit" : "miss",
        changedAtTurn: state.turn,
      };
      continue;
    }
    const value =
      effect.type === "set-meter" ? effect.value : start.value + effect.delta;
    meters[effect.meterId] = {
      ...start,
      value: clamp(value, definition),
      changedAtTurn: state.turn,
    };
  }
  return {
    ...state,
    politicalDashboard: {
      ...state.politicalDashboard,
      seenEventIds: state.politicalDashboard?.seenEventIds ?? [],
      meters,
    },
  };
}

export function buildMeterViews(
  state: CampaignState,
  config: Pick<CampaignConfig, "politicalConfig">,
): MeterView[] {
  const started = state.politicalDashboard?.meters ?? {};
  return getMeters(config).flatMap((meter) => {
    const current = started[meter.id];
        if (!current && meter.initialValue === undefined) {
            return [];
        }
        return [
            {
                id: meter.id,
                title: meter.title,
                description: meter.description,
                icon: meter.icon,
                value: current ? current.value : clamp(meter.initialValue!, meter),
                min: meter.min ?? DEFAULT_MIN,
                max: meter.max ?? DEFAULT_MAX,
                outcome: current?.outcome,
            },
        ];
  });
}
