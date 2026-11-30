import { isStrategicMode } from "@shared/domain";
import { CampaignConfig, CampaignState, PollingOpnions } from "@shared/types";
import type { ReactNode } from "react";
import { CheatPanel } from "../../../debug/cheat/CheatPanel";
import { useNavigation } from "../../../hooks/navigationHook";
import { TutorialOverlay } from "../tutorial/TutorialOverlay";
import { startTutorial } from "../tutorial/tutorialStore";
import {
  getMapTour,
  getQuestionTour,
  type TutorialPage,
} from "../tutorial/tutorialTours";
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
}

export function GameChrome({
  children,
  state,
  config,
  pollsterData,
  handlePollsterChange,
  onResumeQuestion,
  tutorialPage,
}: GameChromeProps) {
  const dialogs = useDialogState();
  const { goToMainMenu } = useNavigation();
  const strategic = isStrategicMode(config);
  const startGuide =
    state && (tutorialPage === "map" || tutorialPage === "question")
      ? () =>
          startTutorial(
            tutorialPage === "question"
              ? getQuestionTour(strategic)
              : getMapTour(strategic),
            { replay: true, campaignId: state.activeCampaignId },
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
        <TutorialOverlay page={tutorialPage} state={state} config={config} />
      )}
      <CheatPanel state={state} />
    </>
  );
}

function GameMain({ children }: { children: ReactNode }) {
  return <main className="w-full h-full flex flex-col">{children}</main>;
}
