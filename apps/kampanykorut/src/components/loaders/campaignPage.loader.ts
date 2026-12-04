import {
    type CampaignHeader,
    isCampaignListed,
    StorageEngine,
} from "@logic/application";
import { fetchJSON } from "@logic/application/fetchJSON";
import type { ElectionConfig } from "@shared/types/configs/election-config";
import { data, type LoaderFunctionArgs } from "react-router";
import { container } from "tsyringe";
import { buildCampaignPageData } from "../ui/campaignPage/campaignPage.data";
import { sortCampaigns } from "../ui/menu/campaignSelector/campaignSelector.utils";

export async function campaignPageLoader({ params }: LoaderFunctionArgs) {
    const allCampaigns = await fetchJSON<CampaignHeader[]>("campaigns");
  const campaign = params.campaignId
        ? allCampaigns.find((c) => c.id === params.campaignId)
    : undefined;
  const debugMode =
    container.resolve(StorageEngine).getItem("debugMode", "localStorage") ===
    "true";
  if (!campaign || !isCampaignListed(campaign, debugMode)) {
    throw data(null, { status: 404 });
  }
  const electionConfig = await fetchJSON<ElectionConfig>(
    "electionConfig",
    campaign.route,
  );
    const otherCampaigns = sortCampaigns(
        allCampaigns.filter(
            (c) => c.id !== campaign.id && isCampaignListed(c, debugMode),
        ),
        "year",
    );
  const pageData = buildCampaignPageData(
    campaign,
    electionConfig,
    params.sideId,
        otherCampaigns,
  );
  if (!pageData) {
    throw data(null, { status: 404 });
  }
  return pageData;
}
