import type { CampaignHeader } from "@logic/application/hooks/useGetCampaigns";
import type {
    ElectionConfig,
    ElectionType,
} from "@shared/types/configs/election-config";
import i18n, { t } from "i18next";
import { truncate } from "../menu/landing/utils";

export const CAMPAIGN_PAGE_PATH = "/kampany";
export const SITE_ORIGIN = "https://kampanykorut.hu";
export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;
const META_DESCRIPTION_LENGTH = 160;

export interface CampaignPageCandidate {
    id: string;
    label: string;
    description?: string;
    portrait?: string;
}

export interface CampaignPageSide {
  id: string;
  label: string;
  description?: string;
    candidate: CampaignPageCandidate;
    candidates: CampaignPageCandidate[];
  partyLogo?: string;
  portrait?: string;
}

export interface CampaignPageFacts {
    electionType: ElectionType;
    allSeats?: number;
}

export interface CampaignPageData {
  campaign: CampaignHeader;
  sides: CampaignPageSide[];
  side?: CampaignPageSide;
    facts?: CampaignPageFacts;
    otherCampaigns?: CampaignHeader[];
}

export interface PageMeta {
  title: string;
  description: string;
  path: string;
  image: string;
}

export function campaignPagePath(campaignId: string, sideId?: string) {
  return sideId
    ? `${CAMPAIGN_PAGE_PATH}/${campaignId}/${sideId}`
    : `${CAMPAIGN_PAGE_PATH}/${campaignId}`;
}

export function ogImagePath(campaignId: string, sideId?: string) {
  return sideId ? `/og/${campaignId}/${sideId}.jpg` : `/og/${campaignId}.jpg`;
}

export function campaignBannerPath(campaign: CampaignHeader) {
  return `/images/${campaign.route}/${campaign.campaignBanner}`;
}

export function sideSelectorPath(campaignId: string, sideId?: string) {
  const base = `/new-game/classic/sides/${campaignId}`;
  return sideId ? `${base}?side=${encodeURIComponent(sideId)}` : base;
}

export function getPlayableSides(
  electionConfig: Pick<ElectionConfig, "playableSides" | "electionAssets">,
): CampaignPageSide[] {
  return electionConfig.playableSides.flatMap((side) => {
    const assets = electionConfig.electionAssets.find((a) => a.id === side.id);
        const playableCandidates = side.mainCandidates
            .filter((c) => side.playableCandidates?.includes(c.id))
            .map((candidate) => ({
                id: candidate.id,
                label: candidate.label,
                description: candidate.description,
                portrait: assets?.candidateAssets.find((a) => a.id === candidate.id)
                    ?.portrait,
            }));
        const primary = playableCandidates[0];
        if (!primary) return [];
    return [
      {
        id: side.id,
        label: side.label,
        description: side.description,
                candidate: primary,
                candidates: playableCandidates,
        partyLogo: assets?.party_logo,
                portrait: primary.portrait,
      },
    ];
  });
}

function extractFacts(
    electionConfig: Partial<ElectionConfig>,
): CampaignPageFacts {
    const electionType: ElectionType =
        electionConfig.election?.type ?? "parliamentary";
    const allSeats =
        "allSeats" in electionConfig && typeof electionConfig.allSeats === "number"
            ? electionConfig.allSeats
            : undefined;
    return { electionType, allSeats };
}

export function buildCampaignPageData(
  campaign: CampaignHeader,
    electionConfig: Pick<ElectionConfig, "playableSides" | "electionAssets"> &
        Partial<ElectionConfig>,
  sideId?: string,
    otherCampaigns?: CampaignHeader[],
): CampaignPageData | null {
  const sides = getPlayableSides(electionConfig);
    const facts = extractFacts(electionConfig);
    const filteredOthers = otherCampaigns?.filter((c) => c.id !== campaign.id);
    if (!sideId) {
        return {
            campaign,
            sides,
            facts,
            ...(filteredOthers ? { otherCampaigns: filteredOthers } : {}),
        };
    }
  const side = sides.find((s) => s.id === sideId);
    return side
        ? {
            campaign,
            sides,
            side,
            facts,
            ...(filteredOthers ? { otherCampaigns: filteredOthers } : {}),
        }
        : null;
}

