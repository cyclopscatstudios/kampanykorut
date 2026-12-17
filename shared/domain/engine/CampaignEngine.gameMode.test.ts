import { MandateCalculator } from "@shared/domain/results/MandateCalculator";
import { MayoralResultCalculator } from "@shared/domain/results/MayoralResultCalculator";
import { ResultModifier } from "@shared/domain/results/ResultModifier";
import { CandidateWithdrawalTransformer } from "@shared/domain/results/ResultTransformer/CandidateWithdrawalTransformer";
import {
  CampaignEvent,
  CandidateListData,
  Decision,
  EffectType,
  ElectionConfig,
  GameMode,
  MayoralElectionConfig,
  PoliticalConfig,
  RawAnsweEffectProps,
  RawQuestion,
  Strategy,
} from "@shared/types";
import { container } from "tsyringe";
import { CampaignEngine } from "./CampaignEngine";
import { CampaignEventEngine } from "./CampaignEventEngine";
import { EffectApplier } from "./EffectApplier";
import { PollsterEngine } from "./PollsterEngine";

const districts: CandidateListData[] = [
  {
    megyekod: 1,
    megye: "Budapest",
    oevk: 1,
    telepules: "I. kerület",
    valasztopolgar: 50000,
    partok: { karacsony: 9000, vitezy: 8000 },
  },
];

const config: MayoralElectionConfig = {
  title: "Budapest",
  year: "2024",
  election: { type: "mayoral" },
  districtMap: "2024",
  parties: [
    { id: "karacsony", name: "Karácsony", color: "#00f" },
    { id: "vitezy", name: "Vitézy", color: "#0f0" },
  ],
  playableSides: [
    {
      id: "lmp",
      label: "LMP",
      mainCandidates: [{ id: "vitezy", label: "Vitézy" }],
    },
  ],
  electionAssets: [],
};

const question = (id: string, gameModes?: GameMode[]): RawQuestion => ({
  id,
  question: id,
  possibleAnswers: [{ id: "A", label: "A" }],
  ...(gameModes && { gameModes }),
});

const questions = [
  question("both"),
  question("classic_only", ["classic"]),
  question("strategic_only", ["strategic"]),
  question("last"),
];

const answers: RawAnsweEffectProps[] = [
  {
    id: "both",
    answers: [
      {
        id: "A",
        effects: [
          { type: EffectType.UniformSwing, params: { vitezy: 1 } },
          {
            type: EffectType.UniformSwing,
            params: { vitezy: 2 },
            gameModes: ["strategic"],
          },
          {
            type: EffectType.IssueStance,
            params: { issueId: "kozlekedes", shift: 1 },
          },
        ],
      },
    ],
  },
];

const studentsEvent: CampaignEvent = {
  id: "students",
  conditions: [
    {
      if: { type: "answer-selected", questionId: "both", answerId: "A" },
      effects: [
        {
          type: "set-relation",
          relationId: "students",
          tone: "good",
          label: "Lelkes",
          description: "A diákság kiáll melletted.",
        },
      ],
    },
  ],
};

const strategicOnlyEvent: CampaignEvent = {
  id: "strategic_only",
  gameModes: ["strategic"],
  conditions: [{ if: { type: "turn", min: 1 }, effects: [] }],
};

const dual: PoliticalConfig = { gameModes: ["classic", "strategic"] };

function createEngine(
  politicalConfig?: PoliticalConfig,
  customQuestions: RawQuestion[] = questions,
  customAnswers: RawAnsweEffectProps[] = answers,
  customEvents: CampaignEvent[] = [studentsEvent, strategicOnlyEvent],
) {
  return new CampaignEngine(
    districts,
    customQuestions,
    customAnswers,
    container.resolve(ResultModifier),
    container.resolve(EffectApplier),
    container.resolve(MandateCalculator),
    container.resolve(PollsterEngine),
    container.resolve(MayoralResultCalculator),
    container.resolve(CampaignEventEngine),
    container.resolve(CandidateWithdrawalTransformer),
    undefined,
    undefined,
    customEvents,
    politicalConfig?.relations,
    politicalConfig,
  );
}

