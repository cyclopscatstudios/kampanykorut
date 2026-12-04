import { StateEngine, useElectionState } from "@logic/application";
import { useSettings } from "@logic/application/hooks/useSettings";
import {
  getLoadDurationBucket,
  getRunProperties,
} from "@logic/infra/posthog/events";
import { takeCampaignLoadDuration } from "@logic/infra/posthog/loadTiming";
import { track, trackOnce } from "@logic/infra/posthog/track";
import { isIntroPending } from "@logic/view/CampaignIntro";
import {
  buildNewspaperEditions,
  hasUnreadEdition,
  shouldOpenEdition,
} from "@logic/view/Newspaper";
import {
    type FocusOutcomeChange,
    forPlayerSide,
    getNewFocusOutcomes,
  getPendingAction,
  getPendingAnnouncement,
  hasCapitalInset,
  isAwaitingSecondRound,
  isCityDistrictMap,
  PollsterEngine,
} from "@shared/domain";
import { createLogger } from "@shared/logger";
import {
  CampaignConfig,
  CampaignState,
  CurrentView,
  PendingTurn,
} from "@shared/types";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { container } from "tsyringe";
import { useNavigation } from "../../../hooks/navigationHook";
import { CampaignIntroDialog } from "../campaignIntro/CampaignIntroDialog";
import { NewspaperButton } from "../newspaper/NewspaperButton";
import { NewspaperDialog } from "../newspaper/NewspaperDialog";
import { AdvisorModal } from "./AdvisorModal";
import { CampaignActionDialog } from "./CampaignActionDialog";
import { EventAnnouncementDialog } from "./EventAnnouncementDialog";
import { GameChrome } from "./GameChrome";
import { GameView } from "./GameView";
import { useGameFlow } from "./hooks/useGameFlow";
import { useVisitChange } from "./hooks/useVisitChange";
import { getMapView } from "./mapView";
import { RoundBreakScreen } from "./RoundBreakScreen";
import { focusToast } from "./toaster";
import { resolvePlayerKey } from "./visitChange.utils";

const log = createLogger("MainGameScreen");

