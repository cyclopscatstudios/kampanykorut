import {
  type Answers,
  createConditionCheck,
} from "@shared/domain/conditions/ConditionCheck";
import { createConditionContext } from "@shared/domain/conditions/ConditionContext";
import {
  countEligibleQuestions,
  findNextQuestionIndex,
  pickQuestionVariants,
} from "@shared/domain/conditions/QuestionEligibility";
import { resolveIssueStance } from "@shared/domain/political/Issues";
import { applyMeterEffects } from "@shared/domain/political/Meters";
import { collectPendingFocusFailEffects } from "@shared/domain/political/PoliticalFocus";
import { setRelations } from "@shared/domain/political/PoliticalRelations";
import { applyRaceEffects, recordRaces } from "@shared/domain/political/Races";
import {
  getParliamentaryConfig,
  isMayoralElection,
} from "@shared/domain/results/ElectionType";
import { getMajorityType } from "@shared/domain/results/Majority";
import type { MandateCalculator } from "@shared/domain/results/MandateCalculator";
import { MayoralResultCalculator } from "@shared/domain/results/MayoralResultCalculator";
import {
  calculateProportionalResults,
  isProportionalElection,
} from "@shared/domain/results/ProportionalSeatCalculator";
import type { ResultModifier } from "@shared/domain/results/ResultModifier";
import type { CandidateWithdrawalTransformer } from "@shared/domain/results/ResultTransformer/CandidateWithdrawalTransformer";
import {
  splitCandidateListData,
  splitPartyListData,
  splitPartyListVotes,
} from "@shared/domain/results/ResultTransformer/PartySplit";
import {
  applySecession,
  getSecededMegyekods,
  setCountyStatus,
  withoutSecededRows,
} from "@shared/domain/results/Secession";
import {
  collectSecondRoundWithdrawals,
  getAffinity,
  getBargainingTransfers,
  getDealChance,
  getInitialTwoRoundState,
  getPactDeals,
  getSecondRoundTransfers,
  isDealPartner,
} from "@shared/domain/results/TwoRound";
import {
  calculateTwoRoundMixedResults,
  isTwoRoundMixedElection,
} from "@shared/domain/results/TwoRoundMixedCalculator";
import { createLogger } from "@shared/logger";
import {
  ABSTAIN_KEY,
  AdvisorFeedback,
  CalculateResults,
  CampaignEvent,
  CampaignEventEffect,
  CampaignState,
  CandidateListData,
  ConditionalAnswer,
  ConditionContext,
  Decision,
  DistrictRef,
  DistrictWithdrawal,
  EffectType,
  ElectionConfig,
  FinalResults,
  GameMode,
  GameSettings,
  HistoryItem,
  IssueStanceParams,
  MeterEffect,
  PartyListData,
  PartyListVotes,
  PoliticalConfig,
  RawAnsweEffectProps,
  RawEffect,
  RawParty,
  RawQuestion,
  Relation,
  RelationEffect,
  SecondRoundDeal,
  ShiftRaceEffect,
  SplitPartyEffect,
  Strategy,
  StrategyReward,
  TwoRoundState,
  WithdrawCandidateEffect,
  WithdrawDistrictCandidatesEffect,
} from "@shared/types";
import type { CampaignEventEngine } from "./CampaignEventEngine";
import {
  getCandidateStatus,
  getDormantPartyStates,
  getInactiveCandidateIds,
  resetActiveCandidate,
} from "./CampaignStateAccess";
import type { EffectApplier } from "./EffectApplier";
import {
  answerForGameMode,
  effectsForGameMode,
  filterByGameMode,
  getStateGameMode,
  resolveGameMode,
} from "./GameMode";
import {
  excludeInactiveCandidates,
  excludeInactiveFromConditionalEffects,
} from "./InactiveCandidateFilter";
import { AGGREGATE_POLLSTER_ID, PollsterEngine } from "./PollsterEngine";

const log = createLogger("CampaignEngine");

export class CampaignEngine {
  random: () => number;

  constructor(
    private readonly initialCandidateData: CandidateListData[],
    private readonly questions: RawQuestion[],
    private readonly answers: RawAnsweEffectProps[],
    private resultModifier: ResultModifier,
    private effectApplier: EffectApplier,
    private mandateCalculator: MandateCalculator,
    private pollsterEngine: PollsterEngine,
    private mayoralResultCalculator: MayoralResultCalculator,
    private eventEngine: CampaignEventEngine,
    private withdrawalTransformer: CandidateWithdrawalTransformer,
    private readonly initialPartyData?: PartyListData[],
    private readonly advisorFeedback?: AdvisorFeedback[],
    private readonly campaignEvents?: CampaignEvent[],
    private readonly relations?: Pick<
      Relation,
      "id" | "tone" | "label" | "labels"
    >[],
    private readonly politicalConfig?: PoliticalConfig,
    random: () => number = () => 0,
  ) {
    this.random = random;
    log.debug("CampaignEngine initialized");
  }

