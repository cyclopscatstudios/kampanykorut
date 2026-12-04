import { StateEngine } from "@logic/application/StateEngine";
import { getRunProperties } from "@logic/infra/posthog/events";
import { track } from "@logic/infra/posthog/track";
import { buildRaceViews, forPlayerSide } from "@shared/domain";
import { createLogger } from "@shared/logger/logger";
import { useTranslate } from "@shared/logic/hooks/useTranslateLang";
import { FinalResults } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import classNames from "classnames";
import i18next from "i18next";
import { useState } from "react";
import { useLoaderData } from "react-router";
import { container } from "tsyringe";
import { useMediaQuery } from "usehooks-ts";
import { useNavigation } from "../../../../hooks/navigationHook";
import { GameChrome } from "../GameChrome";
import {
  ConfirmCampaignSelectorModal,
  ConfirmRestartModal,
} from "../GameDialog";
import { ElectionMap } from "./ElectionMap";
import { MayoralDistrictTable } from "./MayoralDistricts";
import { MayoralSummaryPage } from "./MayoralSummaryPage";
import { RaceResultPage } from "./RaceResult";
import { buildShareCard, ShareCardData } from "./shareCard/shareCard.utils";
import { ShareResultDialog } from "./shareCard/ShareResultDialog";
import { Achievements } from "./Statistics/Achievements";
import { Statistics } from "./Statistics/Statistics";
import { SummaryPage } from "./SummaryPage";
import { TurnHistory } from "./TurnHistory";

const log = createLogger("FinalResultScreen");

const screens = [
  {
    id: "summaryPage",
    label: "endResult.menuBar.summary",
    icon: "trophy-fill",
  },
  {
    id: "electionMap",
    label: "endResult.menuBar.electionMap",
    icon: "map-fill",
  },
  {
    id: "statistics",
    label: "endResult.menuBar.statistics",
    icon: "bar-chart-fill",
  },
  { id: "history", label: "endResult.menuBar.history", icon: "clock-history" },
] as const;

const mayoralScreens = [
  screens[0],
  screens[1],
  {
    id: "districts",
    label: "endResult.menuBar.districts",
    icon: "list-ol",
  },
  {
    id: "achievements",
    label: "endResult.menuBar.achivements",
    icon: "award-fill",
  },
  screens[3],
] as const;

const earlyEndScreens = [screens[0], screens[3]] as const;

const raceScreen = {
  id: "race",
  label: "endResult.menuBar.race",
  icon: "person-badge-fill",
} as const;

type ActiveScreen =
  | (typeof screens)[number]["id"]
  | (typeof mayoralScreens)[number]["id"]
  | typeof raceScreen.id;

