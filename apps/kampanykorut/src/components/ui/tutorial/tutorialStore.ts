import { track } from "@logic/infra/posthog/track";
import type { TutorialId } from "@shared/types";
import { useSyncExternalStore } from "react";
import { TUTORIAL_TOURS, type TutorialStep } from "./tutorialTours";

export interface TutorialRun {
  tour: TutorialId;
  index: number;
  direction: 1 | -1;
  // The campaign the run belongs to, so it cannot leak into another one.
  campaignId?: string;
}

// The running tour outlives the page that started it: the strategic tour walks
// from the map to the political dashboard and back.
let run: TutorialRun | null = null;
const listeners = new Set<() => void>();

function set(next: TutorialRun | null) {
  run = next;
  listeners.forEach((listener) => listener());
}

export const tutorialStore = {
  get: (): TutorialRun | null => run,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  start(tour: TutorialId, campaignId?: string) {
    set({ tour, index: 0, direction: 1, campaignId });
  },
  goTo(index: number, direction: 1 | -1 = 1) {
    if (run) set({ ...run, index: Math.max(0, index), direction });
  },
  next() {
    if (run) set({ ...run, index: run.index + 1, direction: 1 });
  },
  back() {
    if (run && run.index > 0) {
      set({ ...run, index: run.index - 1, direction: -1 });
    }
  },
  stop() {
    set(null);
  },
};

export function useTutorialRun(): TutorialRun | null {
  return useSyncExternalStore(
    tutorialStore.subscribe,
    tutorialStore.get,
    tutorialStore.get,
  );
}

export function getActiveStep(
  current: TutorialRun | null,
): TutorialStep | undefined {
  return current ? TUTORIAL_TOURS[current.tour][current.index] : undefined;
}

export function startTutorial(
  tour: TutorialId,
  { replay, campaignId }: { replay: boolean; campaignId?: string },
) {
  track("tutorial_started", { tour, replay, campaign_id: campaignId });
  tutorialStore.start(tour, campaignId);
}
