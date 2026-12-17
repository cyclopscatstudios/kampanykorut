import { MandateCalculator } from "@shared/domain/results/MandateCalculator";
import { MayoralResultCalculator } from "@shared/domain/results/MayoralResultCalculator";
import { ResultModifier } from "@shared/domain/results/ResultModifier";
import { CandidateWithdrawalTransformer } from "@shared/domain/results/ResultTransformer/CandidateWithdrawalTransformer";
import {
  getBargainingRows,
  getDealPartners,
  getFirstRoundOverview,
  getPlanOffer,
  getRecommendedPlan,
  getTwoRoundSeatTiers,
  getWinnerMapRows,
  isDecidedInFirstRound,
  nextPlanChoice,
  VACANT_DISTRICT,
} from "@shared/domain/results/SecondRoundPlan";
import {
  collectSecondRoundWithdrawals,
  getDealChance,
  recommendWithdrawals,
} from "@shared/domain/results/TwoRound";
import type { TwoRoundMixedConfig } from "@shared/domain/results/TwoRoundMixedCalculator";
import type {
  CampaignState,
  CandidateListData,
  Decision,
  HistoryItem,
  RawQuestion,
} from "@shared/types";
import { EffectType } from "@shared/types";
import { container } from "tsyringe";
import { describe, expect, it } from "vitest";
import { CampaignEngine } from "./CampaignEngine";
import { CampaignEventEngine } from "./CampaignEventEngine";
import { EffectApplier } from "./EffectApplier";
import { PollsterEngine } from "./PollsterEngine";

const districts: CandidateListData[] = [
  {
    megyekod: 1,
    megye: "A",
    oevk: 1,
    telepules: "A",
    valasztopolgar: 1000,
    partok: { mdf: 300, szdsz: 250, fkgp: 150 },
  },
  {
    megyekod: 2,
    megye: "B",
    oevk: 1,
    telepules: "B",
    valasztopolgar: 1000,
    partok: { mdf: 420, szdsz: 200, fkgp: 80 },
  },
];

const config = {
  title: "1990",
  year: "1990",
  districtMap: "1990",
  election: {
    type: "two-round-mixed",
    regions: [
      { id: "a", name: "A", seats: 2, megyekods: [1] },
      { id: "b", name: "B", seats: 2, megyekods: [2] },
    ],
    transfers: { fkgp: { mdf: 70 }, mdf: { fkgp: 60 } },
  },
  listSeats: 2,
  allSeats: 8,
  thresholdPercent: 4,
  partyListVotes: {},
  parties: [
    { id: "mdf", name: "MDF", color: "#0a0" },
    { id: "szdsz", name: "SZDSZ", color: "#00f" },
    { id: "fkgp", name: "FKGP", color: "#060" },
  ],
  playableSides: [],
  electionAssets: [],
} as unknown as TwoRoundMixedConfig;

const questions: RawQuestion[] = [
  { id: "q1", question: "?", possibleAnswers: [{ id: "A", label: "A" }] },
  {
    id: "r2",
    round: 2,
    question: "?",
    possibleAnswers: [{ id: "A", label: "A" }],
  },
];

const history = [{ questionId: "q1", answerId: "A" }] as HistoryItem[];

const settings = { showAdvisorFeedback: false, language: "hu" as const };

const createEngine = (qs = questions, rows = districts) =>
  new CampaignEngine(
    rows,
    qs,
    [],
    container.resolve(ResultModifier),
    container.resolve(EffectApplier),
    container.resolve(MandateCalculator),
    container.resolve(PollsterEngine),
    container.resolve(MayoralResultCalculator),
    container.resolve(CampaignEventEngine),
    container.resolve(CandidateWithdrawalTransformer),
  );

const answer = (questionId: string, params: Record<string, number>) =>
  ({
    questionId,
    answerId: "A",
    effects: [{ type: EffectType.UniformSwing, params }],
  }) as Decision;

function firstRoundOver(engine = createEngine()) {
  const initial = {
    ...engine.createInitialState("1990", null, config),
    playerSide: { partyId: "fkgp" },
  };
  return engine.processTurn(
    initial,
    answer("q1", { fkgp: 0 }),
    [],
    settings,
    config,
  );
}

