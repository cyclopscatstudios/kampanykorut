import { CampaignState, Race } from "@shared/types";
import {
  applyRaceEffects,
  buildRaceRegions,
    buildRaceResultSummary,
  buildRaceViews,
  computeRaceShares,
  getRaceOutcome,
  recordRaces,
} from "./Races";

const race: Race = {
  id: "president",
  title: "Elnökválasztás",
  description: "A köztársaság első elnöke.",
  candidates: [
    {
      id: "kossuth",
      name: "Kossuth Lajos",
      player: true,
      partyId: "F",
      support: { F: 1 },
    },
    {
      id: "gorgei",
      name: "Görgei Artúr",
      partyId: "H",
      support: { H: 1, K: 0.5 },
    },
    {
      id: "batthyany",
      name: "Batthyány Lajos",
      when: { type: "event-triggered", eventId: "liberal" },
      support: { K: 1 },
    },
  ],
};

type Config = Parameters<typeof recordRaces>[1];

const config = {
  politicalConfig: { races: [race] },
  electionConfig: {
    parties: [
      { id: "F", name: "F", color: "#c00" },
      { id: "H", name: "H", color: "#060" },
      { id: "K", name: "K", color: "#00c" },
    ],
  },
} as unknown as Config;

const at = (turn: number, votes: Record<string, number>, extra = {}) =>
  ({
    turn,
    results: { percentages: { partyListResults: votes }, regions: [] },
    politicalDashboard: { seenEventIds: [] },
    ...extra,
  }) as unknown as CampaignState;

const races = (state: CampaignState) => state.politicalDashboard?.races;

