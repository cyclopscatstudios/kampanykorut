import { Text } from "@shared/ui/Text";
import { t } from "i18next";
import { ContactLinks } from "../ContactLinks";

export function LandingFooter() {
  return (
    <footer className="border-t border-white/10 px-6 py-8 text-center flex flex-col items-center gap-3">
      <ContactLinks />
      <Text color="gray" size="xs">
        {t("landing.footer")}
      </Text>
    </footer>
  );
}
