import { StateEngine } from "@logic/application";
import { getSeatCountView } from "@logic/view/SeatCountView";
import {
    buildRaceViews,
    forPlayerSide,
  getParliamentaryConfig,
  getSecededMegyekods,
  getSecondRoundCampaignView,
  hasCapitalInset,
  isCityDistrictMap,
  isDecidedInFirstRound,
  isFocusRequired,
  isStrategicMode,
} from "@shared/domain";
import {
  CampaignConfig,
  CampaignState,
  CurrentView,
  District,
  DistrictPoligon,
  PollingOpinions,
} from "@shared/types";
import { type ReactNode, useEffect, useEffectEvent, useMemo } from "react";
import { container } from "tsyringe";
import { useMediaQuery } from "usehooks-ts";
import { useFollowedLine } from "../../../debug/cheat/winningLines";
import { MapCreator } from "./MapCreator";
import { MobileMapView } from "./MobileMapView";
import { QuestionCard } from "./QuestionCard";
import { districtKey, type VisitChangeView } from "./visitChange.utils";
import { SeatCountScreen } from "./VoteCountingScreen/SeatCountScreen";
import { VoteCountingScreen } from "./VoteCountingScreen/VoteCountingScreen";

interface GameViewProps {
  currentView: CurrentView;
  state: CampaignState;
  pollsData: PollingOpinions | null;
  config: CampaignConfig;
  answer: string | undefined;
  selectedDistrict: District | null;
  isReturning?: boolean;
  onAnswer: (id?: string) => void;
  onSetAnswer: (answer: string | undefined) => void;
  onSetView: (view: CurrentView) => void;
  onSetDistrict: (district: District | null) => void;
  onVoteCountingComplete: () => void;
  mapOverlay?: ReactNode;
  visitChange?: VisitChangeView;
}

