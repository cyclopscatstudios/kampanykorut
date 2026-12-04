import {
  type Answers,
  createConditionCheck,
} from "@shared/domain/conditions/ConditionCheck";
import { getSelectedFocusIds } from "@shared/domain/engine/CampaignStateAccess";
import { getStateGameMode } from "@shared/domain/engine/GameMode";
import {
  CampaignConfig,
  CampaignState,
  Condition,
  FocusBranch,
  FocusOutcome,
  FocusStatus,
  PoliticalFocus,
  RawEffect,
} from "@shared/types";

export interface FocusView {
  id: string;
  title: string;
  summary: string;
  description: string;
  icon?: PoliticalFocus["icon"];
  status: FocusStatus;
  selectable: boolean;
}

export type FocusBranchState = "decided" | "open" | "upcoming" | "pending";

// A later branch that depends on a choice not made yet: one path per focus
// of the deciding branch that leads somewhere.
export interface PendingFocusPath {
  after: Pick<FocusView, "id" | "title" | "icon">;
  count: number;
}

export interface FocusBranchView {
  id: string;
  title?: string;
  state: FocusBranchState;
  revisable: boolean;
  focuses: FocusView[];
  pending?: { branchTitle?: string; paths: PendingFocusPath[] };
  waitingFor?: Pick<FocusView, "id" | "title" | "icon">;
  availableFromTurn?: number;
  requiredBeforeTurn?: number;
}

export interface FocusOverview {
  branches: FocusBranchView[];
  current?: FocusBranchView;
  selected: FocusView[];
  latest?: FocusView;
}

type FocusConfig = Pick<CampaignConfig, "politicalConfig" | "electionConfig">;
type BranchConfig = Pick<CampaignConfig, "politicalConfig">;

export function getFocuses(config: BranchConfig): PoliticalFocus[] {
  return config.politicalConfig?.focuses ?? [];
}

export function getFocusBranches(config: BranchConfig): FocusBranch[] {
  const branches = config.politicalConfig?.focusBranches;
  if (branches) {
    return branches;
  }
  const focuses = getFocuses(config);
  return focuses.length > 0
    ? [{ id: "focus", focuses: focuses.map((f) => f.id) }]
    : [];
}

function getCurrentTurn(state: Pick<CampaignState, "turn">): number {
  return state.turn + 1;
}

function getChoice(branch: FocusBranch, selectedIds: string[]) {
  return branch.focuses.find((id) => selectedIds.includes(id));
}

type FocusOutcomes = Record<string, FocusOutcome>;

function getFocusOutcomes(
  state: Pick<CampaignState, "politicalDashboard">,
): FocusOutcomes {
  return state.politicalDashboard?.focusOutcomes ?? {};
}

function isOnPath(
  branch: FocusBranch,
  selectedIds: string[],
  outcomes: FocusOutcomes,
) {
  if (branch.requires === undefined) {
    return true;
  }
  return (
    selectedIds.includes(branch.requires) &&
    (!branch.requiresCompleted || outcomes[branch.requires] === "completed")
  );
}

function isWaitingForCompletion(
  branch: FocusBranch,
  selectedIds: string[],
  outcomes: FocusOutcomes,
) {
  return (
    branch.requiresCompleted === true &&
    branch.requires !== undefined &&
    selectedIds.includes(branch.requires) &&
    outcomes[branch.requires] === undefined
  );
}

export function getCurrentBranch(
  state: Pick<CampaignState, "politicalDashboard">,
  config: BranchConfig,
): FocusBranch | undefined {
  const selectedIds = getSelectedFocusIds(state);
  const outcomes = getFocusOutcomes(state);
  for (const branch of getFocusBranches(config)) {
    if (isWaitingForCompletion(branch, selectedIds, outcomes)) {
      return undefined;
    }
    if (
      isOnPath(branch, selectedIds, outcomes) &&
      !getChoice(branch, selectedIds)
    ) {
      return branch;
    }
  }
  return undefined;
}