  createInitialState(
    campaignId: string,
    savedState: CampaignState | null,
    electionConfig?: ElectionConfig,
    playerSideId?: string,
    campaignConfigVersion?: string,
    random: () => number = Math.random,
  ): CampaignState {
    if (
      savedState &&
      savedState.candidateListData &&
      savedState.activeCampaignId === campaignId
    ) {
      log.info("initial state created from saved data");
      this.warnOnConfigVersionChange(savedState, campaignConfigVersion);
      const restored = this.restorePollingOpinions(savedState, electionConfig);
      return restored.gameMode
        ? restored
        : { ...restored, gameMode: this.getGameMode(restored) };
    }

    const { candidateListData: candidateData, partyListData: partyData } =
      this.mergeUnknownPartiesToOther(
        this.initialCandidateData,
        this.initialPartyData,
        electionConfig?.parties,
      );
    let candidateListData = candidateData;
    let partyListData = partyData;
    let partyListVotes = electionConfig?.partyListVotes;
    const id = playerSideId ?? "";

    const baseResults = electionConfig?.baseResults?.[id];

    if (baseResults && !savedState?.isBaseResultsAlreadyApplied) {
      const baseApplied = this.applyBaseResults(
        campaignId,
        candidateListData,
        partyListData,
        baseResults,
        0,
        electionConfig.partyListVotes,
      );

      log.info("Create initial state with base result", baseApplied);

      candidateListData = baseApplied.candidateListData;
      partyListData = baseApplied.partyListData;
      partyListVotes = baseApplied.partyListVotes;
    }

    const dormantParties = getDormantPartyStates(electionConfig?.parties);
    const requestedMode =
      !savedState?.activeCampaignId ||
      savedState.activeCampaignId === campaignId
        ? savedState?.gameMode
        : undefined;
    const gameMode = resolveGameMode(requestedMode, this.politicalConfig);
    const questionVariants = pickQuestionVariants(
      filterByGameMode(this.questions, gameMode),
      random,
    );
    const twoRound = getInitialTwoRoundState(electionConfig);
    const startState = {
      activeCampaignId: campaignId,
      turn: 0,
      candidateListData,
      partyListData,
      partyListVotes,
      playerSide: resetActiveCandidate(savedState?.playerSide),
      gameMode,
      ...(dormantParties && { candidates: dormantParties }),
      ...this.calculateResults(
        candidateListData,
        partyListData,
        electionConfig,
        partyListVotes,
        dormantParties && Object.keys(dormantParties),
      ),
      isEnded: false,
      isBaseResultsAlreadyApplied: true,
      ...(campaignConfigVersion && { campaignConfigVersion }),
      ...(questionVariants && { questionVariants }),
      ...(twoRound && { twoRound }),
    };
    const position = this.getQuestionPosition(
      startState,
      [],
      electionConfig,
      0,
    );
    const initialState = this.isFirstRoundOver(startState, position)
      ? this.closeFirstRound(
          startState,
          position,
          electionConfig as ElectionConfig,
          [],
        )
      : {
          ...startState,
          currentQuestion: position.currentQuestion,
          answerEffects: position.answerEffects,
          questionCursor: position.questionCursor,
          decisionCount: position.decisionCount,
        };

    const polls = this.pollsterEngine.getPolls(initialState);

    return {
      ...initialState,
      pollingOpnions: this.getPollProjection(
        initialState,
        electionConfig,
        polls,
        AGGREGATE_POLLSTER_ID,
      ),
    };
  }

  processTurn(
    state: CampaignState,
    decision: Decision,
    history: HistoryItem[],
    gameSettings: GameSettings,
    electionConfig: ElectionConfig,
    campaignStrategies?: Strategy[],
    districtBoost?: boolean,
    playerVoteKey?: string,
  ): CampaignState {
    if (state.isEnded || state.turn >= this.questions.length) {
      log.info("Game has ended.");
      return state;
    }

    const inactiveCandidateIds = getInactiveCandidateIds(state);
    const mode = this.getGameMode(state);
    const decided = answerForGameMode(
      {
        id: decision.answerId,
        effects: decision.effects,
        conditionalEffects: decision.conditionalEffects,
      },
      mode,
    );
    const effects = this.effectApplier.resolveConditionalEffects(
      excludeInactiveCandidates(decided.effects, inactiveCandidateIds),
      excludeInactiveFromConditionalEffects(
        decided.conditionalEffects,
        inactiveCandidateIds,
      ),
      history,
    );
    const stanced = this.applyIssueStances(
      state,
      effects.flatMap((e) =>
        e.type === EffectType.IssueStance ? [e.params] : [],
      ),
      electionConfig,
    );
    const appliedEffects = this.effectApplier.getAppliedEffects(
      effects.filter((e) => e.type !== EffectType.IssueStance),
      stanced.candidateListData ?? [],
      state.turn,
      undefined,
      decision.selectedDistrict,
      districtBoost,
      playerVoteKey,
      history,
    );
    const votingData =
      this.resultModifier.apply(stanced, appliedEffects) ?? stanced;

    const nextTurn = state.turn + 1;
    const candidateListData = withoutWithdrawnVotes(
      this.resultModifier.filterUnwantedValues(votingData.candidateListData),
      state.districtWithdrawals,
    );
    const { partyListData, partyListVotes } = votingData;

    const calculated = this.calculateResults(
      candidateListData,
      partyListData,
      electionConfig,
      partyListVotes,
      getInactiveCandidateIds(state),
      state.twoRound,
      getSecededMegyekods(state),
    );

    const answered = {
      ...stanced,
      turn: nextTurn,
      candidateListData,
      partyListData,
      partyListVotes,
      advisorFeedback: this.getAdivsorFeedback(
        decision.answerId,
        state.currentQuestion,
        history,
        gameSettings,
      ),
      ...calculated,
    };
    const answers = [
      ...history,
      { questionId: decision.questionId, answerId: decision.answerId },
    ];

    const afterEventsRun = this.eventEngine.run(
      filterByGameMode(this.campaignEvents ?? [], mode),
      answered,
      answers,
      electionConfig,
      (current, effects) =>
        this.applyEventEffects(current, effects, electionConfig),
      this.relations,
      mode,
    );
        const afterFocusFails = this.applyFocusPenalties(
      afterEventsRun,
      answers,
      electionConfig,
            { includeIncomplete: false },
        );
        const afterEvents = this.recordRaces(
            afterFocusFails,
            answers,
            electionConfig,
    );

    const position = this.getQuestionPosition(
      afterEvents,
      answers,
      electionConfig,
      this.getQuestionCursor(state) + 1,
    );
    if (afterEvents.earlyEnd) {
      return {
        ...afterEvents,
        currentQuestion: undefined,
        answerEffects: undefined,
        questionCursor: position.questionCursor,
        decisionCount: position.decisionCount,
        isEnded: true,
      };
    }
    const settled = this.isFirstRoundOver(afterEvents, position)
      ? this.closeFirstRound(afterEvents, position, electionConfig, answers)
      : this.settle(
          afterEvents,
          position,
          state,
          history,
          answers,
          electionConfig,
          campaignStrategies,
        );
    const session = settled.isEnded
      ? this.recordRaces(settled, answers, electionConfig)
      : settled;

    const { polls, pollsterId } = this.getPollsForPollster(
      session,
      electionConfig,
      state.pollingOpnions?.selectedPollsterId,
    );

    return {
      ...session,
      pollingOpnions: this.getPollProjection(
        session,
        electionConfig,
        polls,
        pollsterId,
      ),
    };
  }

  private planSecondRound(
    state: CampaignState,
    playerWithdrawals: DistrictWithdrawal[] | undefined,
    electionConfig: ElectionConfig,
  ): TwoRoundState {
    const withdrawals = collectSecondRoundWithdrawals(
      state.results,
      state.playerSide?.partyId,
      playerWithdrawals,
      this.getSecondRoundTransfers(state, electionConfig),
      state.twoRound?.deals,
    );
    return {
      round: 2,
      firstRound: state.twoRound?.firstRound,
      withdrawals,
      ...(state.twoRound?.deals && { deals: state.twoRound.deals }),
    };
  }

