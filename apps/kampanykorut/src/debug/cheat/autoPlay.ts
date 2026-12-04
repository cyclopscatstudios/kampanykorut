import { publishNewspaperEdition } from "@logic/view/Newspaper";
import {
  acknowledgeAnnouncement,
  autoSelectCompletedFocus,
  buildCoalitionResult,
  buildCoalitionView,
  type CampaignEngine,
  canSelectFocus,
  chooseAction,
  createConditionCheck,
  type EndResultStory,
  forPlayerSide,
  getBargainingRows,
  getCurrentBranch,
  getEndResultStory,
  getGameMode,
  getGovernmentOutcome,
  getMajorityThresholds,
  getMajorityType,
  getParliamentaryConfig,
  getPendingAction,
  getPlanWithdrawals,
  getPlayerVoteKey,
    getPrimaryRaceOutcome,
  getRecommendedPlan,
  isFocusRequired,
  needsCoalitionOffer,
  selectFocus,
  submitCoalitionOffer,
} from "@shared/domain";
import type {
  CampaignConfig,
  CampaignState,
  DistrictWithdrawal,
  GameSettings,
  HistoryItem,
} from "@shared/types";
import { getMayoralHeadline } from "../../components/ui/gameplay/FinalResultScreen/mayoralResult.utils";
import type { WinningLine } from "./winningLines";

export type JumpTarget = "secondRound" | "coalition" | "end";
export type JumpOutcome = "win" | "lose" | "deadlock";

export interface AutoPlaySetup {
  campaignId: string;
  config: CampaignConfig;
  engine: CampaignEngine;
  settings: GameSettings;
  lines?: WinningLine[];
  random?: () => number;
  budgetMs?: number;
}

export interface Playthrough {
  state: CampaignState;
  history: HistoryItem[];
}

export interface AutoPlayResult extends Playthrough {
  matched: boolean;
}

interface Policy {
  line?: WinningLine;
  focusIndex: number;
  noise: number;
}

const MAX_STEPS = 400;

export function getJumpTargets(
  state: CampaignState,
  config: CampaignConfig,
): JumpTarget[] {
  const sideConfig = forPlayerSide(config, state.playerSide);
  const coalition =
    (sideConfig.politicalConfig?.coalition?.partners?.length ?? 0) > 0 &&
    buildCoalitionView(state, sideConfig) !== undefined;
  return [
    ...(state.twoRound ? (["secondRound"] as const) : []),
    ...(coalition ? (["coalition"] as const) : []),
    "end",
  ];
}

export function canDeadlock(config: CampaignConfig) {
  return config.electionConfig.allowDeadlock !== false;
}

export function autoPlay(
  setup: AutoPlaySetup,
  current: Playthrough,
  target: JumpTarget,
  outcome: JumpOutcome,
): AutoPlayResult | undefined {
  const random = setup.random ?? Math.random;
  const deadline = Date.now() + (setup.budgetMs ?? 20000);
  const starts = [
    ...(isBeforeTarget(current.state, target) ? [current] : []),
    freshStart(setup, current.state),
  ];
  const policies = getPolicies(setup, outcome, target);

  let best: { result: AutoPlayResult; score: number } | undefined;
  for (const start of starts) {
    for (const policy of policies) {
      const played = play(setup, start, target, outcome, policy, random);
      if (!played) continue;
      const result = finish(setup, played, target, outcome);
      if (result.matched) {
        return result;
      }
      const score = scoreState(setup, result.state, target, outcome);
      if (!best || score > best.score) {
        best = { result, score };
      }
      if (Date.now() > deadline) {
        return best.result;
      }
    }
  }
  return best?.result;
}

function getPolicies(
  setup: AutoPlaySetup,
  outcome: JumpOutcome,
  target: JumpTarget,
): Policy[] {
  const lines =
    outcome === "win"
      ? (setup.lines ?? [])
          .filter(
            (line) =>
              target !== "coalition" ||
              line.governments.some((g) => g.partners.length > 0),
          )
          .slice(0, 3)
      : [];
  return [
    ...lines.map((line) => ({ line, focusIndex: 0, noise: 0 })),
    { focusIndex: 0, noise: 0 },
    { focusIndex: 1, noise: 0 },
    { focusIndex: 2, noise: 0 },
    ...[0, 1, 2, 3, 4].map((i) => ({ focusIndex: i, noise: 0.5 + i * 0.5 })),
  ];
}

