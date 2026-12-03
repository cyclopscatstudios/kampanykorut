import type { CandidateListData, RawParty } from "@shared/types";
import { describe, expect, it } from "vitest";
import {
  allocateTerritory,
  calculateTwoRoundMixedResults,
  DEFAULT_TWO_ROUND_RULES as rules,
  projectSecondRound,
  qualifyForSecondRound,
  resolveFirstRound,
  type TwoRoundMixedConfig,
} from "./TwoRoundMixedCalculator";

describe("resolveFirstRound", () => {
  it("needs more than half of the voters to be valid", () => {
    expect(resolveFirstRound({ a: 60, b: 40 }, 200, rules).valid).toBe(false);
    expect(resolveFirstRound({ a: 61, b: 40 }, 200, rules)).toMatchObject({
      valid: true,
      winner: "a",
    });
  });

  it("needs more than half of the votes to win", () => {
    expect(resolveFirstRound({ a: 50, b: 50 }, 150, rules).winner).toBeNull();
    expect(resolveFirstRound({ a: 51, b: 49 }, 150, rules).winner).toBe("a");
  });

  it("never lets the leftover _other bucket win", () => {
    expect(resolveFirstRound({ _other: 90, a: 10 }, 150, rules).winner).toBe(
      null,
    );
  });
});

describe("qualifyForSecondRound", () => {
  it("takes everyone at 15% or more", () => {
    expect(
      qualifyForSecondRound({ a: 40, b: 30, c: 15, d: 15 }, true, rules),
    ).toEqual(["a", "b", "c", "d"]);
  });

  it("fills up to the first three", () => {
    expect(
      qualifyForSecondRound({ a: 70, b: 14, c: 10, d: 6 }, true, rules),
    ).toEqual(["a", "b", "c"]);
  });

  it("lets every candidate run again after an invalid first round", () => {
    expect(
      qualifyForSecondRound({ a: 70, b: 14, c: 10, d: 6 }, false, rules),
    ).toEqual(["a", "b", "c", "d"]);
  });

  it("does not replace a candidate who withdrew", () => {
    expect(
      qualifyForSecondRound(
        { a: 40, b: 30, c: 20, d: 10 },
        true,
        rules,
        new Set(["c"]),
      ),
    ).toEqual(["a", "b"]);
  });
});

describe("projectSecondRound", () => {
  it("keeps finalists' voters by the turnout factor and moves the rest by the transfers", () => {
    expect(
      projectSecondRound(
        { a: 1000, b: 800, c: 400 },
        ["a", "b"],
        { c: { a: 50, _abstain: 50 } },
        0.5,
      ),
    ).toEqual({ a: 600, b: 400 });
  });

  it("sends home the share meant for a candidate no longer on the ballot", () => {
    expect(
      projectSecondRound(
        { a: 1000, b: 800, c: 400 },
        ["a", "b"],
        { c: { a: 30, d: 30, b: 20 } },
        1,
      ),
    ).toEqual({ a: 1000 + 120, b: 800 + 80 });
  });

  it("never moves more voters than the party had", () => {
    expect(
      projectSecondRound(
        { a: 1000, b: 800, c: 400 },
        ["a", "b"],
        { c: { a: 150, b: 50 } },
        1,
      ),
    ).toEqual({ a: 1300, b: 900 });
  });

  it("sends voters home when their party has no transfer row", () => {
    expect(
      projectSecondRound({ a: 1000, b: 800, c: 400 }, ["a", "b"], {}, 1),
    ).toEqual({ a: 1000, b: 800 });
  });
});

