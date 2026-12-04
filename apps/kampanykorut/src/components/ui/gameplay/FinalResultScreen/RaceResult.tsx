import {
    buildRaceResultSummary,
    type RaceCandidateView,
    type RaceRegionDetail,
    type RaceView,
} from "@shared/domain";
import { useTranslate } from "@shared/logic/hooks/useTranslateLang";
import type { CampaignConfig, CampaignState, District } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import classNames from "classnames";
import i18next from "i18next";
import { useMemo, useState } from "react";
import { useMediaQuery } from "usehooks-ts";
import { getPartyColor } from "../../color.utils";
import { MapWrapper } from "../MapWrapper";
import { districtKey } from "../visitChange.utils";

const SECEDED_FILL = "#475569";

const formatLocale = () => (i18next.language === "en" ? "en-US" : "hu-HU");

const percent = (value: number) =>
  `${value.toLocaleString(formatLocale(), { maximumFractionDigits: 1 })}%`;

const outcomeStyle = {
    won: "bg-[#e0a23b]/10 text-amber-200 shadow-[inset_0_0_0_2px_#e0a23b]",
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
                name={
                    race.outcome === "won"
                        ? "trophy-fill"
                        : (race.icon ?? "person-badge-fill")
                }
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
            <span className="ml-auto text-sm font-semibold tabular-nums">
        {percent(race.playerShare)}
      </span>
    </div>
  );
}

type RegionFilter = "all" | "won" | "lost";