describe("two-round campaign flow", () => {
  it("starts in the first round", () => {
    const initial = createEngine().createInitialState("1990", null, config);
    expect(initial.twoRound).toEqual({ round: 1, withdrawals: [] });
    expect(initial.currentQuestion?.id).toBe("q1");
  });

  it("closes the first round at once when no first-round question is open", () => {
    const hidden = {
      ...questions[0],
      requires: [{ questionId: "missing", answerId: "A" }],
    };
    const initial = createEngine([hidden, questions[1]]).createInitialState(
      "1990",
      null,
      config,
    );
    expect(initial.twoRound?.awaitingSecondRound).toBe(true);
    expect(initial.currentQuestion).toBeUndefined();
  });

  it("stops between the rounds instead of asking a second-round question", () => {
    const state = firstRoundOver();
    expect(state.isEnded).toBe(false);
    expect(state.currentQuestion).toBeUndefined();
    expect(state.twoRound?.awaitingSecondRound).toBe(true);
    expect(state.twoRound?.firstRound?.candidateListData).toEqual(
      state.candidateListData,
    );
  });

  it("recommends withdrawing where an ally is ahead", () => {
    const state = firstRoundOver();
    expect(
      recommendWithdrawals(state.results, "fkgp", config.election.transfers),
    ).toEqual([{ megyekod: 1, oevk: 1, party: "fkgp" }]);
  });

  it("keeps the first-round fragments when the player withdraws", () => {
    const engine = createEngine();
    const between = firstRoundOver(engine);
    const second = engine.startSecondRound(
      between,
      [{ megyekod: 1, oevk: 1, party: "fkgp" }],
      history,
      config,
    );
    expect(second.twoRound?.round).toBe(2);
    expect(second.currentQuestion?.id).toBe("r2");
    const [district] = second.results!.twoRound!.districts;
    expect(district.finalists).toEqual(["mdf", "szdsz"]);
    expect(district.winner).toBe("mdf");
    expect(second.results!.compensation.losingVotes.fkgp).toBe(150 + 80);
  });

  it("moves only the second round with the answers between the rounds", () => {
    const engine = createEngine();
    const between = firstRoundOver(engine);
    const second = engine.startSecondRound(between, [], [], config);
    const before = second.results!;
    const after = engine.processTurn(
      second,
      answer("r2", { szdsz: 15 }),
      history,
      settings,
      config,
    );
    expect(after.isEnded).toBe(true);
    expect(after.results!.compensation.losingVotes).toEqual(
      expect.objectContaining({ fkgp: 230 }),
    );
    expect(after.results!.totals.partyListResults).toEqual(
      before.totals.partyListResults,
    );
    const [district] = after.results!.twoRound!.districts;
    expect(district.firstRound.votes).toEqual(districts[0].partok);
    expect(district.secondRound!.votes.szdsz).toBeGreaterThan(
      before.twoRound!.districts[0].secondRound!.votes.szdsz,
    );
  });

  it("ends the campaign at once when there is no second-round question", () => {
    const engine = createEngine(questions.slice(0, 1));
    const between = firstRoundOver(engine);
    expect(between.twoRound?.awaitingSecondRound).toBe(true);
    const done: CampaignState = engine.startSecondRound(
      between,
      [],
      [],
      config,
    );
    expect(done.isEnded).toBe(true);
    expect(done.twoRound?.round).toBe(2);
  });

  it("sums up the first round for the player", () => {
    const state = firstRoundOver();
    const overview = getFirstRoundOverview(
      state.results,
      state.candidateListData!,
      "fkgp",
      config,
    );
    expect(overview).toMatchObject({
      districts: 2,
      decided: 1,
      won: 0,
      runoffs: 1,
      inRunoff: 1,
      validTurnout: 50,
      qualify: 15,
    });
    expect(overview.turnout).toBeGreaterThan(0);
    expect(overview.lists.map((l) => l.party)).toContain("fkgp");
  });

  it("closes the districts decided in the first round to visits", () => {
    const engine = createEngine();
    const between = firstRoundOver(engine);
    const decided = between.results!.twoRound!.districts.find(
      (d) => !d.secondRound,
    )!;
    const runoff = between.results!.twoRound!.districts.find(
      (d) => d.secondRound,
    )!;
    expect(isDecidedInFirstRound(between, decided)).toBe(false);
    const second = engine.startSecondRound(between, [], history, config);
    expect(isDecidedInFirstRound(second, decided)).toBe(true);
    expect(isDecidedInFirstRound(second, runoff)).toBe(false);
    expect(isDecidedInFirstRound(second, null)).toBe(false);
  });

  it("paints the map with the deciding round and leaves vacant seats blank", () => {
    const engine = createEngine();
    const second = engine.startSecondRound(
      firstRoundOver(engine),
      [{ megyekod: 1, oevk: 1, party: "fkgp" }],
      history,
      config,
    );
    const results = structuredClone(second.results!);
    results.twoRound!.districts[1].winner = null;
    const [withdrawn, vacant] = getWinnerMapRows(
      second.candidateListData!,
      results,
    );
    expect(Object.keys(withdrawn.partok).sort()).toEqual(["mdf", "szdsz"]);
    expect(vacant.partok).toEqual({ [VACANT_DISTRICT]: 0 });
  });
});

