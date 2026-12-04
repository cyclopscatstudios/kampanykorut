import { Icon } from "@shared/ui/Icon";
import { t } from "i18next";
import { Heading } from "../../Heading";
import { getLandingFaqItems } from "./landingFaq.data";

export function LandingFaq() {
    const items = getLandingFaqItems();

    return (
        <section
            aria-labelledby="faq-heading"
            className="border-t border-white/10 px-6 py-14"
        >
            <div className="mx-auto flex max-w-4xl flex-col gap-6">
                <Heading id="faq-heading" level={2} color="white">
                    {t("landing.faq.heading")}
                </Heading>
                <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-slate-900/40">
                    {items.map((item) => (
                        <details key={item.q} className="group px-5 py-4">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-bold text-white marker:content-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">
                                <span>{item.q}</span>
                                <span
                                    aria-hidden
                                    className="shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180"
                                >
                                    <Icon name="chevron-down" color="currentColor" />
                                </span>
                            </summary>
                            <p className="mt-3 text-sm leading-relaxed text-slate-300">
                                {item.a}
                            </p>
                        </details>
                    ))}
                </div>
            </div>
        </section>
    );
}
