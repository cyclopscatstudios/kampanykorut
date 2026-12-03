import type { FirstRoundOverview } from "@shared/domain";
import type { DistrictPoligon, RawParty } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Tooltip } from "@shared/ui/Tooltip";
import classNames from "classnames";
import { t } from "i18next";
import { type ReactNode, useRef, useState } from "react";
import type { SecondRoundPlan } from "../../../logic/application/hooks/useSecondRoundPlan";
import { BargainingStep } from "./BargainingPanel";

const CARD = "rounded-md border border-white/10 bg-blue-400/10";

export function RoundBreakScreen({
  plan,
  parties,
  districts,
  capitalCity,
  onContinue,
}: {
  plan: SecondRoundPlan;
  parties: RawParty[];
  districts: DistrictPoligon[];
  capitalCity: DistrictPoligon[];
  onContinue: () => void;
}) {
  const [step, setStep] = useState<"summary" | "bargain">("summary");
  const canBargain = plan.rows.length > 0 || plan.partners.length > 0;
  const bargaining = step === "bargain" && canBargain;
  const scroller = useRef<HTMLDivElement>(null);
  const toBargain = () => {
    setStep("bargain");
    scroller.current?.scrollTo?.({ top: 0 });
  };

  return (
    <div ref={scroller} className="h-full w-full overflow-y-auto">
      <div
        className="mx-auto flex w-full max-w-[1200px] flex-col px-4 py-4 text-slate-50 md:px-10 md:py-6"
        data-testid="roundBreakScreen"
      >
        <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
          <h1 className="m-0 text-2xl font-bold tracking-tight text-slate-50 md:text-[28px]">
            {t(bargaining ? "roundBreak.label" : "roundBreak.firstRound")}
          </h1>
          {bargaining && (
            <Tooltip content={t("roundBreak.bargainHint")}>
              <span className="text-sm text-slate-400">
                {t("roundBreak.bargainSubtitle")}
              </span>
            </Tooltip>
          )}
        </div>
        {bargaining ? (
          <BargainingStep
            plan={plan}
            parties={parties}
            districts={districts}
            capitalCity={capitalCity}
            onFinish={onContinue}
          />
        ) : (
          <FirstRoundStep
            overview={plan.overview}
            parties={parties}
            player={plan.player}
            onNext={canBargain ? toBargain : onContinue}
            canBargain={canBargain}
          />
        )}
      </div>
    </div>
  );
}

