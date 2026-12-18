import { CampaignConfig, CampaignState } from "@shared/types";
import {
  autoSelectCompletedFocus,
  buildFocusOverview,
  canSelectFocus,
  hasFocusNews,
  isFocusRequired,
  markFocusSeen,
  selectFocus,
} from "./PoliticalFocus";

const focus = (id: string, extra: object = {}) => ({
  id,
  title: id,
  summary: "Rövid",
  description: "Hosszú leírás",
  ...extra,
});

const config = {
  electionConfig: {
    parties: [{ id: "mszmp", name: "MSZMP", color: "#e11d48" }],
  },
  politicalConfig: {
    gameMode: "strategic",
    focuses: [
      focus("with_kadar", {
        completeWhen: { type: "event-triggered", eventId: "pact" },
      }),
      focus("without_kadar", {
        failWhen: { type: "answer-selected", questionId: "q1", answerId: "A" },
      }),
      focus("workers"),
      focus("peasants"),
      focus("purge"),
      focus("amnesty"),
    ],
    focusBranches: [
      {
        id: "kadar",
        title: "Kádár",
        focuses: ["with_kadar", "without_kadar"],
        requiredBeforeTurn: 2,
      },
      {
        id: "base",
        focuses: ["workers", "peasants"],
        availableFromTurn: 3,
        requiredBeforeTurn: 5,
      },
      {
        id: "justice",
        requires: "without_kadar",
        focuses: ["purge", "amnesty"],
      },
    ],
  },
} as unknown as Pick<CampaignConfig, "politicalConfig" | "electionConfig">;

const stateWith = (overrides: Partial<CampaignState> = {}): CampaignState =>
  ({
    activeCampaignId: "c",
    turn: 0,
    isEnded: false,
    isBaseResultsAlreadyApplied: true,
    ...overrides,
  }) as CampaignState;

const pick = (state: CampaignState, ...ids: string[]) =>
  ids.reduce((s, id) => selectFocus(s, config, id), state);

const play = (state: CampaignState, ...ids: string[]) =>
  ids.reduce(
    (s, id) => ({ ...selectFocus(s, config, id), turn: s.turn + 1 }),
    state,
  );

const branches = (state: CampaignState, answers = []) =>
  buildFocusOverview(state, config, answers).branches.map((b) => [
    b.id,
    b.state,
    b.focuses.map((f) => `${f.id}:${f.status}`),
  ]);