function isBeforeTarget(state: CampaignState, target: JumpTarget) {
  if (state.isEnded || state.twoRound?.awaitingSecondRound) return false;
  return target !== "secondRound" || state.twoRound?.round === 1;
}

function freshStart(setup: AutoPlaySetup, state: CampaignState): Playthrough {
  const { engine, config, campaignId } = setup;
  const initial = engine.createInitialState(
    campaignId,
    {
      activeCampaignId: campaignId,
      playerSide: state.playerSide,
      gameMode: state.gameMode,
    } as CampaignState,
    config.electionConfig,
    state.playerSide?.partyId,
    config.version,
  );
  return { state: initial, history: [] };
}

function getStrategies(setup: AutoPlaySetup, state: CampaignState) {
  const side = state.playerSide;
  return side?.candidateId
    ? setup.config.playableSides?.[side.partyId]?.[side.candidateId]
        ?.campaignStrategies
    : undefined;
}

function play(
  setup: AutoPlaySetup,
  start: Playthrough,
  target: JumpTarget,
  outcome: JumpOutcome,
  policy: Policy,
  random: () => number,
): Playthrough | undefined {
  const { engine, config } = setup;
  const electionConfig = config.electionConfig;
  const sideConfig = forPlayerSide(config, start.state.playerSide);
  const strategies = getStrategies(setup, start.state);
  const playerKey = getPlayerVoteKey(electionConfig, start.state.playerSide);
  const history = [...start.history];
    const choose = (from: CampaignState) => {
        const withAction = pickAction(from, sideConfig, policy);
        const afterAction =
            withAction !== from
                ? engine.applyActionChoice(withAction, history, electionConfig)
                : from;
        return engine.refreshCurrentQuestion(
            pickFocusBranch(afterAction, sideConfig, policy, outcome),
      history,
      electionConfig,
    );
    };
  let state = choose(start.state);

  for (let step = 0; step < MAX_STEPS; step++) {
    if (state.isEnded) break;
    if (state.twoRound?.awaitingSecondRound) {
      if (target === "secondRound") break;
      state = engine.startSecondRound(
        state,
        getWithdrawals(setup, state, outcome),
        history,
        electionConfig,
        strategies,
      );
      state = choose(state);
      continue;
    }
    const question = state.currentQuestion;
    if (!question) break;
    const options = (state.answerEffects ?? []).filter((answer) =>
      question.possibleAnswers.some((p) => p.id === answer.id),
    );
    if (!options.length) break;

    const decide = (answerId: string) => {
      const answer = options.find((a) => a.id === answerId)!;
      return {
        questionId: question.id,
        answerId,
        effects: answer.effects,
        conditionalEffects: answer.conditionalEffects,
        selectedDistrict: null,
      };
    };
    const turn = (from: CampaignState, answerId: string) =>
      engine.processTurn(
        from,
        decide(answerId),
        history,
        setup.settings,
        electionConfig,
        strategies,
        electionConfig.districtBoost,
        playerKey,
      );

    const planned = policy.line?.answers[question.id];
    const answerId =
      planned && options.some((a) => a.id === planned)
        ? planned
        : pickGreedy(
            options.map((a) => a.id),
            (id) =>
              scoreState(setup, turn(state, id), target, outcome) +
              policy.noise * random(),
          );

    const played = turn(state, answerId);
    const answers = [...history, { questionId: question.id, answerId }];
    state = autoSelectCompletedFocus(
      publishNewspaperEdition(
        played,
        sideConfig,
        createConditionCheck(
          played,
          answers,
          electionConfig,
          sideConfig.politicalConfig?.relations,
          getGameMode(sideConfig, played),
        ),
      ),
      sideConfig,
      answers,
    );
    history.push({
      questionId: question.id,
      answerId,
      visitedDistrict: {} as HistoryItem["visitedDistrict"],
      turn: state.turn,
      results: state.results!,
    });
    state = choose(state);
  }

  const reached =
    target === "secondRound"
      ? Boolean(state.twoRound?.awaitingSecondRound)
      : state.isEnded;
  return reached ? { state, history } : undefined;
}

