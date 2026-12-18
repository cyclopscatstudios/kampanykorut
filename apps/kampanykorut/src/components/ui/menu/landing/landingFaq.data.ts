import { t } from "i18next";

export interface FaqItem {
  q: string;
  a: string;
}

export function getLandingFaqItems(): FaqItem[] {
  const raw = t("landing.faq.items", { returnObjects: true });
  return Array.isArray(raw) ? (raw as FaqItem[]) : [];
}