  previewSecondRound(
    state: CampaignState,
    playerWithdrawals: DistrictWithdrawal[],
    electionConfig: ElectionConfig,
  ): CalculateResults["twoRound"] {
    if (!state.twoRound?.awaitingSecondRound) {
      return state.results?.twoRound;
    }
    return this.calculateResults(
      state.candidateListData,
      state.partyListData,
      electionConfig,
      state.partyListVotes,
      getInactiveCandidateIds(state),
      this.planSecondRound(state, playerWithdrawals, electionConfig),
      getSecededMegyekods(state),
    ).results?.twoRound;
  }

  getSecondRoundTransfers(
    state: CampaignState,
    electionConfig: ElectionConfig,
  ) {
    return getBargainingTransfers(
      getSecondRoundTransfers(electionConfig),
      state,
      this.getGameMode(state) === "strategic"
        ? this.politicalConfig?.relations
        : undefined,
    );
  }

  private getPactDeals(
    state: CampaignState,
    answers: Answers,
    electionConfig: ElectionConfig,
  ): SecondRoundDeal[] {
    const player = state.playerSide?.partyId;
    if (!player || this.getGameMode(state) !== "strategic") return [];
    const holds = createConditionCheck(
      state,
      answers,
      electionConfig,
      this.relations,
      "strategic",
    );
    const pacts = (this.politicalConfig?.relations ?? []).flatMap(
      ({ partyId, pact }) =>
        partyId && pact && (!pact.when || holds(pact.when))
          ? [{ partyId, against: pact.against }]
          : [],
    );
    return getPactDeals(state.results, player, pacts);
  }

  proposeDeal(
    state: CampaignState,
    partner: string,
    offer: Pick<SecondRoundDeal, "theirs" | "ours">,
    electionConfig: ElectionConfig,
    random: () => number = Math.random,
  ): CampaignState {
    const twoRound = state.twoRound;
    const player = state.playerSide?.partyId;
    const transfers = this.getSecondRoundTransfers(state, electionConfig);
    if (
      !twoRound?.awaitingSecondRound ||
      !player ||
      !isDealPartner(player, partner, transfers) ||
      twoRound.deals?.some((deal) => deal.party === partner)
    ) {
      return state;
    }
    const shared = new Set(
      (state.results?.twoRound?.districts ?? [])
        .filter(
          (d) =>
            d.secondRound &&
            d.finalists.includes(player) &&
            d.finalists.includes(partner),
        )
        .map((d) => `${d.megyekod}-${d.oevk}`),
    );
    const valid = (w: DistrictWithdrawal, party: string) =>
      w.party === party && shared.has(`${w.megyekod}-${w.oevk}`);
    const theirs = offer.theirs.filter((w) => valid(w, partner));
    const ours = offer.ours.filter((w) => valid(w, player));
    if (!theirs.length) return state;
    const chance = getDealChance(getAffinity(player, partner, transfers), {
      theirs: theirs.length,
      ours: ours.length,
    });
    const deal: SecondRoundDeal = {
      party: partner,
      mode: ours.length ? "mutual" : "oneSided",
      accepted: random() * 100 < chance,
      theirs,
      ours,
    };
    return {
      ...state,
      twoRound: { ...twoRound, deals: [...(twoRound.deals ?? []), deal] },
    };
  }

  startSecondRound(
    state: CampaignState,
    playerWithdrawals: DistrictWithdrawal[] | undefined,
    history: HistoryItem[],
    electionConfig: ElectionConfig,
    campaignStrategies?: Strategy[],
  ): CampaignState {
    const twoRound = state.twoRound;
    if (!twoRound?.awaitingSecondRound) {
      return state;
    }
    const nextTwoRound = this.planSecondRound(
      state,
      playerWithdrawals,
      electionConfig,
    );
    const started = {
      ...state,
      twoRound: nextTwoRound,
      ...this.calculateResults(
        state.candidateListData,
        state.partyListData,
        electionConfig,
        state.partyListVotes,
        getInactiveCandidateIds(state),
        nextTwoRound,
        getSecededMegyekods(state),
      ),
    };
    const position = this.getQuestionPosition(
      started,
      history,
      electionConfig,
      this.getQuestionCursor(state),
    );
    const session = this.settle(
      started,
      position,
      started,
      history,
      history,
      electionConfig,
      campaignStrategies,
    );
    const { polls, pollsterId } = this.getPollsForPollster(
      session,
      electionConfig,
      state.pollingOpnions?.selectedPollsterId,
    );
    return {
      ...session,
      pollingOpnions: this.getPollProjection(
        session,
        electionConfig,
        polls,
        pollsterId,
      ),
    };
  }

  private isFirstRoundOver(
    state: CampaignState,
    position: Pick<CampaignState, "currentQuestion" | "isEnded">,
  ) {
    return (
      state.twoRound?.round === 1 &&
      (position.isEnded || position.currentQuestion?.round === 2)
    );
  }

  private closeFirstRound(
    state: CampaignState,
    position: ReturnType<CampaignEngine["getQuestionPosition"]>,
    electionConfig: ElectionConfig,
    answers: Answers,
  ): CampaignState {
    const firstRound = {
      round: 1 as const,
      awaitingSecondRound: true,
      firstRound: {
        candidateListData: state.candidateListData,
        partyListData: state.partyListData,
        partyListVotes: state.partyListVotes,
      },
      withdrawals: [],
    };
    const calculated = this.calculateResults(
      state.candidateListData,
      state.partyListData,
      electionConfig,
      state.partyListVotes,
      getInactiveCandidateIds(state),
      firstRound,
      getSecededMegyekods(state),
    );
    const deals = this.getPactDeals(
      { ...state, ...calculated },
      answers,
      electionConfig,
    );
    const twoRound = deals.length ? { ...firstRound, deals } : firstRound;
    return {
      ...state,
      twoRound,
      ...calculated,
      currentQuestion: undefined,
      answerEffects: undefined,
      questionCursor: position.questionCursor,
      decisionCount: position.decisionCount,
      isEnded: false,
    };
  }

