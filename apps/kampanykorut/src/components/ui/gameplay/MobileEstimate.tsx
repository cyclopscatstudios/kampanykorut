import type { RaceView } from "@shared/domain";
import { CandidateListData, RawParty } from "@shared/types";
import { Icon } from "@shared/ui/Icon";
import classNames from "classnames";
import { t } from "i18next";
import { useState } from "react";
import { CandidateRow, EstimateHelp, StatusTag } from "./DistrictEstimate";
import {
  Estimate,
  EstimateScope,
  getBarScale,
  getScopedEstimate,
} from "./districtEstimate.utils";
import { getDistrictTitle } from "./districtInsight.utils";
import type { SwingFactor } from "./swingFactor.utils";
import { districtKey, type VisitChange } from "./visitChange.utils";

const TOSSUP_COLOR = "#cbd5e1";

interface MobileEstimateProps {
  district?: CandidateListData;
  swingFactor: SwingFactor;
  parties: RawParty[];
  nationalPercentages?: Record<string, number>;
  isCityMap: boolean;
  visitChange?: VisitChange;
    race?: RaceView;
}

export function CollapsibleEstimate({
  district,
  swingFactor,
  parties,
  nationalPercentages,
  isCityMap,
  visitChange,
    race,
}: MobileEstimateProps) {
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<EstimateScope>("district");
    const activeScope: EstimateScope =
        scope === "race" && !race ? "district" : scope;
  const summary = getScopedEstimate({
    scope: "district",
    district,
    swingFactor,
    parties,
  });

  if (!summary && !nationalPercentages) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3.5 rounded-[10px] border border-blue-50/12 bg-slate-900/35 px-3.5 py-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        data-testid="mobileEstimateToggle"
        className="flex cursor-pointer flex-col gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-md"
      >
        <span className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-slate-50">
            {t("estimatePanel.mobile.title")}
          </span>
          <span className="flex min-w-0 items-center gap-2.5">
            {summary && !open && <SummaryLabel estimate={summary} />}
            {open && summary && (
              <StatusTag estimate={summary} isNational={false} />
            )}
            <Icon
              name="chevron-down"
              size="xs"
              color="lightBlue"
              className={classNames("transition-transform duration-150", {
                "rotate-180": open,
              })}
            />
          </span>
        </span>
        {summary && !open && <ShareBar estimate={summary} />}
      </button>

      {open && (
        <>
          <ScopeSwitch
                        scope={activeScope}
            onChange={setScope}
            isCityMap={isCityMap}
                        hasRace={Boolean(race)}
          />
          <EstimateBody
                        scope={activeScope}
            district={district}
            swingFactor={swingFactor}
            parties={parties}
            nationalPercentages={nationalPercentages}
            visitChange={visitChange}
                        race={race}
          />
        </>
      )}
    </div>
  );
}

export function EstimateSheetContent({
  district,
  swingFactor,
  parties,
  nationalPercentages,
  isCityMap,
  visitChange,
    race,
  isMayoral,
  onClose,
}: MobileEstimateProps & { isMayoral: boolean; onClose: () => void }) {
  const [scope, setScope] = useState<EstimateScope>(
    district ? "district" : "national",
  );
    const activeScope: EstimateScope =
        scope === "race" && !race ? "national" : scope;
  const estimate = getScopedEstimate({
        scope: activeScope,
    district,
    swingFactor,
    parties,
    nationalPercentages,
        race,
  });
    const isRace = activeScope === "race";
    const isNational = activeScope === "national";

    const title = isRace
        ? race?.title
        : isNational
            ? t(isCityMap ? "estimatePanel.cityTitle" : "estimatePanel.nationalTitle")
            : district && getDistrictTitle(district, isCityMap);
    const subtitle = isRace
        ? t("estimatePanel.raceSubtitle")
        : isNational
            ? t(
                isCityMap
                    ? "estimatePanel.citySubtitle"
                    : "estimatePanel.nationalSubtitle",
            )
            : t("estimatePanel.districtSubtitle");

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xl font-bold tracking-[-0.3px] text-slate-100">
            {title}
          </div>
          <div className="mt-0.5 text-xs text-slate-300">{subtitle}</div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("bottomSheet.close")}
          className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-400/10 text-slate-300 ring-1 ring-inset ring-slate-400/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <Icon name="x-lg" size={14} color="currentColor" />
        </button>
      </div>
      {estimate && (
        <div className="-mt-1">
          <StatusTag
            estimate={estimate}
                        isNational={isNational || isRace}
                        isMayoral={isMayoral || isRace}
          />
        </div>
      )}
      <ScopeSwitch
                scope={activeScope}
        onChange={setScope}
        isCityMap={isCityMap}
        districtDisabled={!district}
                hasRace={Boolean(race)}
      />
      <EstimateBody
                scope={activeScope}
        district={district}
        swingFactor={swingFactor}
        parties={parties}
        nationalPercentages={nationalPercentages}
        visitChange={visitChange}
                race={race}
      />
      {!district && (
        <p className="text-center text-xs text-slate-300">
          {t(
            isCityMap
              ? "estimatePanel.mobile.tapCityDistrict"
              : "estimatePanel.mobile.tapDistrict",
          )}
        </p>
      )}
    </div>
  );
}

