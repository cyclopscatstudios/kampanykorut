import { campaignState } from "@shared/domain/mocks/mockCampaignState";
import type { CampaignConfig, CampaignState } from "@shared/types";
import { describe, expect, it } from "vitest";
import { getPendingTutorial } from "./tutorialFlow";
import type { TutorialRun } from "./tutorialStore";

const config = { electionConfig: {} } as CampaignConfig;
const state = { ...campaignState, turn: 0, isEnded: false } as CampaignState;
const base = {
  run: null,
  state,
  config,
  settings: { showAdvisorFeedback: true, language: "hu" as const },
  view: "map" as const,
  isBusy: false,
};

describe("getPendingTutorial", () => {
  it("greets a new campaign on the map and on the first question", () => {
    expect(getPendingTutorial(base)).toBe("classic");
    expect(getPendingTutorial({ ...base, view: "question" })).toBe(
      "classicQuestion",
    );
  });

  it("waits while a dialog is open or a tour is running", () => {
    expect(getPendingTutorial({ ...base, isBusy: true })).toBeUndefined();
    const run: TutorialRun = {
      tour: "classic",
      sessionId: "s",
      layout: "desktop",
      index: 1,
      direction: 1,
    };
    expect(getPendingTutorial({ ...base, run })).toBeUndefined();
  });

  it("skips a seen tour and a campaign already under way", () => {
    expect(
      getPendingTutorial({
        ...base,
        settings: { ...base.settings, tutorialSeen: { classic: true } },
      }),
    ).toBeUndefined();
    expect(
      getPendingTutorial({ ...base, state: { ...state, turn: 3 } }),
    ).toBeUndefined();
  });
});