describe("PoliticalFocus", () => {
  it("opens only the first branch and shows the later ones as upcoming", () => {
    expect(branches(stateWith())).toEqual([
      ["kadar", "open", ["with_kadar:available", "without_kadar:available"]],
      ["base", "upcoming", ["workers:upcoming", "peasants:upcoming"]],
      ["pending-kadar", "pending", []],
    ]);
    expect(canSelectFocus(stateWith(), config, "workers")).toBe(false);
  });

  it("holds a place for a branch that depends on an open choice", () => {
    const [, , pending] = buildFocusOverview(stateWith(), config, []).branches;
    expect(pending.pending).toEqual({
      branchTitle: "Kádár",
      paths: [
        {
          after: { id: "without_kadar", title: "without_kadar" },
          count: 2,
        },
      ],
    });
    const decided = pick(stateWith({ turn: 2 }), "without_kadar");
    expect(branches(decided).map(([id]) => id)).toEqual([
      "kadar",
      "base",
      "justice",
    ]);
  });

  it("lets the player change the choice until the next turn", () => {
    const state = pick(stateWith({ turn: 2 }), "with_kadar");
    expect(state.politicalDashboard?.selectedFocusIds).toEqual(["with_kadar"]);
    expect(branches(state)).toEqual([
      ["kadar", "decided", ["with_kadar:selected", "without_kadar:available"]],
      ["base", "upcoming", ["workers:upcoming", "peasants:upcoming"]],
    ]);
    expect(
      buildFocusOverview(state, config, []).branches[1].availableFromTurn,
    ).toBe(4);
    expect(canSelectFocus(state, config, "workers")).toBe(false);

    const changed = selectFocus(state, config, "without_kadar");
    expect(changed.politicalDashboard?.selectedFocusIds).toEqual([
      "without_kadar",
    ]);

    const next = { ...changed, turn: 3 };
    expect(selectFocus(next, config, "with_kadar")).toBe(next);
    expect(canSelectFocus(next, config, "workers")).toBe(true);
  });

  it("keeps every choice and makes it final", () => {
    const state = { ...pick(stateWith({ turn: 2 }), "with_kadar"), turn: 3 };
    expect(selectFocus(state, config, "without_kadar")).toBe(state);

    const both = { ...pick(state, "peasants"), turn: 4 };
    expect(both.politicalDashboard?.selectedFocusIds).toEqual([
      "with_kadar",
      "peasants",
    ]);
    expect(branches(both)).toEqual([
      ["kadar", "decided", ["with_kadar:selected", "without_kadar:excluded"]],
      ["base", "decided", ["workers:excluded", "peasants:selected"]],
    ]);
  });

  it("waits for a branch's opening turn", () => {
    const early = pick(stateWith({ turn: 1 }), "with_kadar");
    expect(branches(early)[1]).toEqual([
      "base",
      "upcoming",
      ["workers:upcoming", "peasants:upcoming"],
    ]);
    expect(selectFocus(early, config, "workers")).toBe(early);
    expect(hasFocusNews(early, config, [])).toBe(true);
    const seen = markFocusSeen(early, config, []);
    expect(hasFocusNews(seen, config, [])).toBe(false);

    const open = { ...seen, turn: 2 };
    expect(canSelectFocus(open, config, "workers")).toBe(true);
    expect(hasFocusNews(open, config, [])).toBe(true);
  });

  it("follows the tree: a branch shows only on its own path", () => {
    const loyal = play(stateWith({ turn: 2 }), "with_kadar", "workers");
    expect(buildFocusOverview(loyal, config, []).current).toBeUndefined();

    const rebel = play(stateWith({ turn: 2 }), "without_kadar", "workers");
    expect(branches(rebel).map(([id, state]) => [id, state])).toEqual([
      ["kadar", "decided"],
      ["base", "decided"],
      ["justice", "open"],
    ]);
    expect(canSelectFocus(rebel, config, "amnesty")).toBe(true);
  });

  it("blocks progress from a branch's deadline until it is decided", () => {
    expect(isFocusRequired(stateWith(), config)).toBe(false);
    expect(isFocusRequired(stateWith({ turn: 1 }), config)).toBe(true);

    const chosen = pick(stateWith({ turn: 1 }), "with_kadar");
    expect(isFocusRequired(chosen, config)).toBe(false);
    expect(isFocusRequired({ ...chosen, turn: 4 }, config)).toBe(true);
    expect(isFocusRequired(stateWith({ turn: 1, isEnded: true }), config)).toBe(
      false,
    );
  });

  it("reports the status of the chosen focuses", () => {
    const pact = pick(
      stateWith({
        turn: 1,
        campaignEvents: {
          triggeredEventIds: ["pact"],
          pendingAnnouncementIds: [],
        },
      }),
      "with_kadar",
    );
    expect(buildFocusOverview(pact, config, []).latest?.status).toBe(
      "completed",
    );

    const rebel = pick(stateWith({ turn: 1 }), "without_kadar");
    expect(
      buildFocusOverview(rebel, config, [{ questionId: "q1", answerId: "A" }])
        .latest?.status,
    ).toBe("failed");
    expect(buildFocusOverview(rebel, config, []).latest?.status).toBe(
      "selected",
    );
  });

  it("picks and locks a focus that is already completed", () => {
    const pact = {
      triggeredEventIds: ["pact"],
      pendingAnnouncementIds: [],
    };
    const done = autoSelectCompletedFocus(
      stateWith({ turn: 1, campaignEvents: pact }),
      config,
      [],
    );
    expect(done.politicalDashboard?.selectedFocusIds).toEqual(["with_kadar"]);
    expect(canSelectFocus(done, config, "without_kadar")).toBe(false);
    expect(isFocusRequired(done, config)).toBe(false);

    const changed = autoSelectCompletedFocus(
      pick(stateWith({ turn: 1, campaignEvents: pact }), "without_kadar"),
      config,
      [],
    );
    expect(changed.politicalDashboard?.selectedFocusIds).toEqual([
      "with_kadar",
    ]);

    const quiet = stateWith({ turn: 1 });
    expect(autoSelectCompletedFocus(quiet, config, [])).toBe(quiet);

    const classic = stateWith({
      turn: 1,
      campaignEvents: pact,
      gameMode: "classic",
    });
    const dual = {
      ...config,
      politicalConfig: {
        ...config.politicalConfig,
        gameModes: ["classic", "strategic"],
      },
    } as typeof config;
    expect(autoSelectCompletedFocus(classic, dual, [])).toBe(classic);
    expect(canSelectFocus(classic, dual, "with_kadar")).toBe(false);
    expect(selectFocus(classic, dual, "with_kadar")).toBe(classic);
  });

  it("rules out a focus that already failed and picks its pair", () => {
    const answers = [{ questionId: "q1", answerId: "A" }];
    const open = stateWith({ turn: 1 });
    expect(
      buildFocusOverview(open, config, answers).branches[0].focuses.map((f) => [
        f.id,
        f.status,
        f.selectable,
      ]),
    ).toEqual([
      ["with_kadar", "available", true],
      ["without_kadar", "excluded", false],
    ]);
    const done = autoSelectCompletedFocus(open, config, answers);
    expect(done.politicalDashboard?.selectedFocusIds).toEqual(["with_kadar"]);
    expect(done.politicalDashboard?.focusLocked).toBe(true);

    const switched = autoSelectCompletedFocus(
      pick(open, "without_kadar"),
      config,
      answers,
    );
    expect(switched.politicalDashboard?.selectedFocusIds).toEqual([
      "with_kadar",
    ]);
  });

  it("reads the single focus of an older save", () => {
    const old = stateWith({
      turn: 2,
      politicalDashboard: { seenEventIds: [], selectedFocusId: "with_kadar" },
    });
    expect(
      buildFocusOverview(old, config, []).selected.map((f) => f.id),
    ).toEqual(["with_kadar"]);
    expect(pick(old, "workers").politicalDashboard).toEqual({
      seenEventIds: [],
      selectedFocusIds: ["with_kadar", "workers"],
      focusChosenAtTurn: 2,
    });
  });

  it("treats focuses without branches as a single fork", () => {
    const flat = {
      ...config,
      politicalConfig: {
        ...config.politicalConfig!,
        focusBranches: undefined,
        focuses: [focus("a"), focus("b")],
      },
    } as typeof config;
    const state = selectFocus(stateWith(), flat, "a");
    expect(buildFocusOverview(state, flat, []).branches).toHaveLength(1);
    expect(canSelectFocus(state, flat, "b")).toBe(true);
    expect(canSelectFocus({ ...state, turn: 1 }, flat, "b")).toBe(false);
    expect(isFocusRequired(stateWith(), flat)).toBe(false);
  });

  it("opens a branch only after the event it waits for", () => {
    const eventConfig = {
      ...config,
      politicalConfig: {
        ...config.politicalConfig,
        focusBranches: [
          { id: "kadar", focuses: ["with_kadar", "without_kadar"] },
          {
            id: "after_pact",
            requiresEvent: "pact",
            focuses: ["workers", "peasants"],
          },
          {
            id: "after_split",
            requiresEvent: "split",
            focuses: ["purge", "amnesty"],
          },
        ],
      },
    } as typeof config;
    const ids = (state: CampaignState) =>
      buildFocusOverview(state, eventConfig, []).branches.map((b) => b.id);
    const chosen = {
      ...selectFocus(stateWith({ turn: 2 }), eventConfig, "with_kadar"),
      turn: 4,
    };
    expect(ids(chosen)).toEqual(["kadar"]);
    expect(canSelectFocus(chosen, eventConfig, "workers")).toBe(false);

    const afterPact: CampaignState = {
      ...chosen,
      campaignEvents: {
        triggeredEventIds: ["pact"],
        pendingAnnouncementIds: [],
      },
    };
    expect(ids(afterPact)).toEqual(["kadar", "after_pact"]);
    expect(canSelectFocus(afterPact, eventConfig, "workers")).toBe(true);
    expect(canSelectFocus(afterPact, eventConfig, "purge")).toBe(false);
  });
});
