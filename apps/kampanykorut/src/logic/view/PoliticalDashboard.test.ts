import {
  forPlayerSide,
  getGameMode,
  getTotalTurns,
  isStrategicMode,
  markRelationsSeen,
  setRelations,
} from "@shared/domain";
import { CampaignConfig, CampaignEvent, CampaignState } from "@shared/types";
import {
  buildDashboardOverview,
  getPublicEvents,
  getUnseenPublicEventIds,
  hasDashboardNews,
  markPublicEventsSeen,
} from "./PoliticalDashboard";

const event = (id: string, announced = true): CampaignEvent => ({
  id,
  conditions: [],
  ...(announced && {
    announcement: { title: `${id} cím`, body: `${id} szöveg` },
  }),
});

const events = [event("ultimatum"), event("hidden", false), event("congress")];

const stateWith = (overrides: Partial<CampaignState> = {}): CampaignState =>
  ({
    activeCampaignId: "c",
    turn: 7,
    isEnded: false,
    isBaseResultsAlreadyApplied: true,
    ...overrides,
  }) as CampaignState;

describe("PoliticalDashboard", () => {
  it("swaps in the played candidate's own political config and events", () => {
    const config = {
      politicalConfig: { gameMode: "classic" },
      campaignEvents: events,
      playableSides: {
        a: {
          x: {
            questions: [],
            answerEffect: [],
            politicalConfig: { gameMode: "strategic" },
            campaignEvents: [event("own")],
          },
          y: { questions: [], answerEffect: [] },
        },
      },
    } as Pick<
      CampaignConfig,
      "politicalConfig" | "playableSides" | "campaignEvents"
    >;

    const own = forPlayerSide(config, { partyId: "a", candidateId: "x" });
    expect(own.politicalConfig?.gameMode).toBe("strategic");
    expect(own.campaignEvents?.map((e) => e.id)).toEqual(["own"]);
    expect(forPlayerSide(config, { partyId: "a", candidateId: "y" })).toBe(
      config,
    );
  });

  it("treats a campaign without political config as classic", () => {
    expect(getGameMode({})).toBe("classic");
    expect(getGameMode(undefined)).toBe("classic");
    expect(isStrategicMode({})).toBe(false);
    expect(
      isStrategicMode({ politicalConfig: { gameMode: "strategic" } }),
    ).toBe(true);
  });

  it("lists only acknowledged events that have an announcement, in trigger order", () => {
    const state = stateWith({
      campaignEvents: {
        triggeredEventIds: ["congress", "hidden", "ultimatum"],
        pendingAnnouncementIds: ["ultimatum"],
      },
    });

    expect(getPublicEvents(state, events)).toEqual([
      {
        id: "congress",
        title: "congress cím",
        body: "congress szöveg",
        turn: undefined,
      },
    ]);
  });

  it("dates each public event by the turn it triggered", () => {
    const state = stateWith({
      campaignEvents: {
        triggeredEventIds: ["ultimatum", "congress"],
        pendingAnnouncementIds: [],
        triggeredAtTurn: { ultimatum: 6, congress: 7 },
      },
    });

    expect(getPublicEvents(state, events).map((e) => [e.id, e.turn])).toEqual([
      ["ultimatum", 6],
      ["congress", 7],
    ]);
  });

  it("reports unseen events until they are marked as seen", () => {
    const state = stateWith({
      campaignEvents: {
        triggeredEventIds: ["ultimatum", "congress"],
        pendingAnnouncementIds: [],
      },
      politicalDashboard: { seenEventIds: ["ultimatum"] },
    });

    expect(getUnseenPublicEventIds(state, events)).toEqual(["congress"]);

    const seen = markPublicEventsSeen(state, events);
    expect(seen.politicalDashboard?.seenEventIds).toEqual([
      "ultimatum",
      "congress",
    ]);
    expect(getUnseenPublicEventIds(seen, events)).toEqual([]);
    expect(markPublicEventsSeen(seen, events)).toBe(seen);
  });

  it("falls back to the question count when the decision count is unknown", () => {
    const config = {
      playableSides: {
        mszmp: { nagy: { questions: [{}, {}, {}], answerEffect: [] } },
      },
    } as unknown as Pick<CampaignConfig, "playableSides">;
    const playerSide = { partyId: "mszmp", candidateId: "nagy" };

    expect(getTotalTurns({ playerSide }, config)).toBe(3);
    expect(getTotalTurns({ playerSide, decisionCount: 12 }, config)).toBe(12);
    expect(getTotalTurns({}, config)).toBe(0);

        const configured = {
            playableSides: {
                mszmp: {
                    nagy: {
                        questions: [{}, {}, {}],
                        answerEffect: [],
                        politicalConfig: { totalTurns: 24 },
                    },
                },
            },
        } as unknown as Pick<CampaignConfig, "playableSides">;
        expect(getTotalTurns({ playerSide, decisionCount: 13 }, configured)).toBe(
            24,
        );
        expect(
            getTotalTurns(
                {
                    playerSide,
                    decisionCount: 13,
                    isEnded: true,
                    earlyEnd: { endingId: "war", turn: 10 },
                },
                configured,
            ),
        ).toBe(24);
        expect(
            getTotalTurns(
                { playerSide, decisionCount: 22, isEnded: true },
                configured,
            ),
        ).toBe(22);
  });

  it("builds an empty overview before any public event", () => {
    expect(
      buildDashboardOverview(stateWith({ decisionCount: 12 }), {
        campaignEvents: events,
      }),
    ).toEqual({
      turn: 7,
      totalTurns: 12,
      latestEvent: undefined,
      publicEventCount: 0,
      hasUnseenEvents: false,
    });
  });

  it("puts the latest public event on the overview", () => {
    const state = stateWith({
      decisionCount: 12,
      campaignEvents: {
        triggeredEventIds: ["ultimatum", "congress"],
        pendingAnnouncementIds: [],
      },
    });

    const overview = buildDashboardOverview(state, { campaignEvents: events });
    expect(overview.latestEvent?.id).toBe("congress");
    expect(overview.publicEventCount).toBe(2);
    expect(overview.hasUnseenEvents).toBe(true);
  });

  it("reports an unseen relation change as dashboard news", () => {
    const config = {
      politicalConfig: {
        gameMode: "strategic",
        relations: [{ id: "kadar_wing", name: "Kádár-szárny" }],
      },
    } as never;
    const changed = setRelations(stateWith(), [
      {
        type: "set-relation",
        relationId: "kadar_wing",
        tone: "tense",
        label: "Feszült",
        description: "Nyíltan szembehelyezkednek.",
      },
    ]);

    expect(hasDashboardNews(changed, config, [])).toBe(true);
    expect(hasDashboardNews(markRelationsSeen(changed), config, [])).toBe(
      false,
    );
  });
});
