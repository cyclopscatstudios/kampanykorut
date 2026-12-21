import { MandateCalculator } from "@shared/domain/results/MandateCalculator";
import { MayoralResultCalculator } from "@shared/domain/results/MayoralResultCalculator";
import { ResultModifier } from "@shared/domain/results/ResultModifier";
import { CandidateWithdrawalTransformer } from "@shared/domain/results/ResultTransformer/CandidateWithdrawalTransformer";
import {
  CampaignEvent,
  CampaignState,
  CampaignEventEffect,
  CandidateListData,
  Decision,
  EffectType,
  ElectionConfig,
  RawQuestion,
} from "@shared/types";
import { container } from "tsyringe";
import { describe, expect, it } from "vitest";
import { CampaignEngine } from "./CampaignEngine";
import { CampaignEventEngine } from "./CampaignEventEngine";
import { EffectApplier } from "./EffectApplier";
import { PollsterEngine } from "./PollsterEngine";

const district = (
  megyekod: number,
  oevk: number,
  partok: Record<string, number>,
): CandidateListData => ({
  megyekod,
  megye: `Megye ${megyekod}`,
  oevk,
  telepules: `Település ${megyekod}/${oevk}`,
  valasztopolgar: 80000,
  partok,
});

const districts: CandidateListData[] = [
  district(1, 1, { kossuth: 30000, deak: 20000 }),
  district(1, 2, { kossuth: 28000, deak: 22000 }),
  district(2, 1, { kossuth: 10000, deak: 40000 }),
];

const config: ElectionConfig = {
  title: "Teszt",
  year: "1850",
  listSeats: 2,
  allSeats: 5,
  thresholdPercent: 5,
  districtMap: "2024",
  partyListVotes: { kossuth: 70000, deak: 80000 },
  parties: [
    { id: "kossuth", name: "Függetlenségi Párt", color: "#c00" },
    { id: "deak", name: "Deák-párt", color: "#036" },
  ],
  playableSides: [
    {
      id: "kossuth",
      label: "Kossuth",
      mainCandidates: [{ id: "kossuth_lajos", label: "Kossuth Lajos" }],
    },
  ],
  electionAssets: [],
};

const questions: RawQuestion[] = ["q1", "q2", "q3", "q4"].map((id) => ({
  id,
  question: "?",
  possibleAnswers: [
    { id: "A", label: "A" },
    { id: "B", label: "B" },
  ],
}));

const onAnswer = (
  questionId: string,
  answerId: string,
  effects: CampaignEventEffect[],
): CampaignEvent => ({
  id: `${questionId}_${answerId}`,
  conditions: [
    { if: { type: "answer-selected", questionId, answerId }, effects },
  ],
});

const events: CampaignEvent[] = [
  onAnswer("q1", "A", [
    { type: "set-county-status", megyekods: [2], status: "seceded" },
  ]),
  onAnswer("q2", "A", [
    { type: "set-county-status", megyekods: [2], status: "active" },
  ]),
  onAnswer("q2", "B", [{ type: "end-campaign", endingId: "war" }]),
];

const settings = { showAdvisorFeedback: false, language: "hu" as const };

const createEngine = () => {
  const pollsterEngine = container.resolve(PollsterEngine);
  pollsterEngine.configure();
  return new CampaignEngine(
    districts,
    questions,
    [],
    container.resolve(ResultModifier),
    container.resolve(EffectApplier),
    container.resolve(MandateCalculator),
    pollsterEngine,
    container.resolve(MayoralResultCalculator),
    container.resolve(CampaignEventEngine),
    container.resolve(CandidateWithdrawalTransformer),
    undefined,
    undefined,
    events,
  );
};

const decision = (questionId: string, answerId = "A"): Decision => ({
  questionId,
  answerId,
  effects: [{ type: EffectType.UniformSwing, params: { kossuth: 0 } }],
});

function play(...answers: [string, string][]) {
  const engine = createEngine();
  let state: CampaignState = {
    ...engine.createInitialState("teszt", null, config),
    playerSide: { partyId: "kossuth", candidateId: "kossuth_lajos" },
  };
  const given: { questionId: string; answerId: string }[] = [];
  for (const [questionId, answerId] of answers) {
    given.push({ questionId, answerId });
    state = engine.processTurn(
      state,
      decision(questionId, answerId),
      given as never,
      settings,
      config,
    );
  }
  return state;
}

const seatsOf = (state: CampaignState) =>
  state.results?.mandates.reduce((sum, m) => sum + m.constituencySeats, 0);

describe("county secession", () => {
  it("leaves a seceded county out of the count and brings it back", () => {
    const seceded = play(["q1", "A"]);
    expect(seceded.secededMegyekods).toEqual([2]);
    expect(seatsOf(seceded)).toBe(2);

    const restored = play(["q1", "A"], ["q2", "A"]);
    expect(restored.secededMegyekods).toBeUndefined();
    expect(seatsOf(restored)).toBe(3);
  });
});

describe("early end", () => {
  it("ends the campaign at once without an election", () => {
    const state = play(["q1", "B"], ["q2", "B"]);
    expect(state.earlyEnd).toEqual({ endingId: "war", turn: 2 });
    expect(state.isEnded).toBe(true);
    expect(state.currentQuestion).toBeUndefined();
  });

  it("keeps playing when the ending is not triggered", () => {
    const state = play(["q1", "B"]);
    expect(state.earlyEnd).toBeUndefined();
    expect(state.isEnded).toBe(false);
  });
});