  private settle(
    current: CampaignState,
    position: ReturnType<CampaignEngine["getQuestionPosition"]>,
    previous: CampaignState,
    history: HistoryItem[],
    answers: Pick<HistoryItem, "questionId" | "answerId">[],
    electionConfig: ElectionConfig,
    campaignStrategies?: Strategy[],
  ): CampaignState {
    const settled = position.isEnded
      ? this.applyFocusPenalties(current, answers, electionConfig)
      : current;
    return {
      ...(position.isEnded && campaignStrategies
        ? this.applyFinalStrategies(
            settled,
            previous,
            history,
            campaignStrategies,
            electionConfig,
          )
        : settled),
      ...position,
    };
  }

  private applyFocusPenalties(
    state: CampaignState,
    answers: Pick<HistoryItem, "questionId" | "answerId">[],
    electionConfig: ElectionConfig,
        { includeIncomplete = true }: { includeIncomplete?: boolean } = {},
  ): CampaignState {
    if (!this.politicalConfig || this.getGameMode(state) !== "strategic") {
      return state;
    }
        const { focusIds, effects } = collectPendingFocusFailEffects(
      state,
      { politicalConfig: this.politicalConfig, electionConfig },
      answers,
            { includeIncomplete },
    );
        if (!effects.length) {
            return state;
        }
        log.info("Applying focus fail effects", {
            focusIds,
            turn: state.turn,
            timing: includeIncomplete ? "end" : "immediate",
            effects,
        });
        const applied = this.applyEventEffects(state, effects, electionConfig);
        const previousIds =
            state.politicalDashboard?.appliedFailEffectFocusIds ?? [];
        return {
            ...applied,
            politicalDashboard: {
                ...applied.politicalDashboard,
                seenEventIds: applied.politicalDashboard?.seenEventIds ?? [],
                appliedFailEffectFocusIds: [...previousIds, ...focusIds],
            },
        };
  }

  private applyFinalStrategies(
    current: CampaignState,
    previous: CampaignState,
    history: HistoryItem[],
    campaignStrategies: Strategy[],
    electionConfig: ElectionConfig,
  ): CampaignState {
    log.info("apply campaign strategy");
    const strategyResult = this.applyStrategy(
      campaignStrategies,
      history,
      previous,
      current.candidateListData ?? [],
      current.partyListData ?? [],
      current.partyListVotes,
    );
    return {
      ...current,
      ...strategyResult,
      ...this.calculateResults(
        strategyResult.candidateListData,
        strategyResult.partyListData,
        electionConfig,
        strategyResult.partyListVotes,
        getInactiveCandidateIds(current),
        current.twoRound,
        getSecededMegyekods(current),
      ),
    };
  }

  applyActionChoice(
    current: CampaignState,
    answers: Pick<HistoryItem, "questionId" | "answerId">[],
    electionConfig: ElectionConfig,
  ): CampaignState {
    const mode = this.getGameMode(current);
        const afterEventsRun = this.eventEngine.run(
      filterByGameMode(this.campaignEvents ?? [], mode),
      current,
      answers,
      electionConfig,
      (state, effects) =>
        this.applyEventEffects(state, effects, electionConfig),
      this.relations,
      mode,
    );
        const afterEvents = this.applyFocusPenalties(
            afterEventsRun,
            answers,
            electionConfig,
            { includeIncomplete: false },
        );
    const refreshed = this.refreshCurrentQuestion(
      afterEvents,
      answers,
      electionConfig,
    );
    if (afterEvents.results === current.results) {
      return refreshed;
    }
    const { polls, pollsterId } = this.getPollsForPollster(
      refreshed,
      electionConfig,
      current.pollingOpnions?.selectedPollsterId,
    );
    return {
      ...refreshed,
      pollingOpnions: this.getPollProjection(
        refreshed,
        electionConfig,
        polls,
        pollsterId,
      ),
    };
  }

  refreshCurrentQuestion(
    current: CampaignState,
    answers: Pick<HistoryItem, "questionId" | "answerId">[],
    electionConfig?: ElectionConfig,
  ): CampaignState {
    const state = electionConfig
      ? this.recordRaces(current, answers, electionConfig)
      : current;
    if (
      state.isEnded ||
      !state.currentQuestion ||
      state.twoRound?.awaitingSecondRound
    ) {
      return state;
    }
    const last = answers.at(-1);
    const from = last
      ? this.questions.findIndex((q) => q.id === last.questionId) + 1
      : 0;
    const position = this.getQuestionPosition(
      state,
      answers,
      electionConfig,
      from,
    );
    if (
      !position.currentQuestion ||
      position.currentQuestion.id === state.currentQuestion.id
    ) {
      return state;
    }
    return { ...state, ...position };
  }

  private getQuestionCursor(state: CampaignState) {
    if (state.questionCursor !== undefined) {
      return state.questionCursor;
    }
    const index = this.questions.findIndex(
      (q) => q.id === state.currentQuestion?.id,
    );
    return index >= 0 ? index : state.turn;
  }

  private getQuestionPosition(
    state: CampaignState,
    answers: Pick<HistoryItem, "questionId" | "answerId">[],
    electionConfig: ElectionConfig | undefined,
    fromIndex: number,
  ): Pick<
    CampaignState,
    | "currentQuestion"
    | "answerEffects"
    | "questionCursor"
    | "decisionCount"
    | "isEnded"
  > {
    const mode = this.getGameMode(state);
    let context: ConditionContext | undefined;
    const getContext = () => {
      if (!electionConfig) {
        throw new Error("conditional questions need an election config");
      }
      context ??= createConditionContext(
        state,
        answers,
        electionConfig,
        this.relations,
        mode,
      );
      return context;
    };

    const index = findNextQuestionIndex(
      this.questions,
      fromIndex,
      getContext,
      state.questionVariants,
      mode,
    );
    const currentQuestion =
      index === undefined ? undefined : this.questions[index];

    const counted =
      state.turn +
      (index === undefined
        ? 0
        : countEligibleQuestions(
            this.questions,
            index,
            getContext,
            state.questionVariants,
            mode,
          ));
    const configured = this.politicalConfig?.totalTurns;

    return {
      currentQuestion,
      answerEffects: this.getAnswerEffects(this.answers, mode, currentQuestion),
      questionCursor: index ?? this.questions.length,
      decisionCount:
        index === undefined || configured === undefined
          ? counted
          : Math.max(configured, counted),
      isEnded: index === undefined,
    };
  }

