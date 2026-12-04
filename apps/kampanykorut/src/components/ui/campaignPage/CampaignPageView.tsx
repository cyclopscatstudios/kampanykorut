import type { CampaignHeader } from "@logic/application/hooks/useGetCampaigns";
import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import { Text } from "@shared/ui/Text";
import classNames from "classnames";
import { t } from "i18next";
import { Link } from "react-router-dom";
import { Heading } from "../Heading";
import { CampaignChips } from "../menu/campaignSelector/CampaignChips";
import {
  campaignBannerPath,
  type CampaignPageData,
    type CampaignPageFacts,
  campaignPagePath,
  type CampaignPageSide,
} from "./campaignPage.data";
import { CAMPAIGNS_HUB_PATH } from "./campaignsHub.data";

interface CampaignPageViewProps {
  data: CampaignPageData;
  onStart: (sideId?: string) => void;
  onBack: () => void;
}

export function CampaignPageView({
  data,
  onStart,
  onBack,
}: CampaignPageViewProps) {
    const { campaign, sides, side, facts, otherCampaigns } = data;
    const candidateNames = side?.candidates.map((c) => c.label).join(" / ");

  return (
    <div className="flex flex-col gap-10" data-testid="campaignPage">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Button
                    variant="tertiary"
                    size="sm"
                    className="w-fit"
                    onClick={onBack}
                    testId="campaignPageBack"
                >
                    <Button.Icon name="backspace-fill" />
                    <Button.Text>{t("menuList.button.back")}</Button.Text>
                </Button>
                <nav
                    aria-label="Breadcrumb"
                    className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400"
                >
                    <Link to="/" className="hover:text-slate-200">
                        {t("campaignPage.breadcrumbHome")}
                    </Link>
                    <span aria-hidden>/</span>
                    <Link to={CAMPAIGNS_HUB_PATH} className="hover:text-slate-200">
                        {t("campaignPage.breadcrumbHub")}
                    </Link>
                    <span aria-hidden>/</span>
                    {side ? (
                        <>
                            <Link
                                to={campaignPagePath(campaign.id)}
                                className="hover:text-slate-200"
                            >
                                {campaign.label}
                            </Link>
                            <span aria-hidden>/</span>
                            <span className="font-semibold text-slate-200">
                                {candidateNames}
                            </span>
                        </>
                    ) : (
                        <span className="font-semibold text-slate-200">
                            {campaign.label}
                        </span>
                    )}
                </nav>
            </div>

      <section className="relative overflow-hidden rounded-xl border border-blue-500/30">
        <img
          src={campaignBannerPath(campaign)}
                    alt={campaign.label}
                    width={1672}
                    height={941}
                    fetchPriority="high"
                    decoding="async"
          className="absolute inset-0 size-full object-cover [view-transition-name:campaign-banner]"
        />
        <div className="absolute inset-0 bg-linear-to-t from-[#0f172a] via-[#0f172a]/70 to-transparent" />
        <div className="relative flex flex-col gap-5 p-5 pt-36 sm:flex-row sm:items-end sm:justify-between sm:p-8 sm:pt-64">
          {side ? (
            <SideHero
              campaignId={campaign.id}
              campaignLabel={campaign.label}
              side={side}
            />
          ) : (
            <Heading level={1} color="white">
              {campaign.label}
            </Heading>
          )}
          <Button
            variant="primary"
            size="large"
            className="shrink-0"
            onClick={() => onStart(side?.id)}
            testId="campaignPageStart"
          >
            <Button.Icon name="play-circle-fill" />
            <Button.Text>{t("campaignPage.start")}</Button.Text>
          </Button>
        </div>
      </section>

            {facts && (
                <CampaignFactsBar
                    campaign={campaign}
                    facts={facts}
                    sidesCount={sides.length}
                />
      )}

            {side && <SideDetails side={side} />}

      {sides.length > 0 && (
        <section className="flex flex-col gap-4">
                    <Heading level={2} color="white" className="text-2xl! lg:text-2xl!">
            {side ? t("campaignPage.otherSides") : t("campaignPage.sides")}
          </Heading>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {sides.map((s) => (
              <li key={s.id}>
                <SideCard
                  campaignId={campaign.id}
                  side={s}
                  active={s.id === side?.id}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3">
                <Heading level={2} color="white" className="text-2xl! lg:text-2xl!">
          {t("campaignPage.background")}
        </Heading>
        <Text as="p" color="gray" className="max-w-3xl whitespace-pre-line">
          {campaign.description}
        </Text>
      </section>

            {otherCampaigns && otherCampaigns.length > 0 && (
                <OtherCampaignsSection campaigns={otherCampaigns} />
            )}
    </div>
  );
}

function CampaignFactsBar({
    campaign,
    facts,
    sidesCount,
}: {
    campaign: CampaignHeader;
    facts: CampaignPageFacts;
    sidesCount: number;
}) {
    const modeLabel = (campaign.gameModes ?? [campaign.gameMode])
        .map((m) => t(`campaignSelector.mode.${m}`))
        .join(" / ");

    const items = [
        {
            label: t("campaignPage.facts.system"),
            value: t(`campaignPage.facts.electionType.${facts.electionType}`),
        },
        ...(facts.allSeats
            ? [
                {
                    label: t("campaignPage.facts.seats"),
                    value: t("campaignPage.facts.seatsValue", {
                        count: facts.allSeats,
                    }),
                },
            ]
            : []),
        {
            label: t("campaignPage.facts.mode"),
            value: modeLabel,
        },
        {
            label: t("campaignPage.facts.sides"),
            value: t("campaignPage.facts.sidesValue", { count: sidesCount }),
        },
    ];

    return (
        <dl className="grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-slate-900/50 p-4 sm:grid-cols-4">
            {items.map((item) => (
                <div key={item.label} className="flex flex-col gap-1">
                    <dt className="text-xs font-medium text-slate-400">{item.label}</dt>
                    <dd className="text-sm font-bold text-white">{item.value}</dd>
                </div>
            ))}
        </dl>
    );
}

function SideDetails({ side }: { side: CampaignPageSide }) {
    const hasMultipleCandidates = side.candidates.length > 1;
    const hasPartyDesc = Boolean(side.description);
    const hasCandidateDesc = side.candidates.some((c) => Boolean(c.description));

    if (!hasPartyDesc && !hasCandidateDesc) return null;

    return (
        <section className="flex flex-col gap-6">
            {hasMultipleCandidates ? (
                <div className="flex flex-col gap-4">
                    <Heading level={2} color="white" className="text-2xl! lg:text-2xl!">
                        {t("campaignPage.candidates")}
                    </Heading>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {side.candidates.map((candidate) => (
                            <article
                                key={candidate.id}
                                className="flex flex-col gap-3 rounded-lg border border-blue-500/20 bg-slate-900/40 p-4"
                            >
                                <div className="flex items-center gap-3">
                                    {candidate.portrait && (
                                        <img
                                            src={candidate.portrait}
                                            alt={candidate.label}
                                            width={56}
                                            height={56}
                                            loading="lazy"
                                            decoding="async"
                                            className="size-14 shrink-0 rounded-full object-cover ring-1 ring-blue-400/50"
                                        />
                                    )}
                                    <Heading
                                        level={3}
                                        color="white"
                                        className="text-lg! lg:text-lg!"
                                    >
                                        {candidate.label}
                                    </Heading>
                                </div>
                                {candidate.description && (
                                    <Text as="p" color="gray" size="sm">
                                        {candidate.description}
                                    </Text>
                                )}
                            </article>
                        ))}
                    </div>
                </div>
            ) : (
                side.candidate.description && (
                    <div className="flex flex-col gap-2">
                        <Heading level={2} color="white" className="text-2xl! lg:text-2xl!">
                            {t("campaignPage.candidateBackground")}
                        </Heading>
                        <Text as="p" color="gray" className="max-w-3xl">
                            {side.candidate.description}
                        </Text>
                    </div>
                )
            )}

            {side.description && side.description !== side.candidate.description && (
                <div className="flex flex-col gap-2">
                    <Heading level={2} color="white" className="text-2xl! lg:text-2xl!">
                        {t("campaignPage.partyBackground")}
                    </Heading>
                    <Text as="p" color="gray" className="max-w-3xl">
                        {side.description}
                    </Text>
                </div>
            )}
        </section>
    );
}

function OtherCampaignsSection({ campaigns }: { campaigns: CampaignHeader[] }) {
    return (
        <section className="flex flex-col gap-4 border-t border-white/10 pt-8">
            <Heading level={2} color="white" className="text-2xl! lg:text-2xl!">
                {t("campaignPage.otherCampaigns")}
            </Heading>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {campaigns.map((item) => (
                    <li key={item.id}>
                        <Link
                            to={campaignPagePath(item.id)}
                            className="group flex h-full flex-col overflow-hidden rounded-lg border border-blue-500/20 bg-slate-900/40 transition hover:border-blue-400/60 hover:bg-slate-900/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                        >
                            <img
                                src={`/images/${item.route}/${item.thinCampaignBanner ?? item.campaignBanner}`}
                                alt={item.label}
                                loading="lazy"
                                decoding="async"
                                className="aspect-3/1 h-auto w-full object-cover"
                            />
                            <div className="flex flex-col gap-2 p-3">
                                <span className="text-sm font-bold text-white group-hover:text-blue-200">
                                    {item.label}
                                </span>
                                <CampaignChips campaign={item} />
                            </div>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function SideHero({
  campaignId,
  campaignLabel,
  side,
}: {
  campaignId: string;
  campaignLabel: string;
  side: CampaignPageSide;
}) {
    const candidateNames = side.candidates.map((c) => c.label).join(" / ");
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
      {side.portrait && (
        <img
          src={side.portrait}
          alt={side.candidate.label}
          className="size-24 shrink-0 rounded-full border-2 border-blue-400/60 object-cover sm:size-32"
        />
      )}
      <div className="flex flex-col gap-1.5">
        <Link
          to={campaignPagePath(campaignId)}
          className="flex w-fit items-center gap-1 text-sm font-medium text-blue-300 hover:text-blue-200"
        >
          <Icon name="chevron-left" color="currentColor" />
          {campaignLabel}
        </Link>
        <Heading level={1} color="white">
                    {candidateNames}
        </Heading>
        <span className="flex items-center gap-2">
          {side.partyLogo && (
            <img
              src={side.partyLogo}
              alt=""
              className="size-6 rounded-sm object-contain"
            />
          )}
          <Text as="span" color="lightBlue" weight="medium">
            {side.label}
          </Text>
        </span>
      </div>
    </div>
  );
}

function SideCard({
  campaignId,
  side,
  active,
}: {
  campaignId: string;
  side: CampaignPageSide;
  active: boolean;
}) {
    const candidateNames = side.candidates.map((c) => c.label).join(" / ");
    return (
    <Link
      to={campaignPagePath(campaignId, side.id)}
      aria-current={active ? "page" : undefined}
      className={classNames(
        "flex h-full flex-col items-center gap-3 rounded-lg border p-4 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400",
        active
          ? "border-blue-400 bg-blue-500/15"
          : "border-blue-500/30 bg-[rgba(148,163,184,0.05)] hover:border-blue-400/60 hover:bg-[rgba(148,163,184,0.1)]",
      )}
    >
      <span className="relative">
        {side.portrait ? (
          <img
            src={side.portrait}
            alt=""
            className="size-20 rounded-full object-cover"
          />
        ) : (
          <span className="flex size-20 items-center justify-center rounded-full bg-slate-700 text-3xl text-slate-300">
            <Icon name="person-fill" />
          </span>
        )}
        {side.partyLogo && (
          <img
            src={side.partyLogo}
            alt=""
            className="absolute -right-1 -bottom-1 size-8 rounded-md border border-white/20 bg-[#0f172a] object-contain p-0.5"
          />
        )}
      </span>
      <span className="flex flex-col gap-0.5">
        <Text as="span" weight="bold" size="sm">
                    {candidateNames}
        </Text>
        <Text as="span" color="gray" size="xs">
          {side.label}
        </Text>
      </span>
    </Link>
  );
}
