import type { IconName, TutorialId } from "@shared/types";

export type TutorialPage = "map" | "question" | "dashboard";

export type TutorialLayout = "desktop" | "mobile";

export type TutorialDashboardTab =
  | "overview"
  | "focuses"
  | "relations"
  | "chronicle";

export interface TutorialStep {
  id: string;
  page: TutorialPage;
  // The `data-tour` value of the element the step points at. A step without a
  // target is the welcome card.
  target?: string;
  icon: IconName;
  accent?: boolean;
  action?: "openDashboard" | "closeDashboard";
  dashboardTab?: TutorialDashboardTab;
  // The step lets the highlighted element be used, and moves on only once the
  // player has done what it asks.
  waitFor?: "focusSelected" | "districtSelected";
  interactive?: boolean;
  desktopOnly?: boolean;
}

const welcome: TutorialStep = {
  id: "welcome",
  page: "map",
  icon: "flag-fill",
};

const visit: TutorialStep = {
  id: "visit",
  page: "map",
  target: "visit",
  icon: "arrow-right-circle-fill",
  interactive: true,
};

const help: TutorialStep = {
  id: "help",
  page: "map",
  target: "help",
  icon: "question-circle-fill",
  desktopOnly: true,
};

const menu: TutorialStep = {
  id: "menu",
  page: "map",
  target: "game-menu",
  icon: "list",
};

const questionNext: TutorialStep = {
  id: "questionNext",
  page: "question",
  target: "question-next",
  icon: "check-lg",
};

export const TUTORIAL_TOURS: Record<TutorialId, TutorialStep[]> = {
  classic: [
    welcome,
    {
      id: "estimate",
      page: "map",
      target: "estimate",
      icon: "bar-chart-fill",
      desktopOnly: true,
    },
    { id: "turns", page: "map", target: "turns", icon: "hourglass-split" },
    { id: "pollsters", page: "map", target: "map-menu", icon: "map-fill" },
    menu,
    help,
    {
      id: "district",
      page: "map",
      target: "district-picker",
      icon: "geo-alt-fill",
      waitFor: "districtSelected",
    },
    visit,
  ],
  classicQuestion: [
    {
      id: "question",
      page: "question",
      target: "question-text",
      icon: "chat-left-text-fill",
    },
    { id: "answers", page: "question", target: "answers", icon: "list-ul" },
    questionNext,
    {
      id: "questionMap",
      page: "question",
      target: "question-map",
      icon: "map",
    },
  ],
  strategic: [
    welcome,
    {
      id: "focusRequired",
      page: "map",
      target: "focus-required",
      icon: "signpost-split-fill",
      accent: true,
    },
    {
      id: "politicalStatus",
      page: "map",
      target: "political-status",
      icon: "people-fill",
      accent: true,
      action: "openDashboard",
    },
    {
      id: "focusBranch",
      page: "dashboard",
      target: "focus-branch",
      icon: "signpost-split-fill",
      accent: true,
      dashboardTab: "focuses",
    },
    {
      id: "focusSelect",
      page: "dashboard",
      target: "focus-branch",
      icon: "flag-fill",
      dashboardTab: "focuses",
      waitFor: "focusSelected",
    },
    {
      id: "relations",
      page: "dashboard",
      target: "dashboard-tab-relations",
      icon: "people",
      dashboardTab: "relations",
    },
    {
      id: "chronicle",
      page: "dashboard",
      target: "dashboard-tab-chronicle",
      icon: "journal-text",
      dashboardTab: "chronicle",
    },
    {
      id: "dashboardBack",
      page: "dashboard",
      target: "dashboard-back",
      icon: "arrow-left",
      action: "closeDashboard",
    },
    menu,
    help,
    {
      id: "regions",
      page: "map",
      target: "district-picker",
      icon: "pie-chart-fill",
      waitFor: "districtSelected",
    },
    { id: "issues", page: "map", target: "area-issues", icon: "fire" },
    { ...visit, id: "visitStrategic" },
  ],
  strategicQuestion: [
    {
      id: "strategicBadge",
      page: "question",
      target: "strategic-badge",
      icon: "exclamation-circle-fill",
      accent: true,
    },
    {
      id: "answersStrategic",
      page: "question",
      target: "answers",
      icon: "list-ul",
    },
    questionNext,
  ],
};

const tourCache = new Map<string, TutorialStep[]>();

export function getTourSteps(
  tour: TutorialId,
  layout: TutorialLayout,
): TutorialStep[] {
  const key = `${tour}-${layout}`;
  let steps = tourCache.get(key);
  if (!steps) {
    steps = TUTORIAL_TOURS[tour].filter(
      (step) => layout === "desktop" || !step.desktopOnly,
    );
    tourCache.set(key, steps);
  }
  return steps;
}

export function getStepProgress(
  steps: TutorialStep[],
  index: number,
): { position: number; total: number } {
  let position = 0;
  let total = 0;
  steps.forEach((step, i) => {
    if (!step.target) return;
    if (i < index) position++;
    total++;
  });
  return { position, total };
}

export function getMapTour(strategic: boolean): TutorialId {
  return strategic ? "strategic" : "classic";
}

export function getQuestionTour(strategic: boolean): TutorialId {
  return strategic ? "strategicQuestion" : "classicQuestion";
}

export function getFollowUpTour(tour: TutorialId): TutorialId | undefined {
  if (tour === "classic") return "classicQuestion";
  if (tour === "strategic") return "strategicQuestion";
  return undefined;
}

export function findStepOnPage(
  steps: TutorialStep[],
  from: number,
  page: TutorialPage,
): number | undefined {
  for (let index = from; index < steps.length; index++) {
    if (steps[index].page === page) return index;
  }
  return undefined;
}
