import { CampaignConfig, CampaignState } from "@shared/types";
import {
  autoSelectCompletedFocus,
  buildFocusOverview,
  canSelectFocus,
  getCurrentBranch,
  getFocusOutcome,
  selectFocus,
} from "./PoliticalFocus";

const focus = (id: string, extra: object = {}) => ({
  id,
  title: id,
  summary: "Rövid",
  description: "Hosszú leírás",
  ...extra,
});

const answered = (questionId: string, answerId: string) => ({
  type: "answer-selected",
  questionId,
  answerId,
});

const config = {
  electionConfig: {
    parties: [{ id: "fp", name: "Függetlenségi Párt", color: "#c0392b" }],
  },
  politicalConfig: {
    gameMode: "strategic",
    focuses: [
      focus("republic", {
        completeWhen: answered("vote", "A"),
        failWhen: answered("vote", "D"),
      }),
      focus("monarchy", { completeWhen: answered("vote", "B") }),
      focus("presidential"),
      focus("parliamentary"),
      focus("national"),
      focus("european"),
    ],
    focusBranches: [
      { id: "regime", focuses: ["republic", "monarchy"] },
      {
        id: "republic_form",
        requires: "republic",
        requiresCompleted: true,
        focuses: ["presidential", "parliamentary"],
      },
      {
        id: "dynasty",
        requires: "monarchy",
        requiresCompleted: true,
        focuses: ["national", "european"],
      },
    ],
  },
} as unknown as Pick<CampaignConfig, "politicalConfig" | "electionConfig">;

const start = { turn: 0, isEnded: false } as unknown as CampaignState;

const chooseRepublic = () => ({
  ...selectFocus(start, config, "republic"),
  turn: 2,
});

const settle = (state: CampaignState, answers: object[]) =>
  autoSelectCompletedFocus(state, config, answers as never);

describe("PoliticalFocus: branches that wait for completion", () => {
  it("keeps the next branch closed while the focus is only chosen", () => {
    const state = settle(chooseRepublic(), []);

    expect(getCurrentBranch(state, config)).toBeUndefined();
    expect(canSelectFocus(state, config, "presidential")).toBe(false);
    const waiting = buildFocusOverview(state, config, []).branches.find(
      (b) => b.id === "republic_form",
    );
    expect(waiting).toMatchObject({
      state: "upcoming",
      waitingFor: { id: "republic", title: "republic" },
    });
    expect(waiting?.focuses.map((f) => f.status)).toEqual([
      "upcoming",
      "upcoming",
    ]);
  });

  it("opens the branch once the focus completes and keeps it open", () => {
    const answers = [{ questionId: "vote", answerId: "A" }];
    const state = settle(chooseRepublic(), answers);

    expect(getFocusOutcome(state, "republic")).toBe("completed");
    expect(getCurrentBranch(state, config)?.id).toBe("republic_form");
    expect(canSelectFocus(state, config, "presidential")).toBe(true);
    expect(getCurrentBranch(settle(state, []), config)?.id).toBe(
      "republic_form",
    );
  });

  it("never opens the branch after a failed focus", () => {
    const answers = [{ questionId: "vote", answerId: "D" }];
    const state = settle(chooseRepublic(), answers);

    expect(getFocusOutcome(state, "republic")).toBe("failed");
    expect(getCurrentBranch(state, config)).toBeUndefined();
    expect(
      buildFocusOverview(state, config, answers).branches.map((b) => b.id),
    ).toEqual(["regime"]);
  });

  it("forgets the outcome of a choice the player revises", () => {
    const chosen = selectFocus(start, config, "republic");
    const recorded = {
      ...chosen,
      politicalDashboard: {
        ...chosen.politicalDashboard!,
        focusOutcomes: { republic: "completed" as const },
      },
    };

    const revised = selectFocus(recorded, config, "monarchy");

    expect(getFocusOutcome(revised, "republic")).toBeUndefined();
    expect(getCurrentBranch(revised, config)).toBeUndefined();
  });
});
