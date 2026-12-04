import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import { Text } from "@shared/ui/Text";
import classNames from "classnames";
import { t } from "i18next";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Heading } from "../Heading";
import {
    CampaignChips,
    NewBadge,
} from "../menu/campaignSelector/CampaignChips";
import { isNewCampaign } from "../menu/campaignSelector/campaignSelector.utils";
import { campaignBannerPath, campaignPagePath } from "./campaignPage.data";
import type { CampaignHubItem } from "./campaignsHub.data";

type HubFilter = "all" | "historical" | "alternate-history" | "strategic";

const LONG_DESCRIPTION_THRESHOLD = 220;

interface CampaignsHubViewProps {
    items: CampaignHubItem[];
    onStartCampaign: (campaignId: string) => void;
}

function ExpandableDescription({ text }: { text: string }) {
    const [expanded, setExpanded] = useState(false);
    const isLong = text.length > LONG_DESCRIPTION_THRESHOLD;

    return (
        <div className="flex flex-col items-start gap-1.5">
            <Text
                as="p"
                color="gray"
                size="sm"
                className={classNames(
                    "leading-relaxed",
                    isLong && !expanded && "line-clamp-3",
                )}
            >
                {text}
            </Text>
            {isLong && (
                <button
                    type="button"
                    onClick={() => setExpanded((value) => !value)}
                    aria-expanded={expanded}
                    className="cursor-pointer rounded-sm text-xs font-bold text-blue-400 hover:text-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                    {t(
                        expanded
                            ? "campaignPage.hub.showLess"
                            : "campaignPage.hub.showMore",
                    )}
                </button>
            )}
        </div>
    );
}

