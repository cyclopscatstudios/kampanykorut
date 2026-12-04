import { StateEngine, useSettings } from "@logic/application";
import { track } from "@logic/infra/posthog/track";
import type { CampaignState } from "@shared/types";
import { useMemo } from "react";
import { useLoaderData, useNavigate } from "react-router-dom";
import { container } from "tsyringe";
import { NewsPageLayout } from "../news/NewsPageLayout";
import { sideSelectorPath } from "./campaignPage.data";
import {
    buildCampaignsHubMeta,
    type CampaignHubItem,
} from "./campaignsHub.data";
import { CampaignsHubView } from "./CampaignsHubView";
import { useDocumentMeta } from "./useDocumentMeta";

export function CampaignsHubPage() {
    const items = useLoaderData() as CampaignHubItem[];
    const navigate = useNavigate();
    const { settings } = useSettings();
    const meta = useMemo(
        () => buildCampaignsHubMeta(),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [settings.language],
    );
    useDocumentMeta(meta);

    const startCampaign = (campaignId: string) => {
        const stateEngine = container.resolve(StateEngine);
        stateEngine.startNewSession();
        stateEngine.saveState("campaignState", {
            activeCampaignId: campaignId,
            gameMode: undefined,
        } as CampaignState);
        track("campaign_page_start_clicked", { campaign_id: campaignId });
        navigate(sideSelectorPath(campaignId));
    };

    return (
        <NewsPageLayout campaigns={items.map((item) => item.campaign)}>
            <CampaignsHubView items={items} onStartCampaign={startCampaign} />
        </NewsPageLayout>
    );
}
