import { NEWS_PATH } from "@logic/application/news/newsPaths";
import { t } from "i18next";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import logo from "../../../../../../brand-assets/svg/logo-horizontal-dark.svg";
import { ABOUT_PAGE_PATH } from "../aboutPage/AboutPage";
import { CAMPAIGNS_HUB_PATH } from "../campaignPage/campaignsHub.data";
import { LandingFooter } from "../menu/landing/LandingFooter";
import { LanguageSwitcher } from "../menu/landing/LanguageSwitcher";
import type { Campaign } from "../menu/landing/types";

export function NewsPageLayout({
    children,
    campaigns,
}: {
    children: ReactNode;
    campaigns?: Pick<Campaign, "id" | "label">[];
}) {
  return (
    <div className="flex min-h-screen w-full flex-col bg-[#0f172a] text-slate-100">
      <header className="border-b border-white/10">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-4">
          <Link to="/" aria-label={t("news.home")}>
                        <img
                            src={logo}
                            alt="Kampánykörút"
                            width={162}
                            height={36}
                            className="h-8 w-auto"
                        />
          </Link>
                    <div className="flex items-center gap-4">
                        <nav className="hidden items-center gap-4 text-sm font-bold text-slate-200 sm:flex">
                            <Link to={CAMPAIGNS_HUB_PATH} className="hover:text-white">
                                {t("landing.hero.campaigns")}
                            </Link>
                            <Link to={ABOUT_PAGE_PATH} className="hover:text-white">
                                {t("aboutPage.hero.kicker")}
                            </Link>
                            <Link to={NEWS_PATH} className="hover:text-white">
                                {t("landing.hero.news")}
                            </Link>
                        </nav>
                        <LanguageSwitcher />
                    </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        {children}
      </main>
            <LandingFooter campaigns={campaigns} />
    </div>
  );
}