export function CampaignsHubView({
    items,
    onStartCampaign,
}: CampaignsHubViewProps) {
    const [filter, setFilter] = useState<HubFilter>("all");

    const filtered = items.filter(({ campaign }) => {
        if (filter === "all") return true;
        if (filter === "strategic") {
            return (
                campaign.gameMode === "strategic" ||
                Boolean(campaign.gameModes?.includes("strategic"))
            );
        }
        return campaign.tags.includes(filter);
    });

    const filters: Array<{ id: HubFilter; label: string }> = [
        {
            id: "all",
            label: t("campaignPage.hub.filterAll", { count: items.length }),
        },
        { id: "historical", label: t("campaignPage.hub.filterHistorical") },
        { id: "alternate-history", label: t("campaignPage.hub.filterAlternate") },
        { id: "strategic", label: t("campaignPage.hub.filterStrategic") },
    ];

    return (
        <div className="flex flex-col gap-10" data-testid="campaignsHubPage">
            <div className="flex flex-col gap-4">
                <nav
                    aria-label="Breadcrumb"
                    className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400"
                >
                    <Link to="/" className="hover:text-slate-200">
                        {t("campaignPage.breadcrumbHome")}
                    </Link>
                    <span aria-hidden>/</span>
                    <span className="font-semibold text-slate-200">
                        {t("campaignPage.breadcrumbHub")}
                    </span>
                </nav>

                <div className="flex flex-col gap-3">
                    <p className="text-sm font-semibold tracking-wider text-blue-300 uppercase">
                        {t("campaignPage.hub.kicker")}
                    </p>
                    <Heading level={1} color="white">
                        {t("campaignPage.hub.heading")}
                    </Heading>
                    <Text as="p" color="gray" className="max-w-3xl text-base">
                        {t("campaignPage.hub.description")}
                    </Text>
                </div>

                <div role="group" className="flex flex-wrap gap-2 pt-1">
                    {filters.map((option) => (
                        <Button
                            key={option.id}
                            variant="tab"
                            size="sm"
                            selected={filter === option.id}
                            aria-pressed={filter === option.id}
                            onClick={() => setFilter(option.id)}
                        >
                            {option.label}
                        </Button>
                    ))}
                </div>
            </div>

            {filtered.length === 0 ? (
                <Text as="p" color="gray">
                    {t("campaignPage.hub.empty")}
                </Text>
            ) : (
                <ol className="flex flex-col gap-6">
                    {filtered.map(({ campaign, sides, facts }, index) => (
                        <li key={campaign.id}>
                            <article className="grid gap-5 rounded-xl border border-blue-500/25 bg-slate-900/50 p-4 transition hover:border-blue-400/50 sm:p-5 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] md:items-start">
                                <Link
                                    to={campaignPagePath(campaign.id)}
                                    className="group relative block aspect-video w-full overflow-hidden rounded-lg bg-slate-950 ring-1 ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                                >
                                    <img
                                        src={campaignBannerPath(campaign)}
                                        alt={campaign.label}
                                        width={1672}
                                        height={941}
                                        loading={index === 0 ? "eager" : "lazy"}
                                        fetchPriority={index === 0 ? "high" : undefined}
                                        decoding="async"
                                        className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                                    />
                                    <span className="absolute top-2.5 left-2.5 rounded-md bg-[#0f172a]/85 px-2.5 py-0.5 text-sm font-extrabold text-[#e0a23b] ring-1 ring-white/15">
                                        {campaign.year}
                                    </span>
                                </Link>

                                <div className="flex min-w-0 flex-col justify-between gap-4">
                                    <div className="flex flex-col gap-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Heading
                                                level={2}
                                                color="white"
                                                className="text-2xl! lg:text-2xl!"
                                            >
                                                <Link
                                                    to={campaignPagePath(campaign.id)}
                                                    className="hover:text-blue-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                                                >
                                                    {campaign.label}
                                                </Link>
                                            </Heading>
                                            {isNewCampaign(campaign) && <NewBadge />}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <CampaignChips campaign={campaign} />
                                            <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-xs font-medium text-slate-300">
                                                {t(
                                                    `campaignPage.facts.electionType.${facts.electionType}`,
                                                )}
                                                {facts.allSeats ? ` · ${facts.allSeats}` : ""}
                                            </span>
                                        </div>

                                        <ExpandableDescription text={campaign.description} />

                                        {sides.length > 0 && (
                                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                                <span className="text-xs font-semibold text-slate-400">
                                                    {t("campaignPage.hub.playableSides")}
                                                </span>
                                                {sides.map((side) => {
                                                    const names = side.candidates
                                                        .map((c) => c.label)
                                                        .join(" / ");
                                                    return (
                                                        <Link
                                                            key={side.id}
                                                            to={campaignPagePath(campaign.id, side.id)}
                                                            className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-100 transition hover:border-blue-400 hover:bg-blue-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                                                        >
                                                            {side.portrait && (
                                                                <img
                                                                    src={side.portrait}
                                                                    alt=""
                                                                    width={20}
                                                                    height={20}
                                                                    loading="lazy"
                                                                    decoding="async"
                                                                    className="size-5 rounded-full object-cover"
                                                                />
                                                            )}
                                                            <span>{names}</span>
                                                        </Link>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
                                        <Button
                                            variant="primary"
                                            size="sm"
                                            onClick={() => onStartCampaign(campaign.id)}
                                            testId={`hubStart-${campaign.id}`}
                                        >
                                            <Button.Icon name="play-circle-fill" />
                                            <Button.Text>{t("campaignPage.start")}</Button.Text>
                                        </Button>
                                        <Link
                                            to={campaignPagePath(campaign.id)}
                                            className="inline-flex items-center gap-1 text-sm font-bold text-blue-400 hover:text-blue-300"
                                        >
                                            <span>{t("campaignPage.hub.details")}</span>
                                            <Icon name="arrow-right" color="currentColor" />
                                        </Link>
                                    </div>
                                </div>
                            </article>
                        </li>
                    ))}
                </ol>
            )}
        </div>
    );
}
