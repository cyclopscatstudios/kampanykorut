import { track } from "@logic/infra/posthog/track";
import {
  getConstituencySeats,
  getMajorityThresholds,
  getParliamentaryConfig,
  getSelectedFocusIds,
  getTotalTurns,
  isProportionalElection,
  isStrategicMode,
} from "@shared/domain";
import type {
  CampaignConfig,
  CampaignState,
  GameSettings,
  TutorialId,
} from "@shared/types";
import { container } from "tsyringe";
import { SettingsEngine } from "../SettingsEngine";
import { type TutorialRun, tutorialStore } from "./tutorialStore";
import {
  getFollowUpTour,
  getMapTour,
  getQuestionTour,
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
  const settingsEngine = container.resolve(SettingsEngine);
  const seen = {
    ...settingsEngine.getGameSettings().tutorialSeen,
    [run.tour]: true,
  };
  const followUp = getFollowUpTour(run.tour);
  if (outcome === "skipped" && followUp) {
    seen[followUp] = true;
  }
  settingsEngine.updateGameSettings({ tutorialSeen: seen });
  track("tutorial_closed", {
    tour: run.tour,
    outcome,
    step: getActiveStep(run)?.id ?? "end",
    campaign_id: campaignId,
  });
  tutorialStore.stop();
}

// The guide waits for the intro, announcements and advisor feedback, and only
// greets a campaign that has not started yet.
export function getPendingTutorial({
  run,
  state,
  config,
  settings,
  view,
  isBusy,
}: {
  run: TutorialRun | null;
  state: CampaignState;
  config: CampaignConfig;
  settings: GameSettings;
  view: "map" | "question" | undefined;
  isBusy: boolean;
}): TutorialId | undefined {
  if (run || isBusy || !view || state.turn !== 0 || state.isEnded) {
    return undefined;
  }
  const strategic = isStrategicMode(config);
  const tour =
    view === "question" ? getQuestionTour(strategic) : getMapTour(strategic);
  return settings.tutorialSeen?.[tour] ? undefined : tour;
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
