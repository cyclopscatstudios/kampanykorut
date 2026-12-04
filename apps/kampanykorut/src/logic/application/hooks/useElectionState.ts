import {
  getCampaignOutcome,
  getMayoralCampaignOutcome,
  getRunProperties,
} from "@logic/infra/posthog/events";
import { track, trackOnce } from "@logic/infra/posthog/track";
import { markIntroSeen } from "@logic/view/CampaignIntro";
import {
  markNewspaperRead,
  publishNewspaperEdition,
} from "@logic/view/Newspaper";
import {
  acknowledgeAnnouncement as acknowledge,
  autoSelectCompletedFocus,
  chooseAction,
  createConditionCheck,
  forPlayerSide,
  getGameMode,
  getParliamentaryConfig,
  getPlayerVoteKey,
    getPrimaryRaceOutcome,
  getSeatedElectionConfig,
  getVisibleParties,
  needsCoalitionOffer,
  resolveActionTones,
} from "@shared/domain";
import { createLogger } from "@shared/logger";
import {
  Answer,
  CampaignAction,
  CampaignState,
  Decision,
  District,
  ElectionConfig,
  HistoryItem,
  PendingTurn,
} from "@shared/types";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { container } from "tsyringe";
import { useNavigation } from "../../../hooks/navigationHook";
import { ConfigEngine } from "../ConfigEngine";
import { createCampaignEngine } from "../createCampaignEngine";
import { useSecondRoundPlan } from "./useSecondRoundPlan";
import { useSettings } from "./useSettings";
import { useStateEngine } from "./useStateEngine";

const log = createLogger("useElectionState");

