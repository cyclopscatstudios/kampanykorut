import type { PlayableSide } from "@shared/types";
import { pickRandomCampaign, pickRandomSide } from "./randomStart";

const side = (id: string, playableCandidates?: string[]) =>
  ({ id, label: id, mainCandidates: [], playableCandidates }) as PlayableSide;

describe("pickRandomCampaign", () => {
  const campaigns = [
    { id: "strategic", gameMode: "strategic" as const },
    { id: "a", gameMode: "classic" as const },
    {
      id: "dual",
      gameMode: "strategic" as const,
      gameModes: ["classic" as const, "strategic" as const],
    },
  ];

  it("picks classic and dual-mode campaigns, skipping strategic-only ones", () => {
    expect(pickRandomCampaign(campaigns, () => 0)).toBe("a");
    expect(pickRandomCampaign(campaigns, () => 0.99)).toBe("dual");
  });

  it("returns undefined without a classic campaign", () => {
    expect(pickRandomCampaign([campaigns[0]], () => 0)).toBeUndefined();
  });
});

describe("pickRandomSide", () => {
  it("skips sides without a playable candidate", () => {
    const sides = [side("empty", []), side("none"), side("p", ["c1", "c2"])];
    expect(pickRandomSide(sides, () => 0.99)).toEqual({
      partyId: "p",
      candidateId: "c2",
    });
  });

  it("skips strategic-only sides when sideGameModes is given", () => {
    const sides = [side("strat_only", ["c1"]), side("dual", ["c2"])];
    const sideGameModes = {
      strat_only: { c1: ["strategic" as const] },
      dual: { c2: ["classic" as const, "strategic" as const] },
    };
    expect(pickRandomSide(sides, () => 0, sideGameModes)).toEqual({
      partyId: "dual",
      candidateId: "c2",
    });
  });

  it("returns undefined when nothing is playable", () => {
    expect(pickRandomSide([side("empty", [])], () => 0)).toBeUndefined();
  });
});
