import { StateEngine } from "@logic/application";
import { useSettings } from "@logic/application/hooks/useSettings";
import { Navigation } from "@logic/application/navigation/Navigation";
import {
  AGGREGATE_POLLSTER_ID,
  getTotalTurns,
  hasDashboardNews,
  isStrategicMode,
  PollsterEngine,
} from "@shared/domain";
import { CampaignConfig, CampaignState, PollingOpnions } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import { Text } from "@shared/ui/Text";
import { Tooltip } from "@shared/ui/Tooltip";
import { t } from "i18next";
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { container } from "tsyringe";
import { useMediaQuery } from "usehooks-ts";
import logo from "../../../../../../brand-assets/svg/logo-mark.svg";
import { useNavigation } from "../../../hooks/navigationHook";
import { PoliticalStatusButton } from "../dashboard/PoliticalStatusButton";
import { Menu, MenuItem, SubMenu } from "../Menu";
import { BugReporterButton } from "./BugReporter/BugReporterButton";
import { CampaignBadge } from "./CampaignBadge";
import { GAME_HEADER_SLOT_ID } from "./gameHeaderSlot";
import type { DialogId } from "./hooks/useDialogState";
import { getMapView, MAP_VIEWS } from "./mapView";
import { PollsterOption, PollsterPicker } from "./PollsterPicker";

export interface GameHeaderProps {
  activeDialog: DialogId;
  onOpen: (id: Exclude<DialogId, null>) => void;
  state?: CampaignState;
  config?: CampaignConfig;
  pollsterData?: PollingOpnions | null;
  handlePollsterChange?: (
    id: string,
    state?: CampaignState,
    config?: CampaignConfig,
  ) => void;
  onResumeQuestion?: () => void;
  onStartTutorial?: () => void;
}

export function GameHeader({
  activeDialog,
  onOpen,
  pollsterData,
  handlePollsterChange,
  state,
  config,
  onResumeQuestion,
  onStartTutorial,
}: GameHeaderProps) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const pollsterEngine = container.resolve(PollsterEngine);
  const pollsters = pollsterEngine.getPollsters();
  const navigationService = container.resolve(Navigation);
  const endResultsScreen = navigationService.isUrlParamMatch("/end-results");
  const dashboardScreen = navigationService.isUrlParamMatch("/dashboard");
  const { goToPoliticalDashboard } = useNavigation();
  const stateEngine = container.resolve(StateEngine);
  const sessionId = stateEngine.getSessionId();
  const isDesktop = useMediaQuery("(min-width: 768px)");

  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSlot(document.getElementById(GAME_HEADER_SLOT_ID));
  }, []);

  if (!slot) {
    return null;
  }

  const contentProps: HeaderContentProps = {
    activeDialog,
    onOpen,
    state,
    config,
    pollsterData,
    handlePollsterChange,
    onResumeQuestion,
    onStartTutorial,
    pollsters,
    hidePollsters: endResultsScreen,
    politicalStatus:
      state && config && isStrategicMode(config) && !endResultsScreen
        ? {
            current: dashboardScreen,
            hasUnseenEvents: hasDashboardNews(
              state,
              config,
              stateEngine.getHistory() ?? [],
            ),
            onOpen: () =>
              goToPoliticalDashboard(state.activeCampaignId, sessionId),
          }
        : undefined,
  };

  return createPortal(
    <header
      data-game-header
      className="w-full border-b-2 border-blue-400 bg-[rgba(15,23,42,0.92)]"
    >
      {isDesktop ? (
        <WideHeader {...contentProps} />
      ) : (
        <NarrowHeader {...contentProps} />
      )}
    </header>,
    slot,
  );
}

function PollsterIcon({ id }: { id: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    if (id === AGGREGATE_POLLSTER_ID) {
      return (
        <Icon
          name="reception-3"
          className="size-5 rounded-full object-cover"
          color="red"
        />
      );
    }
    return <div className="size-5 rounded-full bg-blue-400/20" />;
  }

  return (
    <img
      src={`/images/shared/pollsters/${id}.png`}
      alt=""
      className="size-5 rounded-full object-cover"
      onError={() => setFailed(true)}
    />
  );
}

