import { StateEngine, useSettings } from "@logic/application";
import { track } from "@logic/infra/posthog/track";
import type { CampaignState } from "@shared/types";
import { useMemo } from "react";
import { useLoaderData, useNavigate } from "react-router-dom";
import { container } from "tsyringe";
import { NewsPageLayout } from "../news/NewsPageLayout";
import {
  buildCampaignPageMeta,
  type CampaignPageData,
  sideSelectorPath,
} from "./campaignPage.data";
import { CampaignPageView } from "./CampaignPageView";
import { useDocumentMeta } from "./useDocumentMeta";

export function CampaignPage() {
  const data = useLoaderData() as CampaignPageData;
  const navigate = useNavigate();
  const { settings } = useSettings();
  const meta = useMemo(
    () => buildCampaignPageMeta(data),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, settings.language],
  );
  useDocumentMeta(meta);

  const start = (sideId?: string) => {
    const stateEngine = container.resolve(StateEngine);
    stateEngine.startNewSession();
    stateEngine.saveState("campaignState", {
      activeCampaignId: data.campaign.id,
      gameMode: undefined,
    } as CampaignState);
    track("campaign_page_start_clicked", {
      campaign_id: data.campaign.id,
      side_id: sideId,
    });
    navigate(sideSelectorPath(data.campaign.id, sideId));
  };

  const back = () => {
    if ((window.history.state?.idx ?? 0) > 0) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

    const allFooterCampaigns = [data.campaign, ...(data.otherCampaigns ?? [])];

  return (
        <NewsPageLayout campaigns={allFooterCampaigns}>
      <CampaignPageView data={data} onStart={start} onBack={back} />
    </NewsPageLayout>
  );
}