export interface FocusOutcomeChange {
  focus: PoliticalFocus;
  outcome: FocusOutcome;
}

export function getNewFocusOutcomes(
  previous: Pick<CampaignState, "politicalDashboard"> | undefined,
  next: Pick<CampaignState, "politicalDashboard">,
  config: BranchConfig,
): FocusOutcomeChange[] {
  const prevOutcomes = previous?.politicalDashboard?.focusOutcomes ?? {};
  const nextOutcomes = next.politicalDashboard?.focusOutcomes ?? {};
  const focuses = new Map(getFocuses(config).map((f) => [f.id, f]));
  const changes: FocusOutcomeChange[] = [];
  for (const [id, outcome] of Object.entries(nextOutcomes)) {
    if (prevOutcomes[id] !== outcome) {
      const focus = focuses.get(id);
      if (focus) {
        changes.push({ focus, outcome });
      }
    }
  }
  return changes;
}

export function getFocusOutcome(
  state: Pick<CampaignState, "politicalDashboard">,
  focusId: string,
): FocusOutcome | undefined {
  return getFocusOutcomes(state)[focusId];
}

// Completion and failure are kept once seen, so a branch opened by a
// completed focus stays open whatever the support figures do later.
export function recordFocusOutcomes(
  state: CampaignState,
  config: FocusConfig,
  answers: Answers,
): CampaignState {
  const outcomes = getFocusOutcomes(state);
  const pending = getSelectedFocusIds(state).filter(
    (id) => outcomes[id] === undefined,
  );
  if (pending.length === 0) {
    return state;
  }
  const holds = createConditionCheck(
    state,
    answers,
    config.electionConfig,
    config.politicalConfig?.relations,
    getStateGameMode(state, config.politicalConfig),
  );
  const focuses = new Map(getFocuses(config).map((f) => [f.id, f]));
  const recorded: FocusOutcomes = {};
  for (const id of pending) {
    const focus = focuses.get(id);
    const status = focus ? getChosenStatus(focus, holds) : "selected";
    if (status === "completed" || status === "failed") {
      recorded[id] = status;
    }
  }
  if (Object.keys(recorded).length === 0) {
    return state;
  }
  return {
    ...state,
    politicalDashboard: {
      ...state.politicalDashboard,
      seenEventIds: state.politicalDashboard?.seenEventIds ?? [],
      focusOutcomes: { ...outcomes, ...recorded },
    },
  };
}

function getRevisableBranch(
  state: CampaignState,
  config: BranchConfig,
): FocusBranch | undefined {
  const latest = getSelectedFocusIds(state).at(-1);
  if (
    state.isEnded ||
    latest === undefined ||
    state.politicalDashboard?.focusLocked ||
    state.politicalDashboard?.focusChosenAtTurn !== state.turn
  ) {
    return undefined;
  }
  return getFocusBranches(config).find((b) => b.focuses.includes(latest));
}

function getOpeningTurn(state: CampaignState, branch: FocusBranch): number {
  const from = branch.availableFromTurn ?? 1;
  const chosenAt = state.politicalDashboard?.focusChosenAtTurn;
  return chosenAt === undefined ? from : Math.max(from, chosenAt + 2);
}

function isBranchOpen(state: CampaignState, branch: FocusBranch): boolean {
  return getCurrentTurn(state) >= getOpeningTurn(state, branch);
}

function isKnownFocus(config: BranchConfig, focusId: string) {
  return getFocuses(config).some((f) => f.id === focusId);
}

export function canSelectFocus(
  state: CampaignState,
  config: BranchConfig,
  focusId: string,
): boolean {
  if (
    state.isEnded ||
    getStateGameMode(state, config.politicalConfig) !== "strategic" ||
    !isKnownFocus(config, focusId)
  ) {
    return false;
  }
  const revisable = getRevisableBranch(state, config);
  if (revisable) {
    return (
      revisable.focuses.includes(focusId) &&
      getSelectedFocusIds(state).at(-1) !== focusId
    );
  }
  const branch = getCurrentBranch(state, config);
  return (
    branch !== undefined &&
    isBranchOpen(state, branch) &&
    branch.focuses.includes(focusId)
  );
}

