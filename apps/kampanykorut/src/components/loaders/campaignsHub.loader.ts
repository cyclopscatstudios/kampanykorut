import {
    type CampaignHeader,
    isCampaignListed,
    StorageEngine,
} from "@logic/application";
import { fetchJSON } from "@logic/application/fetchJSON";
import type { ElectionConfig } from "@shared/types/configs/election-config";
import { container } from "tsyringe";
import { buildCampaignPageData } from "../ui/campaignPage/campaignPage.data";
import type { CampaignHubItem } from "../ui/campaignPage/campaignsHub.data";
import { sortCampaigns } from "../ui/menu/campaignSelector/campaignSelector.utils";

export async function campaignsHubLoader(): Promise<CampaignHubItem[]> {
    const allCampaigns = await fetchJSON<CampaignHeader[]>("campaigns");
    const debugMode =
        container.resolve(StorageEngine).getItem("debugMode", "localStorage") ===
        "true";
    const listed = sortCampaigns(
        allCampaigns.filter((c) => isCampaignListed(c, debugMode)),
        "year",
    );
    const items = await Promise.all(
        listed.map(async (campaign) => {
            const electionConfig = await fetchJSON<ElectionConfig>(
                "electionConfig",
                campaign.route,
            );
            const data = buildCampaignPageData(campaign, electionConfig)!;
            return {
                campaign,
                sides: data.sides,
                facts: data.facts!,
            };
        }),
    );
    return items;
}
