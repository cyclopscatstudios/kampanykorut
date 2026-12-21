import { Condition, ConditionContext } from "@shared/types";
import {
  ConditionEvaluationError,
  evaluateCondition,
} from "./ConditionEvaluator";

function context(overrides: Partial<ConditionContext> = {}): ConditionContext {
  const support: Record<string, number> = {
    szentkiralyi: 0.25,
    vitezy: 0.33,
    karacsony: 0.35,
  };
  return {
    turn: 20,
    answers: [{ questionId: "question_12", answerId: "answer_3" }],
    getSupport: (id) => support[id],
    getStandings: () =>
      Object.entries(support)
        .map(([candidateId, share]) => ({ candidateId, share }))
        .sort((a, b) => b.share - a.share),
    getCandidateStatus: () => "active",
    triggeredEventIds: [],
    ...overrides,
  };
}

const withdrawalCondition: Condition = {
  and: [
    { type: "turn", min: 18, max: 32 },
    {
      type: "candidate-support",
      candidateId: "szentkiralyi",
      operator: "<",
      value: 0.3,
    },
    {
      type: "answer-selected",
      questionId: "question_12",
      answerId: "answer_3",
    },
    { type: "candidate-status", candidateId: "szentkiralyi", status: "active" },
  ],
};

describe("evaluateCondition", () => {
  describe("the planned withdrawal example", () => {
    it("is met inside the turn window with low support and the answer given", () => {
      expect(evaluateCondition(withdrawalCondition, context())).toBe(true);
    });

    it.each([
      ["before the window", { turn: 17 }],
      ["after the window", { turn: 33 }],
      ["without the answer", { answers: [] }],
      [
        "with a different answer to the same question",
        { answers: [{ questionId: "question_12", answerId: "answer_1" }] },
      ],
      [
        "with enough support",
        { getSupport: (id: string) => (id === "szentkiralyi" ? 0.3 : 0.1) },
      ],
      [
        "once already inactive",
        { getCandidateStatus: () => "inactive" as const },
      ],
    ])("is not met %s", (_label, overrides) => {
      expect(evaluateCondition(withdrawalCondition, context(overrides))).toBe(
        false,
      );
    });

    it("includes both ends of the turn window", () => {
      expect(
        evaluateCondition(withdrawalCondition, context({ turn: 18 })),
      ).toBe(true);
      expect(
        evaluateCondition(withdrawalCondition, context({ turn: 32 })),
      ).toBe(true);
    });
  });

  describe("logical operators", () => {
    const yes: Condition = { type: "turn", min: 0 };
    const no: Condition = { type: "turn", max: 0 };

    it.each([
      [{ and: [yes, yes] }, true],
      [{ and: [yes, no] }, false],
      [{ or: [no, yes] }, true],
      [{ or: [no, no] }, false],
      [{ not: no }, true],
      [{ not: yes }, false],
      [{ and: [yes, { or: [no, { not: no }] }] }, true],
      [{ not: { and: [yes, { or: [no, no] }] } }, true],
    ] as [Condition, boolean][])("%j is %s", (condition, expected) => {
      expect(evaluateCondition(condition, context())).toBe(expected);
    });

    it("rejects empty and/or", () => {
      expect(() => evaluateCondition({ and: [] }, context())).toThrow(
        ConditionEvaluationError,
      );
      expect(() => evaluateCondition({ or: [] }, context())).toThrow(
        ConditionEvaluationError,
      );
    });
  });

  describe("leaf conditions", () => {
    it.each([
      ["<", 0.25, false],
      ["<=", 0.25, true],
      [">", 0.2, true],
      [">=", 0.26, false],
    ] as const)("compares support with %s %s", (operator, value, expected) => {
      const condition: Condition = {
        type: "candidate-support",
        candidateId: "szentkiralyi",
        operator,
        value,
      };
      expect(evaluateCondition(condition, context())).toBe(expected);
    });

    it("never treats missing support as zero", () => {
      const condition: Condition = {
        type: "candidate-support",
        candidateId: "unknown",
        operator: "<",
        value: 0.3,
      };
      expect(() => evaluateCondition(condition, context())).toThrow(
        /no support value for candidate "unknown"/,
      );
    });

    it.each([
      [{ min: 3 }, true],
      [{ max: 2 }, false],
      [{ min: 3, max: 3, minGapBehind: 0.08 }, true],
      [{ min: 3, minGapBehind: 0.081 }, false],
    ])("checks the candidate's place with %o", (range, expected) => {
      const condition: Condition = {
        type: "candidate-rank",
        candidateId: "szentkiralyi",
        ...range,
      };
      expect(evaluateCondition(condition, context())).toBe(expected);
    });

    it("measures the gap to the candidate one place ahead", () => {
      expect(
        evaluateCondition(
          {
            type: "candidate-rank",
            candidateId: "vitezy",
            max: 2,
            minGapBehind: 0.015,
          },
          context(),
        ),
      ).toBe(true);
      expect(
        evaluateCondition(
          {
            type: "candidate-rank",
            candidateId: "karacsony",
            max: 1,
            minGapBehind: 0,
          },
          context(),
        ),
      ).toBe(false);
    });

    it("limits how far behind the candidate one place ahead may be", () => {
      const rank = (candidateId: string, maxGapBehind: number) =>
        evaluateCondition(
          { type: "candidate-rank", candidateId, max: 3, maxGapBehind },
          context(),
        );
      expect(rank("szentkiralyi", 0.081)).toBe(true);
      expect(rank("szentkiralyi", 0.079)).toBe(false);
      expect(rank("karacsony", 0)).toBe(true);
    });

    it("does not rank a candidate who left the standings", () => {
      const condition: Condition = {
        type: "candidate-rank",
        candidateId: "szentkiralyi",
        min: 1,
      };
      expect(
        evaluateCondition(
          condition,
          context({
            getStandings: () => [
              { candidateId: "karacsony", share: 0.5 },
              { candidateId: "vitezy", share: 0.5 },
            ],
          }),
        ),
      ).toBe(false);
      expect(() =>
        evaluateCondition(
          { type: "candidate-rank", candidateId: "unknown", min: 1 },
          context(),
        ),
      ).toThrow(/no support value for candidate "unknown"/);
    });

    it("checks whether an event has already run", () => {
      const condition: Condition = {
        type: "event-triggered",
        eventId: "szentkiralyi_withdrawal",
      };
      expect(evaluateCondition(condition, context())).toBe(false);
      expect(
        evaluateCondition(
          condition,
          context({ triggeredEventIds: ["szentkiralyi_withdrawal"] }),
        ),
      ).toBe(true);
    });

    it("checks whether the player follows the focus", () => {
      const condition: Condition = {
        type: "focus-selected",
        focusId: "without_kadar",
      };
      expect(evaluateCondition(condition, context())).toBe(false);
      expect(
        evaluateCondition(
          condition,
          context({ selectedFocusIds: ["without_kadar"] }),
        ),
      ).toBe(true);
    });

    it("checks a party's position on an issue", () => {
      const condition: Condition = {
        type: "issue-position",
        issueId: "kelet_nyugat",
        min: 2,
      };
      expect(evaluateCondition(condition, context())).toBe(false);
      expect(
        evaluateCondition(condition, context({ getIssuePosition: () => 2 })),
      ).toBe(true);
      expect(
        evaluateCondition(
          { ...condition, min: undefined, max: -1 },
          context({ getIssuePosition: () => 0 }),
        ),
      ).toBe(false);
    });

    it("checks the tone of a relation", () => {
      const condition: Condition = {
        type: "relation",
        relationId: "moszkva",
        tone: ["tense", "bad"],
      };
      expect(evaluateCondition(condition, context())).toBe(false);
      expect(
        evaluateCondition(condition, context({ getRelationTone: () => "bad" })),
      ).toBe(true);
      expect(
        evaluateCondition(
          condition,
          context({ getRelationTone: () => "calm" }),
        ),
      ).toBe(false);
    });

    it("checks whether a party accepted the coalition offer", () => {
      const condition: Condition = {
        type: "coalition-partner",
        partyId: "vitezy",
      };
      expect(evaluateCondition(condition, context())).toBe(false);
      expect(
        evaluateCondition(
          condition,
          context({ coalitionPartnerIds: ["karacsony"] }),
        ),
      ).toBe(false);
      expect(
        evaluateCondition(
          condition,
          context({ coalitionPartnerIds: ["vitezy"] }),
        ),
      ).toBe(true);
    });

    it("checks the game mode, classic when unknown", () => {
      const strategic: Condition = { type: "game-mode", mode: "strategic" };
      const classic: Condition = { type: "game-mode", mode: "classic" };
      expect(evaluateCondition(strategic, context())).toBe(false);
      expect(evaluateCondition(classic, context())).toBe(true);
      expect(
        evaluateCondition(strategic, context({ gameMode: "strategic" })),
      ).toBe(true);
    });

    it("checks whether a party list passed the threshold", () => {
      const out: Condition = {
        type: "list-threshold",
        partyId: "mszp",
        passed: false,
      };
      const passes = (partyId: string) => ({ mszp: false, mdf: true })[partyId];
      expect(
        evaluateCondition(out, context({ passesListThreshold: passes })),
      ).toBe(true);
      expect(
        evaluateCondition(
          { ...out, partyId: "mdf" },
          context({ passesListThreshold: passes }),
        ),
      ).toBe(false);
      expect(() =>
        evaluateCondition(
          { ...out, partyId: "fidesz" },
          context({ passesListThreshold: passes }),
        ),
      ).toThrow(ConditionEvaluationError);
    });

    it("checks whether the player plays the candidate", () => {
      const condition: Condition = {
        type: "player-candidate",
        candidateId: "szentkiralyi",
      };
      expect(evaluateCondition(condition, context())).toBe(false);
      expect(
        evaluateCondition(condition, context({ playerCandidateId: "vitezy" })),
      ).toBe(false);
      expect(
        evaluateCondition(
          condition,
          context({ playerCandidateId: "szentkiralyi" }),
        ),
      ).toBe(true);
    });

    it("rejects unknown types and operators", () => {
      expect(() =>
        evaluateCondition(
          { type: "weather" } as unknown as Condition,
          context(),
        ),
      ).toThrow(/unknown condition type "weather"/);
      expect(() =>
        evaluateCondition(
          {
            type: "candidate-support",
            candidateId: "vitezy",
            operator: "==",
            value: 0.3,
          } as unknown as Condition,
          context(),
        ),
      ).toThrow(/unknown operator "=="/);
      expect(() =>
        evaluateCondition(null as unknown as Condition, context()),
      ).toThrow(ConditionEvaluationError);
    });
  });

  it("is deterministic for the same input", () => {
    const ctx = context();
    const results = Array.from({ length: 5 }, () =>
      evaluateCondition(withdrawalCondition, ctx),
    );
    expect(new Set(results).size).toBe(1);
  });
});

