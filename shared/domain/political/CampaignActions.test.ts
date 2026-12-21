import { CampaignAction, CampaignState } from "@shared/types";
import { chooseAction, getPendingAction } from "./CampaignActions";

const option = (id: string) => ({
  id,
  title: id,
  caption: id,
  description: id,
  imageUri: `/images/${id}.webp`,
});

const rush: CampaignAction = {
  id: "rush",
  title: "Merre indul a hajrá?",
  afterFocus: "presidential",
  options: [option("strong"), option("limited")],
};

const config = { politicalConfig: { actions: [rush] } };

const withOutcome = (outcome: "completed" | "failed") =>
  ({
    turn: 16,
    politicalDashboard: {
      seenEventIds: [],
      focusOutcomes: { presidential: outcome },
    },
  }) as unknown as CampaignState;

describe("CampaignActions", () => {
  it("opens the action once its focus has completed", () => {
    expect(getPendingAction(withOutcome("completed"), config)).toBe(rush);
    expect(getPendingAction(withOutcome("failed"), config)).toBeUndefined();
    expect(
      getPendingAction({ turn: 3 } as CampaignState, config),
    ).toBeUndefined();
  });

  it("stores the choice for good", () => {
    const chosen = chooseAction(
      withOutcome("completed"),
      config,
      "rush",
      "limited",
    );
    expect(chosen.politicalDashboard?.actions).toEqual({
      rush: { optionId: "limited", chosenAtTurn: 16 },
    });
    expect(getPendingAction(chosen, config)).toBeUndefined();
    expect(chooseAction(chosen, config, "rush", "strong")).toBe(chosen);
  });

  it("ignores an unknown option", () => {
    const state = withOutcome("completed");
    expect(chooseAction(state, config, "rush", "none")).toBe(state);
  });
});