function pickGreedy(ids: string[], score: (id: string) => number) {
  let best = ids[0];
  let bestScore = -Infinity;
  for (const id of ids) {
    const value = score(id);
    if (value > bestScore) {
      best = id;
      bestScore = value;
    }
  }
  return best;
}

function pickAction(
  state: CampaignState,
  config: CampaignConfig,
  policy: Policy,
): CampaignState {
  const action = getPendingAction(state, config);
  if (!action) {
    return state;
  }
  const option =
        action.options.find(
            (o) =>
                policy.line?.actions?.includes(o.id) ||
                policy.line?.focuses.includes(o.id),
        ) ?? action.options[policy.focusIndex % action.options.length];
  return chooseAction(state, config, action.id, option.id);
}

function pickFocusBranch(
  state: CampaignState,
  config: CampaignConfig,
  policy: Policy,
  outcome: JumpOutcome,
): CampaignState {
  if (policy.line) {
    let next = state;
    for (const focus of policy.line.focuses) {
      if (canSelectFocus(next, config, focus)) {
        next = selectFocus(next, config, focus);
      }
    }
    return next;
  }
  const branch = getCurrentBranch(state, config);
  if (!branch || (outcome !== "win" && !isFocusRequired(state, config))) {
    return state;
  }
  const options = branch.focuses.filter((id) =>
    canSelectFocus(state, config, id),
  );
  return options.length
    ? selectFocus(state, config, options[policy.focusIndex % options.length])
    : state;
}

function getWithdrawals(
  setup: AutoPlaySetup,
  state: CampaignState,
  outcome: JumpOutcome,
): DistrictWithdrawal[] | undefined {
  const player = state.playerSide?.partyId;
  if (outcome !== "win" || !player) return undefined;
  const transfers = setup.engine.getSecondRoundTransfers(
    state,
    setup.config.electionConfig,
  );
  const deals = state.twoRound?.deals ?? [];
  const plan = getRecommendedPlan(state.results, player, transfers, deals);
  const rows = getBargainingRows(
    state.results,
    state.candidateListData ?? [],
    player,
    transfers,
    plan,
    deals,
  );
  return getPlanWithdrawals(rows, player);
}

interface Standing {
  player: number;
  rival: number;
  top: number;
  majority: number;
}

function getStanding(setup: AutoPlaySetup, state: CampaignState): Standing {
  const electionConfig = setup.config.electionConfig;
  const playerKey = getPlayerVoteKey(electionConfig, state.playerSide) ?? "";
  const mayoral = state.mayoralResult;
  const values = mayoral
    ? Object.entries(mayoral.percentages).map(([id, share]) => ({
        id,
        value: share * 100,
      }))
    : (state.results?.mandates ?? []).map((m) => ({
        id: m.party,
        value: m.totalSeats,
      }));
  const player = values.find((v) => v.id === playerKey)?.value ?? 0;
  const rival = Math.max(
    0,
    ...values.filter((v) => v.id !== playerKey).map((v) => v.value),
  );
  const allSeats =
    getParliamentaryConfig(electionConfig)?.allSeats ??
    values.reduce((sum, v) => sum + v.value, 0);
  return {
    player,
    rival,
    top: Math.max(player, rival),
    majority: mayoral ? 50 : getMajorityThresholds(allSeats).simple,
  };
}

function scoreState(
  setup: AutoPlaySetup,
  state: CampaignState,
  target: JumpTarget,
  outcome: JumpOutcome,
): number {
  const { player, rival, top, majority } = getStanding(setup, state);
  if (target === "coalition") {
    const gap =
      Math.max(0, rival + 1 - player) + Math.max(0, player - (majority - 1));
    return -gap * 10 + (outcome === "win" ? player : -player) * 0.1;
  }
  switch (outcome) {
    case "win":
      return player - rival;
    case "lose":
      return rival - player;
    case "deadlock":
      return state.mayoralResult
        ? -Math.abs(player - rival)
        : -Math.max(0, top - (majority - 1)) * 10 - Math.abs(player - rival);
  }
}

