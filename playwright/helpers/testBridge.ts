import type { Page } from "@playwright/test";
import type { CampaignState, PlayerSide } from "@shared/types";

/** questionId -> answerId. Questions not listed fall back to their first possible answer. */
type AnswerPlan = Record<string, string>;

type SeedResult = { sessionId: string; state: CampaignState | null };

interface CampaignBridge {
  seedCampaign(
    campaignId: string,
    playerSide?: PlayerSide,
  ): Promise<SeedResult | undefined>;
  playCampaign(
    campaignId: string,
    playerSide?: PlayerSide,
    answerPlan?: AnswerPlan,
  ): Promise<SeedResult | undefined>;
  getCampaignState(): Promise<CampaignState | undefined>;
}

type BridgeGlobal = { kampanykorut?: CampaignBridge };

export class TestBridge {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async seedCampaign(campaignId: string, playerSide?: PlayerSide) {
    return this.page.evaluate(
      ({ campaignId, playerSide }) =>
        (globalThis as unknown as BridgeGlobal).kampanykorut?.seedCampaign(
          campaignId,
          playerSide,
        ),
      { campaignId, playerSide },
    );
  }

  async playCampaign(
    campaignId: string,
    playerSide?: PlayerSide,
    answerPlan?: AnswerPlan,
  ) {
    return this.page.evaluate(
      ({ campaignId, playerSide, answerPlan }) =>
        (globalThis as unknown as BridgeGlobal).kampanykorut?.playCampaign(
          campaignId,
          playerSide,
          answerPlan,
        ),
      { campaignId, playerSide, answerPlan },
    );
  }

  getCampaignState() {
    return this.page.evaluate(() =>
      (globalThis as unknown as BridgeGlobal).kampanykorut?.getCampaignState(),
    );
  }
}
