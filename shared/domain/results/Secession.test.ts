import { ElectionConfig } from "@shared/types";
import { applySecession, setCountyStatus } from "./Secession";

const base = {
  title: "t",
  year: "1850",
  parties: [],
  playableSides: [],
  electionAssets: [],
  districtMap: "2011",
  listSeats: 2,
  thresholdPercent: 5,
  partyListVotes: {},
};

const proportional = {
  ...base,
  allSeats: 9,
  election: {
    type: "proportional" as const,
    regions: [
      { id: "north", name: "North", seats: 4, megyekods: [1] },
      { id: "south", name: "South", seats: 3, megyekods: [2, 3] },
    ],
  },
} as ElectionConfig;

describe("applySecession", () => {
  it("drops a region and its seats once all its counties have left", () => {
    const config = applySecession(
      proportional,
      [2, 3],
    ) as typeof proportional & {
      allSeats: number;
      election: { regions: { id: string; megyekods: number[] }[] };
    };
    expect(config.allSeats).toBe(6);
    expect(config.election.regions.map((r) => r.id)).toEqual(["north"]);
  });

  it("keeps a region with a remaining county at full size", () => {
    const config = applySecession(proportional, [3]) as typeof proportional & {
      allSeats: number;
      election: { regions: { id: string; megyekods: number[] }[] };
    };
    expect(config.allSeats).toBe(9);
    expect(config.election.regions[1].megyekods).toEqual([2]);
  });

  it("removes one seat per seceded district in a district election", () => {
    const config = applySecession(
      { ...base, allSeats: 5 } as ElectionConfig,
      [2],
      [{ megyekod: 1 }, { megyekod: 2 }, { megyekod: 2 }],
    ) as {
      allSeats: number;
    };
    expect(config.allSeats).toBe(3);
  });

  it("returns the same config when nothing has seceded", () => {
    expect(applySecession(proportional, [])).toBe(proportional);
  });
});

describe("setCountyStatus", () => {
  it("adds and removes counties", () => {
    const state = setCountyStatus({} as never, {
      megyekods: [3, 1],
      status: "seceded",
    });
    expect(state.secededMegyekods).toEqual([1, 3]);
    expect(
      setCountyStatus(state, { megyekods: [1, 3], status: "active" })
        .secededMegyekods,
    ).toBeUndefined();
  });
});
