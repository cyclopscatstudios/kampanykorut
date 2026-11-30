import { StateEngine } from "@logic/application";
import { useSettings } from "@logic/application/hooks/useSettings";
import { track } from "@logic/infra/posthog/track";
import {
  getMajorityThresholds,
  getParliamentaryConfig,
  getSelectedFocusIds,
  getTotalTurns,
  isProportionalElection,
} from "@shared/domain";
import type { CampaignConfig, CampaignState } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import classNames from "classnames";
import { t } from "i18next";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { container } from "tsyringe";
import { useMediaQuery } from "usehooks-ts";
import { useNavigation } from "../../../hooks/navigationHook";
import {
  type Box,
  type BubblePlacement,
  clipToViewport,
  placeBubble,
} from "./tutorialPlacement";
import {
  type TutorialRun,
  tutorialStore,
  useTutorialRun,
} from "./tutorialStore";
import {
  findStepOnPage,
  getFollowUpTour,
  TUTORIAL_TOURS,
  type TutorialPage,
  type TutorialStep,
} from "./tutorialTours";

function stepCopy(
  key: string,
  part: "title" | "text" | "detail",
  values: TutorialCopy,
): string {
  return String(t(`tutorial.steps.${key}.${part}` as never, values as never));
}

const MISSING_TARGET_MS = 1200;
const PAGE_CHANGE_GRACE_MS = 800;
const SPOT_PADDING = 6;
const BUBBLE_WIDTH = 320;

interface TutorialOverlayProps {
  page: TutorialPage;
  state?: CampaignState;
  config?: CampaignConfig;
}

export function TutorialOverlay({ page, state, config }: TutorialOverlayProps) {
  const run = useTutorialRun();
  if (!run || !state || !config) {
    return null;
  }
  return (
    <ActiveTutorial
      key={`${run.tour}-${run.index}`}
      run={run}
      page={page}
      state={state}
      config={config}
    />
  );
}

interface ActiveTutorialProps {
  run: TutorialRun;
  page: TutorialPage;
  state: CampaignState;
  config: CampaignConfig;
}

function ActiveTutorial({ run, page, state, config }: ActiveTutorialProps) {
  const steps = TUTORIAL_TOURS[run.tour];
  const step = steps[run.index];
  const { settings, updateSettings } = useSettings();
  const { goToCampaign, goToPoliticalDashboard } = useNavigation();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const copy = useTutorialCopy(state, config);

  const close = (outcome: "completed" | "skipped") => {
    const seen = { ...settings.tutorialSeen, [run.tour]: true };
    const followUp = getFollowUpTour(run.tour);
    if (outcome === "skipped" && followUp) {
      seen[followUp] = true;
    }
    updateSettings({ tutorialSeen: seen });
    track("tutorial_closed", {
      tour: run.tour,
      outcome,
      step: step?.id ?? "end",
      campaign_id: state.activeCampaignId,
    });
    tutorialStore.stop();
  };

  const isPastEnd = !step;
  useEffect(() => {
    if (isPastEnd) close("completed");
  });

  const isOtherPage = Boolean(step) && step.page !== page;
  useEffect(() => {
    if (!isOtherPage) return;
    const timer = setTimeout(() => {
      const index = findStepOnPage(steps, run.index, page);
      if (index === undefined) {
        close("completed");
      } else {
        tutorialStore.goTo(index);
      }
    }, PAGE_CHANGE_GRACE_MS);
    return () => clearTimeout(timer);
  }, [isOtherPage, page, run.index]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close("skipped");
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });

  if (isPastEnd || isOtherPage) {
    return null;
  }

  const sessionId = container.resolve(StateEngine).getSessionId();
  const isLast = run.index >= steps.length - 1;
  const next = () => {
    if (step.action === "openDashboard") {
      goToPoliticalDashboard(state.activeCampaignId, sessionId);
    } else if (step.action === "closeDashboard") {
      goToCampaign(state.activeCampaignId, sessionId);
    }
    if (isLast) {
      close("completed");
    } else {
      tutorialStore.next();
    }
  };

  if (!step.target) {
    return createPortal(
      <TutorialWelcome
        strategic={run.tour === "strategic"}
        copy={copy}
        isDesktop={isDesktop}
        onStart={next}
        onSkip={() => close("skipped")}
      />,
      document.body,
    );
  }

  const previous = steps[run.index - 1];
  const targeted = steps.filter((s) => s.target);
  return createPortal(
    <TutorialSpotlight
      step={step}
      onMissing={() => {
        if (run.direction < 0 && previous?.target) {
          tutorialStore.goTo(run.index - 1, -1);
        } else {
          tutorialStore.goTo(run.index + 1);
        }
      }}
    >
      {(placementTarget) => (
        <TutorialBubble
          step={step}
          copyKey={step.id === "regions" && !copy.seats ? "district" : step.id}
          copy={copy}
          target={placementTarget}
          position={targeted.indexOf(step)}
          total={targeted.length}
          ready={
            step.waitFor !== "focusSelected" ||
            getSelectedFocusIds(state).length > 0
          }
          nextLabel={
            isLast
              ? t("tutorial.buttons.done")
              : step.action === "openDashboard"
                ? t("tutorial.buttons.open")
                : t("tutorial.buttons.next")
          }
          canGoBack={Boolean(previous?.target) && previous?.page === step.page}
          onNext={next}
          onBack={() => tutorialStore.back()}
          onSkip={() => close("skipped")}
        />
      )}
    </TutorialSpotlight>,
    document.body,
  );
}

