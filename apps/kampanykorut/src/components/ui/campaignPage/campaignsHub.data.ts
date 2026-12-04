import type { CampaignHeader } from "@logic/application/hooks/useGetCampaigns";
import { t } from "i18next";
import {
    campaignBannerPath,
    type CampaignPageFacts,
    campaignPagePath,
    type CampaignPageSide,
    type PageMeta,
    SITE_ORIGIN,
} from "./campaignPage.data";

export const CAMPAIGNS_HUB_PATH = "/campaigns";

export interface CampaignHubItem {
    campaign: CampaignHeader;
    sides: CampaignPageSide[];
    facts: CampaignPageFacts;
}

export function buildCampaignsHubMeta(): PageMeta {
    return {
        title: t("campaignPage.hub.meta.title"),
        description: t("campaignPage.hub.meta.description"),
        path: CAMPAIGNS_HUB_PATH,
        image: "/og/campaigns.jpg",
    };
}

export function buildCampaignsHubJsonLd(
    items: CampaignHubItem[],
    meta: PageMeta,
    origin = SITE_ORIGIN,
) {
    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "BreadcrumbList",
                itemListElement: [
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
                        item: `${origin}${CAMPAIGNS_HUB_PATH}`,
                    },
                ],
            },
            {
                "@type": "CollectionPage",
                name: meta.title,
                description: meta.description,
                url: `${origin}${CAMPAIGNS_HUB_PATH}`,
                inLanguage: "hu",
                isPartOf: {
                    "@type": "WebSite",
                    name: "Kampánykörút",
                    url: `${origin}/`,
                },
                mainEntity: {
                    "@type": "ItemList",
                    itemListElement: items.map(({ campaign }, index) => ({
                        "@type": "ListItem",
                        position: index + 1,
                        url: `${origin}${campaignPagePath(campaign.id)}`,
                        name: campaign.label,
                        description: campaign.seoDescription ?? campaign.description,
                        image: `${origin}${campaignBannerPath(campaign)}`,
                    })),
                },
            },
        ],
    };
}
