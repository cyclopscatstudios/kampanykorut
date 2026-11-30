import { track } from "@logic/infra/posthog/track";
import {
  getConstituencySeats,
  getMajorityThresholds,
  getParliamentaryConfig,
  getSelectedFocusIds,
  getTotalTurns,
  isProportionalElection,
} from "@shared/domain";
import type { CampaignConfig, CampaignState, TutorialId } from "@shared/types";
import { type TutorialRun, tutorialStore } from "./tutorialStore";
import {
  getTourSteps,
  type TutorialLayout,
  type TutorialStep,
} from "./tutorialTours";

export function getActiveStep(
  run: TutorialRun | null,
): TutorialStep | undefined {
  return run ? getTourSteps(run.tour, run.layout)[run.index] : undefined;
}

export function startTutorial(
  tour: TutorialId,
  options: {
    sessionId: string;
    layout: TutorialLayout;
    replay: boolean;
    campaignId?: string;
  },
) {
  track("tutorial_started", {
    tour,
    replay: options.replay,
    campaign_id: options.campaignId,
  });
  tutorialStore.start(tour, options.sessionId, options.layout);
}

export function closeTutorial(
  run: TutorialRun,
  outcome: "completed" | "skipped",
  campaignId?: string,
) {
  track("tutorial_closed", {
    tour: run.tour,
    outcome,
    step: getActiveStep(run)?.id ?? "end",
    campaign_id: campaignId,
  });
  tutorialStore.stop();
}

export function isStepReady(
  step: TutorialStep,
  {
    state,
    hasSelectedDistrict,
  }: { state: CampaignState; hasSelectedDistrict: boolean },
): boolean {
  if (step.waitFor === "focusSelected") {
    return getSelectedFocusIds(state).length > 0;
  }
  if (step.waitFor === "districtSelected") {
    return hasSelectedDistrict;
  }
  return true;
}

export interface TutorialCopy {
  [key: string]: string | number | undefined;
  turns: number;
  year: string;
  leader?: string;
  seats?: number;
  listSeats?: number;
  regionalSeats?: number;
  majority?: number;
}

export function getTutorialCopy(
  state: CampaignState,
  config: CampaignConfig,
): TutorialCopy {
  const electionConfig = config.electionConfig;
  const parliamentary = getParliamentaryConfig(electionConfig);
  const proportional =
    parliamentary && isProportionalElection(parliamentary)
      ? parliamentary
      : undefined;
  return {
    turns: getTotalTurns(state, config),
    year: String(electionConfig.year ?? ""),
    leader: electionConfig.parties.find(
      (party) => party.id === state.playerSide?.partyId,
    )?.leader,
    seats: proportional?.allSeats,
    listSeats: proportional?.listSeats,
    regionalSeats: proportional && getConstituencySeats(proportional),
    majority:
      proportional && getMajorityThresholds(proportional.allSeats).simple,
  };
}