export function RaceResultPage({
  race,
  state,
  config,
}: {
  race: RaceView;
  state: CampaignState;
    config: Pick<CampaignConfig, "politicalConfig" | "electionConfig"> &
    Partial<Pick<CampaignConfig, "districts">>;
}) {
  const t = useTranslate();
    const isDesktop = useMediaQuery("(min-width: 768px)");
  const summary = useMemo(
    () => buildRaceResultSummary(race, state, config),
    [race, state, config],
  );
    const [selectedRegionId, setSelectedRegionId] = useState<string | undefined>(
        summary.closestRegionId ?? summary.regions[0]?.id,
    );
    const [clickedDistrictKey, setClickedDistrictKey] = useState<string | null>(
        null,
    );
    const [filter, setFilter] = useState<RegionFilter>("all");

    const activeRegion =
        summary.regions.find((r) => r.id === selectedRegionId) ??
        summary.regions[0];

    const rows = useMemo(
        () => state.candidateListData ?? [],
        [state.candidateListData],
    );
    const districts = config.districts ?? [];
    const hasMap = districts.length > 0 && rows.length > 0;

    const regionByMegyekod = useMemo(() => {
        const map = new Map<number, RaceRegionDetail>();
        for (const region of summary.regions) {
            for (const megyekod of region.megyekods) {
                map.set(megyekod, region);
            }
        }
        return map;
    }, [summary.regions]);

    const mapFills = useMemo(() => {
        if (!hasMap) {
            return undefined;
        }
        const fills: Record<string, string> = {};
        for (const row of rows) {
            const region = regionByMegyekod.get(row.megyekod);
            if (!region) continue;
            const key = districtKey(row);
            if (region.seceded || !region.winnerId) {
                fills[key] = SECEDED_FILL;
            } else {
                const baseColor = summary.colors[region.winnerId] ?? SECEDED_FILL;
                fills[key] = getPartyColor(baseColor, (region.margin ?? 0) / 100, true);
            }
        }
        return fills;
    }, [hasMap, rows, regionByMegyekod, summary.colors]);

    const selectedDistrict = useMemo(() => {
        if (!activeRegion || !rows.length) {
            return null;
        }
        const row =
            (clickedDistrictKey
                ? rows.find(
                    (r) =>
                        districtKey(r) === clickedDistrictKey &&
                        activeRegion.megyekods.includes(r.megyekod),
                )
                : undefined) ??
            rows.find((r) => activeRegion.megyekods.includes(r.megyekod));
        if (!row) {
            return null;
        }
        return {
            ...row,
            winner: "",
            winnerVotes: 0,
            diffPercentage: 0,
        } as District;
    }, [activeRegion, rows, clickedDistrictKey]);

    const handleDistrictClick = (district: District) => {
        const region = regionByMegyekod.get(district.megyekod);
        if (region) {
            setSelectedRegionId(region.id);
            setClickedDistrictKey(districtKey(district));
        }
    };

    const filteredRegions = useMemo(() => {
        if (filter === "all") return summary.regions;
        if (filter === "won") {
            return summary.regions.filter(
                (r) => !r.seceded && r.winnerId === summary.player.id,
            );
        }
        return summary.regions.filter(
            (r) => !r.seceded && r.winnerId !== summary.player.id,
        );
    }, [summary.regions, summary.player.id, filter]);

    const playerWon = summary.winnerId === summary.player.id;
    const rival = summary.rival;
    const otherCandidates = race.candidates.filter(
        (c) => c.id !== summary.player.id && c.id !== rival?.id,
    );

  return (
        <div className="flex flex-col gap-2.5 pb-2 md:h-full md:gap-3 md:px-1">
      <section
        aria-label={race.title}
                data-surface="card"
                className="flex flex-col gap-2.5 rounded-xl border border-blue-50/12 bg-[#161e30]/90 p-3 md:gap-3 md:px-6 md:py-4"
      >
                <div className="grid grid-cols-2 items-stretch gap-2 md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-4">
                    <div className="order-1 col-span-2 flex flex-col items-center gap-1.5 text-center md:order-2 md:col-span-1">
                        <div className="flex items-center justify-center gap-2 md:flex-col md:gap-1.5">
              <span
                                className={classNames(
                                    "inline-flex size-8 shrink-0 items-center justify-center rounded-full md:size-10",
                                    playerWon
                                        ? "bg-[#e0a23b]/18 text-[#e0a23b] shadow-[inset_0_0_0_2px_rgba(224,162,59,0.55)]"
                                        : "bg-slate-400/10 text-slate-300 shadow-[inset_0_0_0_1px_rgba(148,163,184,0.28)]",
                )}
                            >
                                <Icon
                                    name={
                                        summary.winner
                                            ? "trophy-fill"
                                            : (race.icon ?? "person-badge-fill")
                                    }
                                    size={isDesktop ? 20 : 16}
                                    color="currentColor"
                                />
              </span>
                            <h3 className="text-sm font-extrabold tracking-tight text-slate-50 md:text-lg">
                                {summary.winner
                                    ? t("endResult.race.wonBy", { name: summary.winner.name })
                                    : t("endResult.race.tie")}
                            </h3>
            </div>
                        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold tabular-nums md:text-xs">
                            {summary.margin > 0 && (
                                <span className="rounded-md bg-blue-400/12 px-2 py-0.5 text-blue-200">
                                    {t("endResult.race.marginShort", {
                                        margin: summary.margin.toLocaleString(formatLocale(), {
                                            maximumFractionDigits: 1,
                                        }),
                                    })}
                                </span>
                            )}
                            {summary.regionsCounted > 0 && (
                                <span className="rounded-md bg-slate-400/10 px-2 py-0.5 text-slate-300">
                                    {t("endResult.race.regionsTally", {
                                        won: summary.regionsWon,
                                        lost: summary.regionsLost,
                                    })}
                                </span>
                            )}
                        </div>
                    </div>
                    <ContenderPlate
                        candidate={summary.player}
                        portrait={summary.portraits[summary.player.id]}
                        isWinner={summary.winnerId === summary.player.id}
                        isDefeated={
                            summary.winnerId !== undefined &&
                            summary.winnerId !== summary.player.id
                        }
                        align="left"
                        className={classNames(
                            "order-2 md:order-1",
                            !rival && "col-span-2 md:col-span-1",
                        )}
                    />
                    {rival && (
                        <ContenderPlate
                            candidate={rival}
                            portrait={summary.portraits[rival.id]}
                            isWinner={summary.winnerId === rival.id}
                            isDefeated={
                                summary.winnerId !== undefined && summary.winnerId !== rival.id
                            }
                            align="right"
                            className="order-3 md:order-3"
                        />
                    )}
                </div>

                <div className="flex flex-col gap-1">
                    <div
                        aria-hidden="true"
                        className="relative flex h-3.5 w-full overflow-hidden rounded-full bg-slate-900/70 shadow-[inset_0_0_0_1px_rgba(239,246,255,0.12)] md:h-4"
                    >
            <span
                            className="race-bar-sweep block h-full origin-left"
                            style={{
                                width: `${summary.player.share}%`,
                                backgroundColor: summary.player.color,
                            }}
                        />
                        {otherCandidates.map((candidate) => (
              <span
                                key={candidate.id}
                                className="race-bar-sweep block h-full origin-left"
                style={{
                  width: `${candidate.share}%`,
                  backgroundColor: candidate.color,
                }}
              />
                        ))}
                        {rival && (
                            <span
                                className="race-bar-sweep ml-auto block h-full origin-right"
                                style={{
                                    width: `${rival.share}%`,
                                    backgroundColor: rival.color,
                                }}
                            />
                        )}
                        <span className="absolute top-0 left-1/2 h-full w-0.5 -translate-x-1/2 bg-slate-50" />
          </div>
                    <div className="relative flex items-center justify-center text-[11px] font-semibold text-slate-400 md:justify-between">
                        <span className="hidden md:inline">{race.title}</span>
                        <span className="tabular-nums text-slate-300 md:absolute md:left-1/2 md:-translate-x-1/2">
                            {t("endResult.race.majorityLine")}
            </span>
                        <span className="hidden truncate text-right text-slate-400 md:inline">
              {t("endResult.race.regionsWon", {
                won: summary.regionsWon,
                total: summary.regionsCounted,
              })}
            </span>
          </div>
                </div>
            </section>

            {summary.regions.length > 0 && (
                <div className="flex flex-col gap-2.5 md:min-h-0 md:flex-1 md:flex-row md:gap-3">
                    {hasMap && (
                        <div className="relative aspect-[700/415] w-full shrink-0 md:aspect-auto md:h-full md:min-h-0 md:flex-1">
                            <div className="absolute inset-0 [&>div]:!h-full [&>div]:!w-full [&_svg]:h-full [&_svg]:w-full">
                                <MapWrapper
                                    districts={districts}
                                    results={rows}
                                    isGameEnded
                                    handleDistrict={handleDistrictClick}
                                    selectedDistrict={selectedDistrict}
                                    width={700}
                                    height={415}
                                    className="h-full w-full"
                                    electionConfig={config.electionConfig}
                                    fills={mapFills}
                                    controls={isDesktop}
                                    locked={!isDesktop}
                                    overlay={
                                        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-blue-50/12 bg-[#0f172a]/88 px-2 py-1 text-[11px] font-bold text-slate-100 backdrop-blur-sm md:px-2.5 md:py-1.5 md:text-xs">
                                            <span className="flex items-center gap-1.5">
                                                <span
                                                    className="size-2.5 rounded-full"
                                                    style={{ backgroundColor: summary.player.color }}
                                                />
                                                <span className="tabular-nums">
                                                    {summary.regionsWon}
                                                </span>
                                            </span>
                                            {rival && (
                                                <span className="flex items-center gap-1.5">
                                                    <span
                                                        className="size-2.5 rounded-full"
                                                        style={{ backgroundColor: rival.color }}
                                                    />
                                                    <span className="tabular-nums">
                                                        {summary.regionsLost}
                                                    </span>
                                                </span>
                                            )}
                                            {summary.regionsSeceded > 0 && (
                                                <span className="flex items-center gap-1.5 text-slate-400">
                                                    <span
                                                        className="size-2.5 rounded-full"
                                                        style={{ backgroundColor: SECEDED_FILL }}
                                                    />
                                                    <span className="tabular-nums">
                                                        {t("endResult.race.regionsSecededCount", {
                                                            count: summary.regionsSeceded,
                                                        })}
                                                    </span>
                                                </span>
                                            )}
                                        </div>
                                    }
                                />
                            </div>
                        </div>
                    )}

                    <aside
                        aria-label={t("endResult.race.regions")}
                        data-surface="card"
                        className={classNames(
                            "flex shrink-0 flex-col gap-2.5 rounded-xl border border-blue-50/12 bg-[#161e30]/90 p-3 md:min-h-0 md:h-full md:p-3.5",
                            hasMap ? "w-full md:w-[370px] md:shrink-0" : "w-full",
                        )}
                    >
                        {activeRegion && (
                            <RegionSpotlight
                                region={activeRegion}
                                player={summary.player}
                                rival={rival}
                                isClosest={activeRegion.id === summary.closestRegionId}
                            />
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-400/12 pt-2.5">
                            <div className="flex gap-1">
                                {(["all", "won", "lost"] as const).map((option) => (
                                    <Button
                                        key={option}
                                        variant="tertiary"
                                        size="sm"
                                        selected={filter === option}
                                        aria-pressed={filter === option}
                                        onClick={() => setFilter(option)}
                  >
                                        <Button.Text>
                                            {t(
                                                `endResult.race.filter${option[0].toUpperCase()}${option.slice(1)}` as
                                                | "endResult.race.filterAll"
                                                | "endResult.race.filterWon"
                                                | "endResult.race.filterLost",
                                            )}
                                        </Button.Text>
                                    </Button>
                                ))}
                            </div>
                            <span className="hidden text-xs font-semibold tabular-nums text-slate-400 sm:inline">
                                {t("endResult.race.regionsWon", {
                                    won: summary.regionsWon,
                                    total: summary.regionsCounted,
                                })}
                            </span>
                        </div>

                        <div className="flex flex-col gap-1 pr-1 md:min-h-0 md:flex-1 md:overflow-y-auto">
                            {filteredRegions.map((region) => {
                                const isSelected = activeRegion?.id === region.id;
                                const dotColor = region.seceded
                                    ? SECEDED_FILL
                                    : (summary.colors[region.winnerId ?? ""] ?? SECEDED_FILL);
                                return (
                                    <button
                                        key={region.id}
                                        type="button"
                                        onClick={() => {
                                            setSelectedRegionId(region.id);
                                            setClickedDistrictKey(null);
                                        }}
                                        className={classNames(
                                            "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none md:py-1.5",
                                            isSelected
                                                ? "bg-blue-400/16 text-slate-50 shadow-[inset_0_0_0_1px_rgba(96,165,250,0.45)]"
                                                : "text-slate-300 hover:bg-slate-400/10",
                                        )}
                                    >
                                        <span
                                            className="size-2.5 shrink-0 rounded-full"
                                            style={{ backgroundColor: dotColor }}
                                        />
                                        <span className="min-w-0 flex-1 truncate font-semibold">
                                            {region.name}
                    </span>
                                        <span className="shrink-0 font-bold tabular-nums text-slate-200">
                                            {region.seceded ? "—" : percent(region.playerShare ?? 0)}
                    </span>
                                    </button>
                                );
                            })}
                        </div>

                        <span className="text-[11px] text-slate-400">
                            {hasMap
                                ? t("endResult.race.regionsHint")
                                : t("endResult.race.clickMapHint")}
                        </span>
                    </aside>
                </div>
            )}
        </div>
    );
}

function ContenderPlate({
    candidate,
    portrait,
    isWinner,
    isDefeated,
    align,
    className,
}: {
    candidate: RaceCandidateView;
    portrait?: string;
    isWinner: boolean;
    isDefeated: boolean;
    align: "left" | "right";
    className?: string;
}) {
    const t = useTranslate();
    const reverse = align === "right";
    return (
        <div
            className={classNames(
                "flex flex-col items-center justify-center gap-1.5 rounded-lg px-2.5 py-2.5 text-center transition-opacity md:flex-row md:justify-start md:gap-3 md:px-3.5 md:py-2.5",
                reverse ? "md:flex-row-reverse md:text-right" : "md:text-left",
                isWinner
                    ? "bg-[#e0a23b]/10 shadow-[inset_0_0_0_1px_rgba(224,162,59,0.5)]"
                    : "bg-[#1d2840]/60 shadow-[inset_0_0_0_1px_rgba(239,246,255,0.1)]",
                isDefeated && "opacity-85",
                className,
            )}
        >
            <div className="relative shrink-0">
                {portrait ? (
                    <img
                        src={portrait}
                        alt={candidate.name}
                        className={classNames(
                            "size-12 rounded-full border-[3px] object-cover object-top md:size-16",
                            isDefeated && "grayscale-[35%]",
                        )}
                        style={{ borderColor: candidate.color }}
                    />
                ) : (
                    <span
                        aria-hidden="true"
                        className="flex size-12 items-center justify-center rounded-full border-[3px] text-base font-extrabold tracking-wide text-slate-50 shadow-[inset_0_0_0_2px_rgba(255,255,255,0.1)] md:size-16 md:text-lg"
                        style={{
                            borderColor: candidate.color,
                            backgroundImage: `radial-gradient(circle at 35% 30%, ${candidate.color}4d, #1d2840 75%)`,
                        }}
                    >
                        {candidate.initials}
          </span>
                )}
                {isWinner && (
                    <span
                        aria-hidden="true"
                        className="absolute -right-1 -bottom-1 inline-flex size-5 items-center justify-center rounded-full bg-[#e0a23b] text-[#1a1206] shadow-[0_0_0_2px_#161e30] md:size-6"
                    >
                        <Icon name="check-lg" size={12} color="currentColor" />
                    </span>
                )}
            </div>
            <div className="flex w-full min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-xs font-bold text-slate-100 md:text-base">
                    {candidate.name}
                </span>
                <span className="text-xl leading-none font-extrabold tracking-tight text-slate-50 tabular-nums md:text-3xl">
                    {percent(candidate.share)}
                </span>
                {isWinner && (
                    <span
                        className={classNames(
                            "mt-0.5 inline-flex items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#e0a23b] md:text-[11px]",
                            reverse ? "md:justify-end" : "md:justify-start",
                        )}
                    >
                        {t("endResult.race.elected")}
                    </span>
                )}
            </div>
        </div>
    );
}

function RegionSpotlight({
    region,
    player,
    rival,
    isClosest,
}: {
    region: RaceRegionDetail;
    player: RaceCandidateView;
    rival?: RaceCandidateView;
    isClosest: boolean;
}) {
    const t = useTranslate();
    const playerShare = region.shares?.[player.id] ?? 0;
    const rivalShare = rival ? (region.shares?.[rival.id] ?? 0) : 0;

    return (
        <div className="flex flex-col gap-2 rounded-lg bg-[#1d2840]/85 p-3 shadow-[inset_0_0_0_1px_rgba(239,246,255,0.08)]">
            <div className="flex items-start justify-between gap-2">
                <h4 className="truncate text-sm font-bold text-slate-50">
                    {region.name}
                </h4>
                {region.seceded ? (
                    <span className="shrink-0 rounded-full bg-slate-400/15 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                        {t("endResult.race.secededBadge")}
                    </span>
                ) : isClosest ? (
                    <span className="shrink-0 rounded-full bg-[#e0a23b]/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                        {t("endResult.race.closestBattle")}
                    </span>
                ) : null}
            </div>

            {region.seceded ? (
                <p className="m-0 text-xs text-slate-400">
                    {t("endResult.race.seceded", { region: region.name })}
                </p>
            ) : (
                <>
                    <div className="flex items-baseline justify-between gap-2 text-xs font-bold tabular-nums">
                        <span className="flex min-w-0 items-center gap-1.5 text-slate-100">
                            <span
                                className="size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: player.color }}
                            />
                            <span className="truncate">{player.name}</span>
                            <span className="shrink-0">{percent(playerShare)}</span>
                        </span>
                        {rival && (
                            <span className="flex min-w-0 items-center gap-1.5 text-slate-200">
                                <span className="shrink-0">{percent(rivalShare)}</span>
                                <span className="truncate">{rival.name}</span>
                                <span
                                    className="size-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: rival.color }}
                                />
                            </span>
                        )}
                    </div>
                    <div
                        aria-hidden="true"
                        className="relative flex h-2.5 w-full overflow-hidden rounded-full bg-slate-900/70"
                    >
                        <span
                            className="block h-full transition-all duration-300"
                            style={{
                                width: `${playerShare}%`,
                                backgroundColor: player.color,
                            }}
                        />
                        {rival && (
                            <span
                                className="ml-auto block h-full transition-all duration-300"
                                style={{
                                    width: `${rivalShare}%`,
                                    backgroundColor: rival.color,
                                }}
                            />
                        )}
                        <span className="absolute top-0 left-1/2 h-full w-0.5 -translate-x-1/2 bg-slate-50/80" />
                    </div>
                </>
      )}
    </div>
  );
}