describe("allocateTerritory", () => {
  const all = new Set(["A", "B", "C", "D", "E"]);

  it("gives quota seats, then one seat over two thirds of the quota", () => {
    const result = allocateTerritory(
      { A: 40000, B: 30000, C: 15000, D: 10000, E: 5000 },
      all,
      6,
    );
    expect(result.allocation).toEqual({ A: 3, B: 2, C: 1 });
    expect(result.unfilled).toBe(0);
    expect(result.fragments.A).toBe(0);
    expect(result.deductions.A).toBeCloseTo(100000 / 7 - (40000 - 200000 / 7));
    expect(result.fragments.B).toBeCloseTo(30000 - 200000 / 7);
    expect(result.fragments.D).toBe(10000);
  });

  it("passes a seat on when no remainder reaches two thirds", () => {
    const result = allocateTerritory(
      { A: 37000, B: 30000, C: 15000, D: 9000, E: 9000 },
      all,
      6,
    );
    expect(result.allocation).toEqual({ A: 2, B: 2, C: 1 });
    expect(result.unfilled).toBe(1);
    expect(result.deductions).toEqual({});
  });

  it("gives two-thirds seats to several lists, largest remainder first", () => {
    const result = allocateTerritory(
      { A: 36, B: 35, C: 15, D: 14 },
      new Set(["A", "B", "C"]),
      4,
    );
    expect(result.quota).toBe(20);
    expect(result.allocation).toEqual({ A: 2, B: 2 });
    expect(result.unfilled).toBe(0);
    expect(result.fragments.C).toBe(15);
  });

  it("counts lists below the threshold in the quota but gives them nothing", () => {
    const result = allocateTerritory(
      { A: 60, B: 30, C: 10 },
      new Set(["A", "B"]),
      3,
    );
    expect(result.quota).toBe(25);
    expect(result.allocation).toEqual({ A: 2, B: 1 });
    expect(result.fragments.C).toBeUndefined();
  });
});

const parties: RawParty[] = [
  { id: "a", name: "A", color: "#000" },
  { id: "b", name: "B", color: "#000" },
  { id: "c", name: "C", color: "#000" },
  { id: "ind", name: "Független", color: "#000", independent: true },
  { id: "ab", name: "A–B", color: "#000", jointOf: { a: 50, b: 50 } },
];

function district(
  oevk: number,
  partok: Record<string, number>,
  valasztopolgar = 1000,
  megyekod = 1,
): CandidateListData {
  return {
    megyekod,
    megye: "M",
    oevk,
    telepules: "T",
    valasztopolgar,
    partok,
  };
}

function config(
  overrides: Partial<TwoRoundMixedConfig["election"]> = {},
): TwoRoundMixedConfig {
  return {
    title: "teszt",
    year: "1990",
    districtMap: "1990",
    parties,
    playableSides: [],
    listSeats: 2,
    allSeats: 7,
    thresholdPercent: 4,
    partyListVotes: {},
    election: {
      type: "two-round-mixed",
      regions: [
        { id: "t1", name: "T1", seats: 1, megyekods: [1] },
        { id: "t2", name: "T2", seats: 1, megyekods: [2] },
      ],
      ...overrides,
    },
  } as unknown as TwoRoundMixedConfig;
}

