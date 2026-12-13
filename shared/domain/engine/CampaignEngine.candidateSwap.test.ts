import { MandateCalculator } from "@shared/domain/results/MandateCalculator";
import { MayoralResultCalculator } from "@shared/domain/results/MayoralResultCalculator";
import { ResultModifier } from "@shared/domain/results/ResultModifier";
import { CandidateWithdrawalTransformer } from "@shared/domain/results/ResultTransformer/CandidateWithdrawalTransformer";
import {
  CampaignEvent,
  CandidateListData,
  Decision,
  EffectType,
  ParliamentaryElectionConfig,
  ProportionalElectionDefinition,
  RawQuestion,
} from "@shared/types";
import { container } from "tsyringe";
import { CampaignEngine } from "./CampaignEngine";
import { CampaignEventEngine } from "./CampaignEventEngine";
import { getActiveCandidateId } from "./CampaignStateAccess";
import { EffectApplier } from "./EffectApplier";
import { PollsterEngine } from "./PollsterEngine";

const districts: CandidateListData[] = [
  {
    megyekod: 1,
    megye: "Budapest",
    oevk: 1,
    telepules: "Budapest",
    valasztopolgar: 100000,
    partok: { mszmp: 40000, fkgp: 20000, szdp: 20000 },
  },
  {
    megyekod: 2,
    megye: "Vidék",
    oevk: 1,
    telepules: "Vidék",
    valasztopolgar: 100000,
    partok: { mszmp: 30000, fkgp: 40000, szdp: 10000 },
  },
];

const config: ParliamentaryElectionConfig & {
  election: ProportionalElectionDefinition;
} = {
  title: "1957",
  year: "1957",
  election: {
    type: "proportional",
    regions: [
      { id: "budapest", name: "Budapest", seats: 10, megyekods: [1] },
      { id: "videk", name: "Vidék", seats: 10, megyekods: [2] },
    ],
  },
  listSeats: 4,
  allSeats: 24,
  thresholdPercent: 0,
  partyListVotes: {},
  districtMap: "2011",
  parties: [
    { id: "mszmp", name: "MSZMP", color: "#c00" },
    { id: "fkgp", name: "FKGP", color: "#0a0" },
    { id: "szdp", name: "SZDP", color: "#f60" },
  ],
  playableSides: [
    {
      id: "mszmp",
      label: "MSZMP",
      mainCandidates: [
        { id: "nagy", label: "Nagy" },
        { id: "kadar_janos", label: "Kádár" },
      ],
    },
  ],
  electionAssets: [],
};

const questions: RawQuestion[] = ["q1", "q2", "q3"].map((id) => ({
  id,
  question: "?",
  possibleAnswers: [{ id: "A", label: "A" }],
}));

const swap: CampaignEvent = {
  id: "new_face",
  once: true,
  conditions: [
    {
      if: { type: "answer-selected", questionId: "q1", answerId: "A" },
      effects: [
        { type: "replace-player-candidate", candidateId: "kadar_janos" },
      ],
    },
  ],
};

const settings = { showAdvisorFeedback: false, language: "hu" as const };

const createEngine = () =>
  new CampaignEngine(
    districts,
    questions,
    [],
    container.resolve(ResultModifier),
    container.resolve(EffectApplier),
    container.resolve(MandateCalculator),
    container.resolve(PollsterEngine),
    container.resolve(MayoralResultCalculator),
    container.resolve(CampaignEventEngine),
    container.resolve(CandidateWithdrawalTransformer),
    undefined,
    undefined,
    [swap],
  );

const decision: Decision = {
  questionId: "q1",
  answerId: "A",
  effects: [{ type: EffectType.UniformSwing, params: { mszmp: 0 } }],
};

describe("player candidate replacement", () => {
  it("fronts the campaign with the new candidate but keeps the chosen side", () => {
    const engine = createEngine();
    const initial = {
      ...engine.createInitialState("1957", null, config),
      playerSide: { partyId: "mszmp", candidateId: "nagy" },
    };
    expect(getActiveCandidateId(initial.playerSide)).toBe("nagy");

    const next = engine.processTurn(initial, decision, [], settings, config);

    expect(next.playerSide).toEqual({
      partyId: "mszmp",
      candidateId: "nagy",
      activeCandidateId: "kadar_janos",
    });
    expect(getActiveCandidateId(next.playerSide)).toBe("kadar_janos");
  });

  it("drops activeCandidateId when starting a fresh run from a restarted state", () => {
    const engine = createEngine();
    const restarted = engine.createInitialState(
      "1957",
      {
        activeCampaignId: "1957",
        playerSide: {
          partyId: "mszmp",
          candidateId: "nagy",
          activeCandidateId: "kadar_janos",
        },
        turn: 0,
        isEnded: false,
        isBaseResultsAlreadyApplied: false,
      },
      config,
    );

    expect(restarted.playerSide).toEqual({
      partyId: "mszmp",
      candidateId: "nagy",
    });
    expect(getActiveCandidateId(restarted.playerSide)).toBe("nagy");
  });

  it("keeps activeCandidateId when resuming a saved run", () => {
    const engine = createEngine();
    const initial = {
      ...engine.createInitialState("1957", null, config),
      playerSide: { partyId: "mszmp", candidateId: "nagy" },
    };
    const swapped = engine.processTurn(initial, decision, [], settings, config);

    const resumed = engine.createInitialState("1957", swapped, config);

    expect(resumed.playerSide).toEqual({
      partyId: "mszmp",
      candidateId: "nagy",
      activeCandidateId: "kadar_janos",
    });
  });
});

describe("slogan swap", () => {
  const sloganEvent: CampaignEvent = {
    id: "poster",
    once: true,
    conditions: [
      {
        if: { type: "answer-selected", questionId: "q1", answerId: "A" },
        effects: [{ type: "set-slogan", slogan: "/images/poster.webp" }],
      },
    ],
  };

  it("sets the player's slogan and drops it on a restart", () => {
    const engine = new CampaignEngine(
      districts,
      questions,
      [],
      container.resolve(ResultModifier),
      container.resolve(EffectApplier),
      container.resolve(MandateCalculator),
      container.resolve(PollsterEngine),
      container.resolve(MayoralResultCalculator),
      container.resolve(CampaignEventEngine),
      container.resolve(CandidateWithdrawalTransformer),
      undefined,
      undefined,
      [sloganEvent],
    );
    const initial = {
      ...engine.createInitialState("1957", null, config),
      playerSide: { partyId: "mszmp", candidateId: "nagy" },
    };

    const next = engine.processTurn(initial, decision, [], settings, config);
    expect(next.playerSide?.slogan).toBe("/images/poster.webp");

    const restarted = engine.createInitialState(
      "1957",
      {
        activeCampaignId: "1957",
        playerSide: next.playerSide,
        turn: 0,
        isEnded: false,
        isBaseResultsAlreadyApplied: false,
      },
      config,
    );
    expect(restarted.playerSide?.slogan).toBeUndefined();
  });
});
