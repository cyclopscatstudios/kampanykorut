import { NEWS_PATH } from "@logic/application/news/newsPaths";
import { Text } from "@shared/ui/Text";
import { t } from "i18next";
import { Link } from "react-router-dom";
import { ABOUT_PAGE_PATH } from "../../aboutPage/AboutPage";
import { campaignPagePath } from "../../campaignPage/campaignPage.data";
import { CAMPAIGNS_HUB_PATH } from "../../campaignPage/campaignsHub.data";
import { ContactLinks } from "../ContactLinks";
import type { Campaign } from "./types";

interface LandingFooterProps {
    campaigns?: Pick<Campaign, "id" | "label">[];
}

export function LandingFooter({ campaigns }: LandingFooterProps = {}) {
    const navLinkClass =
        "rounded-sm px-2 py-1 text-xs font-semibold text-slate-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400";

  return (
        <footer className="border-t border-white/10 px-6 py-8 text-center flex flex-col items-center gap-4">
            <nav
                aria-label={t("landing.footerNav.label")}
                className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1"
            >
                <Link to="/" className={navLinkClass}>
                    {t("landing.footerNav.home")}
                </Link>
                <Link to={CAMPAIGNS_HUB_PATH} className={navLinkClass}>
                    {t("landing.footerNav.campaigns")}
                </Link>
                <Link to={ABOUT_PAGE_PATH} className={navLinkClass}>
                    {t("landing.footerNav.about")}
                </Link>
                <Link to={NEWS_PATH} className={navLinkClass}>
                    {t("landing.footerNav.news")}
                </Link>
            </nav>
            {campaigns && campaigns.length > 0 && (
                <nav
                    aria-label={t("landing.footerNav.campaigns")}
                    className="flex max-w-4xl flex-wrap items-center justify-center gap-x-3 gap-y-1"
                >
                    {campaigns.map((campaign) => (
                        <Link
                            key={campaign.id}
                            to={campaignPagePath(campaign.id)}
                            className="rounded-sm px-1.5 py-0.5 text-xs text-slate-400 transition-colors hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                        >
                            {campaign.label}
                        </Link>
                    ))}
                </nav>
            )}
      <ContactLinks />
      <Text color="gray" size="xs">
        {t("landing.footer")}
      </Text>
    </footer>
  );
}