  private getPollsForPollster(
    state: CampaignState,
    electionConfig?: ElectionConfig,
    pollsterId?: string,
  ) {
    if (pollsterId && pollsterId !== AGGREGATE_POLLSTER_ID && electionConfig) {
      const polls = this.pollsterEngine.getPollsByPollsterId(
        pollsterId,
        state,
      )?.differences;
      if (polls && Object.keys(polls).length > 0) {
        return { polls: this.withoutInactivePolls(state, polls), pollsterId };
      }
    }
    return {
      polls: this.withoutInactivePolls(
        state,
        this.pollsterEngine.getPolls(state),
      ),
      pollsterId: pollsterId === undefined ? undefined : AGGREGATE_POLLSTER_ID,
    };
  }

  private withoutInactivePolls(
    state: CampaignState,
    polls: Record<string, number> | undefined,
  ) {
    const inactive = getInactiveCandidateIds(state);
    if (!polls || !inactive.length) {
      return polls;
    }
    return Object.fromEntries(
      Object.entries(polls).filter(([id]) => !inactive.includes(id)),
    );
  }

  restorePollingOpinions(
    state: CampaignState,
    electionConfig?: ElectionConfig,
  ): CampaignState {
    const saved = state.pollingOpnions;
    if (saved?.candidateListData) {
      return state;
    }
    const { polls, pollsterId } = saved?.polls
      ? { polls: saved.polls, pollsterId: saved.selectedPollsterId }
      : this.getPollsForPollster(
          state,
          electionConfig,
          saved?.selectedPollsterId ?? AGGREGATE_POLLSTER_ID,
        );
    return {
      ...state,
      pollingOpnions: this.getPollProjection(
        state,
        electionConfig,
        polls,
        pollsterId ?? AGGREGATE_POLLSTER_ID,
      ),
    };
  }

  getAggregatePollProjection(
    state: CampaignState,
    electionConfig?: ElectionConfig,
  ) {
    const { polls } = this.getPollsForPollster(
      state,
      electionConfig,
      AGGREGATE_POLLSTER_ID,
    );
    return this.getPollProjection(
      state,
      electionConfig,
      polls,
      AGGREGATE_POLLSTER_ID,
    );
  }

  getPollProjection(
    state: CampaignState,
    electionConfig?: ElectionConfig,
    polls?: Record<string, number>,
    id?: string,
  ) {
    if (!polls || !state.candidateListData) {
      return undefined;
    }
    const effect: RawEffect = {
      type: EffectType.UniformSwing,
      params: polls,
    };
    const appliedEffects = this.effectApplier.getAppliedEffects(
      [effect],
      state.candidateListData,
      1,
    );

    const modified = this.resultModifier.apply(state, appliedEffects, true);
    if (!modified?.candidateListData || !modified?.partyListData) {
      log.warn("failed to apply poll effects for polling opinions", {
        state,
        polls,
      });
      return undefined;
    }

    const { results: calculated } = this.calculateResults(
      modified.candidateListData,
      modified.partyListData,
      electionConfig,
      modified.partyListVotes,
      undefined,
      undefined,
      getSecededMegyekods(state),
    );

    return {
      candidateListData: modified.candidateListData,
      partyListData: modified.partyListData,
      partyListVotes: modified.partyListVotes,
      percentages: calculated?.percentages,
      selectedPollsterId: id,
      polls,
    };
  }

  applyStrategy(
    strategy: Strategy[],
    history: Array<{ questionId: string; answerId: string }> = [],
    state: CampaignState,
    data1: CandidateListData[],
    data2: PartyListData[],
    data3?: PartyListVotes,
  ) {
    let candidateListData = data1 ?? [];
    let partyListData = data2 ?? [];
    let partyListVotes = data3;

    for (const str of strategy) {
      const matchCount = str.conditions.filter((condition) =>
        history.some(
          (h) =>
            h.questionId === condition.questionId &&
            h.answerId === condition.answerId,
        ),
      ).length;

      const reward = str.rewards
        .filter((r) => matchCount >= r.minMatches)
        .reduce<
          StrategyReward | undefined
        >((best, current) => (!best || current.minMatches > best.minMatches ? current : best), undefined);

      log.debug(
        `campaign strategy for ${str.label} completed ${matchCount} matches${reward ? `, applying reward for ${reward.minMatches} matches` : ", no reward"}`,
      );

      if (!reward) {
        continue;
      }

      log.info(
        `campaign strategy fulfilled for ${str.label} (${reward.minMatches} matches)`,
      );

      const appliedEffects = this.effectApplier.getAppliedEffects(
        excludeInactiveCandidates(
          effectsForGameMode(reward.effects, this.getGameMode(state)),
          getInactiveCandidateIds(state),
        ),
        candidateListData,
        state.turn,
      );

      const modified = this.resultModifier.apply(
        { ...state, candidateListData, partyListData, partyListVotes },
        appliedEffects,
      );
      if (!modified) {
        continue;
      }
      candidateListData = modified.candidateListData ?? candidateListData;
      partyListData = modified.partyListData ?? partyListData;
      partyListVotes = modified.partyListVotes;
    }

    return {
      candidateListData,
      partyListData,
      partyListVotes,
    };
  }

  getFinalResults(
    state: CampaignState,
    allSeats?: number,
  ): FinalResults | null {
    if (state.mayoralResult) {
      const results = this.assertFinalResults(state.results);
      if (!results) {
        log.error("final results not found");
        return null;
      }
      return { ...results, mayoralResult: state.mayoralResult };
    }

    const winnerParty = state.results?.mandates.reduce((max, party) => {
      return party.totalSeats > max.totalSeats ? party : max;
    }, state.results.mandates[0]);
    const seatTotal =
      allSeats ??
      state.results?.mandates.reduce((sum, m) => sum + m.totalSeats, 0) ??
      0;
    const majorityType = winnerParty
      ? getMajorityType(winnerParty.totalSeats, seatTotal)
      : null;
    const hasMajority = majorityType !== null;

    const results = this.assertFinalResults(state.results);

    if (!results) {
      log.error("final results not found");
      return null;
    }

    return {
      ...results,
      winnerParty: {
        ...winnerParty,
        hasMajority,
        majorityType,
      },
    };
  }

  private recordRaces(
    state: CampaignState,
    answers: Pick<HistoryItem, "questionId" | "answerId">[],
    electionConfig: ElectionConfig,
  ): CampaignState {
    return recordRaces(
      state,
      { politicalConfig: this.politicalConfig, electionConfig },
      answers,
    );
  }