describe("Races", () => {
  it("weights the national party shares", () => {
    expect(
      computeRaceShares(race.candidates.slice(0, 2), {
        F: 40,
        H: 30,
        K: 20,
        _other: 50,
      }),
    ).toEqual({ kossuth: 50, gorgei: 50 });
  });

  it("adds event bonuses before normalising", () => {
    const shares = computeRaceShares(
      race.candidates.slice(0, 2),
      { F: 50, H: 50 },
      { gorgei: 10 },
    );
    expect(shares.gorgei).toBeGreaterThan(shares.kossuth);
    expect(shares.kossuth + shares.gorgei).toBeCloseTo(100, 0);
  });

  it("records only the candidates who run", () => {
    const state = recordRaces(at(16, { F: 40, H: 40, K: 20 }), config, []);
    expect(races(state)?.president).toMatchObject({
      playerId: "kossuth",
      candidateIds: ["kossuth", "gorgei"],
      history: [{ turn: 16, share: 44.4 }],
    });
  });

  it("keeps one history entry per turn", () => {
    const first = recordRaces(at(16, { F: 40, H: 40 }), config, []);
    const again = recordRaces(
      { ...first, results: at(16, { F: 60, H: 40 }).results },
      config,
      [],
    );
    expect(races(again)?.president?.history).toEqual([{ turn: 16, share: 60 }]);
  });

  it("does not record an inactive race", () => {
    const inactive = {
      ...config,
      politicalConfig: {
        races: [{ ...race, activeWhen: { type: "turn", min: 20 } }],
      },
    } as Config;
    const state = at(16, { F: 40, H: 40 });
    expect(recordRaces(state, inactive, [])).toBe(state);
  });

  it("keeps the bonus between snapshots", () => {
    const shifted = applyRaceEffects(at(16, { F: 50, H: 50 }), [
      {
        type: "shift-race",
        raceId: "president",
        candidateId: "kossuth",
        delta: 5,
      },
      {
        type: "shift-race",
        raceId: "president",
        candidateId: "kossuth",
        delta: 5,
      },
    ]);
    const state = recordRaces(shifted, config, []);
    expect(races(state)?.president?.bonus).toEqual({ kossuth: 10 });
    expect(races(state)?.president?.shares?.kossuth).toBeCloseTo(54.5, 1);
  });

  it("wins only with the most votes", () => {
    expect(getRaceOutcome({ kossuth: 51, gorgei: 49 }, "kossuth")).toBe("won");
    expect(getRaceOutcome({ kossuth: 50, gorgei: 50 }, "kossuth")).toBe("lost");
  });

  it("shows the standing and the trend", () => {
    const early = recordRaces(at(14, { F: 40, H: 60 }), config, []);
    const late = recordRaces(
      {
        ...early,
        ...at(16, { F: 50.5, H: 49.5 }),
        politicalDashboard: early.politicalDashboard,
      },
      config,
      [],
    );
    const [view] = buildRaceViews(late, config);
    expect(view).toMatchObject({
      standing: "tight",
      outcome: "won",
      trend: 10.5,
    });
    expect(view.candidates.map((c) => [c.initials, c.color])).toEqual([
      ["KL", "#c00"],
      ["GA", "#060"],
    ]);
  });

  it("colours each region by its winner and greys out seceded ones", () => {
    const withRegions = {
      ...config,
      electionConfig: {
        ...config.electionConfig,
        election: {
          regions: [
            { id: "north", megyekods: [1] },
            { id: "south", megyekods: [8, 9] },
          ],
        },
      },
    } as unknown as Config;
    const state = recordRaces(
      {
        ...at(24, { F: 50, H: 50 }),
        secededMegyekods: [8, 9],
        results: {
          percentages: { partyListResults: { F: 50, H: 50 } },
          regions: [
            { id: "north", name: "Észak", votes: { F: 30, H: 70 } },
            { id: "south", name: "Dél", votes: { F: 90, H: 10 } },
          ],
        },
      } as unknown as CampaignState,
      withRegions,
      [],
    );
    expect(buildRaceRegions(state, withRegions, "president")).toEqual([
      {
        id: "north",
        name: "Észak",
        seceded: false,
        winnerId: "gorgei",
        playerShare: 30,
      },
      { id: "south", name: "Dél", seceded: true },
    ]);
  });

    it("summarises duel outcome, regional tally, closest battle, and portraits", () => {
        const withRegionsAndAssets = {
            ...config,
            electionConfig: {
                ...config.electionConfig,
                electionAssets: [
                    {
                        id: "F",
                        candidateAssets: [
                            { id: "kossuth", portrait: "/portraits/kossuth.png" },
                        ],
                    },
                ],
                election: {
                    regions: [
                        { id: "west", megyekods: [1, 2] },
                        { id: "east", megyekods: [3] },
                        { id: "south", megyekods: [8, 9] },
                    ],
                },
            },
        } as unknown as Config;
        const state = recordRaces(
            {
                ...at(24, { F: 54, H: 46 }),
                playerSide: { partyId: "F", candidateId: "kossuth" },
                secededMegyekods: [8, 9],
                results: {
                    percentages: { partyListResults: { F: 54, H: 46 } },
                    regions: [
                        { id: "west", name: "Nyugat", votes: { F: 52, H: 48 } },
                        { id: "east", name: "Kelet", votes: { F: 35, H: 65 } },
                        { id: "south", name: "Dél", votes: { F: 90, H: 10 } },
                    ],
                },
            } as unknown as CampaignState,
            withRegionsAndAssets,
            [],
        );
        const [view] = buildRaceViews(state, withRegionsAndAssets);
        const summary = buildRaceResultSummary(view, state, withRegionsAndAssets);

        expect(summary.winnerId).toBe("kossuth");
        expect(summary.rival?.id).toBe("gorgei");
        expect(summary.margin).toBeCloseTo(8, 1);
        expect(summary.regionsWon).toBe(1);
        expect(summary.regionsLost).toBe(1);
        expect(summary.regionsSeceded).toBe(1);
        expect(summary.regionsCounted).toBe(2);
        expect(summary.closestRegionId).toBe("west");
        expect(summary.portraits.kossuth).toBe("/portraits/kossuth.png");
        expect(summary.regions[0]).toMatchObject({
            id: "west",
            megyekods: [1, 2],
            winnerId: "kossuth",
            margin: 4,
        });
    });
});