function EstimateBody({
  scope,
  district,
  swingFactor,
  parties,
  nationalPercentages,
  visitChange,
    race,
}: Omit<MobileEstimateProps, "isCityMap"> & { scope: EstimateScope }) {
  const estimate = getScopedEstimate({
    scope,
    district,
    swingFactor,
    parties,
    nationalPercentages,
        race,
  });
    const isRace = scope === "race";
  const isNational = scope === "national";
    const deltas = isRace
        ? undefined
        : isNational
            ? visitChange?.national
            : district && visitChange?.districts[districtKey(district)]?.deltas;

  if (!estimate) {
    return (
      <p className="py-4 text-center text-sm font-light text-slate-300">
        {t("estimatePanel.noData")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="-mx-2.5 flex flex-col gap-3">
        {estimate.rows.map((row) => (
          <CandidateRow
            key={row.partyId}
            row={row}
            isLeader={estimate.leader?.partyId === row.partyId}
                        showParty={!isNational && !isRace && !!row.candidateName}
            delta={deltas?.[row.partyId]}
            deltaDigits={isNational ? 1 : 0}
                        partyNameOnly={isNational || isRace}
            scale={getBarScale(estimate)}
          />
        ))}
      </div>
      <div className="flex items-center gap-1 border-t border-white/8 pt-2.5 text-xs text-slate-300">
        {t("estimatePanel.margin")}{" "}
        <b className="font-semibold text-slate-200">±{estimate.margin} pp</b>
        <EstimateHelp />
      </div>
    </div>
  );
}

function ScopeSwitch({
  scope,
  onChange,
  isCityMap,
  districtDisabled,
    hasRace,
}: {
  scope: EstimateScope;
  onChange: (scope: EstimateScope) => void;
  isCityMap: boolean;
  districtDisabled?: boolean;
    hasRace?: boolean;
}) {
    const scopes: readonly EstimateScope[] = hasRace
        ? (["district", "national", "race"] as const)
        : (["district", "national"] as const);
  return (
    <div
      role="tablist"
            className={classNames(
                "grid gap-1 rounded-lg border border-white/8 bg-slate-950/45 p-0.75",
                hasRace ? "grid-cols-3" : "grid-cols-2",
            )}
    >
            {scopes.map((option) => {
        const disabled = option === "district" && districtDisabled;
        return (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={scope === option}
            disabled={disabled}
            onClick={() => onChange(option)}
            className={classNames(
              "h-8 rounded-md text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400",
              scope === option
                ? "bg-white/12 text-white"
                : "text-slate-400 enabled:cursor-pointer enabled:hover:text-slate-200 disabled:text-slate-500",
            )}
          >
            {t(
              option === "national" && isCityMap
                ? "estimatePanel.scope.city"
                : `estimatePanel.scope.${option}`,
            )}
          </button>
        );
      })}
    </div>
  );
}

function SummaryLabel({ estimate }: { estimate: Estimate }) {
  const color =
    estimate.status === "tossup"
      ? TOSSUP_COLOR
      : (estimate.leader?.color ?? TOSSUP_COLOR);
  const leader = estimate.leader?.candidateName ?? estimate.leader?.partyName;

  return (
    <span
      className="truncate text-xs font-bold uppercase tracking-[1.2px]"
      style={{ color }}
    >
      {t(`estimatePanel.status.${estimate.status}`)}
      {leader && estimate.status !== "tossup" && ` · ${leader}`}
    </span>
  );
}

function ShareBar({ estimate }: { estimate: Estimate }) {
  return (
    <span
      className="flex h-2 gap-0.5 overflow-hidden rounded-full"
      aria-hidden="true"
    >
      {estimate.rows.map((row) => (
        <span
          key={row.partyId}
          style={{ flexGrow: row.percent, backgroundColor: row.color }}
        />
      ))}
    </span>
  );
}
