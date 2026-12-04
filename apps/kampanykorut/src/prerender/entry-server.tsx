import "reflect-metadata";
import "../di/container";
import i18n from "@logic/i18n/i18n";
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import {
  createStaticHandler,
  createStaticRouter,
  StaticRouterProvider,
} from "react-router";
import { AboutPageView } from "../components/ui/aboutPage/AboutPage";
import {
    ABOUT_PAGE_PATH,
    buildAboutPageMeta,
} from "../components/ui/aboutPage/aboutPage.meta";
import {
  buildCampaignJsonLd,
  buildCampaignPageData,
  buildCampaignPageMeta,
  campaignBannerPath,
  type CampaignPageData,
  campaignPagePath,
  ogImagePath,
    SITE_ORIGIN,
} from "../components/ui/campaignPage/campaignPage.data";
import { CampaignPageView } from "../components/ui/campaignPage/CampaignPageView";
import {
    buildCampaignsHubJsonLd,
    buildCampaignsHubMeta,
    type CampaignHubItem,
    CAMPAIGNS_HUB_PATH,
} from "../components/ui/campaignPage/campaignsHub.data";
import { CampaignsHubView } from "../components/ui/campaignPage/CampaignsHubView";
import { sortCampaigns } from "../components/ui/menu/campaignSelector/campaignSelector.utils";
import { CampaignsSection } from "../components/ui/menu/landing/CampaignsSection";
import { getLandingFaqItems } from "../components/ui/menu/landing/landingFaq.data";
import { LandingFooter } from "../components/ui/menu/landing/LandingFooter";
import { LandingHero } from "../components/ui/menu/landing/LandingHero";
import { LandingHighlights } from "../components/ui/menu/landing/LandingHighlights";
import type { Campaign } from "../components/ui/menu/landing/types";
import { NewsPageLayout } from "../components/ui/news/NewsPageLayout";
import { applyMetaToHtml } from "./applyMetaToHtml";

export {
  buildCampaignPageData,
  campaignBannerPath,
  campaignPagePath,
  ogImagePath,
};

async function renderWithRouter(path: string, element: ReactElement) {
  const { query, dataRoutes } = createStaticHandler([{ path: "*", element }]);
  const context = await query(new Request(`http://localhost${path}`));
  if (context instanceof Response) {
    throw new Error(`Unexpected response while prerendering ${path}`);
  }
  return renderToString(
    <StaticRouterProvider
      router={createStaticRouter(dataRoutes, context)}
      context={context}
      hydrate={false}
    />,
  );
}

export async function renderCampaignPage(
  template: string,
  data: CampaignPageData,
  origin?: string,
) {
  await i18n.changeLanguage("hu");
  const meta = buildCampaignPageMeta(data);
    const footerCampaigns = [data.campaign, ...(data.otherCampaigns ?? [])];
  const body = await renderWithRouter(
    meta.path,
        <NewsPageLayout campaigns={footerCampaigns}>
      <CampaignPageView data={data} onStart={() => {}} onBack={() => {}} />
    </NewsPageLayout>,
  );
  return applyMetaToHtml(
    template,
    meta,
    body,
    origin,
    buildCampaignJsonLd(data, meta, origin),
  );
}

const PRE_HYDRATION_LINKS = `<script>(function(){var r=document.querySelector("#root > div");if(!r)return;var m={landingChooseCampaign:"/new-game/classic",landingMenu:"/menu",aboutChooseCampaign:"/new-game/classic"};r.addEventListener("click",function(e){var b=e.target.closest("[data-testid]");var u=b&&m[b.getAttribute("data-testid")];if(u)location.href=u;});})();</script>`;