export function useElectionState(campaignId: string) {
  const config = container.resolve(ConfigEngine).getCampaignConfig(campaignId);
  const {
    saveSession,
    commitTurn: persistTurn,
    currentState,
    currentHistory,
    sessionId,
  } = useStateEngine();
  const playerSideId = currentState?.playerSide?.partyId;
  const playerCandidateId = currentState?.playerSide?.candidateId;
  const { campaignEngine } = useMemo(
    () =>
      createCampaignEngine(config, campaignId, playerSideId, playerCandidateId),
    [config, campaignId, playerSideId, playerCandidateId],
  );
  const [gameState, setGameState] = useState<CampaignState>(() => {
    const isResumed = Boolean(currentState?.turn);
    log.info(isResumed ? "Resuming campaign" : "Starting new campaign", {
      campaignId,
      sessionId,
      turn: currentState?.turn,
      historyLength: currentHistory?.length ?? 0,
      playerSideId,
      playerCandidateId,
    });
    try {
      return campaignEngine.refreshCurrentQuestion(
        campaignEngine.createInitialState(
          campaignId,
          currentState,
          config.electionConfig,
          playerSideId,
          config.version,
        ),
        currentHistory ?? [],
        config.electionConfig,
      );
    } catch (error) {
      track("campaign_load_failed", {
        campaign_id: campaignId,
        stage: "state",
      });
      log.error("Failed to create initial campaign state", {
        error,
        campaignId,
        sessionId,
        isResumed,
        turn: currentState?.turn,
        playerSideId,
        playerCandidateId,
      });
      throw error;
    }
  });
  const runProperties = getRunProperties(
    sessionId,
    campaignId,
    gameState.playerSide,
  );
  const { settings } = useSettings();
  const { goToFinalResults } = useNavigation();

  const saveInitialState = useEffectEvent(() =>
    saveSession("campaignState", gameState),
  );
  useEffect(() => {
    saveInitialState();
  }, [campaignEngine.createInitialState]);

  const processAnswer = (
    rawAnswer?: string,
    selectedDistrict?: District | null,
  ): PendingTurn | undefined => {
    const answer = getAnswer(gameState?.answerEffects, rawAnswer);
    if (!rawAnswer || !gameState.currentQuestion || !answer?.effects) {
      return;
    }

    const decision: Decision = {
      answerId: rawAnswer,
      questionId: gameState.currentQuestion?.id,
      effects: answer.effects,
      conditionalEffects: answer.conditionalEffects,
      selectedDistrict,
    };
    let newGameState: CampaignState;
    try {
      const played = campaignEngine.processTurn(
        gameState,
        decision,
        currentHistory ?? [],
        settings,
        config.electionConfig,
        playerSideId && playerCandidateId
          ? config.playableSides?.[playerSideId]?.[playerCandidateId]
              ?.campaignStrategies
          : undefined,
        config.electionConfig.districtBoost,
        getPlayerVoteKey(config.electionConfig, gameState.playerSide),
      );
      const sideConfig = forPlayerSide(config, played.playerSide);
      const answers = [
        ...(currentHistory ?? []),
        { questionId: decision.questionId, answerId: decision.answerId },
      ];
      const focused = autoSelectCompletedFocus(
        publishNewspaperEdition(
          played,
          sideConfig,
          createConditionCheck(
            played,
            answers,
            config.electionConfig,
            sideConfig.politicalConfig?.relations,
            getGameMode(sideConfig, played),
          ),
        ),
        sideConfig,
        answers,
      );
      newGameState = campaignEngine.refreshCurrentQuestion(
        focused,
        answers,
        config.electionConfig,
      );
    } catch (error) {
      log.error("Failed to process turn", {
        error,
        campaignId,
        sessionId,
        turn: gameState.turn,
        questionId: decision.questionId,
        answerId: rawAnswer,
        selectedDistrict: selectedDistrict?.oevk,
      });
      throw error;
    }

    return {
      newGameState,
      decision,
      rawAnswer,
    };
  };

  const commitTurn = ({
    newGameState,
    rawAnswer,
    decision,
  }: PendingTurn): CampaignState => {
    void preserveState(rawAnswer, newGameState, decision).then((persisted) =>
      track("turn_committed", {
        ...runProperties,
        turn: newGameState.turn,
        persisted,
      }),
    );
    return newGameState;
  };

  const finishCampaign = () => {
    const finalResults = getFinalResults();
        const sideConfig = forPlayerSide(config, gameState.playerSide);
        const primaryRaceOutcome = getPrimaryRaceOutcome(gameState, sideConfig);
    trackOnce(sessionId, "campaign_finished", {
      ...runProperties,
      outcome: gameState.earlyEnd
        ? "early_end"
                : primaryRaceOutcome
                    ? primaryRaceOutcome === "won"
                        ? "win"
                        : "loss"
                    : finalResults?.mayoralResult
                        ? getMayoralCampaignOutcome(
                            finalResults.mayoralResult.outcome,
                            playerCandidateId,
                        )
                        : getCampaignOutcome(
                            finalResults?.winnerParty?.party,
                            Boolean(finalResults?.winnerParty?.hasMajority),
                            playerSideId,
                            needsCoalitionOffer(gameState, sideConfig),
              ),
            majority_type: gameState.earlyEnd
                ? null
                : (finalResults?.winnerParty?.majorityType ?? null),
      turns: gameState.turn,
    });
    goToFinalResults(campaignId, sessionId);
  };

  const commitState = (next: CampaignState) => {
    if (next === gameState) return;
    setGameState(next);
    saveSession("campaignState", next);
  };

  const secondRoundPlan = useSecondRoundPlan({
    state: gameState,
    electionConfig: config.electionConfig,
    engine: campaignEngine,
    commit: commitState,
  });

  const startSecondRound = (): CampaignState => {
    const next = campaignEngine.startSecondRound(
      gameState,
      secondRoundPlan.withdrawals,
      currentHistory ?? [],
      config.electionConfig,
      playerSideId && playerCandidateId
        ? config.playableSides?.[playerSideId]?.[playerCandidateId]
            ?.campaignStrategies
        : undefined,
    );
    setGameState(next);
    saveSession("campaignState", next);
    return next;
  };

  const acknowledgeAnnouncement = (eventId: string) => {
    const next = acknowledge(gameState, eventId);
    if (next === gameState) {
      return;
    }
    setGameState(next);
    saveSession("campaignState", next);
  };

  const resolveAction = (action: CampaignAction) => {
    const sideConfig = forPlayerSide(config, gameState.playerSide);
    return resolveActionTones(
      action,
      createConditionCheck(
        gameState,
        currentHistory ?? [],
        config.electionConfig,
        sideConfig.politicalConfig?.relations,
        getGameMode(sideConfig, gameState),
      ),
    );
  };

  const chooseCampaignAction = (actionId: string, optionId: string) => {
    const chosen = chooseAction(
      gameState,
      forPlayerSide(config, gameState.playerSide),
      actionId,
      optionId,
    );
    if (chosen === gameState) {
      return;
    }
    commitState(
            campaignEngine.applyActionChoice(
        chosen,
        currentHistory ?? [],
        config.electionConfig,
      ),
    );
    track("campaign_action_chosen", {
      ...runProperties,
      action_id: actionId,
      option_id: optionId,
      turn: gameState.turn,
    });
  };

  const markNewspaperAsRead = () => {
    const next = markNewspaperRead(gameState);
    if (next === gameState) {
      return;
    }
    setGameState(next);
    saveSession("campaignState", next);
  };

  const markIntroAsSeen = () => {
    const next = markIntroSeen(gameState);
    if (next === gameState) {
      return;
    }
    setGameState(next);
    saveSession("campaignState", next);
  };

  const getAnswer = (answers?: Answer[], answerId?: string) => {
    return answers?.find((a) => a.id === answerId);
  };

  const getFinalResults = () => {
    return campaignEngine.getFinalResults(
      gameState,
      getParliamentaryConfig(
        getSeatedElectionConfig(config.electionConfig, gameState),
      )?.allSeats,
    );
  };

  const getListDataByPollProjection = (
    state: CampaignState,
    config: ElectionConfig,
    polls?: Record<string, number>,
    pollsterId?: string,
  ) => {
    const pollProjection = campaignEngine.getPollProjection(
      state,
      config,
      polls,
      pollsterId,
    );

    if (!pollProjection) {
      return;
    }

    setGameState((prev) => ({
      ...prev,
      pollingOpnions: { ...pollProjection, selectedPollsterId: pollsterId },
    }));

    saveSession("campaignState", {
      ...gameState,
      pollingOpnions: { ...pollProjection, selectedPollsterId: pollsterId },
    });

    return pollProjection;
  };

  const preserveState = (
    answer: string,
    newGameState: CampaignState,
    decision: Decision,
  ) => {
    const visitedDistrict = {
      oevk: decision.selectedDistrict?.oevk,
      megyekod: decision.selectedDistrict?.megyekod,
    };
    const historyEntry = {
      questionId: gameState.currentQuestion?.id ?? "",
      answerId: answer,
      visitedDistrict,
      turn: newGameState.turn,
      results: newGameState.results,
    } as HistoryItem;
    const persisted = persistTurn(historyEntry, newGameState);
    setGameState(newGameState);
    return persisted;
  };

  const candidates = gameState?.candidates;
  const playerSide = gameState?.playerSide;
  const visibleConfig = useMemo(() => {
    const sideConfig = forPlayerSide(config, playerSide);
    const parties = getVisibleParties(config.electionConfig.parties, {
      candidates,
    });
    return parties.length === config.electionConfig.parties.length
      ? sideConfig
      : {
          ...sideConfig,
          electionConfig: { ...config.electionConfig, parties },
        };
  }, [config, candidates, playerSide]);

  return {
    state: gameState,
    config: visibleConfig,
    processAnswer,
    commitTurn,
    finishCampaign,
    secondRoundPlan,
    startSecondRound,
    getFinalResults,
    acknowledgeAnnouncement,
    chooseCampaignAction,
    resolveAction,
    markNewspaperRead: markNewspaperAsRead,
    markIntroSeen: markIntroAsSeen,
    getMapDataByPolls: getListDataByPollProjection,
    getAggregateProjection: (state: CampaignState) =>
      campaignEngine.getAggregatePollProjection(state, config.electionConfig),
  };
}
