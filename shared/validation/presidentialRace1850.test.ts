import {
  createConditionCheck,
  getActions,
  resolveActionTones,
} from "@shared/domain";
import type { ActionTone, RaceState } from "@shared/types";
import { describe, expect, it } from "vitest";
import { loadSide } from "./winningPaths";

const side = loadSide(
  "1850_kossuth",
  "fuggetlensegi/kossuth_lajos",
  "strategic",
);

const SUFFRAGE = {
  V1: { focus: "regi_torvenyek", gorgei: "A" },
  V2: { focus: "regi_torvenyek", gorgei: "C" },
  V3: { focus: "kiterjesztett_valasztojog", gorgei: "A" },
};

function start(suffrage: keyof typeof SUFFRAGE, optionId: string) {
  const { focus, gorgei } = SUFFRAGE[suffrage];
  const answers: { questionId: string; answerId: string }[] = [];
  let race: RaceState | undefined;
  let tone: ActionTone | undefined;
  side.play(
    [focus, "cassandra_torveny", "koztarsasag", "prezidencialis"],
    (questionId, options, state) => {
      const current = state.politicalDashboard?.races?.elnokvalasztas;
      if (current?.shares && !race) {
        race = current;
        const action = getActions(side.config).find(
          (a) => a.id === "elnok_hatalma",
        )!;
        const check = createConditionCheck(
          state,
          answers,
          side.electionConfig,
          side.config.politicalConfig?.relations,
        );
        tone = resolveActionTones(action, (c) => check(c)).options.find(
          (o) => o.id === optionId,
        )?.tone;
      }
      const answerId =
        questionId === "gyozelem_ara"
          ? "B"
          : questionId === "gorgei_kerese"
            ? gorgei
            : options[0];
      answers.push({ questionId, answerId });
      return answerId;
    },
    [optionId],
  );
  return { race, tone };
}

const margin = (race: RaceState) => {
  const own = race.shares![race.playerId!];
  const rival = Math.max(
    ...Object.entries(race.shares!)
      .filter(([id]) => id !== race.playerId)
      .map(([, share]) => share),
  );
  return own - rival;
};

describe("1850 presidential race", () => {
  it.each([
    ["eros_elnok", "V1", "good"],
    ["eros_elnok", "V2", "even"],
    ["eros_elnok", "V3", "bad"],
    ["korlatozott_elnok", "V1", "good"],
    ["korlatozott_elnok", "V2", "good"],
    ["korlatozott_elnok", "V3", "bad"],
  ] as const)(
    "%s after %s starts as the action screen shows (%s)",
    (optionId, suffrage, expected) => {
      const { race, tone } = start(suffrage, optionId);
      expect(tone).toBe(expected);
      const lead = margin(race!);
      if (expected === "good") expect(lead).toBeGreaterThan(2);
      if (expected === "bad") expect(lead).toBeLessThan(-2);
      if (expected === "even") expect(Math.abs(lead)).toBeLessThan(4);
    },
  );
});