export function GameView({
  currentView,
  state,
  pollsData,
  config,
  answer,
  selectedDistrict,
  isReturning,
  onAnswer,
  onSetAnswer,
  onSetView,
  onSetDistrict,
  onVoteCountingComplete,
  mapOverlay,
  visitChange,
}: GameViewProps) {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const followedLine = useFollowedLine(state);
  const parliamentary = getParliamentaryConfig(config.electionConfig);
  const seatCountView = useMemo(
    () =>
      getSeatCountView(parliamentary, state.results, state.candidateListData),
    [parliamentary, state.results, state.candidateListData],
  );

  const strategicMode = isStrategicMode(config, state);
  const electionConfig = useMemo(
    () =>
      strategicMode || !config.electionConfig.issues
        ? config.electionConfig
        : { ...config.electionConfig, issues: undefined },
    [strategicMode, config.electionConfig],
  );
  const campaignRows = useMemo(
    () => pollsData?.candidateListData ?? state.candidateListData ?? [],
    [pollsData?.candidateListData, state.candidateListData],
  );
  const secondRound = useMemo(
    () =>
      getSecondRoundCampaignView(
        campaignRows,
        { twoRound: state.twoRound, results: state.results },
        config.electionConfig,
      ),
    [campaignRows, state.twoRound, state.results, config.electionConfig],
  );

  const secededMegyekods = getSecededMegyekods(state);
  const candidateListData = secondRound?.rows ?? campaignRows;
  const blockedDistricts = useMemo(() => {
    if (secededMegyekods.length === 0) {
      return secondRound?.decided;
    }
    const out = new Set(secededMegyekods);
    const merged = new Set(secondRound?.decided);
    for (const row of candidateListData) {
      if (out.has(row.megyekod)) {
        merged.add(districtKey(row));
      }
    }
    return merged;
  }, [secondRound?.decided, secededMegyekods, candidateListData]);

    const isCityMap = isCityDistrictMap(config.electionConfig);
    const percentages = pollsData?.percentages ?? state.results?.percentages;
    const nationalPercentages = isCityMap
        ? percentages?.candidateListResults
        : percentages?.partyListResults;
    const estimatedRace = useMemo(
        () =>
            buildRaceViews(
                state,
                forPlayerSide(config, state.playerSide),
                nationalPercentages,
            )[0],
        [state, config, nationalPercentages],
    );

  // The seat count is the reveal of the election night, so unlike the generic
  // counting animation it is shown on mobile too.
  const skipVoteCounting =
    currentView === "VoteCountingView" &&
    (state.earlyEnd !== undefined || (!isDesktop && !seatCountView));
  const completeVoteCounting = useEffectEvent(onVoteCountingComplete);
  useEffect(() => {
    if (skipVoteCounting) {
      completeVoteCounting();
    }
  }, [skipVoteCounting]);

  if (skipVoteCounting) {
    return null;
  }

  if (currentView === "VoteCountingView" && seatCountView) {
    return (
      <SeatCountScreen
        view={seatCountView}
        parties={config.electionConfig.parties}
        year={config.electionConfig.year}
        onComplete={onVoteCountingComplete}
      />
    );
  }

  if (currentView === "QuestionView") {
    return (
      <QuestionCard
        id={state.currentQuestion?.id ?? ""}
        question={state.currentQuestion?.question ?? ""}
        possibleAnswers={state.currentQuestion?.possibleAnswers ?? []}
        affects={state.currentQuestion?.affects}
        answerEffects={state.answerEffects}
        parties={config.electionConfig.parties}
        recommendedAnswer={
          state.currentQuestion
            ? followedLine?.answers[state.currentQuestion.id]
            : undefined
        }
        answer={answer}
        setAnswer={onSetAnswer}
        setCurrentView={onSetView}
        handleOnClick={onAnswer}
        cityName={selectedDistrict?.telepules}
        answerOrderSeed={
          config.electionConfig.randomAnswerOrder
            ? container.resolve(StateEngine).getSessionId()
            : undefined
        }
      />
    );
  }

  if (currentView === "VoteCountingView" && isDesktop) {
    return (
      <VoteCountingScreen
        onComplete={onVoteCountingComplete}
        totalVotes={config.voterEnvironmentConfig.eligibleVoters}
        processedVotes={
          state.mayoralResult?.validVotes ??
          state.results?.totals.partyListResults["_total"]
        }
      />
    );
  }

  const visitBlocked = isFocusRequired(state, config);
  const decided =
    isDecidedInFirstRound(state, selectedDistrict) ||
    Boolean(
      selectedDistrict && secededMegyekods.includes(selectedDistrict.megyekod),
    );
  const capitalCity = hasCapitalInset(config.electionConfig)
    ? getCapitalCity(config.districts)
    : [];

  return isDesktop ? (
    <MapCreator
      nationalPercentages={nationalPercentages}
      setCurrentView={onSetView}
      candidateListData={candidateListData}
      capitalCity={capitalCity}
      districts={config.districts}
      selectedDistrict={selectedDistrict}
      setSelectedDistrict={onSetDistrict}
      electionConfig={electionConfig}
      visitBlocked={visitBlocked}
      decided={decided}
      decidedDistricts={blockedDistricts}
      secededMegyekods={secededMegyekods}
      isReturning={isReturning}
      mapOverlay={mapOverlay}
      visitChange={visitChange}
            race={estimatedRace}
    />
  ) : (
    <MobileMapView
      isCityMap={isCityMap}
      districts={config.districts}
      capitalCity={capitalCity}
      candidateListData={candidateListData}
      electionConfig={electionConfig}
      nationalPercentages={nationalPercentages}
      selectedDistrict={selectedDistrict}
      onSetDistrict={onSetDistrict}
      onSetView={onSetView}
      visitBlocked={visitBlocked}
      decided={decided}
      decidedDistricts={blockedDistricts}
      secededMegyekods={secededMegyekods}
      isReturning={isReturning}
      mapOverlay={mapOverlay}
      visitChange={visitChange}
            race={estimatedRace}
    />
  );
}

function getCapitalCity(districts: DistrictPoligon[]) {
  return districts.filter((district) => district.maz.startsWith("01"));
}