function TurnBadge({
  currentTurn,
  turns,
}: {
  currentTurn: number;
  turns: number;
}) {
  return (
    <Tooltip content={t("gameHeader.turnsTooltip")} position="bottom">
      <div
        data-frost
        data-tour="turns"
        className="h-10 flex items-baseline gap-1.5 bg-blue-400/10 rounded-md border border-blue-50/10 px-3 pt-[7px]"
      >
        <Text as="span" color="lightBlue" size="lg" className="tabular-nums">
          {`${currentTurn}/${turns}`}
        </Text>
        <span className="text-sm text-slate-400">
          {t("gameHeader.turnsLabel")}
        </span>
      </div>
    </Tooltip>
  );
}

interface HeaderContentProps {
  activeDialog: DialogId;
  onOpen: (id: Exclude<DialogId, null>) => void;
  state?: CampaignState;
  config?: CampaignConfig;
  pollsterData?: PollingOpnions | null;
  handlePollsterChange?: (
    id: string,
    state?: CampaignState,
    config?: CampaignConfig,
  ) => void;
  onResumeQuestion?: () => void;
  onStartTutorial?: () => void;
  pollsters: ReturnType<PollsterEngine["getPollsters"]>;
  hidePollsters: boolean;
  politicalStatus?: {
    hasUnseenEvents: boolean;
    onOpen: () => void;
    current: boolean;
  };
}

function getPollsterOptions(
  pollsters: ReturnType<PollsterEngine["getPollsters"]>,
): PollsterOption[] {
  return [
    ...pollsters,
    {
      id: AGGREGATE_POLLSTER_ID,
      label: t("gameMenuBar.mapMenu.polls.average"),
    },
  ].sort((a, b) => {
    if (a.id === AGGREGATE_POLLSTER_ID) {
      return -1;
    }
    if (b.id === AGGREGATE_POLLSTER_ID) {
      return 1;
    }
    if (!a.label || !b.label) {
      return 0;
    }
    return a.label.localeCompare(b.label);
  });
}

function NarrowHeader({
  activeDialog,
  onOpen,
  state,
  config,
  pollsterData,
  handlePollsterChange,
  pollsters,
  hidePollsters,
  politicalStatus,
  onResumeQuestion,
  onStartTutorial,
}: HeaderContentProps) {
  const { settings, updateSettings } = useSettings();
  return (
    <>
      <div className="mx-2.5 grid h-[60px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <div className="flex items-center">
          <Button
            variant="tertiary"
            iconOnly
            data-header-logo
          data-tour="game-menu"
            onClick={() => onOpen("gameMenu")}
          >
            <img src={logo} width="26" height="26" alt="Kampánykörút" />
          </Button>
        </div>
        <div>
          {state && config && (
            <TurnBadge
              currentTurn={state.turn}
              turns={getTotalTurns(state, config)}
            />
          )}
        </div>
        <div className="flex items-center justify-end">
          <NarrowMenu
            activeDialog={activeDialog}
            onOpen={onOpen}
            onStartTutorial={onStartTutorial}
          />
        </div>
      </div>
      {state && config && (
        <div className="grid h-11 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-t border-slate-400/12 px-1.5">
          <div className="flex min-w-0 items-center">
            <CampaignBadge
              state={state}
              config={config}
              variant="sheet"
              appearance="inline"
            />
          </div>
          <div className="flex items-center gap-1">
            {politicalStatus && (
              <PoliticalStatusButton {...politicalStatus} size="small" />
            )}
            {onResumeQuestion && (
              <ResumeQuestionButton onClick={onResumeQuestion} labeled />
            )}
          </div>
          <div
            data-tour="map-menu"
            className="flex min-w-0 items-center justify-end"
          >
            <PollsterPicker
              options={hidePollsters ? [] : getPollsterOptions(pollsters)}
              selectedId={pollsterData?.selectedPollsterId}
              onSelect={(id) => handlePollsterChange?.(id, state, config)}
              mapView={getMapView(settings)}
              onMapViewChange={(view) => updateSettings({ mapView: view })}
            />
          </div>
        </div>
      )}
    </>
  );
}

