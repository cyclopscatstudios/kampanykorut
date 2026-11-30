import type { IconName, TutorialId } from "@shared/types";

export type TutorialPage = "map" | "question" | "dashboard";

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
  waitFor?: "focusSelected";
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
};

const help: TutorialStep = {
  id: "help",
  page: "map",
  target: "help",
  icon: "question-circle-fill",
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
      id: "district",
      page: "map",
      target: "district-picker",
      icon: "geo-alt-fill",
    },
    { id: "estimate", page: "map", target: "estimate", icon: "bar-chart-fill" },
    visit,
    { id: "turns", page: "map", target: "turns", icon: "hourglass-split" },
    { id: "pollsters", page: "map", target: "map-menu", icon: "map-fill" },
    { id: "newspaper", page: "map", target: "newspaper", icon: "newspaper" },
    {
      id: "save",
      page: "map",
      target: "save",
      icon: "file-earmark-arrow-down-fill",
    },
    menu,
    help,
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
    {
      id: "regions",
      page: "map",
      target: "district-picker",
      icon: "pie-chart-fill",
    },
    { id: "issues", page: "map", target: "area-issues", icon: "fire" },
    { ...visit, id: "visitStrategic" },
    menu,
    help,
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

// The first step from `from` onwards that lives on `page`, used when
// the player leaves the page a step is waiting on.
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
