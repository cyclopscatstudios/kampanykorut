import { StateEngine, useElectionState } from "@logic/application";
import { useSettings } from "@logic/application/hooks/useSettings";
import {
  getLoadDurationBucket,
  getRunProperties,
} from "@logic/infra/posthog/events";
import { takeCampaignLoadDuration } from "@logic/infra/posthog/loadTiming";
import { track, trackOnce } from "@logic/infra/posthog/track";
import {
  buildNewspaperEditions,
  getPendingAnnouncement,
  hasUnreadEdition,
  isCityDistrictMap,
  isIntroPending,
  isStrategicMode,
  PollsterEngine,
  shouldOpenEdition,
} from "@shared/domain";
import { createLogger } from "@shared/logger";
import {
  CampaignConfig,
  CampaignState,
  CurrentView,
  PendingTurn,
} from "@shared/types";
import { useEffect, useMemo, useState } from "react";
import { container } from "tsyringe";
import { CampaignIntroDialog } from "../campaignIntro/CampaignIntroDialog";
import { NewspaperButton } from "../newspaper/NewspaperButton";
import { NewspaperDialog } from "../newspaper/NewspaperDialog";
import {
  startTutorial,
  tutorialStore,
  useTutorialRun,
} from "../tutorial/tutorialStore";
import { getMapTour, getQuestionTour } from "../tutorial/tutorialTours";
import { AdvisorModal } from "./AdvisorModal";
import { EventAnnouncementDialog } from "./EventAnnouncementDialog";
import { GameChrome } from "./GameChrome";
import { GameView } from "./GameView";
import { useGameFlow } from "./hooks/useGameFlow";
import { useVisitChange } from "./hooks/useVisitChange";
import { getMapView } from "./mapView";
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
    acknowledgeAnnouncement,
    markNewspaperRead,
    markIntroSeen,
    getMapDataByPolls,
    getAggregateProjection,
  } = useElectionState(campaignId);
  const { settings, updateSettings } = useSettings();
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const visitChange = useVisitChange(
    state,
    getAggregateProjection,
    isCityDistrictMap(config.electionConfig),
  );
  const commitAndTrackChange = (pending: PendingTurn) => {
    const result = commitTurn(pending);
    visitChange.onTurnCommitted(result);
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

  const isFinaleAcknowledged =
    state.isEnded && flow.currentView === "MapView" && !pendingAnnouncement;
  useEffect(() => {
    if (isFinaleAcknowledged) {
      dispatch({ type: "CHANGE_VIEW", view: "VoteCountingView" });
    }
  }, [isFinaleAcknowledged, dispatch]);

  const editions = useMemo(
    () => buildNewspaperEditions(state, config),
    [state, config],
  );
  const storedRun = useTutorialRun();
  // A run left over from another campaign (e.g. after browser Back) is stale.
  const tutorialRun =
    storedRun && storedRun.campaignId === state.activeCampaignId
      ? storedRun
      : null;
  useEffect(() => {
    if (storedRun && !tutorialRun) {
      tutorialStore.stop();
    }
  }, [storedRun, tutorialRun]);
  const strategic = isStrategicMode(config);
  const pendingTutorial = getPendingTutorial();
  useEffect(() => {
    if (pendingTutorial) {
      startTutorial(pendingTutorial, {
        replay: false,
        campaignId: state.activeCampaignId,
      });
    }
  }, [pendingTutorial, state.activeCampaignId]);

  const hasUnreadPaper = hasUnreadEdition(state);
  const autoOpenPaper = settings.newspaperAutoOpen !== false;
  const isArrivalOpen =
    autoOpenPaper &&
    shouldOpenEdition(state) &&
    !isArchiveOpen &&
    !state.isEnded &&
    !flow.pendingAdvisor &&
    !pendingAnnouncement &&
    !isIntroOpen &&
    !tutorialRun &&
    !pendingTutorial &&
    flow.currentView === "MapView";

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

  // The guide waits for the intro, announcements and advisor feedback, and
  // only greets a campaign that has not started yet.
  function getPendingTutorial() {
    if (
      tutorialRun ||
      state.turn !== 0 ||
      state.isEnded ||
      isIntroOpen ||
      pendingAnnouncement ||
      flow.pendingAdvisor
    ) {
      return undefined;
    }
    const tour =
      flow.currentView === "QuestionView"
        ? getQuestionTour(strategic)
        : flow.currentView === "MapView"
          ? getMapTour(strategic)
          : undefined;
    return tour && !settings.tutorialSeen?.[tour] ? tour : undefined;
  }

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
      tutorialPage={flow.currentView === "QuestionView" ? "question" : "map"}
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
      <div className="flex w-full h-[5px] overflow-hidden">
        {config.electionConfig.parties.map((party) => (
          <div
            key={party.id}
            className="flex-1"
            style={{ backgroundColor: party.color }}
            title={party.name}
          />
        ))}
      </div>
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
      <NewspaperDialog
        open={isArrivalOpen || isArchiveOpen}
        mode={isArchiveOpen ? "archive" : "arrival"}
        editions={editions}
        year={config.electionConfig.year}
        onRead={markNewspaperRead}
        onOptOut={optOutOfPaper}
        onClose={() => setIsArchiveOpen(false)}
      />
      <GameView
        mapOverlay={
          editions.length > 0 ? (
            <NewspaperButton
              hasUnread={hasUnreadPaper}
              ribbon={
                (!autoOpenPaper || !shouldOpenEdition(state)) && hasUnreadPaper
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
          flow.selectedDistrict?.megyekod === flow.visitingDistrict?.megyekod &&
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
    </GameChrome>
  );
}