function NarrowMenu({
  activeDialog,
  onOpen,
  onStartTutorial,
}: Pick<HeaderContentProps, "activeDialog" | "onOpen" | "onStartTutorial">) {
  return (
    <Menu
      align="right"
      trigger={
        <Button
          variant="tertiary"
          iconOnly
          data-tour="game-menu"
          aria-label={t("gameMenuBar.openMenu")}
        >
          <Button.Icon name="list" color="white" size="medium" />
        </Button>
      }
    >
      <MenuItem onClick={() => onOpen("saveGame")}>
        <div className="flex items-center gap-2">
          <Icon
            name="file-earmark-arrow-down-fill"
            color={activeDialog === "saveGame" ? "darkBlue" : "blue"}
          />
          {t("gameMenuBar.save")}
        </div>
      </MenuItem>
      <MenuItem onClick={() => onOpen("savedGames")}>
        <div className="flex items-center gap-2">
          <Icon
            name="file-earmark-arrow-up-fill"
            color={activeDialog === "savedGames" ? "darkBlue" : "blue"}
          />
          {t("gameMenuBar.load")}
        </div>
      </MenuItem>
      <MenuItem onClick={() => onOpen("settings")}>
        <div className="flex items-center gap-2">
          <Icon
            name="gear-fill"
            color={activeDialog === "settings" ? "darkBlue" : "blue"}
          />
          {t("gameMenuBar.settings")}
        </div>
      </MenuItem>
      {onStartTutorial && (
        <MenuItem onClick={onStartTutorial}>
          <div className="flex items-center gap-2">
            <Icon name="question-circle-fill" color="blue" />
            {t("gameMenuBar.tutorial")}
          </div>
        </MenuItem>
      )}
      <MenuItem onClick={() => onOpen("bugReporter")}>
        <div className="flex items-center gap-2">
          <Icon
            name="bug-fill"
            color={activeDialog === "bugReporter" ? "darkBlue" : "blue"}
          />
          {t("bugReporter.title")}
        </div>
      </MenuItem>
      <MenuItem onClick={() => onOpen("exit")}>
        <div className="flex items-center gap-2">
          <Icon
            name="x-square-fill"
            color={activeDialog === "exit" ? "darkBlue" : "blue"}
          />
          {t("gameMenuBar.quit")}
        </div>
      </MenuItem>
    </Menu>
  );
}

