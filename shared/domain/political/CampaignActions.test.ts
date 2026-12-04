import { CampaignAction, CampaignState, Condition } from "@shared/types";
import {
    buildActionOverview,
  chooseAction,
  getPendingAction,
  resolveActionTones,
} from "./CampaignActions";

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

  it("lets the first matching condition set the tone", () => {
    const toned: CampaignAction = {
      ...rush,
      options: [
        {
          ...option("strong"),
          tone: "even",
          toneWhen: [
            {
              when: { type: "event-triggered", eventId: "debt" },
              tone: "good",
            },
            { when: { type: "event-triggered", eventId: "rift" }, tone: "bad" },
          ],
        },
        option("limited"),
      ],
    };
    const check = (fired: string[]) => (condition: Condition) =>
      "type" in condition &&
      condition.type === "event-triggered" &&
      fired.includes(condition.eventId);

    const tones = (fired: string[]) =>
      resolveActionTones(toned, check(fired)).options.map((o) => o.tone);

    expect(tones([])).toEqual(["even", undefined]);
    expect(tones(["rift"])).toEqual(["bad", undefined]);
    expect(tones(["debt", "rift"])).toEqual(["good", undefined]);
    expect(resolveActionTones(toned, check([])).options[0]).not.toHaveProperty(
      "toneWhen",
    );
  });

    it("reports a placeholder overview before a choice and the chosen option afterwards", () => {
        expect(buildActionOverview(withOutcome("completed"), config)).toEqual({
            hasActions: true,
        });
        const chosen = chooseAction(
            withOutcome("completed"),
            config,
            "rush",
            "limited",
        );
        expect(buildActionOverview(chosen, config)).toEqual({
            hasActions: true,
            chosen: {
                actionId: "rush",
                actionTitle: "Merre indul a hajrá?",
                optionId: "limited",
                title: "limited",
                caption: "limited",
                description: "limited",
                opponent: undefined,
            },
        });
    });
});