  private applyEventEffects(
    state: CampaignState,
    allEffects: CampaignEventEffect[],
    electionConfig: ElectionConfig,
  ): CampaignState {
    const effects = effectsForGameMode(allEffects, this.getGameMode(state));
    let current = state;
    let batch: RawEffect[] = [];
    const relations: RelationEffect[] = [];
    const meters: MeterEffect[] = [];
    const races: ShiftRaceEffect[] = [];
    const flush = () => {
      current = this.applyRawEffects(current, batch);
      batch = [];
    };

    for (const effect of effects) {
      if (effect.type === "withdraw-candidate") {
        if (effect.candidateId === current.playerSide?.candidateId) {
          log.warn("Skipped withdrawal of the player's own candidate", {
            candidateId: effect.candidateId,
          });
          continue;
        }
        flush();
        current = this.withdrawCandidate(current, effect);
      } else if (effect.type === "withdraw-district-candidates") {
        flush();
        current = this.withdrawDistrictCandidates(current, effect);
      } else if (effect.type === "split-party") {
        flush();
        current = this.splitParty(current, effect);
      } else if (effect.type === "replace-player-candidate") {
        if (current.playerSide) {
          current = {
            ...current,
            playerSide: {
              ...current.playerSide,
              activeCandidateId: effect.candidateId,
            },
          };
        }
      } else if (effect.type === "set-slogan") {
        if (current.playerSide) {
          current = {
            ...current,
            playerSide: { ...current.playerSide, slogan: effect.slogan },
          };
        }
      } else if (
        effect.type === "set-relation" ||
        effect.type === "shift-relation"
      ) {
        relations.push(effect);
      } else if (effect.type === "end-campaign") {
        current = current.earlyEnd
          ? current
          : {
              ...current,
              earlyEnd: { endingId: effect.endingId, turn: current.turn },
            };
      } else if (effect.type === "set-county-status") {
        flush();
        current = setCountyStatus(current, effect);
      } else if (
        effect.type === "set-meter" ||
        effect.type === "shift-meter" ||
        effect.type === "resolve-meter"
      ) {
        meters.push(effect);
      } else if (effect.type === "shift-race") {
        races.push(effect);
      } else if (effect.type === EffectType.IssueStance) {
        flush();
        current = this.applyIssueStances(
          current,
          [effect.params],
          electionConfig,
        );
      } else {
        batch.push(effect);
      }
    }
    flush();

    const political = (target: CampaignState) =>
      applyRaceEffects(
        applyMeterEffects(
          setRelations(target, relations, this.relations),
          meters,
          this.politicalConfig?.meters,
          this.random,
        ),
        races,
      );
    if (current === state) {
      return political(state);
    }
    return {
      ...political(current),
      ...this.calculateResults(
        current.candidateListData,
        current.partyListData,
        electionConfig,
        current.partyListVotes,
        getInactiveCandidateIds(current),
        current.twoRound,
        getSecededMegyekods(current),
      ),
    };
  }

  private applyRawEffects(
    state: CampaignState,
    effects: RawEffect[],
  ): CampaignState {
    const active = excludeInactiveCandidates(
      effects,
      getInactiveCandidateIds(state),
    );
    if (!active.length) {
      return state;
    }
    const appliedEffects = this.effectApplier.getAppliedEffects(
      active,
      state.candidateListData ?? [],
      state.turn,
    );
    const modified = this.resultModifier.apply(state, appliedEffects);
    if (!modified) {
      return state;
    }
    return {
      ...state,
      candidateListData:
        withoutWithdrawnVotes(
          this.resultModifier.filterUnwantedValues(modified.candidateListData),
          state.districtWithdrawals,
        ) ?? state.candidateListData,
      partyListData: modified.partyListData ?? state.partyListData,
      partyListVotes: modified.partyListVotes ?? state.partyListVotes,
    };
  }

  private applyIssueStances(
    state: CampaignState,
    stances: IssueStanceParams[],
    electionConfig: ElectionConfig,
  ): CampaignState {
    let current = state;
    for (const params of stances) {
      const { issuePositions, targets } = resolveIssueStance(
        current,
        electionConfig,
        params,
        getInactiveCandidateIds(current),
      );
      const modified = targets.length
        ? this.resultModifier.apply(current, [
            { type: EffectType.DistrictVoteTransfer, target: targets },
          ])
        : null;
      current = {
        ...current,
        issuePositions,
        candidateListData:
          modified?.candidateListData ?? current.candidateListData,
        partyListData: modified?.partyListData ?? current.partyListData,
        partyListVotes: modified?.partyListVotes ?? current.partyListVotes,
      };
    }
    return current;
  }

  private withdrawCandidate(
    state: CampaignState,
    effect: WithdrawCandidateEffect,
  ): CampaignState {
    const { candidateId, redistribution } = effect;
    if (getCandidateStatus(state, candidateId) !== "active") {
      throw new Error(`cannot withdraw inactive candidate "${candidateId}"`);
    }
    const invalidTarget = Object.keys(redistribution).find(
      (target) =>
        target !== ABSTAIN_KEY &&
        (target === candidateId ||
          getCandidateStatus(state, target) !== "active"),
    );
    if (invalidTarget) {
      throw new Error(
        `cannot move votes of "${candidateId}" to "${invalidTarget}"`,
      );
    }

    log.info("Candidate withdraws", {
      candidateId,
      endorsedCandidateId: effect.endorsedCandidateId,
      turn: state.turn,
    });

    return {
      ...state,
      candidateListData: this.withdrawalTransformer.redistribute(
        state.candidateListData ?? [],
        candidateId,
        redistribution,
      ),
      candidates: {
        ...state.candidates,
        [candidateId]: {
          status: "inactive",
          inactiveReason: effect.reason ?? "withdrawal",
          ...(effect.endorsedCandidateId && {
            endorsedCandidateId: effect.endorsedCandidateId,
          }),
          changedAtTurn: state.turn,
        },
      },
    };
  }

