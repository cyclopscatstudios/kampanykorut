import { t } from "i18next";

export interface FaqItem {
    q: string;
    a: string;
}

export function getLandingFaqItems(): FaqItem[] {
    return t("landing.faq.items", { returnObjects: true }) as FaqItem[];
}
