import type { IconName } from "@shared/types";
import { Icon } from "@shared/ui/Icon";
import { t } from "i18next";
import { Link } from "react-router-dom";
import { ABOUT_PAGE_PATH } from "../../aboutPage/AboutPage";
import { Heading } from "../../Heading";

interface HighlightItem {
    title: string;
    body: string;
}

const ICONS: IconName[] = [
    "map-fill",
    "bar-chart-fill",
    "bullseye",
    "clock-history",
];

export function LandingHighlights() {
    const items = t("landing.highlights.items", {
        returnObjects: true,
    }) as HighlightItem[];

    return (
        <section
            aria-labelledby="highlights-heading"
            className="border-t border-white/10 bg-[#131d35]/60 px-6 py-14"
        >
            <div className="mx-auto flex max-w-6xl flex-col gap-8">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                    <Heading id="highlights-heading" level={2} color="white">
                        {t("landing.highlights.heading")}
                    </Heading>
                    <Link
                        to={ABOUT_PAGE_PATH}
                        className="text-sm font-bold text-blue-400 hover:text-blue-300"
                    >
                        {t("landing.highlights.moreLink")} →
                    </Link>
                </div>
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {items.map((item, index) => (
                        <li
                            key={item.title}
                            className="flex flex-col gap-2.5 rounded-lg border border-blue-500/20 bg-slate-900/50 p-5"
                        >
                            <span className="inline-flex size-9 items-center justify-center rounded-md bg-blue-500/15 text-blue-300">
                                <Icon name={ICONS[index] ?? "star-fill"} color="currentColor" />
                            </span>
                            <h3 className="text-base font-bold text-white">{item.title}</h3>
                            <p className="text-sm leading-relaxed text-slate-300">
                                {item.body}
                            </p>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