export interface TutorialCopy {
  [key: string]: string | number | undefined;
  turns: number;
  year: string;
  leader?: string;
  seats?: number;
  listSeats?: number;
  regionalSeats?: number;
  majority?: number;
}

function useTutorialCopy(
  state: CampaignState,
  config: CampaignConfig,
): TutorialCopy {
  const electionConfig = config.electionConfig;
  const parliamentary = getParliamentaryConfig(electionConfig);
  const proportional =
    parliamentary && isProportionalElection(parliamentary)
      ? parliamentary
      : undefined;
  const leader = electionConfig.parties.find(
    (party) => party.id === state.playerSide?.partyId,
  )?.leader;
  return {
    turns: getTotalTurns(state, config),
    year: String(electionConfig.year ?? ""),
    leader,
    seats: proportional?.allSeats,
    listSeats: proportional?.listSeats,
    regionalSeats: proportional
      ? proportional.allSeats - proportional.listSeats
      : undefined,
    majority: proportional
      ? getMajorityThresholds(proportional.allSeats).simple
      : undefined,
  };
}

function findTarget(id: string): HTMLElement | undefined {
  return Array.from(
    document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`),
  ).find((element) => {
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function getViewport() {
  return { width: window.innerWidth, height: window.innerHeight };
}

function TutorialSpotlight({
  step,
  onMissing,
  children,
}: {
  step: TutorialStep;
  onMissing: () => void;
  children: (target: Box) => ReactNode;
}) {
  const [rect, setRect] = useState<Box | null>(null);
  const onMissingRef = useRef(onMissing);
  useLayoutEffect(() => {
    onMissingRef.current = onMissing;
  });

  useEffect(() => {
    const id = step.target;
    if (!id) return;
    const startedAt = performance.now();
    let found = false;
    let last = "";
    let frame = 0;
    const tick = () => {
      const element = findTarget(id);
      if (element) {
        if (!found) {
          element.scrollIntoView({ block: "nearest", inline: "nearest" });
          found = true;
        }
        const r = element.getBoundingClientRect();
        const box = clipToViewport(
          {
            top: r.top - SPOT_PADDING,
            left: r.left - SPOT_PADDING,
            width: r.width + SPOT_PADDING * 2,
            height: r.height + SPOT_PADDING * 2,
          },
          getViewport(),
        );
        const key = `${box.top}|${box.left}|${box.width}|${box.height}`;
        if (key !== last) {
          last = key;
          setRect(box);
        }
      } else if (!found && performance.now() - startedAt > MISSING_TARGET_MS) {
        onMissingRef.current();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [step.target]);

  if (!rect) {
    return <div className="fixed inset-0 z-[70]" aria-hidden="true" />;
  }

  const viewport = getViewport();
  const blockers: CSSProperties[] = [
    { top: 0, left: 0, width: viewport.width, height: rect.top },
    {
      top: rect.top + rect.height,
      left: 0,
      width: viewport.width,
      height: Math.max(0, viewport.height - rect.top - rect.height),
    },
    { top: rect.top, left: 0, width: rect.left, height: rect.height },
    {
      top: rect.top,
      left: rect.left + rect.width,
      width: Math.max(0, viewport.width - rect.left - rect.width),
      height: rect.height,
    },
  ];
  if (!step.waitFor) {
    blockers.push({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    });
  }

  return (
    <div className="fixed inset-0 z-[70] pointer-events-none">
      <div
        aria-hidden="true"
        className="fixed rounded-xl ring-3 ring-blue-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.72)] transition-all duration-200 ease-out"
        style={rect}
      />
      {blockers.map((style, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="fixed pointer-events-auto"
          style={style}
        />
      ))}
      {children(rect)}
    </div>
  );
}

function TutorialBubble({
  step,
  copyKey,
  copy,
  target,
  position,
  total,
  ready,
  nextLabel,
  canGoBack,
  onNext,
  onBack,
  onSkip,
}: {
  step: TutorialStep;
  copyKey: string;
  copy: TutorialCopy;
  target: Box;
  position: number;
  total: number;
  ready: boolean;
  nextLabel: string;
  canGoBack: boolean;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  const bubbleRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: BUBBLE_WIDTH, height: 190 });
  const [showDetail, setShowDetail] = useState(false);
  const viewport = getViewport();
  const width = Math.min(BUBBLE_WIDTH, viewport.width - 24);

  useLayoutEffect(() => {
    const element = bubbleRef.current;
    if (!element) return;
    const height = element.offsetHeight;
    if (height !== size.height || width !== size.width) {
      setSize({ width, height });
    }
  });

  useEffect(() => {
    nextRef.current?.querySelector("button")?.focus();
  }, []);

  const placement = placeBubble(target, size, viewport);
  const titleId = `tutorial-${step.id}-title`;
  const detail = stepCopy(copyKey, "detail", copy);

  return (
    <div
      ref={bubbleRef}
      role="dialog"
      aria-labelledby={titleId}
      data-testid="tutorialBubble"
      className="fixed pointer-events-auto flex flex-col gap-3 rounded-xl border border-[#4462aa] bg-[#161e30] p-4 shadow-[0_18px_48px_rgba(0,0,0,0.55)]"
      style={{ top: placement.top, left: placement.left, width }}
    >
      <BubbleArrow placement={placement} />
      <div className="flex items-center gap-3">
        <span
          className={classNames(
            "flex size-10 shrink-0 items-center justify-center rounded-[10px]",
            step.accent ? "bg-amber-600" : "bg-brand-600",
          )}
        >
          <Icon name={step.icon} size={20} color="white" />
        </span>
        <h2
          id={titleId}
          className="m-0 flex-1 text-base font-bold leading-5 text-slate-50"
        >
          {stepCopy(copyKey, "title", copy)}
        </h2>
        <button
          type="button"
          aria-label={t("tutorial.buttons.details")}
          aria-expanded={showDetail}
          onMouseEnter={() => setShowDetail(true)}
          onMouseLeave={() => setShowDetail(false)}
          onClick={() => setShowDetail((value) => !value)}
          className="flex size-8 shrink-0 cursor-help items-center justify-center rounded-full bg-slate-400/12 text-slate-300 hover:text-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <Icon name="info-lg" size={16} color="currentColor" />
        </button>
      </div>
      <p className="m-0 text-sm leading-5 text-slate-300">
        {stepCopy(copyKey, "text", copy)}
      </p>
      {showDetail && (
        <p className="m-0 rounded-md bg-slate-50 px-3 py-2.5 text-[13px] leading-[19px] text-slate-900">
          {detail}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <span
          className="flex items-center gap-1"
          aria-label={t("tutorial.progress", {
            current: position + 1,
            total,
          })}
          role="img"
        >
          {Array.from({ length: total }, (_, index) => (
            <span
              key={index}
              className={classNames(
                "h-1.5 rounded-full",
                index === position
                  ? "w-4 bg-blue-400"
                  : index < position
                    ? "w-1.5 bg-blue-400/50"
                    : "w-1.5 bg-slate-400/35",
              )}
            />
          ))}
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            variant="link"
            size="sm"
            onClick={onSkip}
            testId="tutorialSkip"
          >
            <Button.Text>{t("tutorial.buttons.skip")}</Button.Text>
          </Button>
          {canGoBack && (
            <Button
              variant="tertiary"
              size="sm"
              iconOnly
              aria-label={t("tutorial.buttons.back")}
              onClick={onBack}
            >
              <Button.Icon name="arrow-left" />
            </Button>
          )}
          <div ref={nextRef}>
            <Button
              size="sm"
              onClick={onNext}
              disabled={!ready}
              testId="tutorialNext"
            >
              <Button.Text>{nextLabel}</Button.Text>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function BubbleArrow({ placement }: { placement: BubblePlacement }) {
  if (placement.side === "over") return null;
  const base = "absolute size-3.5 rotate-45 bg-[#161e30] border-[#4462aa]";
  const style: CSSProperties =
    placement.side === "bottom" || placement.side === "top"
      ? { left: placement.arrowOffset - 7 }
      : { top: placement.arrowOffset - 7 };
  const sideClass = {
    bottom: "-top-2 border-l border-t",
    top: "-bottom-2 border-r border-b",
    right: "-left-2 border-l border-b",
    left: "-right-2 border-r border-t",
  }[placement.side];
  return (
    <span
      aria-hidden="true"
      className={classNames(base, sideClass)}
      style={style}
    />
  );
}

function TutorialWelcome({
  strategic,
  copy,
  isDesktop,
  onStart,
  onSkip,
}: {
  strategic: boolean;
  copy: TutorialCopy;
  isDesktop: boolean;
  onStart: () => void;
  onSkip: () => void;
}) {
  const startRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    startRef.current?.querySelector("button")?.focus();
  }, []);

  const items = strategic
    ? [
        {
          key: "focus",
          icon: (
            <Icon name="signpost-split-fill" size={24} color="currentColor" />
          ),
          tone: "bg-amber-400/15 text-amber-300",
        },
        {
          key: copy.seats ? "regions" : "district",
          icon: <Icon name="geo-alt-fill" size={24} color="currentColor" />,
          tone: "bg-blue-400/15 text-blue-300",
        },
        copy.majority
          ? {
              key: "majority",
              icon: (
                <span className="text-base font-extrabold">
                  {copy.majority}
                </span>
              ),
              tone: "bg-yellow-400/15 text-yellow-300",
              hint: t("tutorial.welcome.majorityHint", copy),
            }
          : {
              key: "win",
              icon: <Icon name="trophy-fill" size={24} color="currentColor" />,
              tone: "bg-yellow-400/15 text-yellow-300",
            },
      ]
    : [
        {
          key: "district",
          icon: <Icon name="geo-alt-fill" size={24} color="currentColor" />,
          tone: "bg-blue-400/15 text-blue-300",
        },
        {
          key: "answer",
          icon: (
            <Icon name="chat-left-text-fill" size={24} color="currentColor" />
          ),
          tone: "bg-blue-400/15 text-blue-300",
        },
        {
          key: "win",
          icon: <Icon name="trophy-fill" size={24} color="currentColor" />,
          tone: "bg-yellow-400/15 text-yellow-300",
        },
      ];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/72 p-4">
      <div
        role="dialog"
        aria-labelledby="tutorial-welcome-title"
        data-testid="tutorialWelcome"
        className="flex w-full max-w-[480px] flex-col items-center gap-4 rounded-xl border border-[#4462aa] bg-[#161e30] p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
      >
        {strategic && (
          <span className="rounded-full bg-amber-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-950">
            {t("tutorial.welcome.strategicTag", copy)}
          </span>
        )}
        <div>
          <h2
            id="tutorial-welcome-title"
            className="m-0 text-2xl font-bold tracking-tight text-slate-50"
          >
            {strategic
              ? copy.leader
                ? t("tutorial.welcome.strategicTitleLeader", copy)
                : t("tutorial.welcome.strategicTitle")
              : t("tutorial.welcome.title")}
          </h2>
          <p className="m-0 mt-2 text-[15px] leading-[22px] text-slate-300">
            {strategic
              ? t("tutorial.welcome.strategicSubtitle")
              : t("tutorial.welcome.subtitle")}
          </p>
        </div>
        <ol className="m-0 grid w-full list-none grid-cols-3 gap-2 p-0">
          {items.map((item) => (
            <li
              key={item.key}
              className="flex flex-col items-center gap-2"
              title={"hint" in item ? item.hint : undefined}
            >
              <span
                className={classNames(
                  "flex size-12 items-center justify-center rounded-xl",
                  item.tone,
                )}
              >
                {item.icon}
              </span>
              <span className="text-[13px] font-bold leading-4 text-slate-50">
                {t(`tutorial.welcome.items.${item.key}` as never)}
              </span>
            </li>
          ))}
        </ol>
        <div className="flex w-full flex-col-reverse gap-2 md:flex-row">
          <Button
            variant="tertiary"
            block
            onClick={onSkip}
            className="md:flex-1"
            testId="tutorialWelcomeSkip"
          >
            <Button.Text>{t("tutorial.buttons.skip")}</Button.Text>
          </Button>
          <div ref={startRef} className="md:flex-[1.4]">
            <Button block onClick={onStart} testId="tutorialStart">
              <Button.Text>{t("tutorial.buttons.start")}</Button.Text>
              <Button.Icon name="arrow-right" />
            </Button>
          </div>
        </div>
        <p className="m-0 text-xs text-slate-400">
          {isDesktop
            ? t("tutorial.welcome.hintDesktop")
            : t("tutorial.welcome.hintMobile")}
        </p>
      </div>
    </div>
  );
}