  private withdrawDistrictCandidates(
    state: CampaignState,
    effect: WithdrawDistrictCandidatesEffect,
  ): CampaignState {
    const { partyId, closeRace, redistribution } = effect;
    if (partyId === state.playerSide?.partyId) {
      log.warn("Skipped district withdrawal of the player's own party", {
        partyId,
      });
      return state;
    }
    const [first, second] = closeRace.between;
    const withdrawn = state.districtWithdrawals?.[partyId] ?? [];
    const isClose = (district: CandidateListData) => {
      if (!district.partok[partyId] || isSameDistrictIn(withdrawn, district)) {
        return false;
      }
      const total = Object.values(district.partok).reduce(
        (sum: number, votes) => sum + (votes ?? 0),
        0,
      );
      if (!total) {
        return false;
      }
      const gap =
        (Math.abs(
          (district.partok[first] ?? 0) - (district.partok[second] ?? 0),
        ) /
          total) *
        100;
      return gap <= closeRace.maxGapPercent;
    };
    const districts = (state.candidateListData ?? []).filter(isClose);
    if (!districts.length) {
      return state;
    }

    log.info("Party withdraws district candidates", {
      partyId,
      districts: districts.length,
      turn: state.turn,
    });

    return {
      ...state,
      candidateListData: this.withdrawalTransformer.redistribute(
        state.candidateListData ?? [],
        partyId,
        redistribution,
        (district) => isSameDistrictIn(districts, district),
      ),
      districtWithdrawals: {
        ...state.districtWithdrawals,
        [partyId]: [
          ...withdrawn,
          ...districts.map(({ megyekod, oevk }) => ({ megyekod, oevk })),
        ],
      },
    };
  }

  private splitParty(
    state: CampaignState,
    effect: SplitPartyEffect,
  ): CampaignState {
    const { partyId } = effect;
    if (getCandidateStatus(state, partyId) !== "dormant") {
      throw new Error(`cannot split into non-dormant party "${partyId}"`);
    }
    const sources = Object.keys({
      ...effect.from,
      ...Object.assign({}, ...Object.values(effect.fromByMegye ?? {})),
    }).sort();
    const invalidSource = sources.find(
      (source) =>
        source === partyId || getCandidateStatus(state, source) !== "active",
    );
    if (invalidSource) {
      throw new Error(
        `cannot split votes of "${invalidSource}" into "${partyId}"`,
      );
    }

    log.info("Party splits", { partyId, sources, turn: state.turn });

    // Only a full take-over everywhere merges a party; a county override
    // that keeps part of its votes leaves it alive.
    const merged = Object.keys(effect.from).filter(
      (source) =>
        effect.from[source] === 1 &&
        Object.values(effect.fromByMegye ?? {}).every(
          (shares) => !(source in shares) || shares[source] === 1,
        ),
    );

    return {
      ...state,
      candidateListData: withMergedCandidateNames(
        splitCandidateListData(state.candidateListData ?? [], effect),
        partyId,
        merged,
      ),
      ...(state.partyListData && {
        partyListData: splitPartyListData(state.partyListData, effect),
      }),
      ...(state.partyListVotes && {
        partyListVotes: splitPartyListVotes(state.partyListVotes, effect),
      }),
      candidates: {
        ...state.candidates,
        ...Object.fromEntries(
          merged.map((source) => [
            source,
            {
              status: "inactive" as const,
              inactiveReason: "merged" as const,
              changedAtTurn: state.turn,
            },
          ]),
        ),
        [partyId]: {
          status: "active",
          splitFromIds: Object.keys(effect.from).sort(),
          changedAtTurn: state.turn,
        },
      },
    };
  }

  private warnOnConfigVersionChange(
    savedState: CampaignState,
    currentVersion?: string,
  ) {
    const savedVersion = savedState.campaignConfigVersion;
    if (savedVersion && currentVersion && savedVersion !== currentVersion) {
      log.warn("Campaign config changed since this game was started", {
        campaignId: savedState.activeCampaignId,
        savedVersion,
        currentVersion,
      });
    }
  }

  private calculateResults(
    candidateListData: CandidateListData[] | undefined,
    partyListData: PartyListData[] | undefined,
    electionConfig: ElectionConfig | undefined,
    partyListVotes?: PartyListVotes,
    inactiveCandidateIds: string[] = [],
    twoRound?: TwoRoundState,
    seceded: number[] = [],
  ): Pick<CampaignState, "results" | "mayoralResult"> {
    if (seceded.length > 0) {
      return this.calculateResults(
        withoutSecededRows(candidateListData, seceded),
        withoutSecededRows(partyListData, seceded),
        applySecession(electionConfig, seceded, candidateListData),
        partyListVotes,
        inactiveCandidateIds,
        twoRound && {
          ...twoRound,
          firstRound: twoRound.firstRound && {
            ...twoRound.firstRound,
            candidateListData: withoutSecededRows(
              twoRound.firstRound.candidateListData,
              seceded,
            ),
            partyListData: withoutSecededRows(
              twoRound.firstRound.partyListData,
              seceded,
            ),
          },
        },
      );
    }
    const parliamentary = getParliamentaryConfig(electionConfig);
    if (isProportionalElection(parliamentary)) {
      if (!candidateListData) {
        log.error("Missing candidate data for proportional calculation");
        return {};
      }
      return {
        results: calculateProportionalResults(candidateListData, parliamentary),
      };
    }
    if (isTwoRoundMixedElection(parliamentary)) {
      if (!candidateListData) {
        log.error("Missing candidate data for two-round calculation");
        return {};
      }
      const firstRound = twoRound?.firstRound;
      return {
        results: calculateTwoRoundMixedResults(
          firstRound?.candidateListData ?? candidateListData,
          firstRound ? firstRound.partyListData : partyListData,
          parliamentary,
          {
            withdrawals: twoRound?.withdrawals,
            secondRoundBasis: firstRound ? candidateListData : undefined,
          },
        ),
      };
    }
    if (!electionConfig || !isMayoralElection(electionConfig)) {
      return {
        results: this.mandateCalculator.calculate(
          candidateListData,
          partyListData,
          getParliamentaryConfig(electionConfig),
          partyListVotes,
        ),
      };
    }
    if (!candidateListData) {
      log.error("Missing candidate data for mayoral calculation");
      return {};
    }
    return {
      results: this.getVoteOnlyResults(candidateListData),
      mayoralResult: this.mayoralResultCalculator.calculate(candidateListData, {
        inactiveCandidateIds,
      }),
    };
  }

  private getVoteOnlyResults(
    candidateListData: CandidateListData[],
  ): CalculateResults {
    const totals = this.mandateCalculator.sumPartyTotals(candidateListData);
    return {
      totals: { candidateListResults: totals, partyListResults: {} },
      percentages: {
        candidateListResults:
          this.mandateCalculator.calculatePercentages(totals),
        partyListResults: {},
      },
      mandates: [],
      constituencySeats: {},
      listSeats: {},
      compensation: { losingVotes: {}, winnerCompensation: {}, total: {} },
    };
  }