function finish(
  setup: AutoPlaySetup,
  played: Playthrough,
  target: JumpTarget,
  outcome: JumpOutcome,
): AutoPlayResult {
  const sideConfig = forPlayerSide(setup.config, played.state.playerSide);
  const state = settleAnnouncements(played.state);
  if (target === "secondRound") {
    const { player, rival, top, majority } = getStanding(setup, state);
    const matched =
      outcome === "win"
        ? player >= rival
        : outcome === "lose"
          ? player < rival
          : top < majority;
    return { ...played, state, matched };
  }
  if (target === "coalition") {
    if (!needsCoalitionOffer(state, sideConfig)) {
      return { ...played, state, matched: false };
    }
    const strong = findCoalition(state, sideConfig, played.history, "strong");
    return {
      ...played,
      state,
      matched: outcome === "win" ? Boolean(strong) : !strong,
    };
  }
  const resolved = resolveCoalition(state, sideConfig, played.history, outcome);
  return {
    ...played,
    state: resolved,
    matched: getStory(setup, resolved) === toStory(outcome),
  };
}

function settleAnnouncements(state: CampaignState): CampaignState {
  const pending = state.campaignEvents?.pendingAnnouncementIds ?? [];
  return pending.reduce<CampaignState>(
    (next, id) => acknowledgeAnnouncement(next, id),
    {
      ...state,
      introSeen: true,
      campaignView: { type: "MapView" },
    },
  );
}

function partnerSets(ids: string[]): string[][] {
  return ids
    .reduce<string[][]>(
      (sets, id) => [...sets, ...sets.map((set) => [...set, id])],
      [[]],
    )
    .filter((set) => set.length > 0)
    .sort((a, b) => a.length - b.length);
}

function findCoalition(
  state: CampaignState,
  config: CampaignConfig,
  history: HistoryItem[],
  kind: "strong" | "failed",
): CampaignState | undefined {
  const partners =
    buildCoalitionView(state, config, history)?.partners.map(
      (p) => p.partyId,
    ) ?? [];
  const offers = partnerSets(partners).map((set) =>
    submitCoalitionOffer(state, config, history, set),
  );
  const outcomeOf = (offer: CampaignState) =>
    buildCoalitionResult(offer, config)?.outcome;
  if (kind === "failed") {
    return offers.find((offer) => outcomeOf(offer) === "failed");
  }
  return (
    offers.find((offer) => outcomeOf(offer) === "coalition") ??
    offers.find((offer) => outcomeOf(offer) === "weak-coalition")
  );
}

function resolveCoalition(
  state: CampaignState,
  config: CampaignConfig,
  history: HistoryItem[],
  outcome: JumpOutcome,
): CampaignState {
  if (!needsCoalitionOffer(state, config)) return state;
  const wanted = outcome === "win" ? "strong" : "failed";
  return (
    findCoalition(state, config, history, wanted) ??
    findCoalition(
      state,
      config,
      history,
      wanted === "strong" ? "failed" : "strong",
    ) ??
    state
  );
}

function getStory(setup: AutoPlaySetup, state: CampaignState): EndResultStory {
  const config = forPlayerSide(setup.config, state.playerSide);
  if (state.mayoralResult) {
    const headline = getMayoralHeadline(
      state.mayoralResult.outcome,
      state.playerSide?.candidateId,
    );
    return headline === "victory"
      ? "playerSideVictory"
      : headline === "defeat"
        ? "playerSideDefeat"
        : "deadlock";
  }
  const mandates = state.results?.mandates ?? [];
  const winner = mandates.reduce<(typeof mandates)[number] | undefined>(
    (max, m) => (!max || m.totalSeats > max.totalSeats ? m : max),
    undefined,
  );
  const allSeats =
    getParliamentaryConfig(config.electionConfig)?.allSeats ??
    mandates.reduce((sum, m) => sum + m.totalSeats, 0);
  return getEndResultStory(
    getGovernmentOutcome(state, config),
    winner?.party === state.playerSide?.partyId,
    getMajorityType(winner?.totalSeats ?? 0, allSeats) === null,
    config.electionConfig.allowDeadlock,
        getPrimaryRaceOutcome(state, config),
  );
}

function toStory(outcome: JumpOutcome): EndResultStory {
  return outcome === "win"
    ? "playerSideVictory"
    : outcome === "lose"
      ? "playerSideDefeat"
      : "deadlock";
}
