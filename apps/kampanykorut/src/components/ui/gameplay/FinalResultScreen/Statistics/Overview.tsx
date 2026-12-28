import {
  getParliamentaryConfig,
  getSeatedElectionConfig,
  getTwoRoundSeatTiers,
  isProportionalElection,
} from "@shared/domain";
import {
  CampaignConfig,
  CampaignState,
  FinalResults,
  HistoryItem,
} from "@shared/types";
import { Text } from "@shared/ui/Text";
import { t } from "i18next";
import { lazy, Suspense } from "react";
import type { StatisticResult } from "../statistics.utils";
import { ListOverview } from "./ListOverview";
import { MandateOverview } from "./MandateOverview";
import { MobileRankings } from "./MobileRankings";
import { PercentagesOverview } from "./PercentagesOverview";

const SupportChart = lazy(() =>
  import("./Chart").then((m) => ({ default: m.SupportChart })),
);

export function Overview({
  results,
  state,
  config,
  playerSide,
  largestVictories,
  largestDefeats,
  closestDistricts,
  turnHistory,
}: {
  state: CampaignState | null;
  turnHistory: HistoryItem[];
  results: FinalResults;
  config: CampaignConfig;
  playerSide: string;
  largestVictories: StatisticResult[];
  largestDefeats: StatisticResult[];
  closestDistricts: StatisticResult[];
}) {
  const party = results.mandates.find((party) => party.party === playerSide);
  const percentage = results.percentages.partyListResults[playerSide];
  const seatConfig = getParliamentaryConfig(
    getSeatedElectionConfig(config.electionConfig, state ?? undefined),
  );
  const proportional = isProportionalElection(seatConfig);
  const tiers = getTwoRoundSeatTiers(results, playerSide);
  const seatTiles = tiers
    ? [
        {
          key: "constituencySeats",
          label: t("endResult.statistics.overview.constituencySeats"),
          ...tiers.constituency,
        },
        {
          key: "regionalSeats",
          label: t("endResult.statistics.overview.regionalSeats"),
          ...tiers.territorial,
        },
        {
          key: "nationalListSeats",
          label: t("endResult.statistics.overview.nationalListSeats"),
          ...tiers.national,
        },
      ]
    : seatConfig
      ? [
          {
            key: "constituency",
            label: t(
              proportional
                ? "endResult.statistics.overview.regionalSeats"
                : "endResult.statistics.overview.constituencySeats",
            ),
            won: party?.constituencySeats ?? 0,
            all: seatConfig.allSeats - seatConfig.listSeats,
          },
          {
            key: "list",
            label: t(
              proportional
                ? "endResult.statistics.overview.nationalSeats"
                : "endResult.statistics.overview.listSeats",
            ),
            won: party?.listSeats ?? 0,
            all: seatConfig.listSeats,
          },
        ]
      : [];

  return (
    <div className="flex flex-col justify-center items-stretch md:items-center min-w-0">
      <div
        className={`${tiers ? "grid grid-cols-2" : seatConfig ? "grid grid-cols-3" : "flex justify-center"} md:flex gap-2 mb-3`}
      >
        {seatTiles.map((tile) => (
          <MandateOverview
            key={tile.key}
            all={tile.all}
            mandates={tile.won}
            label={tile.label}
          />
        ))}
        <PercentagesOverview
          label={t("endResult.statistics.overview.partyListResults")}
          percentage={Number(percentage.toFixed(2)) * 100}
        />
      </div>
      {seatConfig && party && (
        <Text className="text-center mb-3">
          {t("endResult.statistics.overview.totalSeats", {
            seats: party.totalSeats,
            all: seatConfig.allSeats,
          })}
        </Text>
      )}
      <MobileRankings
        config={config}
        largestVictories={largestVictories}
        largestDefeats={largestDefeats}
        closestDistricts={closestDistricts}
      />
      <div className="hidden md:flex gap-2">
        <ListOverview
          label={t("endResult.statistics.overview.biggestVictories")}
          iconName="check-circle-fill"
          list={largestVictories}
          config={config}
          getParty={(e) => e.playerParty}
          renderValue={(e) => (
            <Text>+{e.percentageDifference.toFixed(1)}%</Text>
          )}
        />
        <ListOverview
          label={t("endResult.statistics.overview.biggestDefeats")}
          iconName="x-circle-fill"
          list={largestDefeats}
          config={config}
          getParty={(e) => e.opponentParty}
          renderValue={(e) => <Text>{e.percentageDifference.toFixed(1)}%</Text>}
        />
        <ListOverview
          label={t("endResult.statistics.overview.closestDistricts")}
          iconName="exclamation-circle-fill"
          list={closestDistricts}
          config={config}
          getParty={(e) => e.winnerParty ?? ""}
          renderValue={(e) => <Text>{e.percentageDifference.toFixed(1)}%</Text>}
        />
      </div>
      <div className="w-full mt-4">
        <Suspense>
          <SupportChart
            label={t("endResult.statistics.overview.supportTrendLabel")}
            turnHistory={turnHistory}
            config={config}
          />
        </Suspense>
      </div>
    </div>
  );
}
