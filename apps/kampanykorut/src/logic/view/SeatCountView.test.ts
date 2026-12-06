import { RegionSeatResult } from "@shared/types";
import {
  buildMixedSeatCountView,
  buildSeatCountView,
  getCountySeatUnits,
  getMajorityStatus,
  getSeatCountView,
  getTwoRoundSeatUnits,
  tallyRevealedSeats,
} from "./SeatCountView";

const mandates = [
  { party: "b", constituencySeats: 3, listSeats: 0, totalSeats: 3 },
  { party: "_other", constituencySeats: 0, listSeats: 0, totalSeats: 0 },
  { party: "a", constituencySeats: 3, listSeats: 2, totalSeats: 5 },
  { party: "c", constituencySeats: 1, listSeats: 0, totalSeats: 1 },
];
const regions: RegionSeatResult[] = [
  { id: "n", name: "N", seats: 4, votes: {}, allocation: { b: 1, a: 3 } },
  { id: "s", name: "S", seats: 3, votes: {}, allocation: { c: 1, b: 2 } },
];

describe("SeatCountView", () => {
  const view = buildSeatCountView({ mandates, regions }, 9, 2);

  it("orders parties by seats and groups each region's dots in that order", () => {
    expect(view.parties.map((p) => p.party)).toEqual(["a", "b", "c"]);
    expect(view.regions.map((r) => r.dots)).toEqual([
      ["a", "a", "a", "b"],
      ["b", "b", "c"],
    ]);
    expect(view.majority).toBe(5);
  });

  it("tallies the revealed regions and adds the national seats at the end", () => {
    expect(tallyRevealedSeats(view, 0)).toEqual({ a: 0, b: 0, c: 0 });
    expect(tallyRevealedSeats(view, 1)).toEqual({ a: 3, b: 1, c: 0 });
    expect(tallyRevealedSeats(view, 2)).toEqual({ a: 5, b: 3, c: 1 });
  });

  it("reports the leader and how many seats it lacks for a majority", () => {
    expect(getMajorityStatus(mandates, 400)).toMatchObject({
      leader: { party: "a" },
      majority: 201,
      missing: 196,
    });
    expect(getMajorityStatus(mandates, 9).missing).toBe(0);
    expect(getMajorityStatus([], 400)).toEqual({
      leader: undefined,
      majority: 201,
      missing: 201,
    });
  });
});

describe("mixed SeatCountView", () => {
  const results = {
    regions: [
      {
        id: "n",
        name: "N",
        seats: 3,
        votes: {},
        allocation: { b: 1, a: 1 },
        unfilled: 1,
      },
    ],
    twoRound: {
      districts: [
        { megyekod: 1, oevk: 1, winner: "b" },
        { megyekod: 2, oevk: 1, winner: null },
        { megyekod: 1, oevk: 2, winner: "a" },
        { megyekod: 3, oevk: 1, winner: "a" },
      ],
      vacantSeats: 1,
      nationalSeats: 2,
      thresholdParties: [],
    },
  } as unknown as Parameters<typeof getTwoRoundSeatUnits>[0];
  const units = getTwoRoundSeatUnits(results, [
    { id: "n", name: "N", seats: 3, megyekods: [1, 2] },
    { id: "s", name: "S", seats: 0, megyekods: [3] },
  ]);
  const view = buildMixedSeatCountView(
    units,
    [
      { party: "a", constituencySeats: 2, listSeats: 2, totalSeats: 5 },
      { party: "b", constituencySeats: 1, listSeats: 0, totalSeats: 2 },
    ],
    9,
  );

  it("puts the district winners and territorial seats of a region together", () => {
    expect(view.regions[0]).toMatchObject({
      seats: 5,
      districtDots: ["a", "b", "_vacant"],
      dots: ["a", "b"],
    });
    expect(view.regions[1]).toMatchObject({ seats: 1, districtDots: ["a"] });
  });

  it("adds the rest of each party's seats as national seats", () => {
    expect(view.parties).toEqual([
      { party: "a", regional: 3, national: 2, total: 5 },
      { party: "b", regional: 2, national: 0, total: 2 },
    ]);
    expect(view.nationalSeats).toBe(2);
    expect(tallyRevealedSeats(view, 1)).toEqual({ a: 2, b: 2 });
    expect(tallyRevealedSeats(view, 2)).toEqual({ a: 5, b: 2 });
  });

  it("groups single-member districts by county", () => {
    const row = (megyekod: number, megye: string, partok: object) =>
      ({ megyekod, megye, partok }) as never;
    expect(
      getCountySeatUnits([
        row(1, "X", { a: 5, b: 3 }),
        row(1, "X", { a: 2, b: 2 }),
        row(2, "Y", { _other: 9, b: 1 }),
      ]),
    ).toEqual([
      { id: "1", name: "X", districts: ["a", null] },
      { id: "2", name: "Y", districts: ["b"] },
    ]);
  });
});

describe("getSeatCountView", () => {
  it("groups a classic mixed election by county", () => {
    const view = getSeatCountView(
      { allSeats: 5, listSeats: 2 } as never,
      {
        mandates: [
          { party: "a", constituencySeats: 2, listSeats: 1, totalSeats: 3 },
          { party: "b", constituencySeats: 1, listSeats: 1, totalSeats: 2 },
        ],
      } as never,
      [
        { megyekod: 1, megye: "X", partok: { a: 5, b: 3 } },
        { megyekod: 1, megye: "X", partok: { a: 2, b: 4 } },
        { megyekod: 2, megye: "Y", partok: { a: 9, b: 1 } },
      ] as never,
    );
    expect(view).toMatchObject({
      kind: "mixed",
      nationalSeats: 2,
      regions: [
        { name: "X", seats: 2, districtDots: ["a", "b"] },
        { name: "Y", seats: 1, districtDots: ["a"] },
      ],
    });
  });
});