function start(politicalConfig?: PoliticalConfig, gameMode?: GameMode) {
  const engine = createEngine(politicalConfig);
  const state = engine.createInitialState(
    "budapest",
    gameMode
      ? {
          activeCampaignId: "budapest",
          gameMode,
          turn: 0,
          isEnded: false,
          isBaseResultsAlreadyApplied: false,
        }
      : null,
    config,
  );
  return { engine, state };
}

const settings = { showAdvisorFeedback: false, language: "hu" as const };

const decide = (questionId: string, effects: Decision["effects"]) => ({
  questionId,
  answerId: "A",
  effects,
});

describe("CampaignEngine game modes", () => {
  it("starts a dual side in classic unless strategic was asked for", () => {
    expect(start(dual).state.gameMode).toBe("classic");
    expect(start(dual, "strategic").state.gameMode).toBe("strategic");
  });

  it("keeps a single-mode side in its own mode", () => {
    expect(start({ gameMode: "strategic" }, "classic").state.gameMode).toBe(
      "strategic",
    );
    expect(start(undefined, "strategic").state.gameMode).toBe("classic");
  });

  it("skips questions of the other mode and counts turns per mode", () => {
    const classic = start(dual, "classic");
    const strategic = start(dual, "strategic");
    expect(classic.state.decisionCount).toBe(3);
    expect(strategic.state.decisionCount).toBe(3);

    const next = (run: ReturnType<typeof start>) =>
      run.engine.processTurn(
        run.state,
        decide("both", []),
        [],
        settings,
        config,
      ).currentQuestion?.id;
    expect(next(classic)).toBe("classic_only");
    expect(next(strategic)).toBe("strategic_only");
  });

  it("offers only the effects of the current mode", () => {
    const classic = start(dual, "classic").state.answerEffects?.[0].effects;
    const strategic = start(dual, "strategic").state.answerEffects?.[0].effects;
    expect(classic?.map((e) => e.type)).toEqual([EffectType.UniformSwing]);
    expect(strategic).toHaveLength(3);
  });

  it("runs relations and strategic events only in strategic mode", () => {
    const run = (gameMode: GameMode) => {
      const { engine, state } = start(dual, gameMode);
      return engine.processTurn(
        state,
        decide("both", []),
        [],
        settings,
        config,
      );
    };
    const classic = run("classic");
    const strategic = run("strategic");

    expect(classic.politicalDashboard?.relations).toBeUndefined();
    expect(classic.campaignEvents?.triggeredEventIds).toEqual(["students"]);
    expect(strategic.politicalDashboard?.relations?.students?.tone).toBe(
      "good",
    );
    expect(strategic.campaignEvents?.triggeredEventIds).toEqual([
      "students",
      "strategic_only",
    ]);
  });

  it("ignores stale gameMode from a different campaign on fresh start", () => {
    const engine = createEngine(dual);
    const state = engine.createInitialState(
      "budapest",
      {
        activeCampaignId: "other_campaign",
        gameMode: "strategic",
        turn: 0,
        isEnded: false,
        isBaseResultsAlreadyApplied: false,
      },
      config,
    );
    expect(state.gameMode).toBe("classic");
  });

  it("backfills gameMode on legacy saves of strategic-only campaigns for game-mode conditions", () => {
    const strategicEvent: CampaignEvent = {
      id: "mode_check",
      conditions: [
        {
          if: { type: "game-mode", mode: "strategic" },
          effects: [],
        },
      ],
    };
    const engine = createEngine(
      { gameMode: "strategic" },
      [question("both"), question("last")],
      answers,
      [strategicEvent],
    );
    const resumed = engine.createInitialState(
      "budapest",
      {
        activeCampaignId: "budapest",
        turn: 0,
        isEnded: false,
        isBaseResultsAlreadyApplied: false,
        candidateListData: districts,
        currentQuestion: question("both"),
        answerEffects: answers[0].answers,
      },
      config,
    );
    expect(resumed.gameMode).toBe("strategic");

    const next = engine.processTurn(
      resumed,
      decide("both", []),
      [],
      settings,
      config,
    );
    expect(next.campaignEvents?.triggeredEventIds).toContain("mode_check");
  });

  it("does not pick an alternative question from another game mode", () => {
    const modeQuestions: RawQuestion[] = [
      question("main"),
      { ...question("alt_strategic", ["strategic"]), alternativeTo: "main" },
    ];
    const engine = createEngine(dual, modeQuestions, [], []);
    const classicState = engine.createInitialState(
      "budapest",
      {
        activeCampaignId: "budapest",
        gameMode: "classic",
        turn: 0,
        isEnded: false,
        isBaseResultsAlreadyApplied: false,
      },
      config,
      undefined,
      undefined,
      () => 0.99,
    );
    expect(classicState.currentQuestion?.id).toBe("main");
    expect(classicState.decisionCount).toBe(1);
  });

  it("applies relation bargaining bonuses only in strategic mode", () => {
    const politicalWithRelations: PoliticalConfig = {
      gameModes: ["classic", "strategic"],
      relations: [
        {
          id: "ally_rel",
          name: "Ally",
          groupId: "parties",
          tone: "good",
          label: "Good",
          description: "Friendly",
          partyId: "karacsony",
          bargaining: { good: 30 },
        },
      ],
    };
    const twoRoundConfig = {
      ...config,
      listSeats: 58,
      allSeats: 386,
      thresholdPercent: 4,
      election: {
        type: "two-round-mixed",
        regions: [],
        transfers: { karacsony: { vitezy: 20 } },
      },
    } as unknown as ElectionConfig;
    const engine = createEngine(politicalWithRelations);
    const baseState = {
      playerSide: { partyId: "vitezy", candidateId: "vitezy" },
      turn: 1,
      activeCampaignId: "budapest",
      isEnded: false,
      isBaseResultsAlreadyApplied: false,
    };

    expect(
      engine.getSecondRoundTransfers(
        { ...baseState, gameMode: "classic" },
        twoRoundConfig,
      )?.karacsony?.vitezy,
    ).toBe(20);
    expect(
      engine.getSecondRoundTransfers(
        { ...baseState, gameMode: "strategic" },
        twoRoundConfig,
      )?.karacsony?.vitezy,
    ).toBe(50);
  });

  it("filters strategy reward effects by mode and skips focus fail penalties in classic", () => {
    const politicalWithFocus: PoliticalConfig = {
      gameModes: ["classic", "strategic"],
      focuses: [
        {
          id: "plan",
          title: "Plan",
          summary: "Summary",
          description: "Description",
          completeWhen: { type: "event-triggered", eventId: "never" },
          failEffects: [
            { type: EffectType.UniformSwing, params: { vitezy: -5 } },
          ],
        },
      ],
    };
    const strategies: Strategy[] = [
      {
        id: "strat",
        label: "Strat",
        target: { party: "lmp", candidate: "vitezy" },
        conditions: [{ questionId: "only", answerId: "A" }],
        rewards: [
          {
            minMatches: 1,
            effects: [
              {
                type: EffectType.UniformSwing,
                params: { vitezy: 4 },
                gameModes: ["strategic"],
              },
            ],
          },
        ],
      },
    ];
    const runSingle = (gameMode: GameMode) => {
      const engine = createEngine(
        politicalWithFocus,
        [question("only")],
        [],
        [],
      );
      const initial = {
        ...engine.createInitialState(
          "budapest",
          {
            activeCampaignId: "budapest",
            gameMode,
            turn: 0,
            isEnded: false,
            isBaseResultsAlreadyApplied: false,
          },
          config,
        ),
        politicalDashboard: {
          seenEventIds: [],
          selectedFocusIds: ["plan"],
        },
      };
      return engine.processTurn(
        initial,
        decide("only", []),
        [],
        settings,
        config,
        strategies,
      );
    };

    const classic = runSingle("classic");
    const strategic = runSingle("strategic");
    // Classic skips both the strategic-only reward (+4) and focus fail penalty (-5).
    expect(classic.candidateListData?.[0].partok.vitezy).toBe(8000);
    expect(strategic.candidateListData?.[0].partok.vitezy).not.toBe(8000);
  });
});
