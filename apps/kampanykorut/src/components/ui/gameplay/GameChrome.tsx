import { StateEngine } from "@logic/application";
import {
  getMapTour,
  getQuestionTour,
  startTutorial,
  type TutorialPage,
} from "@logic/application/tutorial";
import { isStrategicMode } from "@shared/domain";
import { CampaignConfig, CampaignState, PollingOpnions } from "@shared/types";
import type { ReactNode } from "react";
import { container } from "tsyringe";
import { useMediaQuery } from "usehooks-ts";
import { CheatPanel } from "../../../debug/cheat/CheatPanel";
import { useNavigation } from "../../../hooks/navigationHook";
import { TutorialOverlay } from "../tutorial/TutorialOverlay";
import { GameDialogs } from "./GameDialogs";
import { GameHeader } from "./GameHeader";
import { useDialogState } from "./hooks/useDialogState";

interface GameChromeProps {
  children: ReactNode;
  state?: CampaignState;
  config?: CampaignConfig;
  pollsterData?: PollingOpnions | null;
  handlePollsterChange?: (
    id: string,
    state?: CampaignState,
    config?: CampaignConfig,
  ) => void;
  onResumeQuestion?: () => void;
  tutorialPage?: TutorialPage;
  hasSelectedDistrict?: boolean;
}

export function GameChrome({
  children,
  state,
  config,
  pollsterData,
  handlePollsterChange,
  onResumeQuestion,
  tutorialPage,
  hasSelectedDistrict,
}: GameChromeProps) {
  const dialogs = useDialogState();
  const { goToMainMenu } = useNavigation();
  const strategic = isStrategicMode(config);
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const sessionId = container.resolve(StateEngine).getSessionId();
  const startGuide =
    state && (tutorialPage === "map" || tutorialPage === "question")
      ? () =>
          startTutorial(
            tutorialPage === "question"
              ? getQuestionTour(strategic)
              : getMapTour(strategic),
            {
              sessionId,
              layout: isDesktop ? "desktop" : "mobile",
              replay: true,
              campaignId: state.activeCampaignId,
            },
          )
      : undefined;

  return (
    <>
      <GameHeader
        activeDialog={dialogs.activeDialog}
        onOpen={dialogs.open}
        state={state}
        config={config}
        pollsterData={pollsterData}
        handlePollsterChange={handlePollsterChange}
        onResumeQuestion={onResumeQuestion}
        onStartTutorial={startGuide}
      />
      <GameMain>
        <GameDialogs
          activeDialog={dialogs.activeDialog}
          onClose={dialogs.close}
          onConfirmExit={() => {
            dialogs.close();
            goToMainMenu();
          }}
        />
        {children}
      </GameMain>
      {tutorialPage && (
        <TutorialOverlay
          page={tutorialPage}
          sessionId={sessionId}
          state={state}
          config={config}
          hasSelectedDistrict={hasSelectedDistrict}
        />
      )}
      <CheatPanel state={state} />
    </>
  );
}

function GameMain({ children }: { children: ReactNode }) {
  return <main className="w-full h-full flex flex-col">{children}</main>;
}