function FirstRoundStep({
  overview,
  parties,
  player,
  canBargain,
  onNext,
}: {
  overview: FirstRoundOverview;
  parties: RawParty[];
  player: string;
  canBargain: boolean;
  onNext: () => void;
}) {
  const party = (id: string) => parties.find((p) => p.id === id);
  const maxPercent = Math.max(
    overview.threshold * 2,
    ...overview.lists.map((l) => l.percent),
  );
  const width = (percent: number) => `${(percent / maxPercent) * 100}%`;

  return (
    <>
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
        <StatCard
          icon={<TurnoutIcon />}
          value={`${overview.turnout.toFixed(1).replace(".", ",")}%`}
          label={t("roundBreak.turnout")}
          hint={t("roundBreak.turnoutHint", {
            percent: overview.validTurnout,
          })}
          testId="statTurnout"
        />
        <StatCard
          icon={<DecidedIcon />}
          value={overview.decided}
          of={overview.districts}
          label={t("roundBreak.decidedLabel", { won: overview.won })}
          hint={t("roundBreak.decidedHint")}
          testId="statDecided"
        />
        <StatCard
          icon={<RunoffIcon />}
          value={overview.inRunoff}
          of={overview.runoffs}
          label={t("roundBreak.inRunoff")}
          hint={t("roundBreak.inRunoffHint", { percent: overview.qualify })}
          testId="statRunoffs"
        />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 md:mt-4 md:grid-cols-[7fr_5fr] md:gap-4">
        <section className={classNames(CARD, "px-5 py-4 md:px-6 md:py-5")}>
          <div className="flex items-center justify-between">
            <h2 className="m-0 text-lg font-bold">
              {t("roundBreak.territorialList")}
            </h2>
            <span className="text-xs text-slate-400">
              {t("roundBreak.final")}
            </span>
          </div>
          <div className="mt-5 grid grid-cols-[64px_1fr_48px_40px] items-center gap-x-2.5 gap-y-2 md:grid-cols-[80px_1fr_56px_56px]">
            {overview.lists.map((list, i) => (
              <div key={list.party} className="contents">
                <span
                  className={classNames(
                    "truncate text-[13px] font-semibold",
                    list.party === player ? "text-slate-50" : "text-slate-300",
                    !list.passed && "opacity-60",
                  )}
                >
                  {party(list.party)?.name ?? list.party}
                </span>
                <div className="relative h-3.5">
                  <div
                    className="h-3.5 rounded-sm"
                    style={{
                      width: width(list.percent),
                      backgroundColor: party(list.party)?.color ?? "#64748b",
                      opacity: list.passed ? 1 : 0.4,
                    }}
                  />
                  {overview.threshold > 0 && (
                    <span
                      className="absolute -top-1.5 -bottom-1.5 border-l-2 border-dashed border-amber-400"
                      style={{ left: width(overview.threshold) }}
                    >
                      {i === 0 && (
                        <span className="absolute -top-5 -translate-x-1/2 text-[11px] font-bold text-amber-400">
                          {overview.threshold}%
                        </span>
                      )}
                    </span>
                  )}
                </div>
                <span className="text-right text-[13px] text-slate-300">
                  {list.percent.toFixed(1).replace(".", ",")}%
                </span>
                <span className="text-right text-sm font-bold">
                  {list.seats}
                </span>
              </div>
            ))}
          </div>
          {overview.unfilled > 0 && (
            <Tooltip content={t("roundBreak.unfilledHint")}>
              <span className="mt-4 inline-flex h-9 items-center gap-2.5 rounded-full bg-amber-400/12 px-3 text-[13px] font-semibold text-amber-200">
                <ArrowIcon />
                {t("roundBreak.unfilled", { count: overview.unfilled })}
              </span>
            </Tooltip>
          )}
        </section>

        <section
          className={classNames(
            CARD,
            "flex flex-col gap-4 px-5 py-4 md:px-6 md:py-5",
          )}
        >
          <h2 className="m-0 text-lg font-bold">{t("roundBreak.next")}</h2>
          <div className="flex flex-1 flex-col gap-3.5">
            {canBargain && (
              <NextItem
                icon={<SwapIcon />}
                title={t("roundBreak.nextBargain")}
                text={t("roundBreak.nextBargainText")}
              />
            )}
            <NextItem
              icon={<QuestionIcon />}
              title={t("roundBreak.nextQuestions")}
              text={t("roundBreak.nextQuestionsText")}
            />
            <NextItem
              icon={<BallotIcon />}
              title={t("roundBreak.nextRound")}
              text={t("roundBreak.nextRoundText")}
            />
          </div>
          <Button
            size="lg"
            block
            onClick={onNext}
            testId={canBargain ? "roundBreakToBargain" : "roundBreakContinue"}
          >
            <Button.Text>
              {t(canBargain ? "roundBreak.toBargain" : "roundBreak.continue")}
            </Button.Text>
            <Button.Icon name="arrow-right" />
          </Button>
        </section>
      </div>
    </>
  );
}

function StatCard({
  icon,
  value,
  of,
  label,
  hint,
  testId,
}: {
  icon: ReactNode;
  value: ReactNode;
  of?: number;
  label: string;
  hint: string;
  testId: string;
}) {
  return (
    <Tooltip content={hint} block>
      <div
        className={classNames(
          CARD,
          "flex items-center gap-4 px-5 py-3.5 md:h-28 md:py-0",
        )}
        data-testid={testId}
      >
        {icon}
        <div>
          <div className="text-[28px] font-bold leading-tight md:text-[32px]">
            {value}
            {of !== undefined && (
              <span className="text-lg text-slate-400"> / {of}</span>
            )}
          </div>
          <div className="text-[13px] text-slate-400">{label}</div>
        </div>
      </div>
    </Tooltip>
  );
}

function NextItem({
  icon,
  title,
  text,
}: {
  icon: ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="flex items-center gap-3.5">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-400/18">
        {icon}
      </div>
      <div>
        <div className="text-[15px] font-bold">{title}</div>
        <div className="text-[13px] text-slate-400">{text}</div>
      </div>
    </div>
  );
}

const stroke = {
  fill: "none",
  stroke: "#93c5fd",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

function TurnoutIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      <rect x="10" y="16" width="28" height="24" rx="3" {...stroke} />
      <path d="M17 16V9h14v7 M19 24h10" {...stroke} strokeWidth={2.5} />
    </svg>
  );
}

function DecidedIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="17" fill="#3f8f4f" />
      <path
        d="M16 24l6 6 11-12"
        stroke="#fff"
        strokeWidth="3.5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function RunoffIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      <path
        d="M8 34h10l6-10 6 10h10"
        stroke="#fbbf24"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="14" r="6" fill="#fbbf24" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14 M13 6l6 6-6 6" {...stroke} stroke="currentColor" />
    </svg>
  );
}

function SwapIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 11l-4 4 4 4 M3 15h12 M17 13l4-4-4-4 M21 9H9" {...stroke} />
    </svg>
  );
}

function QuestionIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 5h16v11H9l-5 4z M9 10h6" {...stroke} />
    </svg>
  );
}

function BallotIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 4h12v16H6z M9 9l2 2 4-4 M9 15h6" {...stroke} />
    </svg>
  );
}
