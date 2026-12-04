import { buildRaceResultSummary, type RaceView } from "@shared/domain";
import { useTranslate } from "@shared/logic/hooks/useTranslateLang";
import type { CampaignConfig, CampaignState } from "@shared/types";
import { Icon } from "@shared/ui/Icon";
import { Tooltip } from "@shared/ui/Tooltip";
import classNames from "classnames";
import i18next from "i18next";
import { useMemo } from "react";

const formatLocale = () => (i18next.language === "en" ? "en-US" : "hu-HU");

const percent = (value: number) =>
    `${value.toLocaleString(formatLocale(), { maximumFractionDigits: 1 })}%`;

const outcomeStyle = {
  won: "bg-green-400/8 text-green-200 shadow-[inset_0_0_0_2px_#4ade80]",
  lost: "bg-slate-400/8 text-slate-200 shadow-[inset_0_0_0_2px_#64748b]",
};

export function RaceOutcomeBadge({ race }: { race: RaceView }) {
  const t = useTranslate();
  return (
    <div
      data-testid="raceSummary"
      className={classNames(
        "flex items-center gap-3 rounded-xl px-4 py-3",
        outcomeStyle[race.outcome],
      )}
    >
      <Icon
        name={race.icon ?? "person-badge-fill"}
        size={28}
        color="currentColor"
      />
      <span className="flex min-w-0 flex-col">
        <span className="text-xs font-bold uppercase tracking-[0.06em] text-blue-200">
          {race.title}
        </span>
        <span className="text-lg font-extrabold text-slate-50">
          {t(`endResult.race.${race.outcome}`)}
        </span>
      </span>
      <span className="ml-auto text-sm font-semibold">
        {percent(race.playerShare)}
      </span>
    </div>
  );
}

export function RaceResultPage({
  race,
  state,
  config,
}: {
  race: RaceView;
  state: CampaignState;
  config: Pick<CampaignConfig, "politicalConfig" | "electionConfig">;
}) {
  const t = useTranslate();
    const summary = useMemo(
        () => buildRaceResultSummary(race, state, config),
        [race, state, config],
  );

  return (
    <div className="grid grid-cols-1 gap-5 p-1 md:grid-cols-2">
      <section
        aria-label={race.title}
        className="flex flex-col gap-4 rounded-xl bg-[#161e30] p-5 shadow-[inset_0_0_0_1px_rgba(148,163,184,0.16)]"
      >
        <div className="flex items-center gap-3">
          <Icon
            name={race.icon ?? "person-badge-fill"}
            size={28}
            color="currentColor"
            className="text-amber-200"
          />
          <span className="text-xl font-bold text-slate-50">{race.title}</span>
        </div>
                {summary.ranked.map((candidate) => (
          <div key={candidate.id} className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                                className="flex size-12 shrink-0 items-center justify-center rounded-full border-4 bg-[#1d2840] text-sm font-extrabold text-slate-50"
                style={{ borderColor: candidate.color }}
              >
                {candidate.initials}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-base font-bold text-slate-50">
                  {candidate.name}
                </span>
                                {summary.winnerId === candidate.id && (
                  <span className="text-xs font-bold text-green-300">
                    {t("endResult.race.elected")}
                  </span>
                )}
              </span>
              <span className="ml-auto text-2xl font-extrabold text-slate-50 tabular-nums">
                {percent(candidate.share)}
              </span>
            </div>
            <span
              aria-hidden="true"
              className="h-3 overflow-hidden rounded-full bg-slate-400/12"
            >
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${candidate.share}%`,
                  backgroundColor: candidate.color,
                }}
              />
            </span>
          </div>
        ))}
        <span className="border-t border-slate-400/12 pt-3 text-sm text-slate-300">
          {t("endResult.race.margin", {
                        margin: summary.margin.toLocaleString(formatLocale(), {
              maximumFractionDigits: 1,
            }),
          })}
        </span>
        <p className="m-0 text-sm leading-[21px] text-slate-400">
          {race.description}
        </p>
      </section>
            {summary.regions.length > 0 && (
        <section
          aria-label={t("endResult.race.regions")}
          className="flex flex-col gap-3 rounded-xl bg-[#161e30] p-5 shadow-[inset_0_0_0_1px_rgba(148,163,184,0.16)]"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-base font-bold text-slate-50">
              {t("endResult.race.regions")}
            </span>
            <span className="text-sm text-slate-300">
                            {t("endResult.race.regionsWon", {
                                won: summary.regionsWon,
                                total: summary.regionsCounted,
                            })}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5 md:grid-cols-6">
                        {summary.regions.map((region) => {
              const detail = region.seceded
                ? t("endResult.race.seceded", { region: region.name })
                : `${region.name}: ${percent(region.playerShare ?? 0)}`;
              return (
                <Tooltip key={region.id} content={detail} block>
                  <div
                    tabIndex={0}
                    aria-label={detail}
                    className="flex h-12 min-w-0 flex-col items-center justify-center rounded-lg px-1"
                    style={{
                      backgroundColor: region.seceded
                        ? "#475569"
                                                : (summary.colors[region.winnerId ?? ""] ?? "#475569"),
                    }}
                  >
                    <span className="w-full truncate text-center text-[11px] font-bold text-slate-50">
                      {region.name.split(/[\s,-]/)[0]}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-50/85">
                      {region.seceded
                        ? "—"
                        : `${Math.round(region.playerShare ?? 0)}%`}
                    </span>
                  </div>
                </Tooltip>
              );
            })}
          </div>
          <span className="text-xs text-slate-400">
            {t("endResult.race.regionsHint")}
          </span>
        </section>
      )}
    </div>
  );
}