function WideHeader({
  activeDialog,
  onOpen,
  state,
  config,
  pollsterData,
  handlePollsterChange,
  pollsters,
  hidePollsters,
  politicalStatus,
  onResumeQuestion,
  onStartTutorial,
}: HeaderContentProps) {
  const { settings, updateSettings } = useSettings();
  return (
    <div className="h-[60px] flex justify-between items-center mx-2.5">
      <div className="flex justify-between items-center gap-2">
        <button
          type="button"
          data-header-logo
          aria-label={t("gameMenuBar.openMenu")}
          className="relative flex justify-center items-center cursor-pointer mr-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-dark-blue"
          onClick={() => onOpen("gameMenu")}
        >
          <img src={logo} alt="" className="mr-1" width="40" height="40" />
        </button>
        <CampaignBadge state={state} config={config} />

        <Menu
          align="left"
          trigger={
            <Button
              variant="tertiary"
              testId="pollsterMenu"
              data-tour="map-menu"
              aria-label={t("gameMenuBar.mapMenu.label")}
            >
              <Button.Icon name="map-fill" color="white" size="medium" />
            </Button>
          }
        >
          {!hidePollsters && (
            <SubMenu label={t("gameMenuBar.mapMenu.polls.menuLabel")}>
              {getPollsterOptions(pollsters).map((pollster) => (
                <MenuItem
                  key={pollster.id}
                  onClick={() =>
                    handlePollsterChange?.(pollster.id, state, config)
                  }
                >
                  <div className="flex justify-between items-center px-2 gap-2">
                    <div className="flex items-center gap-2">
                      <PollsterIcon id={pollster.id} />
                      {pollster.label}
                    </div>
                    {pollsterData?.selectedPollsterId === pollster.id && (
                      <Icon name="check-lg" color="darkBlue" />
                    )}
                  </div>
                </MenuItem>
              ))}
            </SubMenu>
          )}
          <SubMenu label={t("gameMenuBar.mapMenu.view.menuLabel")}>
            {MAP_VIEWS.map((view) => (
              <MenuItem
                key={view}
                onClick={() => updateSettings({ mapView: view })}
              >
                <div className="flex justify-between items-center px-2 gap-2">
                  {t(`gameMenuBar.mapMenu.view.${view}`)}
                  {getMapView(settings) === view && (
                    <Icon name="check-lg" color="darkBlue" />
                  )}
                </div>
              </MenuItem>
            ))}
          </SubMenu>
        </Menu>
        {politicalStatus && <PoliticalStatusButton {...politicalStatus} />}
        {onResumeQuestion && (
          <ResumeQuestionButton onClick={onResumeQuestion} />
        )}
      </div>
      {state && config && (
        <div className="text-center">
          <TurnBadge
            currentTurn={state.turn}
            turns={getTotalTurns(state, config)}
          />
        </div>
      )}
      <div className="flex items-center justify-center gap-2">
        {onStartTutorial && (
          <Tooltip content={t("gameMenuBar.tutorial")} position="bottom">
            <Button
              variant="tertiary"
              aria-label={t("gameMenuBar.tutorial")}
              onClick={onStartTutorial}
              data-tour="help"
              testId="tutorialButton"
            >
              <Button.Icon
                name="question-circle-fill"
                color="white"
                size="medium"
              />
            </Button>
          </Tooltip>
        )}
        <Tooltip content={t("gameMenuBar.save")} position="bottom">
          <Button
            variant="tertiary"
            aria-label={t("gameMenuBar.save")}
            data-tour="save"
            onClick={() => onOpen("saveGame")}
          >
            <Button.Icon
              name="file-earmark-arrow-down-fill"
              color={activeDialog === "saveGame" ? "darkBlue" : "white"}
              size="medium"
            />
          </Button>
        </Tooltip>
        <Tooltip content={t("gameMenuBar.load")} position="bottom">
          <Button
            variant="tertiary"
            aria-label={t("gameMenuBar.load")}
            onClick={() => onOpen("savedGames")}
          >
            <Button.Icon
              name="file-earmark-arrow-up-fill"
              color={activeDialog === "savedGames" ? "darkBlue" : "white"}
              size="medium"
            />
          </Button>
        </Tooltip>
        <Tooltip content={t("gameMenuBar.settings")} position="bottom">
          <Button
            variant="tertiary"
            aria-label={t("gameMenuBar.settings")}
            onClick={() => onOpen("settings")}
          >
            <Button.Icon
              name="gear-fill"
              color={activeDialog === "settings" ? "darkBlue" : "white"}
              size="medium"
            />
          </Button>
        </Tooltip>
        <BugReporterButton
          onChange={() => onOpen("bugReporter")}
          variant="top"
          iconColor={activeDialog === "bugReporter" ? "darkBlue" : "white"}
        />
        <Tooltip content={t("gameMenuBar.quit")} position="bottom">
          <Button
            variant="tertiary"
            aria-label={t("gameMenuBar.quit")}
            onClick={() => onOpen("exit")}
          >
            <Button.Icon
              name="x-square-fill"
              color={activeDialog === "exit" ? "darkBlue" : "white"}
              size="medium"
            />
          </Button>
        </Tooltip>
      </div>
    </div>
  );
}

function ResumeQuestionButton({
  onClick,
  labeled,
}: {
  onClick: () => void;
  labeled?: boolean;
}) {
  const label = t("gameMenuBar.resumeQuestion");
  if (labeled) {
    return (
      <Button
        variant="tertiary"
        size="sm"
        selected
        onClick={onClick}
        testId="resumeQuestion"
      >
        <Button.Icon name="arrow-left" />
        <Button.Text>{label}</Button.Text>
      </Button>
    );
  }
  return (
    <Tooltip content={label} position="bottom">
      <Button
        variant="tertiary"
        iconOnly
        aria-label={label}
        onClick={onClick}
        testId="resumeQuestion"
      >
        <Button.Icon name="chat-left-text-fill" color="white" size="medium" />
      </Button>
    </Tooltip>
  );
}
