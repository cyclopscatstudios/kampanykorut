import type {
  CampaignState,
  CandidateListData,
  ElectionConfig,
} from "@shared/types";
import { getSecondRoundCampaignView } from "./SecondRoundPlan";

const row = (oevk: number, partok: Record<string, number>) => ({
  megyekod: 1,
  megye: "A",
  oevk,
  telepules: "A",
  valasztopolgar: 1000,
  partok,
});

const rows: CandidateListData[] = [
  row(1, { mdf: 600, szdsz: 200 }),
  row(2, { mdf: 300, szdsz: 250, fkgp: 100 }),
];

const config = {
  election: {
    type: "two-round-mixed",
    regions: [],
    transfers: { fkgp: { mdf: 50, szdsz: 20 } },
    rules: { secondRoundTurnoutFactor: 1 },
  },
  parties: [],
} as unknown as ElectionConfig;

const state = (round: 1 | 2) =>
  ({
    twoRound: { round, withdrawals: [] },
    results: {
      twoRound: {
        districts: [
          {
            megyekod: 1,
            oevk: 1,
            firstRound: { votes: { mdf: 550, szdsz: 210 } },
            finalists: [],
            winner: "mdf",
          },
          {
            megyekod: 1,
            oevk: 2,
            firstRound: { votes: { mdf: 280, szdsz: 260, fkgp: 110 } },
            finalists: ["mdf", "szdsz"],
            secondRound: { votes: { mdf: 1, szdsz: 1 } },
            winner: "mdf",
          },
        ],
      },
    },
  }) as unknown as Pick<CampaignState, "twoRound" | "results">;

describe("getSecondRoundCampaignView", () => {
  it("is empty before the second round", () => {
    expect(getSecondRoundCampaignView(rows, state(1), config)).toBeUndefined();
  });

  it("freezes decided districts and projects the runoffs from the campaign rows", () => {
    const view = getSecondRoundCampaignView(rows, state(2), config);
    expect([...(view?.decided ?? [])]).toEqual(["1-1"]);
    expect(view?.rows[0]?.partok).toEqual({ mdf: 550, szdsz: 210 });
    expect(view?.rows[1]?.partok).toEqual({ mdf: 350, szdsz: 270 });
  });
});