describe("action-selected condition", () => {
  const ctx = context({ chosenActions: { rush: "limited" } });

  it("checks the chosen option, or only that a choice was made", () => {
    expect(
      evaluateCondition(
        { type: "action-selected", actionId: "rush", optionId: "limited" },
        ctx,
      ),
    ).toBe(true);
    expect(
      evaluateCondition(
        { type: "action-selected", actionId: "rush", optionId: "strong" },
        ctx,
      ),
    ).toBe(false);
    expect(
      evaluateCondition({ type: "action-selected", actionId: "rush" }, ctx),
    ).toBe(true);
    expect(
      evaluateCondition({ type: "action-selected", actionId: "crown" }, ctx),
    ).toBe(false);
  });
});

describe("focus-status and meter conditions", () => {
  const ctx = context({
    focusOutcomes: { republic: "completed", unicameral: "failed" },
    getMeter: (id) =>
      id === "war"
        ? { value: 70, roll: 69, changedAtTurn: 9, outcome: "hit" }
        : undefined,
  });

  it("reads the recorded outcome of a focus", () => {
    expect(
      evaluateCondition(
        { type: "focus-status", focusId: "republic", status: "completed" },
        ctx,
      ),
    ).toBe(true);
    expect(
      evaluateCondition(
        { type: "focus-status", focusId: "unicameral", status: "completed" },
        ctx,
      ),
    ).toBe(false);
    expect(
      evaluateCondition(
        { type: "focus-status", focusId: "monarchy", status: "failed" },
        ctx,
      ),
    ).toBe(false);
  });

  it("compares a meter's value and outcome", () => {
    expect(
      evaluateCondition(
        { type: "meter", meterId: "war", min: 50, max: 70, outcome: "hit" },
        ctx,
      ),
    ).toBe(true);
    expect(
      evaluateCondition(
        { type: "meter", meterId: "war", outcome: "open" },
        ctx,
      ),
    ).toBe(false);
    expect(
      evaluateCondition({ type: "meter", meterId: "peace", max: 100 }, ctx),
    ).toBe(false);
  });
});

describe("race condition", () => {
  const ctx = context({
    getRace: (id) =>
      id === "president"
        ? {
            playerId: "kossuth",
            shares: { kossuth: 48.5, gorgei: 42, batthyany: 9.5 },
          }
        : undefined,
  });

  it("reads the player's share and outcome", () => {
    expect(
      evaluateCondition(
        { type: "race", raceId: "president", outcome: "won", min: 45 },
        ctx,
      ),
    ).toBe(true);
    expect(
      evaluateCondition(
        { type: "race", raceId: "president", outcome: "lost" },
        ctx,
      ),
    ).toBe(false);
    expect(
      evaluateCondition({ type: "race", raceId: "president", max: 48 }, ctx),
    ).toBe(false);
    expect(
      evaluateCondition({ type: "race", raceId: "senate", min: 0 }, ctx),
    ).toBe(false);
  });
});
