import { t } from "i18next";
import type { PageMeta } from "../campaignPage/campaignPage.data";

export const ABOUT_PAGE_PATH = "/about-the-game";

export function buildAboutPageMeta(): PageMeta {
    return {
        title: t("aboutPage.meta.title"),
        description: t("aboutPage.meta.description"),
        path: ABOUT_PAGE_PATH,
        image: "/og/about.jpg",
    };
}