export function isFocusRequired(
  state: CampaignState,
  config: BranchConfig,
): boolean {
  if (getStateGameMode(state, config.politicalConfig) !== "strategic") {
    return false;
  }
  const branch = getCurrentBranch(state, config);
  return (
    !state.isEnded &&
    branch?.requiredBeforeTurn !== undefined &&
    isBranchOpen(state, branch) &&
    getCurrentTurn(state) >= branch.requiredBeforeTurn
  );
}

function getFocusStatusKey(overview: FocusOverview): string | undefined {
  return overview.selected.length > 0
    ? overview.selected.map((f) => `${f.id}:${f.status}`).join(",")
    : undefined;
}

export function hasFocusNews(
  state: CampaignState,
  config: FocusConfig,
  answers: Answers,
): boolean {
  if (
    state.isEnded ||
    getStateGameMode(state, config.politicalConfig) !== "strategic" ||
    getFocuses(config).length === 0
  ) {
    return false;
  }
  const overview = buildFocusOverview(state, config, answers);
  if (overview.current?.state === "open") {
    return true;
  }
  const key = getFocusStatusKey(overview);
  return key !== undefined && key !== state.politicalDashboard?.seenFocusStatus;
}

export function markFocusSeen(
  state: CampaignState,
  config: FocusConfig,
  answers: Answers,
): CampaignState {
  if (getFocuses(config).length === 0) {
    return state;
  }
  const key = getFocusStatusKey(buildFocusOverview(state, config, answers));
  if (key === undefined || key === state.politicalDashboard?.seenFocusStatus) {
    return state;
  }
  return {
    ...state,
    politicalDashboard: {
      ...state.politicalDashboard,
      seenEventIds: state.politicalDashboard?.seenEventIds ?? [],
      seenFocusStatus: key,
    },
  };
}

export function selectFocus(
  state: CampaignState,
  config: BranchConfig,
  focusId: string,
): CampaignState {
  if (!canSelectFocus(state, config, focusId)) {
    return state;
  }
  const selectedIds = getSelectedFocusIds(state);
  const kept = getRevisableBranch(state, config)
    ? selectedIds.slice(0, -1)
    : selectedIds;
  const dashboard = { ...state.politicalDashboard };
  delete dashboard.selectedFocusId;
  delete dashboard.focusLocked;
  if (dashboard.focusOutcomes) {
    dashboard.focusOutcomes = Object.fromEntries(
      Object.entries(dashboard.focusOutcomes).filter(([id]) =>
        kept.includes(id),
      ),
    );
  }
    if (dashboard.appliedFailEffectFocusIds) {
        dashboard.appliedFailEffectFocusIds =
            dashboard.appliedFailEffectFocusIds.filter((id) => kept.includes(id));
    }
  return {
    ...state,
    politicalDashboard: {
      ...dashboard,
      seenEventIds: dashboard.seenEventIds ?? [],
      selectedFocusIds: [...kept, focusId],
      focusChosenAtTurn: state.turn,
    },
  };
}