export function MainGameScreen({ campaignId }: { campaignId: string }) {
  const pollsterEngine = container.resolve(PollsterEngine);
  const stateEngine = container.resolve(StateEngine);
  const {
    state,
    config,
    processAnswer,
    commitTurn,
    finishCampaign,
    secondRoundPlan,
    startSecondRound,
    acknowledgeAnnouncement,
    chooseCampaignAction,
    resolveAction,
    markNewspaperRead,
    markIntroSeen,
    getMapDataByPolls,
    getAggregateProjection,
  } = useElectionState(campaignId);
  const { settings, updateSettings } = useSettings();
    const { goToPoliticalDashboard } = useNavigation();
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
    const pendingFocusToastsRef = useRef<FocusOutcomeChange[]>([]);
  const visitChange = useVisitChange(
    state,
    getAggregateProjection,
    isCityDistrictMap(config.electionConfig),
  );
  const commitAndTrackChange = (pending: PendingTurn) => {
        const newOutcomes = getNewFocusOutcomes(
            state,
            pending.newGameState,
            forPlayerSide(config, pending.newGameState.playerSide),
        );
    const result = commitTurn(pending);
    visitChange.onTurnCommitted(result);
        if (newOutcomes.length > 0) {
            pendingFocusToastsRef.current.push(...newOutcomes);
        }
    return result;
  };
  const { flow, dispatch, handleAnswer, handleAdvisorClose } = useGameFlow(
    processAnswer,
    commitAndTrackChange,
    (result) => Boolean(getPendingAnnouncement(result, config.campaignEvents)),
  );
  const sessionId = stateEngine.getSessionId();
  const partyId = state.playerSide?.partyId;
  const candidateId = state.playerSide?.candidateId;
  const runProperties = useMemo(
    () => getRunProperties(sessionId, campaignId, { partyId, candidateId }),
    [sessionId, campaignId, partyId, candidateId],
  );
  const isResumed = state.turn > 0;
  const isIntroOpen = isIntroPending(state, config.electionConfig);
  // Announcements and the newspaper only come up on the map, so they never
  // collide with the advisor feedback that may follow an answer. Events fired
  // by the last answer are announced before the vote counting starts.
  const pendingAnnouncement =
    !flow.pendingAdvisor && !isIntroOpen && flow.currentView === "MapView"
      ? getPendingAnnouncement(state, config.campaignEvents)
      : undefined;

  const nextAction =
    !flow.pendingAdvisor &&
    !isIntroOpen &&
    !pendingAnnouncement &&
    flow.currentView === "MapView"
      ? getPendingAction(state, config)
      : undefined;
  const pendingAction = nextAction && resolveAction(nextAction);

  const isFinaleAcknowledged =
    state.isEnded && flow.currentView === "MapView" && !pendingAnnouncement;
  useEffect(() => {
    if (isFinaleAcknowledged) {
      dispatch({ type: "CHANGE_VIEW", view: "VoteCountingView" });
    }
  }, [isFinaleAcknowledged, dispatch]);

  const isRoundBreakOpen =
    isAwaitingSecondRound(state) &&
    !flow.pendingAdvisor &&
    !pendingAnnouncement &&
    flow.currentView === "MapView";

  const continueToSecondRound = () => {
    const next = startSecondRound();
    dispatch({
      type: "CHANGE_VIEW",
      view: next.isEnded ? "VoteCountingView" : "MapView",
    });
  };

  const editions = useMemo(
    () => buildNewspaperEditions(state, config),
    [state, config],
  );
  const hasUnreadPaper = hasUnreadEdition(state);
  const autoOpenPaper = settings.newspaperAutoOpen !== false;
  const isArrivalOpen =
    autoOpenPaper &&
    shouldOpenEdition(state) &&
    !isArchiveOpen &&
    !state.isEnded &&
    !isAwaitingSecondRound(state) &&
    !flow.pendingAdvisor &&
    !pendingAnnouncement &&
    !pendingAction &&
    !isIntroOpen &&
    flow.currentView === "MapView";

    const isMapClearForToast =
        !state.isEnded &&
        flow.currentView === "MapView" &&
        !isIntroOpen &&
        !flow.pendingAdvisor &&
        !pendingAnnouncement &&
        !pendingAction &&
        !isRoundBreakOpen &&
        !isArrivalOpen &&
        !isArchiveOpen;

    const openFocusesTab = useEffectEvent(() =>
        goToPoliticalDashboard(campaignId, sessionId, "focuses"),
    );

    useEffect(() => {
        if (!isMapClearForToast || pendingFocusToastsRef.current.length === 0) {
            return;
        }
        const queued = pendingFocusToastsRef.current;
        pendingFocusToastsRef.current = [];
        for (const { focus, outcome } of queued) {
            focusToast(focus, {
                id: `focus-${outcome}-${focus.id}`,
                status: outcome,
                onClick: openFocusesTab,
            });
        }
    }, [isMapClearForToast, state.turn]);

  const openArchive = () => {
    setIsArchiveOpen(true);
    markNewspaperRead();
  };

  const optOutOfPaper = () => {
    updateSettings({ newspaperAutoOpen: false });
    markNewspaperRead();
  };

  useEffect(() => {
    const loadDuration = takeCampaignLoadDuration();
    trackOnce(runProperties.run_id, "campaign_loaded", {
      ...runProperties,
      resumed: isResumed,
      load_ms_bucket:
        loadDuration === undefined
          ? undefined
          : getLoadDurationBucket(loadDuration),
    });
  }, [runProperties, isResumed]);

  useEffect(() => {
    if (flow.currentView === "QuestionView" && state.turn === 0) {
      trackOnce(runProperties.run_id, "first_question_viewed", runProperties);
    }
  }, [flow.currentView, state.turn, runProperties]);

  const closeIntro = () => {
    track("campaign_intro_closed", runProperties);
    markIntroSeen();
  };

  const handlePollsterChange = (
    id: string,
    state?: CampaignState,
    config?: CampaignConfig,
  ) => {
    if (!state || !config) {
      return;
    }

    const polls = pollsterEngine.getPollsByPollsterId(id, state);

    log.debug("Changing map view to pollster data", { pollsterId: id });
    getMapDataByPolls(state, config.electionConfig, polls?.differences, id);
  };

  const handleView = (view: CurrentView) => {
    if (view === "QuestionView") visitChange.closeSummary();
    dispatch(
      view === "MapView" && flow.currentView === "QuestionView"
        ? { type: "PAUSE_QUESTION" }
        : { type: "CHANGE_VIEW", view },
    );
    stateEngine.updateCampaignState({ campaignView: { type: view } });
  };

  const resumeQuestion = () => {
    dispatch({ type: "RESUME_QUESTION" });
    stateEngine.updateCampaignState({
      campaignView: { type: "QuestionView" },
    });
  };

  return (
    <GameChrome
      state={state}
      config={config}
      pollsterData={state.pollingOpnions ?? null}
      handlePollsterChange={handlePollsterChange}
      onResumeQuestion={
        flow.questionPaused && flow.currentView === "MapView"
          ? resumeQuestion
          : undefined
      }
    >
      <CampaignIntroDialog
        open={isIntroOpen}
        intro={config.electionConfig.intro}
        fallbackTitle={config.electionConfig.title}
        onConfirm={closeIntro}
      />
      <AdvisorModal
        advice={flow.pendingAdvisor?.feedback.text ?? ""}
        open={Boolean(flow.pendingAdvisor)}
        onClose={handleAdvisorClose}
        asset={
          config.playableSides?.[state.playerSide?.partyId ?? ""]?.[
            state.playerSide?.candidateId ?? ""
          ]?.advisorFeedbackAssets
        }
      />
      <EventAnnouncementDialog
        announcement={pendingAnnouncement?.announcement}
        onClose={() =>
          pendingAnnouncement &&
          acknowledgeAnnouncement(pendingAnnouncement.eventId)
        }
      />
      <CampaignActionDialog
        action={pendingAction}
        focusTitle={
          config.politicalConfig?.focuses?.find(
            (f) => f.id === pendingAction?.afterFocus,
          )?.title
        }
        parties={config.electionConfig.parties}
        onChoose={chooseCampaignAction}
      />
      <NewspaperDialog
        open={isArrivalOpen || isArchiveOpen}
        mode={isArchiveOpen ? "archive" : "arrival"}
        editions={editions}
        year={config.electionConfig.year}
        onRead={markNewspaperRead}
        onOptOut={optOutOfPaper}
        onClose={() => setIsArchiveOpen(false)}
      />
      {isRoundBreakOpen ? (
        <RoundBreakScreen
          plan={secondRoundPlan}
          parties={config.electionConfig.parties}
          districts={config.districts}
          capitalCity={
            hasCapitalInset(config.electionConfig)
              ? config.districts.filter((d) => d.maz.startsWith("01"))
              : []
          }
          onContinue={continueToSecondRound}
        />
      ) : (
        <GameView
          mapOverlay={
            editions.length > 0 ? (
              <NewspaperButton
                hasUnread={hasUnreadPaper}
                ribbon={
                  (!autoOpenPaper || !shouldOpenEdition(state)) &&
                  hasUnreadPaper
                    ? editions[editions.length - 1].item.headline
                    : undefined
                }
                onOpen={openArchive}
              />
            ) : undefined
          }
          currentView={flow.currentView}
          state={state}
          pollsData={state.pollingOpnions ?? null}
          config={config}
          answer={flow.answer}
          selectedDistrict={flow.selectedDistrict}
          isReturning={
            flow.questionPaused &&
            flow.selectedDistrict?.megyekod ===
              flow.visitingDistrict?.megyekod &&
            flow.selectedDistrict?.oevk === flow.visitingDistrict?.oevk
          }
          onAnswer={handleAnswer}
          onSetAnswer={(answer) => dispatch({ type: "SET_ANSWER", answer })}
          onSetView={handleView}
          onSetDistrict={(district) =>
            dispatch({ type: "SELECT_DISTRICT", district })
          }
          onVoteCountingComplete={finishCampaign}
          visitChange={
            visitChange.change && getMapView(settings) === "detailed"
              ? {
                  change: visitChange.change,
                  visited: flow.visitingDistrict,
                  partyId: resolvePlayerKey(
                    visitChange.change,
                    partyId,
                    candidateId,
                  ),
                  isCityMap: isCityDistrictMap(config.electionConfig),
                  isSummaryOpen: visitChange.isSummaryOpen,
                  onCloseSummary: visitChange.closeSummary,
                }
              : undefined
          }
        />
      )}
    </GameChrome>
  );
}
