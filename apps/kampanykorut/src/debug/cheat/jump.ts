import {
  ConfigEngine,
  createCampaignEngine,
  SettingsEngine,
  StateEngine,
  toStoredCampaignState,
} from "@logic/application";
import { SessionStore } from "@logic/infra/sessionStore";
import { createLogger } from "@shared/logger";
import type { CampaignState } from "@shared/types";
import { container } from "tsyringe";
import { autoPlay, type JumpOutcome, type JumpTarget } from "./autoPlay";
import { getCheatSettings, updateCheatSettings } from "./cheatStore";
import { getSideKey, loadSideLines } from "./winningLines";

const log = createLogger("cheatJump");

export type JumpStatus = "matched" | "closest" | "unreachable";

const ROUTES: Record<JumpTarget, string> = {
  secondRound: "",
  coalition: "/coalition",
  end: "/end-results",
};

export async function jumpTo(
  shown: CampaignState,
  target: JumpTarget,
  outcome: JumpOutcome,
): Promise<JumpStatus> {
  const stateEngine = container.resolve(StateEngine);
  const state = stateEngine.getCampaignState() ?? shown;
  const campaignId = state.activeCampaignId;
  const config = container.resolve(ConfigEngine).getCampaignConfig(campaignId);
  const { campaignEngine } = createCampaignEngine(
    config,
    campaignId,
    state.playerSide?.partyId,
    state.playerSide?.candidateId,
  );
  const selected = getCheatSettings().selectedLines[getSideKey(state) ?? ""];
  const lines = (await loadSideLines(state)).sort(
    (a, b) => Number(b.name === selected) - Number(a.name === selected),
  );

  const result = autoPlay(
    {
      campaignId,
      config,
      engine: campaignEngine,
      settings: {
        ...container.resolve(SettingsEngine).getGameSettings(),
        showAdvisorFeedback: false,
      },
      lines,
    },
    { state, history: stateEngine.getHistory() ?? [] },
    target,
    outcome,
  );
  if (!result) {
    log.warn("Jump target not reachable", { campaignId, target, outcome });
    updateCheatSettings({ lastJump: "unreachable" });
    return "unreachable";
  }

  const sessionId = stateEngine.getSessionId();
  const store = container.resolve(SessionStore);
  await store.putSession(
    sessionId,
    toStoredCampaignState(result.state),
    result.history,
    Date.now(),
  );
  await store.flush();
  log.info("Cheat jump", {
    campaignId,
    target,
    outcome,
    matched: result.matched,
    turn: result.state.turn,
  });
  const status = result.matched ? "matched" : "closest";
  updateCheatSettings({ lastJump: status });
  window.location.assign(
    `/game/${campaignId}${ROUTES[target]}?sessionId=${sessionId}`,
  );
  return status;
}