describe("bargaining between the rounds", () => {
  const rows: CandidateListData[] = [
    { ...districts[0], partok: { mdf: 300, fkgp: 250, szdsz: 150 } },
    { ...districts[1], partok: { szdsz: 300, mdf: 250, fkgp: 150 } },
  ];

  function between(player = "mdf") {
    const engine = createEngine(questions, rows);
    const initial = {
      ...engine.createInitialState("1990", null, config),
      playerSide: { partyId: player },
    };
    return {
      engine,
      state: engine.processTurn(
        initial,
        answer("q1", { mdf: 0 }),
        [],
        settings,
        config,
      ),
    };
  }

  it("lists the player's run-offs with the recommended plan", () => {
    const { state } = between("fkgp");
    const transfers = config.election.transfers;
    const plan = getRecommendedPlan(state.results, "fkgp", transfers);
    expect(plan).toEqual({ "1-1": "stay", "2-1": "withdraw" });
    const view = getBargainingRows(
      state.results,
      state.candidateListData!,
      "fkgp",
      transfers,
      { "1-1": "withdraw" },
    );
    expect(view.map((r) => [r.name, r.rank, r.recommended, r.choice])).toEqual([
      ["A 1.", 2, "stay", "withdraw"],
      ["B 1.", 3, "withdraw", "withdraw"],
    ]);
    expect(view.map((r) => r.shares[0].party)).toEqual(["fkgp", "fkgp"]);
  });

  it("cycles a district through running, withdrawing and asking", () => {
    expect(nextPlanChoice("stay", ["fkgp"])).toBe("withdraw");
    expect(nextPlanChoice("withdraw", ["fkgp"])).toBe("ask:fkgp");
    expect(nextPlanChoice("ask:fkgp", ["fkgp"])).toBe("stay");
    expect(nextPlanChoice("withdraw", [])).toBe("stay");
  });

  it("offers deals only to close parties", () => {
    const { state } = between();
    const transfers = config.election.transfers;
    const plan = getRecommendedPlan(state.results, "mdf", transfers);
    expect(plan).toEqual({ "1-1": "ask:fkgp", "2-1": "ask:fkgp" });
    const partners = getDealPartners(state.results, "mdf", transfers, plan);
    expect(partners.map((p) => p.party)).toEqual(["fkgp"]);
    expect(partners[0].offer.theirs).toEqual([
      { megyekod: 1, oevk: 1, party: "fkgp" },
      { megyekod: 2, oevk: 1, party: "fkgp" },
    ]);
    expect(partners[0].chance).toBe(70 + 5 - 2);
    expect(
      collectSecondRoundWithdrawals(state.results, "mdf", [], transfers),
    ).not.toContainEqual({ megyekod: 2, oevk: 1, party: "fkgp" });
  });

  it("always lists a pact partner", () => {
    const { state } = between();
    const transfers = config.election.transfers;
    const pact = {
      party: "szdsz",
      mode: "oneSided" as const,
      accepted: true,
      pact: true,
      theirs: [],
      ours: [{ megyekod: 1, oevk: 1, party: "mdf" }],
    };
    const partners = getDealPartners(state.results, "mdf", transfers, {}, [
      pact,
    ]);
    expect(partners.find((p) => p.party === "szdsz")?.deal).toBe(pact);
  });

  it("applies an accepted deal to the second round", () => {
    const { engine, state } = between();
    const offer = {
      theirs: [{ megyekod: 1, oevk: 1, party: "fkgp" }],
      ours: [],
    };
    const dealt = engine.proposeDeal(state, "fkgp", offer, config, () => 0);
    expect(dealt.twoRound?.deals?.[0]).toMatchObject({
      party: "fkgp",
      mode: "oneSided",
      accepted: true,
    });
    expect(engine.proposeDeal(dealt, "fkgp", offer, config, () => 0)).toBe(
      dealt,
    );
    const second = engine.startSecondRound(dealt, [], history, config);
    const [first] = second.results!.twoRound!.districts;
    expect(first.finalists).toEqual(["mdf", "szdsz"]);
  });

  it("raises the chance for every district the player gives up", () => {
    const { engine, state } = between();
    const plan = { "1-1": "withdraw", "2-1": "ask:fkgp" } as const;
    const offer = getPlanOffer(state.results, plan, "mdf", "fkgp");
    expect(offer).toEqual({
      ours: [{ megyekod: 1, oevk: 1, party: "mdf" }],
      theirs: [{ megyekod: 2, oevk: 1, party: "fkgp" }],
    });
    expect(getDealChance(70, { theirs: 1, ours: 1 })).toBe(70 + 5 + 10 - 1);
    expect(getDealChance(70, { theirs: 0, ours: 1 })).toBe(0);
    const dealt = engine.proposeDeal(state, "fkgp", offer, config, () => 0);
    expect(dealt.twoRound?.deals?.[0]).toMatchObject({
      mode: "mutual",
      ...offer,
    });
    const rows = getBargainingRows(
      dealt.results,
      dealt.candidateListData!,
      "mdf",
      config.election.transfers,
      {},
      dealt.twoRound?.deals,
    );
    expect(rows.map((r) => [r.choice, r.lockedBy])).toEqual([
      ["withdraw", "fkgp"],
      ["ask:fkgp", "fkgp"],
    ]);
  });

  it("keeps the rivals in the race when the deal is turned down", () => {
    const { engine, state } = between();
    const offer = getPlanOffer(
      state.results,
      { "1-1": "ask:fkgp", "2-1": "ask:fkgp" },
      "mdf",
      "fkgp",
    );
    const refused = engine.proposeDeal(state, "fkgp", offer, config, () => 1);
    expect(refused.twoRound?.deals?.[0].accepted).toBe(false);
    expect(
      engine.proposeDeal(
        state,
        "szdsz",
        { theirs: [{ megyekod: 2, oevk: 1, party: "szdsz" }], ours: [] },
        config,
        () => 0,
      ),
    ).toBe(state);
    const second = engine.startSecondRound(refused, [], history, config);
    expect(second.results!.twoRound!.districts[0].finalists).toContain("fkgp");
  });

  it("previews the run-off winners for the chosen withdrawals", () => {
    const { engine, state } = between("fkgp");
    const stay = engine.previewSecondRound(state, [], config)!;
    const leave = engine.previewSecondRound(
      state,
      [{ megyekod: 2, oevk: 1, party: "fkgp" }],
      config,
    )!;
    expect(stay.districts[1].finalists).toContain("fkgp");
    expect(leave.districts[1].finalists).not.toContain("fkgp");
    expect(state.twoRound?.awaitingSecondRound).toBe(true);
  });

  it("splits the seats into district, territorial and national tiers", () => {
    const { engine, state } = between();
    const done = engine.startSecondRound(state, [], [], config);
    const tiers = getTwoRoundSeatTiers(done.results!, "mdf")!;
    expect(tiers.constituency.all).toBe(2);
    expect(tiers.territorial.all + tiers.national.all).toBeLessThanOrEqual(6);
    expect(
      tiers.constituency.won + tiers.territorial.won + tiers.national.won,
    ).toBe(done.results!.mandates.find((m) => m.party === "mdf")!.totalSeats);
  });
});
