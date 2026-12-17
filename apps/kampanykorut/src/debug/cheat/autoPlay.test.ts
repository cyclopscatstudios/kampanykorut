import { readFileSync } from "node:fs";
import path from "node:path";
import { createCampaignEngine, loadCampaignConfig } from "@logic/application";
import { forPlayerSide, needsCoalitionOffer } from "@shared/domain";
import type { CampaignState, GameMode, PlayerSide } from "@shared/types";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { buildCampaignCatalog } from "../../../plugins/campaignCatalog";
import {
  autoPlay,
  getJumpTargets,
  type JumpOutcome,
  type JumpTarget,
} from "./autoPlay";

const publicDir = path.resolve(__dirname, "../../../public");

beforeAll(() => {
  vi.stubGlobal("fetch", async (url: string) => {
    const data =
      url === "/assets/jsons/campaigns.json"
        ? buildCampaignCatalog(path.join(publicDir, "campaigns"))
        : JSON.parse(readFileSync(path.join(publicDir, url), "utf8"));
    return { ok: true, json: async () => data };
  });
});

async function jump(
  campaignId: string,
  playerSide: PlayerSide,
  target: JumpTarget,
  outcome: JumpOutcome,
  gameMode?: GameMode,
) {
  const config = await loadCampaignConfig(campaignId);
  const { campaignEngine } = createCampaignEngine(
    config,
    campaignId,
    playerSide.partyId,
    playerSide.candidateId,
  );
  const state = {
    ...campaignEngine.createInitialState(
      campaignId,
      { activeCampaignId: campaignId, playerSide, gameMode } as CampaignState,
      config.electionConfig,
      playerSide.partyId,
    ),
    playerSide,
  };
  const result = autoPlay(
    {
      campaignId,
      config,
      engine: campaignEngine,
      settings: { showAdvisorFeedback: false, language: "hu" },
    },
    { state, history: [] },
    target,
    outcome,
  );
  return { result, config, state };
}

describe("autoPlay", () => {
  it("stops a two-round campaign at the bargaining", async () => {
    const { result } = await jump(
      "1990_rendszervaltas",
      { partyId: "mdf", candidateId: "antall_jozsef" },
      "secondRound",
      "win",
      "classic",
    );
    expect(result?.state.twoRound?.awaitingSecondRound).toBe(true);
    expect(result?.matched).toBe(true);
  });

  it.each<JumpOutcome>(["win", "lose", "deadlock"])(
    "ends 2022 with %s",
    async (outcome) => {
      const { result } = await jump(
        "2022_beke_vs_remeny",
        { partyId: "fidesz", candidateId: "orban_viktor" },
        "end",
        outcome,
      );
      expect(result?.state.isEnded).toBe(true);
      expect(result?.matched).toBe(true);
    },
  );

  it("reaches the coalition offer in 1957", async () => {
    const { result, config, state } = await jump(
      "1957_forradalom_oroksege",
      { partyId: "mszmp", candidateId: "nagy_imre" },
      "coalition",
      "win",
      "strategic",
    );
    expect(getJumpTargets(state, config)).toContain("coalition");
    expect(
      needsCoalitionOffer(
        result!.state,
        forPlayerSide(config, result!.state.playerSide),
      ),
    ).toBe(true);
  });

  it.each<JumpOutcome>(["win", "lose"])(
    "ends the 1990 strategic campaign with %s",
    async (outcome) => {
      const { result } = await jump(
        "1990_rendszervaltas",
        { partyId: "mdf", candidateId: "antall_jozsef" },
        "end",
        outcome,
        "strategic",
      );
      expect(result?.state.isEnded).toBe(true);
      expect(result?.matched).toBe(true);
    },
  );
});
