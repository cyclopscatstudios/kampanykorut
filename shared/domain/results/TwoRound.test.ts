import type { ElectionConfig } from "@shared/types";
import {
  getAffinity,
  getBargainingTransfers,
  getPactDeals,
  getSecondRoundTransfers,
  isDealPartner,
} from "./TwoRound";

const transfers = { fkgp: { mdf: 55 }, szdsz: { mdf: 0 }, mdf: { fkgp: 40 } };
const relations = [
  {
    id: "szdsz",
    tone: "tense" as const,
    partyId: "szdsz",
    bargaining: { good: 35, tense: -10 },
  },
  {
    id: "fkgp",
    tone: "good" as const,
    partyId: "fkgp",
    bargaining: { bad: -40 },
  },
];
const stateWith = (
  tones: Record<string, "good" | "calm" | "tense" | "bad">,
) => ({
  playerSide: { partyId: "mdf", candidateId: "antall" },
  politicalDashboard: {
    seenEventIds: [],
    relations: Object.fromEntries(
      Object.entries(tones).map(([id, tone]) => [
        id,
        { tone, label: "", description: "", changedAtTurn: 1 },
      ]),
    ),
  },
});

describe("getBargainingTransfers", () => {
  it("keeps the transfers when no relation tone has a bonus", () => {
    expect(
      getBargainingTransfers(transfers, stateWith({}), [relations[1]]),
    ).toBe(transfers);
  });

  it("moves the affinity with the current relation tone", () => {
    const good = getBargainingTransfers(
      transfers,
      stateWith({ szdsz: "good" }),
      relations,
    );
    expect(getAffinity("mdf", "szdsz", good)).toBe(35);
    expect(isDealPartner("mdf", "szdsz", good)).toBe(true);
    expect(isDealPartner("mdf", "szdsz", transfers)).toBe(false);
    expect(
      getAffinity(
        "mdf",
        "szdsz",
        getBargainingTransfers(transfers, stateWith({}), relations),
      ),
    ).toBe(0);
  });

  it("lowers both directions and stays within 0 and 100", () => {
    const bad = getBargainingTransfers(
      transfers,
      stateWith({ fkgp: "bad" }),
      relations,
    );
    expect(bad?.fkgp.mdf).toBe(15);
    expect(bad?.mdf.fkgp).toBe(0);
    expect(getAffinity("mdf", "fkgp", bad)).toBe(15);
    expect(isDealPartner("mdf", "fkgp", bad)).toBe(false);
  });

  it("applies the bonus when the election has no transfer table", () => {
    const config = {
      election: { type: "two-round-mixed" },
    } as unknown as ElectionConfig;
    const good = getBargainingTransfers(
      getSecondRoundTransfers(config),
      stateWith({ szdsz: "good" }),
      relations,
    );
    expect(isDealPartner("mdf", "szdsz", good)).toBe(true);
  });
});

describe("getPactDeals", () => {
  const district = (oevk: number, finalists: string[]) => ({
    megyekod: 1,
    oevk,
    finalists,
    secondRound: { votes: {} },
  });
  const results = {
    twoRound: {
      districts: [
        district(1, ["mdf", "szdsz", "mszp"]),
        district(2, ["szdsz", "mdf", "mszp"]),
        district(3, ["mdf", "szdsz"]),
        district(4, ["mdf", "mszp"]),
        { megyekod: 1, oevk: 5, finalists: [], winner: "mdf" },
      ],
    },
  } as unknown as Parameters<typeof getPactDeals>[0];
  const pact = [{ partyId: "szdsz", against: "mszp" }];

  it("lets the lower placed partner withdraw where the rival also runs", () => {
    expect(getPactDeals(results, "mdf", pact)).toEqual([
      {
        party: "szdsz",
        mode: "mutual",
        accepted: true,
        pact: true,
        theirs: [{ megyekod: 1, oevk: 1, party: "szdsz" }],
        ours: [{ megyekod: 1, oevk: 2, party: "mdf" }],
      },
    ]);
  });

  it("makes no deal without a shared runoff against the rival", () => {
    expect(
      getPactDeals(results, "mdf", [{ partyId: "szdsz", against: "fidesz" }]),
    ).toEqual([]);
  });
});