export function FinalResultScreen() {
  const { results, config } = useLoaderData();
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>("summaryPage");
  const [confirmAction, setConfirmAction] = useState<
    "restart" | "campaignSelector" | null
  >(null);
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const stateEngine = container.resolve(StateEngine);
  const history = stateEngine.getHistory();
  const t = useTranslate();
  const { goToCampaignSelector } = useNavigation();
  const state = stateEngine.getCampaignState();
  const mayoralResult = results.mayoralResult;
  const sideConfig = forPlayerSide(config, state?.playerSide);
  const race = state?.earlyEnd
    ? undefined
    : state && buildRaceViews(state, sideConfig)[0];
  const visibleScreens = state?.earlyEnd
    ? earlyEndScreens
    : mayoralResult
      ? mayoralScreens
      : race
        ? [screens[0], raceScreen, ...screens.slice(1)]
        : screens;
  const campaignId = state?.activeCampaignId;
  const [shareCard, setShareCard] = useState<ShareCardData | null>(null);
  const openShare = () => {
        if (!state || !campaignId || state.earlyEnd) return;
    const card = buildShareCard({
      results,
      config,
      state,
      history: history ?? [],
      campaignId,
      origin: window.location.origin,
      locale: i18next.language || "hu",
      t,
    });
    setShareCard(card);
    track("result_share_opened", {
      ...getRunProperties(
        stateEngine.getSessionId(),
        campaignId,
        state.playerSide,
      ),
      outcome: card.outcome,
    });
  };
  const summary = mayoralResult ? (
    <MayoralSummaryPage mayoralResult={mayoralResult} config={config} />
  ) : (
    <SummaryPage results={results} />
  );

  // check the result of `_other`, which aggregates party-list votes cast for minor/other parties
  // `_other` is not an actual party and should not be displayed in the UI
  inspectResults(results);

  return (
    <GameChrome config={config} state={state ?? undefined}>
      {confirmAction === "restart" && (
        <ConfirmRestartModal
          onCancel={() => setConfirmAction(null)}
          onConfirm={() => stateEngine.clearGameState("restart")}
        />
      )}
      {confirmAction === "campaignSelector" && (
        <ConfirmCampaignSelectorModal
          onCancel={() => setConfirmAction(null)}
          onConfirm={goToCampaignSelector}
        />
      )}
      {shareCard && campaignId && (
        <ShareResultDialog
          card={shareCard}
          onClose={() => setShareCard(null)}
          onShared={(channel) =>
            track("result_shared", {
              ...getRunProperties(
                stateEngine.getSessionId(),
                campaignId,
                state?.playerSide,
              ),
              outcome: shareCard.outcome,
              channel,
            })
          }
        />
      )}
      <div className="m-2 flex flex-col flex-1 min-h-0 min-w-0 md:flex-none">
        <div className="bg-[#0f172a] p-3 md:p-5 rounded-xl border border-slate-200/65 flex flex-col flex-1 min-h-0 min-w-0 md:flex-none">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            {isDesktop && (
              <div className="flex gap-2">
                {visibleScreens.map((screen) => {
                  return (
                    <Button
                      key={screen.id}
                      variant="tab"
                      selected={activeScreen === screen.id}
                      onClick={() => setActiveScreen(screen.id)}
                    >
                      <Button.Icon name={screen.icon} />
                      <Button.Text>{t(screen.label)}</Button.Text>
                    </Button>
                  );
                })}
              </div>
            )}
            <div className="flex flex-wrap gap-2 ml-auto">
              <Button
                variant="tertiary"
                onClick={() => setConfirmAction("campaignSelector")}
              >
                <Button.Text>
                  {t("endResult.actions.otherCampaign")}
                </Button.Text>
              </Button>
              <Button
                variant="tertiary"
                onClick={() => setConfirmAction("restart")}
              >
                <Button.Icon name="arrow-counterclockwise" />
                <Button.Text>{t("endResult.actions.replay")}</Button.Text>
              </Button>
                            {state && !state.earlyEnd && campaignId && (
                <Button onClick={openShare} testId="shareResult">
                  <Button.Icon name="share-fill" />
                  <Button.Text>{t("endResult.actions.share")}</Button.Text>
                </Button>
              )}
            </div>
          </div>
          <div
            key={activeScreen}
            className={classNames(
              "flex-1 min-h-0 min-w-0 md:flex-none md:h-[620px] w-full md:w-[1100px] mb-3 overflow-y-auto overflow-x-hidden",
              // The summary story can run longer than the fixed panel.
              activeScreen !== "summaryPage" && "md:overflow-visible",
            )}
          >
            {activeScreen === "statistics" && (
              <Statistics results={results} config={config} />
            )}
            {activeScreen === "districts" && mayoralResult && (
              <MayoralDistrictTable
                mayoralResult={mayoralResult}
                config={config}
              />
            )}
            {activeScreen === "achievements" && (
              <Achievements state={state} config={config} />
            )}
            {activeScreen === "summaryPage" && summary}
            {activeScreen === "race" && race && state && (
              <RaceResultPage race={race} state={state} config={sideConfig} />
            )}
            {activeScreen === "electionMap" && (
              <ElectionMap config={config} mayoralResult={mayoralResult} />
            )}
            {activeScreen === "history" && (
              <TurnHistory
                history={history}
                config={config}
                playerSideId={state?.playerSide?.partyId}
                playerCandidateId={state?.playerSide?.candidateId}
              />
            )}
          </div>
          {!isDesktop && (
            <nav
              style={{
                gridTemplateColumns: `repeat(${visibleScreens.length}, minmax(0, 1fr))`,
              }}
              className="grid shrink-0 gap-1 border-t border-slate-700 pt-2 pb-[env(safe-area-inset-bottom)]"
            >
              {visibleScreens.map((screen) => (
                <button
                  key={screen.id}
                  type="button"
                  aria-current={activeScreen === screen.id ? "true" : undefined}
                  onClick={() => setActiveScreen(screen.id)}
                  className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-semibold leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${activeScreen === screen.id ? "bg-blue-500/15 text-blue-300" : "text-slate-400"}`}
                >
                  <Icon name={screen.icon} size={20} />
                  <span>{t(screen.label)}</span>
                </button>
              ))}
            </nav>
          )}
        </div>
      </div>
    </GameChrome>
  );
}

function inspectResults(results: FinalResults) {
  const otherPercentage = results.percentages.partyListResults["_other"];
  const otherVoteCount = results.totals.partyListResults["_other"];
  if (otherPercentage > 0.01) {
    log.warn(
      "the _other vote share is greater than 1%. This is not necessarily an error, but check the campaign configuration if this was not intended.",
      {
        otherPercentage,
        otherVoteCount,
      },
    );
  }
}
