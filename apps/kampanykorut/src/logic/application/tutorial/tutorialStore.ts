import type { TutorialId } from "@shared/types";
import { useSyncExternalStore } from "react";
import { getTourSteps, type TutorialLayout } from "./tutorialTours";

export interface TutorialRun {
  tour: TutorialId;
  sessionId: string;
  layout: TutorialLayout;
  index: number;
  direction: 1 | -1;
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
  start(tour: TutorialId, sessionId: string, layout: TutorialLayout) {
    set({ tour, sessionId, layout, index: 0, direction: 1 });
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
  // A missing target is passed in the direction the player was going.
  skipMissing() {
    if (!run) return;
    const previous = getTourSteps(run.tour, run.layout)[run.index - 1];
    if (run.direction < 0 && previous?.target) {
      set({ ...run, index: run.index - 1 });
    } else {
      set({ ...run, index: run.index + 1, direction: 1 });
    }
  },
  stop() {
    set(null);
  },
};

export function useTutorialRun(sessionId: string): TutorialRun | null {
  const current = useSyncExternalStore(
    tutorialStore.subscribe,
    tutorialStore.get,
    tutorialStore.get,
  );
  return current?.sessionId === sessionId ? current : null;
}