  private assertFinalResults(results?: CalculateResults) {
    if (
      !results?.compensation ||
      !results.percentages ||
      !results.constituencySeats ||
      !results.listSeats ||
      !results.mandates ||
      !results.totals
    ) {
      return null;
    }
    return results;
  }

  private mergeUnknownPartiesToOther(
    candidateListData: CandidateListData[],
    partyListData?: PartyListData[],
    parties?: RawParty[],
  ) {
    const validPartyIds = new Set(parties?.map((p) => p.id));

    const processPartok = (
      partok: Record<string, number | undefined>,
    ): Record<string, number | undefined> => {
      const result: Record<string, number | undefined> = {};
      let otherValue = partok._other ?? 0;

      for (const [partyId, value] of Object.entries(partok)) {
        if (partyId === "_other") {
          continue;
        }

        if (validPartyIds.has(partyId)) {
          result[partyId] = value;
        } else {
          otherValue += value ?? 0;
        }
      }

      result._other = otherValue;

      return result;
    };

    const filteredCandidateListData = candidateListData.map((row) => ({
      ...row,
      partok: processPartok(row.partok),
      jeloltek: row.jeloltek
        ? Object.fromEntries(
            Object.entries(row.jeloltek).filter(([partyId]) =>
              validPartyIds.has(partyId),
            ),
          )
        : undefined,
    }));

    const filteredPartyListData = partyListData?.map((row) => ({
      ...row,
      partok: processPartok(row.partok),
    }));

    log.debug("merging unknown parties to other");

    return {
      candidateListData: filteredCandidateListData as CandidateListData[],
      partyListData: filteredPartyListData as PartyListData[],
    };
  }

  private getAdivsorFeedback(
    answerId: string,
    question?: RawQuestion,
    history: Array<{ questionId: string; answerId: string }> = [],
    gameSettings?: GameSettings,
  ) {
    const shouldShowAdvisorFeedback =
      gameSettings?.showAdvisorFeedback ?? false;
    if (!shouldShowAdvisorFeedback) {
      return undefined;
    }
    const advisorFeedback = this.advisorFeedback?.find(
      (f) => f.questionId === question?.id,
    );

    const conditionalFeedback = this.resolveConditionalFeedback(
      answerId,
      advisorFeedback?.conditionalAnswers,
      history,
    );

    if (conditionalFeedback) {
      return conditionalFeedback;
    }

    return advisorFeedback?.answers.find((a) => a.answerId === answerId);
  }

  private resolveConditionalFeedback(
    answerId: string,
    conditionalAnswers?: ConditionalAnswer[],
    history: Array<{ questionId: string; answerId: string }> = [],
  ) {
    if (!conditionalAnswers) {
      return;
    }

    if (!history?.length) {
      log.error("history is empty, but conditional feedback are present");
    }

    for (const cond of conditionalAnswers) {
      if (cond.answer.answerId !== answerId) {
        continue;
      }

      const matches = cond.if.every((condition) => {
        const h = history?.find((q) => q.questionId === condition.questionId);
        return h?.answerId === condition.answerId;
      });

      if (!matches) {
        log.info(`Condition not met for feedback: ${JSON.stringify(cond)}`);
        continue;
      }

      return {
        answerId: cond.answer.answerId,
        text: cond.answer.text,
      };
    }
  }

  private applyBaseResults(
    campaignId: string,
    candidateListData: CandidateListData[],
    partyListData: PartyListData[],
    baseResults: Record<string, number>,
    turn: number,
    partyListVotes?: PartyListVotes,
  ) {
    const tempState: CampaignState = {
      activeCampaignId: campaignId,
      turn: 0,
      candidateListData,
      partyListData,
      isEnded: false,
      isBaseResultsAlreadyApplied: true,
      partyListVotes,
    };

    log.info("Applying base results to initial state", { baseResults });

    const appliedEffects = this.effectApplier.getAppliedEffects(
      [{ type: EffectType.UniformSwing, params: { ...baseResults } }],
      candidateListData,
      turn,
    );

    const results = this.resultModifier.apply(tempState, appliedEffects);

    return {
      candidateListData: results?.candidateListData ?? candidateListData,
      partyListData: results?.partyListData ?? partyListData,
      partyListVotes: results?.partyListVotes ?? partyListVotes,
    };
  }

  private getGameMode(state: Pick<CampaignState, "gameMode">): GameMode {
    return getStateGameMode(state, this.politicalConfig);
  }

  private getAnswerEffects(
    answers: RawAnsweEffectProps[],
    mode: GameMode,
    currentQuestion?: RawQuestion,
  ) {
    if (!currentQuestion) {
      log.info("no currentQuestion was found, game ends in next turn");
      return;
    }
    return answers
      .find((e) => e.id === currentQuestion?.id)
      ?.answers.map((answer) => answerForGameMode(answer, mode));
  }
}

function isSameDistrictIn(list: DistrictRef[], district: DistrictRef) {
  return list.some(
    (d) => d.megyekod === district.megyekod && d.oevk === district.oevk,
  );
}

function withoutWithdrawnVotes(
  candidateListData: CandidateListData[] | undefined,
  withdrawals: CampaignState["districtWithdrawals"],
): CandidateListData[] | undefined {
  if (!candidateListData || !withdrawals) {
    return candidateListData;
  }
  const entries = Object.entries(withdrawals);
  return candidateListData.map((district) => {
    const parties = entries
      .filter(([, list]) => isSameDistrictIn(list, district))
      .map(([partyId]) => partyId)
      .filter((partyId) => district.partok[partyId]);
    if (!parties.length) {
      return district;
    }
    const partok = { ...district.partok };
    parties.forEach((partyId) => (partok[partyId] = 0));
    return { ...district, partok };
  });
}

// A party that takes every vote of another also takes over its district
// candidates.
function withMergedCandidateNames(
  rows: CandidateListData[],
  partyId: string,
  merged: string[],
): CandidateListData[] {
  if (!merged.length) return rows;
  return rows.map((row) => {
    const names = merged.flatMap((source) => row.jeloltek?.[source] ?? []);
    if (!names.length || row.jeloltek?.[partyId]) return row;
    const jeloltek = { ...row.jeloltek, [partyId]: names };
    for (const source of merged) delete jeloltek[source];
    return { ...row, jeloltek };
  });
}