export function autoSelectCompletedFocus(
  initial: CampaignState,
  config: FocusConfig,
  answers: Answers,
): CampaignState {
  if (
    initial.isEnded ||
    getStateGameMode(initial, config.politicalConfig) !== "strategic" ||
    getFocuses(config).length === 0
  ) {
    return initial;
  }
  const state = recordFocusOutcomes(initial, config, answers);
  const holds = createConditionCheck(
    state,
    answers,
    config.electionConfig,
    config.politicalConfig?.relations,
    getStateGameMode(state, config.politicalConfig),
  );
  const find = (id: string) => getFocuses(config).find((f) => f.id === id);
  const completes = (id: string) => {
    const when = find(id)?.completeWhen;
    return when !== undefined && holds(when);
  };
  const fails = (id: string) => {
    const when = find(id)?.failWhen;
    return when !== undefined && holds(when);
  };

  const revisable = getRevisableBranch(state, config);
  const branch = revisable ?? getCurrentBranch(state, config);
  if (!branch || (!revisable && !isBranchOpen(state, branch))) {
    return state;
  }
  const completed = branch.focuses.filter(completes);
  const remaining = branch.focuses.filter((id) => !fails(id));
  const pick =
    completed.length === 1
      ? completed[0]
      : completed.length === 0 &&
          remaining.length === 1 &&
          remaining.length < branch.focuses.length
        ? remaining[0]
        : undefined;
  if (pick === undefined) {
    return state;
  }
  const selectedIds = getSelectedFocusIds(state);
  const kept = revisable ? selectedIds.slice(0, -1) : selectedIds;
  const dashboard = { ...state.politicalDashboard };
  delete dashboard.selectedFocusId;
  const focusOutcomes =
    completed.length === 1
      ? { ...dashboard.focusOutcomes, [pick]: "completed" as const }
      : dashboard.focusOutcomes;
  return {
    ...state,
    politicalDashboard: {
      ...dashboard,
      seenEventIds: dashboard.seenEventIds ?? [],
      selectedFocusIds: [...kept, pick],
      focusChosenAtTurn: revisable ? dashboard.focusChosenAtTurn : state.turn,
      focusLocked: true,
      ...(focusOutcomes && { focusOutcomes }),
    },
  };
}

export function collectPendingFocusFailEffects(
    state: CampaignState,
    config: FocusConfig,
    answers: Answers,
    { includeIncomplete = false }: { includeIncomplete?: boolean } = {},
): { focusIds: string[]; effects: RawEffect[] } {
    const alreadyApplied = new Set(
        state.politicalDashboard?.appliedFailEffectFocusIds ?? [],
    );
    const outcomes = getFocusOutcomes(state);
    const failed = buildFocusOverview(state, config, answers).selected.filter(
        (f) =>
            !alreadyApplied.has(f.id) &&
            (f.status === "failed" ||
                outcomes[f.id] === "failed" ||
                (includeIncomplete && f.status !== "completed")),
    );
    if (failed.length === 0) {
        return { focusIds: [], effects: [] };
    }
    const byId = new Map(getFocuses(config).map((f) => [f.id, f]));
    const focusIds: string[] = [];
    const effects: RawEffect[] = [];
    for (const item of failed) {
        const focusEffects = byId.get(item.id)?.failEffects ?? [];
        if (focusEffects.length > 0) {
            focusIds.push(item.id);
            effects.push(...focusEffects);
        }
    }
    return { focusIds, effects };
}

export function getFailedFocusEffects(
  state: CampaignState,
  config: FocusConfig,
  answers: Answers,
): RawEffect[] {
    return collectPendingFocusFailEffects(state, config, answers, {
        includeIncomplete: true,
    }).effects;
}