export function buildCampaignPageMeta({
  campaign,
  side,
}: CampaignPageData): PageMeta {
    const isHungarian = (i18n.language ?? "hu").startsWith("hu");
  if (!side) {
    return {
            title:
                isHungarian && campaign.seoTitle
                    ? campaign.seoTitle
                    : t("campaignPage.meta.campaignTitle", { campaign: campaign.label }),
            description:
                isHungarian && campaign.seoDescription
                    ? campaign.seoDescription
                    : truncate(campaign.description, META_DESCRIPTION_LENGTH),
      path: campaignPagePath(campaign.id),
      image: ogImagePath(campaign.id),
    };
  }
    const candidateNames = side.candidates.map((c) => c.label).join(" / ");
  const about = side.candidate.description ?? side.description ?? "";
  return {
    title: t("campaignPage.meta.sideTitle", {
            candidate: candidateNames,
            party: side.label,
      year: campaign.year,
    }),
    description: truncate(
      `${t("campaignPage.meta.sideDescription", {
                candidate: candidateNames,
                party: side.label,
        campaign: campaign.label,
      })} ${about}`.trim(),
      META_DESCRIPTION_LENGTH,
    ),
    path: campaignPagePath(campaign.id, side.id),
    image: ogImagePath(campaign.id, side.id),
  };
}

export function buildCampaignJsonLd(
  data: CampaignPageData,
  meta: PageMeta,
  origin = SITE_ORIGIN,
) {
    const campaignUrl = `${origin}${campaignPagePath(data.campaign.id)}`;
    const breadcrumbs = [
        {
            "@type": "ListItem",
            position: 1,
            name: "Kampánykörút",
            item: `${origin}/`,
        },
        {
            "@type": "ListItem",
            position: 2,
            name: t("campaignPage.breadcrumbHub"),
            item: `${origin}/campaigns`,
        },
        {
            "@type": "ListItem",
            position: 3,
            name: data.campaign.label,
            item: campaignUrl,
        },
        ...(data.side
            ? [
                {
                    "@type": "ListItem",
                    position: 4,
                    name: data.side.candidates.map((c) => c.label).join(" / "),
                    item: `${origin}${meta.path}`,
                },
            ]
            : []),
    ];

    const cleanGameName = data.side
        ? `${data.campaign.label} – ${data.side.candidates.map((c) => c.label).join(" / ")} (${data.side.label})`
        : data.campaign.label;

    const characters = data.side
        ? data.side.candidates.map((candidate) => ({
            "@type": "Person",
            name: candidate.label,
        }))
        : undefined;

  return {
    "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "BreadcrumbList",
                itemListElement: breadcrumbs,
            },
            {
                "@type": "VideoGame",
                name: cleanGameName,
                description: meta.description,
                url: `${origin}${meta.path}`,
                image: `${origin}${meta.image}`,
                inLanguage: "hu",
                genre: ["Simulation", "Strategy"],
                gamePlatform: "Web browser",
                playMode: "SinglePlayer",
                applicationCategory: "Game",
                operatingSystem: "Web",
                isPartOf: {
                    "@type": "VideoGame",
                    name: "Kampánykörút",
                    url: `${origin}/`,
                },
                ...(characters
                    ? {
                        character: characters.length === 1 ? characters[0] : characters,
                    }
                    : {}),
                offers: { "@type": "Offer", price: "0", priceCurrency: "HUF" },
            },
        ],
  };
}

export type MetaEntry =
  | { kind: "meta"; attr: "name" | "property"; key: string; content: string }
  | { kind: "canonical"; href: string };

export function buildMetaEntries(
  meta: PageMeta,
  origin = SITE_ORIGIN,
): MetaEntry[] {
  const url = `${origin}${meta.path}`;
  const image = `${origin}${meta.image}`;
  const entry = (
    attr: "name" | "property",
    key: string,
    content: string,
  ): MetaEntry => ({ kind: "meta", attr, key, content });
  return [
    entry("name", "description", meta.description),
    { kind: "canonical", href: url },
    entry("property", "og:type", "website"),
    entry("property", "og:url", url),
    entry("property", "og:title", meta.title),
    entry("property", "og:description", meta.description),
    entry("property", "og:image", image),
    entry("property", "og:image:width", String(OG_IMAGE_SIZE.width)),
    entry("property", "og:image:height", String(OG_IMAGE_SIZE.height)),
    entry("name", "twitter:card", "summary_large_image"),
    entry("name", "twitter:title", meta.title),
    entry("name", "twitter:description", meta.description),
    entry("name", "twitter:image", image),
  ];
}
