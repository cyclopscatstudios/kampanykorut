import { NEWS_PATH } from "@logic/application/news/newsPaths";
import { SessionStore } from "@logic/infra/sessionStore";
import { createBrowserRouter, redirect } from "react-router";
import { container } from "tsyringe";
import {
  MainGameScreenWrapper,
  NewGameLayout,
  RootLayout,
  ScrollLayout,
} from "./AppLayout";
import { ErrorPage } from "./components/ErrorPage";
import { campaignPageLoader } from "./components/loaders/campaignPage.loader";
import { campaignsHubLoader } from "./components/loaders/campaignsHub.loader";
import { coalitionLoader } from "./components/loaders/coalition.loader";
import { finalResultLoader } from "./components/loaders/finalResult.loader";
import { mainGameScreenLoader } from "./components/loaders/mainGameScreen.loader";
import { mainMenuLoader } from "./components/loaders/mainMenu.loader";
import { newGameSelectorLoader } from "./components/loaders/newGameSelector.loader";
import { politicalDashboardLoader } from "./components/loaders/politicalDashboard.loader";
import {
  landingPageRouter,
  rootLoader,
} from "./components/loaders/route.loader";
import { sideSelectorLoader } from "./components/loaders/sideSelector.loader";
import {
  ABOUT_PAGE_PATH,
  AboutPage,
} from "./components/ui/aboutPage/AboutPage";
import { CampaignPage } from "./components/ui/campaignPage/CampaignPage";
import { CAMPAIGN_PAGE_PATH } from "./components/ui/campaignPage/campaignPage.data";
import { CAMPAIGNS_HUB_PATH } from "./components/ui/campaignPage/campaignsHub.data";
import { CampaignsHubPage } from "./components/ui/campaignPage/CampaignsHubPage";
import { CoalitionPage } from "./components/ui/coalition/CoalitionPage";
import { PoliticalDashboardPage } from "./components/ui/dashboard/PoliticalDashboardPage";
import { FinalResultScreen } from "./components/ui/gameplay/FinalResultScreen/EndResultScreen";
import { AboutMenu } from "./components/ui/menu/AboutMenu";
import { ClassicModeSelectorMenu } from "./components/ui/menu/ClassicModeSelectorMenu";
import { LandingPage } from "./components/ui/menu/landing";
import { LoadSavedSessionsMenu } from "./components/ui/menu/LoadSavedGamesMenu";
import { MainMenu } from "./components/ui/menu/MainMenu";
import { PrivacyPage } from "./components/ui/menu/PrivacyPage";
import { SettingsMenu } from "./components/ui/menu/SettingsMenu";
import { SideSelectorMenu } from "./components/ui/menu/SideSelectorMenu";
import { NewsArchivePage } from "./components/ui/news/NewsArchivePage";
import { NewsDetailPage } from "./components/ui/news/NewsDetailPage";

function afterHydration<A extends unknown[], R>(loader: (...args: A) => R) {
  return async (...args: A) => {
    await container.resolve(SessionStore).ready();
    return loader(...args);
  };
}

export const router = createBrowserRouter([
  {
    element: <ScrollLayout />,
    children: [
      {
        path: "/",
        element: <LandingPage />,
        loader: afterHydration(landingPageRouter),
      },
      {
        path: ABOUT_PAGE_PATH,
        element: <AboutPage />,
        errorElement: <ErrorPage />,
      },
      {
        path: NEWS_PATH,
        element: <NewsArchivePage />,
        errorElement: <ErrorPage />,
      },
      {
        path: `${NEWS_PATH}/:number`,
        element: <NewsDetailPage />,
        errorElement: <ErrorPage />,
      },
            {
                path: CAMPAIGNS_HUB_PATH,
                element: <CampaignsHubPage />,
                loader: campaignsHubLoader,
                errorElement: <ErrorPage />,
            },
      {
        path: `${CAMPAIGN_PAGE_PATH}/:campaignId/:sideId?`,
        element: <CampaignPage />,
        loader: campaignPageLoader,
        errorElement: <ErrorPage />,
      },
      {
        element: <RootLayout />,
        loader: afterHydration(rootLoader),
        errorElement: <ErrorPage />,
        hydrateFallbackElement: <div>loading...</div>,
        children: [
          {
            path: "menu",
            element: <MainMenu />,
            loader: afterHydration(mainMenuLoader),
          },
          { path: "settings", element: <SettingsMenu /> },
          { path: "load-game", element: <LoadSavedSessionsMenu /> },
          { path: "about", element: <AboutMenu /> },
          { path: "privacy", element: <PrivacyPage /> },
          {
            path: "new-game",
            element: <NewGameLayout />,
            children: [
              { index: true, loader: () => redirect("/new-game/classic") },
              {
                path: "classic",
                children: [
                  {
                    index: true,
                    element: <ClassicModeSelectorMenu />,
                    loader: afterHydration(newGameSelectorLoader),
                  },
                  {
                    path: "sides/:campaignId",
                    element: <SideSelectorMenu />,
                    loader: afterHydration(sideSelectorLoader),
                  },
                ],
              },
            ],
          },
          {
            path: "game/:id",
            element: <MainGameScreenWrapper />,
            loader: afterHydration(mainGameScreenLoader),
          },
          {
            path: "game/:id/dashboard",
            element: <PoliticalDashboardPage />,
            loader: afterHydration(politicalDashboardLoader),
          },
          {
            path: "game/:id/coalition",
            element: <CoalitionPage />,
            loader: afterHydration(coalitionLoader),
          },
          {
            path: "game/:id/end-results",
            element: <FinalResultScreen />,
            loader: afterHydration(finalResultLoader),
          },
        ],
      },
    ],
  },
]);
