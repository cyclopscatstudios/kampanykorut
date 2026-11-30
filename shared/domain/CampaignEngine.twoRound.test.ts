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
import { MandateCalculator } from "./MandateCalculator";
import { MayoralResultCalculator } from "./MayoralResultCalculator";
import { PollsterEngine } from "./PollsterEngine";
import { ResultModifier } from "./ResultModifier";
import { CandidateWithdrawalTransformer } from "./ResultTransformer/CandidateWithdrawalTransformer";
import {
  getRoundBreakSummary,
  getWinnerMapRows,
  recommendWithdrawals,
  VACANT_DISTRICT,
} from "./TwoRound";
import type { TwoRoundMixedConfig } from "./TwoRoundMixedCalculator";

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

const createEngine = (qs = questions) =>
  new CampaignEngine(
    districts,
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

  it("sums up the round break for the player", () => {
    const state = firstRoundOver();
    const withdrawals = [{ megyekod: 1, oevk: 1, party: "fkgp" }];
    expect(getRoundBreakSummary(state.results, "fkgp", withdrawals)).toEqual({
      decided: 1,
      won: 0,
      runoffs: 1,
      withdrawals: 1,
    });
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
