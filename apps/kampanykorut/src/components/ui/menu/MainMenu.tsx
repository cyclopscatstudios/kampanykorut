import { useTranslateLang } from "@shared/logic/hooks/useTranslateLang";
import { MenuItemId } from "@shared/types";
import { MenuList, Text } from "@shared/ui";
import { Button } from "@shared/ui/Button";
import { Tooltip } from "@shared/ui/Tooltip";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLoaderData, useNavigate } from "react-router";
import logo from "../../../../../../brand-assets/svg/logo-stacked-dark.svg";
import { buildInfo } from "../../../buildInfo";
import { BugReporterButton } from "../gameplay/BugReporter/BugReporterButton";
import { BugReporterModal } from "../gameplay/BugReporter/BugReporterModal";
import { NewsBell } from "../news/NewsBell";
import { ContactLinks } from "./ContactLinks";

export function MainMenu() {
  const [openBugReporter, setOpenBugReporter] = useState(false);
  const quotesByLang = useLoaderData();
  const { i18n } = useTranslation();
  const shuffledQuotes = useMemo(
    () => shuffle(quotesByLang[i18n.language] ?? quotesByLang.en),
    [quotesByLang, i18n.language],
  );
  const [quoteIndex, setQuoteIndex] = useState(0);
  const newGame = useTranslateLang("mainMenu.newGame");
  const loadGame = useTranslateLang("mainMenu.loadGame");
  const settings = useTranslateLang("mainMenu.settings");
  const about = useTranslateLang("mainMenu.about");
  const backToLanding = useTranslateLang("mainMenu.backToLanding");
  const navigate = useNavigate();

  return (
    <div className="relative w-full h-full flex flex-col overflow-y-auto">
      <div className="absolute top-0 left-0 p-4 z-20">
        <Tooltip content={backToLanding} position="right">
          <Button
            variant="underline"
            aria-label={backToLanding}
            testId="backToLanding"
            onClick={() => navigate("/")}
          >
            <Button.Icon name="house-fill" />
          </Button>
        </Tooltip>
      </div>
      <div className="absolute top-0 right-0 p-4 flex gap-2 z-20">
        <NewsBell />
        <BugReporterButton
          onChange={() => setOpenBugReporter(true)}
          variant="main"
        />
      </div>
      <div className="w-full flex justify-center pt-8 px-4">
        <div className="flex flex-col items-center z-10">
          <img src={logo} alt="Company Logo" className="w-48 md:w-72 h-auto" />
          <div
            className="cursor-pointer w-[300px] max-w-full md:w-full my-3 md:my-5"
            onClick={() =>
              setQuoteIndex((i) => (i + 1) % shuffledQuotes.length)
            }
          >
            <Text color="lightBlue" className="text-sm">
              {shuffledQuotes[quoteIndex]}
            </Text>
          </div>
        </div>
      </div>
      <BugReporterModal
        isOpen={openBugReporter}
        setIsOpen={() => setOpenBugReporter(false)}
      />
      <div className="flex-1 flex items-center justify-center py-4 md:pt-6 md:pb-36">
        <MenuList
          listItems={[
            {
              id: MenuItemId.NewGame,
              text: newGame,
              path: "/new-game",
              icon: "play-circle-fill",
            },
            {
              id: MenuItemId.LoadSavedGame,
              text: loadGame,
              path: "/load-game",
              icon: "clipboard-data-fill",
            },
            {
              id: MenuItemId.Settings,
              text: settings,
              path: "/settings",
              icon: "gear-fill",
            },
            {
              id: MenuItemId.Back,
              text: about,
              path: "/about",
              icon: "info-circle-fill",
            },
          ]}
        />
      </div>
      <div className="px-4 pb-3">
        <div className="border-t border-gray-200/20 pt-1 flex flex-wrap items-center justify-center gap-x-3">
          <ContactLinks iconOnly />
          <Text color="gray" size="xs">
            {buildInfo.isDev
              ? "dev"
              : `v${buildInfo.version} · ${buildInfo.gitCommit}`}
          </Text>
        </div>
      </div>
    </div>
  );
}

function shuffle(quotes: Array<string>) {
  const result = [...quotes];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