export function buildFocusOverview(
  state: CampaignState,
  config: FocusConfig,
  answers: Answers,
): FocusOverview {
  const selectedIds = getSelectedFocusIds(state);
  const outcomes = getFocusOutcomes(state);
  const holds = createConditionCheck(
    state,
    answers,
    config.electionConfig,
    config.politicalConfig?.relations,
    getStateGameMode(state, config.politicalConfig),
  );
  const focuses = new Map(getFocuses(config).map((f) => [f.id, f]));
  const current = getCurrentBranch(state, config);
  const revisable = getRevisableBranch(state, config);

  const toView = (focus: PoliticalFocus, status: FocusStatus): FocusView => {
    const ruledOut =
      status === "available" &&
      focus.failWhen !== undefined &&
      holds(focus.failWhen);
    return {
      id: focus.id,
      title: focus.title,
      summary: focus.summary,
      description: focus.description,
      icon: focus.icon,
      status: ruledOut ? "excluded" : status,
      selectable: !ruledOut && canSelectFocus(state, config, focus.id),
    };
  };

  const allBranches = getFocusBranches(config);
  const branchOf = (focusId: string) =>
    allBranches.find((b) => b.focuses.includes(focusId));
  const branches: FocusBranchView[] = [];
  for (const branch of allBranches) {
    if (isWaitingForCompletion(branch, selectedIds, outcomes)) {
      const focus = focuses.get(branch.requires!);
      branches.push({
        id: branch.id,
        title: branch.title,
        state: "upcoming",
        revisable: false,
        availableFromTurn: branch.availableFromTurn,
        requiredBeforeTurn: branch.requiredBeforeTurn,
        waitingFor: focus && {
          id: focus.id,
          title: focus.title,
          icon: focus.icon,
        },
        focuses: branch.focuses.flatMap((id) => {
          const waiting = focuses.get(id);
          return waiting ? [toView(waiting, "upcoming")] : [];
        }),
      });
      continue;
    }
    if (!isOnPath(branch, selectedIds, outcomes)) {
      const deciding = branch.requires ? branchOf(branch.requires) : undefined;
      const focus = branch.requires ? focuses.get(branch.requires) : undefined;
      if (
        !deciding ||
        !focus ||
        !isOnPath(deciding, selectedIds, outcomes) ||
        getChoice(deciding, selectedIds)
      ) {
        continue;
      }
      const path = {
        after: { id: focus.id, title: focus.title, icon: focus.icon },
        count: branch.focuses.length,
      };
      const group = branches.find(
        (b) => b.state === "pending" && b.id === `pending-${deciding.id}`,
      );
      if (group) {
        group.pending!.paths.push(path);
        if (group.title !== branch.title) group.title = undefined;
        continue;
      }
      branches.push({
        id: `pending-${deciding.id}`,
        title: branch.title,
        state: "pending",
        revisable: false,
        availableFromTurn: branch.availableFromTurn,
        focuses: [],
        pending: { branchTitle: deciding.title, paths: [path] },
      });
      continue;
    }
    const choice = getChoice(branch, selectedIds);
    const branchState: FocusBranchState = choice
      ? "decided"
      : branch.id === current?.id && isBranchOpen(state, branch)
        ? "open"
        : "upcoming";
    branches.push({
      id: branch.id,
      title: branch.title,
      state: branchState,
      revisable: branch.id === revisable?.id,
      availableFromTurn:
        branchState === "upcoming"
          ? getOpeningTurn(state, branch)
          : branch.availableFromTurn,
      requiredBeforeTurn: branch.requiredBeforeTurn,
      focuses: branch.focuses.flatMap((id) => {
        const focus = focuses.get(id);
        if (!focus) {
          return [];
        }
        const status =
          id === choice
                        ? (outcomes[id] ?? getChosenStatus(focus, holds))
            : choice
              ? branch.id === revisable?.id
                ? "available"
                : "excluded"
              : branchState === "open"
                ? "available"
                : "upcoming";
        return [toView(focus, status)];
      }),
    });
  }

  const views = new Map(
    branches.flatMap((b) => b.focuses).map((f) => [f.id, f]),
  );
  const selected = selectedIds.flatMap((id) => views.get(id) ?? []);
  return {
    branches,
    current: branches.find((b) => b.id === current?.id),
    selected,
    latest: selected.at(-1),
  };
}

function getChosenStatus(
  focus: PoliticalFocus,
  holds: (condition?: Condition) => boolean,
): FocusStatus {
  if (holds(focus.completeWhen)) {
    return "completed";
  }
  if (holds(focus.failWhen)) {
    return "failed";
  }
  return "selected";
}