describe("calculateTwoRoundMixedResults", () => {
  it("decides a district in the first round only with a valid majority", () => {
    const result = calculateTwoRoundMixedResults(
      [district(1, { a: 400, b: 200 }), district(2, { a: 300, b: 300 })],
      undefined,
      config(),
    );
    const [first, second] = result.twoRound!.districts;
    expect(first.winner).toBe("a");
    expect(first.secondRound).toBeUndefined();
    expect(second.finalists).toEqual(["a", "b"]);
    expect(second.secondRound).toBeDefined();
  });

  it("leaves the seat empty under 25% second-round turnout", () => {
    const result = calculateTwoRoundMixedResults(
      [district(1, { a: 200, b: 200, c: 150 })],
      undefined,
      config({ rules: { secondRoundTurnoutFactor: 0.4 } }),
    );
    expect(result.twoRound!.districts[0].winner).toBeNull();
    expect(result.twoRound!.vacantSeats).toBe(1);
  });

  it("leaves the seat empty when the run-off leaders tie", () => {
    const result = calculateTwoRoundMixedResults(
      [district(1, { a: 300, b: 300, c: 100 })],
      undefined,
      config({ rules: { minFinalists: 2 } }),
    );
    expect(result.twoRound!.districts[0].winner).toBeNull();
    expect(result.twoRound!.vacantSeats).toBe(1);
  });

  it("counts the first-round votes of losing party candidates as fragments", () => {
    const result = calculateTwoRoundMixedResults(
      [district(1, { a: 300, b: 280, c: 100 })],
      undefined,
      config({ rules: { minFinalists: 2 }, transfers: { c: { b: 100 } } }),
    );
    expect(result.twoRound!.districts[0].winner).toBe("b");
    expect(result.compensation.losingVotes).toEqual({ a: 300, c: 100 });
    expect(result.compensation.winnerCompensation).toEqual({});
  });

  it("gives no fragments to independents and splits a joint candidate's", () => {
    const result = calculateTwoRoundMixedResults(
      [district(1, { ind: 300, ab: 280, c: 100 })],
      undefined,
      config({ rules: { minFinalists: 2 }, transfers: { c: { ind: 100 } } }),
    );
    expect(result.twoRound!.districts[0].winner).toBe("ind");
    expect(result.compensation.losingVotes).toEqual({
      a: 140,
      b: 140,
      c: 100,
    });
  });

  it("keeps a withdrawn candidate's first-round votes as fragments", () => {
    const result = calculateTwoRoundMixedResults(
      [district(1, { a: 300, b: 250, c: 150 })],
      undefined,
      config({ transfers: { c: { b: 100 } } }),
      { withdrawals: [{ megyekod: 1, oevk: 1, party: "c" }] },
    );
    const [row] = result.twoRound!.districts;
    expect(row.finalists).toEqual(["a", "b"]);
    expect(row.winner).toBe("b");
    expect(result.compensation.losingVotes).toEqual({ a: 300, c: 150 });
  });

  it("keeps parties at exactly 4% of the list vote out", () => {
    const result = calculateTwoRoundMixedResults(
      [district(1, { a: 480, b: 400, c: 40, _other: 80 }, 1500)],
      undefined,
      config(),
    );
    expect(result.twoRound!.thresholdParties.sort()).toEqual(["a", "b"]);
  });

  it("moves unfilled territorial seats to the national list", () => {
    const result = calculateTwoRoundMixedResults(
      [
        district(1, { a: 400, b: 300 }, 1000, 1),
        district(1, { a: 300, b: 300, c: 300, _other: 100 }, 1500, 2),
      ],
      undefined,
      config(),
    );
    expect(result.regions?.map((r) => r.unfilled)).toEqual([0, 1]);
    expect(result.twoRound!.nationalSeats).toBe(3);
  });

  it("adds up district, territorial and national seats", () => {
    const rows = Array.from({ length: 4 }, (_, i) =>
      district(i + 1, { a: 420, b: 300, c: 120 }, 1200, (i % 2) + 1),
    );
    const result = calculateTwoRoundMixedResults(
      rows,
      undefined,
      config({ transfers: { c: { a: 60, b: 20 } } }),
    );
    const seats = result.mandates.reduce((s, m) => s + m.totalSeats, 0);
    expect(seats + result.twoRound!.vacantSeats).toBe(4 + 2 + 2);
    for (const m of result.mandates) {
      expect(m.totalSeats).toBe(
        m.constituencySeats + (m.territorialSeats ?? 0) + m.listSeats,
      );
    }
  });

  it("matches the snapshot of a full mixed result", () => {
    const rows = [
      district(1, { a: 520, b: 200, c: 90, ab: 40 }, 1300, 1),
      district(2, { a: 330, b: 310, c: 160, ind: 80 }, 1300, 1),
      district(3, { a: 250, b: 240, c: 230 }, 1300, 2),
      district(4, { b: 410, a: 280, c: 120, _other: 30 }, 1300, 2),
    ];
    const result = calculateTwoRoundMixedResults(
      rows,
      undefined,
      config({ transfers: { c: { a: 40, b: 30 }, ab: { a: 50, b: 50 } } }),
      { withdrawals: [{ megyekod: 2, oevk: 3, party: "c" }] },
    );
    expect(result).toMatchSnapshot();
  });

  it("takes the given second-round votes instead of projecting them", () => {
    const result = calculateTwoRoundMixedResults(
      [district(1, { a: 400, b: 350, c: 250 })],
      undefined,
      config({ transfers: { c: { a: 100 } } }),
      { secondRoundResults: [district(1, { b: 330, a: 300 })] },
    );
    const [row] = result.twoRound!.districts;
    expect(row.finalists).toEqual(["b", "a"]);
    expect(row.secondRound?.votes).toEqual({ b: 330, a: 300 });
    expect(row.winner).toBe("b");
  });

  it("uses the territorial list votes when they are given", () => {
    const result = calculateTwoRoundMixedResults(
      [
        district(1, { a: 600, b: 100 }),
        district(1, { a: 600, b: 100 }, 1000, 2),
      ],
      [
        { megyekod: 1, megye: "M", oevk: 1, partok: { a: 100, b: 600 } },
        { megyekod: 2, megye: "M", oevk: 1, partok: { a: 100, b: 600 } },
      ],
      config(),
    );
    expect(result.regions?.map((r) => r.allocation)).toEqual([
      { b: 1 },
      { b: 1 },
    ]);
  });
});