function buildLandingJsonLd(campaigns: Campaign[], origin = SITE_ORIGIN) {
    const sorted = sortCampaigns(campaigns, "year");

    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebSite",
                name: "Kampánykörút",
                url: `${origin}/`,
                inLanguage: ["hu", "en"],
            },
            {
                "@type": "Organization",
                name: "Kampánykörút",
                url: `${origin}/`,
                logo: `${origin}/apple-touch-icon.png`,
                email: "hello@kampanykorut.hu",
                sameAs: ["https://github.com/cyclopscatstudios/kampanykorut"],
            },
            {
                "@type": "VideoGame",
                name: "Kampánykörút",
                description:
                    "Ingyenes, böngészős magyar választási szimulátor. Vezesd történelmi vagy jelenkori választások kampányait valódi választókerületeken, és nézd meg, hány mandátumot szerezhetsz!",
                url: `${origin}/`,
                image: `${origin}/og/home.jpg`,
                genre: ["Simulation", "Strategy"],
                gamePlatform: "Web browser",
                playMode: "SinglePlayer",
                inLanguage: ["hu", "en"],
                applicationCategory: "Game",
                operatingSystem: "Web",
                publisher: {
                    "@type": "Organization",
                    name: "Kampánykörút",
                    url: `${origin}/`,
                },
                offers: { "@type": "Offer", price: "0", priceCurrency: "HUF" },
            },
            {
                "@type": "ItemList",
                name: "Elérhető választási kampányok",
                itemListElement: sorted.map((campaign, index) => ({
                    "@type": "ListItem",
                    position: index + 1,
                    name: campaign.label,
                    url: `${origin}${campaignPagePath(campaign.id)}`,
                })),
            },
        ],
    };
}

export async function renderLandingPage(
  template: string,
  campaigns: Campaign[],
    origin = SITE_ORIGIN,
) {
  await i18n.changeLanguage("hu");
  const noop = () => {};
    const sorted = sortCampaigns(campaigns, "year");
  const body = await renderWithRouter(
    "/",
    <div className="min-h-screen w-full bg-[#0f172a] text-slate-100">
            <main>
                <LandingHero
                    onChooseCampaign={noop}
                    onRandomStart={noop}
                    onOpenMenu={noop}
                />
                <CampaignsSection campaigns={sorted} onOpenCampaign={noop} />
                <LandingHighlights />
            </main>
            <LandingFooter campaigns={sorted} />
    </div>,
  );
    const jsonLd = buildLandingJsonLd(sorted, origin);
    const preloadLcp =
        '    <link rel="preload" as="image" href="/landing/map-preview.webp" type="image/webp" />\n  </head>';
    return template
        .replace("</head>", preloadLcp)
        .replace(
            /(<script type="application\/ld\+json">)[\s\S]*?(<\/script>)/,
            (_, open: string, close: string) =>
                `${open}${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}${close}`,
        )
        .replace(
            '<div id="root"></div>',
            `<div id="root">${body}</div>${PRE_HYDRATION_LINKS}`,
        );
}

export async function renderAboutPage(
    template: string,
    campaigns: Campaign[],
    origin = SITE_ORIGIN,
) {
    await i18n.changeLanguage("hu");
    const noop = () => { };
    const sorted = sortCampaigns(campaigns, "year");
    const meta = buildAboutPageMeta();
    const body = await renderWithRouter(
        ABOUT_PAGE_PATH,
        <AboutPageView
            campaigns={sorted}
            onChooseCampaign={() => noop}
            onRandomStart={() => noop}
        />,
    );
    const faqItems = getLandingFaqItems();
    const jsonLd = {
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
                        name: "A játékról",
                        item: `${origin}${ABOUT_PAGE_PATH}`,
                    },
                ],
            },
            {
                "@type": "WebPage",
                name: meta.title,
                description: meta.description,
                url: `${origin}${ABOUT_PAGE_PATH}`,
                inLanguage: "hu",
                isPartOf: {
                    "@type": "WebSite",
                    name: "Kampánykörút",
                    url: `${origin}/`,
                },
            },
            {
                "@type": "FAQPage",
                mainEntity: faqItems.map((item) => ({
                    "@type": "Question",
                    name: item.q,
                    acceptedAnswer: {
                        "@type": "Answer",
                        text: item.a,
                    },
                })),
            },
        ],
    };
    return applyMetaToHtml(template, meta, body, origin, jsonLd).replace(
        "</body>",
        `${PRE_HYDRATION_LINKS}</body>`,
    );
}

export async function renderCampaignsHubPage(
    template: string,
    items: CampaignHubItem[],
    origin = SITE_ORIGIN,
) {
    await i18n.changeLanguage("hu");
    const sorted = [...items].sort(
        (a, b) =>
            b.campaign.year - a.campaign.year ||
            a.campaign.id.localeCompare(b.campaign.id),
    );
    const meta = buildCampaignsHubMeta();
    const body = await renderWithRouter(
        CAMPAIGNS_HUB_PATH,
        <NewsPageLayout campaigns={sorted.map((item) => item.campaign)}>
            <CampaignsHubView items={sorted} onStartCampaign={() => { }} />
        </NewsPageLayout>,
    );
    return applyMetaToHtml(
        template,
        meta,
        body,
        origin,
        buildCampaignsHubJsonLd(sorted, meta, origin),
  );
}
