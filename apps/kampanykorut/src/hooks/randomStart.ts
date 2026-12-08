import type { CampaignHeader } from "@logic/application/hooks/useGetCampaigns";
import type { PlayableSide } from "@shared/types";

type Random = () => number;

const pick = <T>(items: T[], random: Random): T | undefined =>
  items[Math.floor(random() * items.length)];

export function pickRandomCampaign(
  campaigns: Pick<CampaignHeader, "id" | "gameMode" | "gameModes">[],
  random: Random = Math.random,
) {
  return pick(
    campaigns.filter((campaign) =>
      campaign.gameModes?.length
        ? campaign.gameModes.includes("classic")
        : campaign.gameMode === "classic",
    ),
    random,
  )?.id;
}

export function pickRandomSide(
  playableSides: PlayableSide[],
  random: Random = Math.random,
  sideGameModes?: CampaignHeader["sideGameModes"],
) {
  const candidatesOf = (side: PlayableSide) =>
    (side.playableCandidates ?? []).filter((candidateId) => {
      const modes = sideGameModes?.[side.id]?.[candidateId];
      return !modes?.length || modes.includes("classic");
    });
  const side = pick(
    playableSides.filter((s) => candidatesOf(s).length > 0),
    random,
  );
  const candidateId = side && pick(candidatesOf(side), random);
  return side && candidateId ? { partyId: side.id, candidateId } : undefined;
}
