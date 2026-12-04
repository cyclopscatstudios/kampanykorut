import type { SessionKey } from "@logic/application/SessionKey";
import en from "@logic/langs/en_lang.json";
import hu from "@logic/langs/hu_lang.json";
import { StorageEngine } from "@shared/logic/application/StorageEngine";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { container } from "tsyringe";

export const SUPPORTED_LANGUAGES = ["en", "hu"] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

const DEFAULT_LANGUAGE: Language = "hu";
const STORAGE_KEY = "language";

function syncDocumentLang(lang: string) {
    if (typeof document !== "undefined" && document.documentElement) {
        document.documentElement.lang = lang;
    }
}

function readStoredLanguage(storage: StorageEngine<SessionKey>): Language {
  const stored = storage.getItem(STORAGE_KEY, "localStorage");
  if (stored && (SUPPORTED_LANGUAGES as readonly string[]).includes(stored)) {
    return stored as Language;
  }
  return DEFAULT_LANGUAGE;
}

const storage = container.resolve<StorageEngine<SessionKey>>(StorageEngine);
const initialLanguage = readStoredLanguage(storage);

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hu: { translation: hu },
  },
    lng: initialLanguage,
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: { escapeValue: false },
});

syncDocumentLang(initialLanguage);

i18n.on("languageChanged", (lng) => {
  storage.setItem(STORAGE_KEY, lng, "localStorage");
    syncDocumentLang(lng);
});

export function setLanguage(lang: Language) {
  i18n.changeLanguage(lang);
}

export default i18n;
