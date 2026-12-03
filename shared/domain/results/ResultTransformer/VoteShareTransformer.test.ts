import { VoterEnvironment } from "@shared/domain/engine/VoterEnvironment";
import {
  mockCandidateListData,
  mockPartyListData,
} from "@shared/testing/mocks/mockListData";
import { voterEnvironmentConfig } from "@shared/testing/mocks/mockVoterEnvironmentConfig";
import { CandidateListData, VoterEnvironmentConfig } from "@shared/types";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { VoteShareTransformer } from "./VoteShareTransformer";

let pipelineTransform: VoteShareTransformer;

describe("PipelineTransform", () => {
  beforeEach(() => {
    const voterEnvironment = container.resolve(VoterEnvironment);
    voterEnvironment.configure(voterEnvironmentConfig);
    pipelineTransform = new VoteShareTransformer(voterEnvironment);
  });

  describe("distributeVotesByPartyShare", () => {
    it("should distribute votes by party share", () => {
      const result = pipelineTransform.distributeVotesByPartyShare(
        [
          {
            megye: "Teszt",
            megyekod: 1,
            oevk: 1,
            partok: { "party-a": 10, "party-b": 15 },
            telepules: "Teszt",
            jeloltek: {
              "party-a": ["candidate A"],
              "party-b": ["candidate B"],
            },
            valasztopolgar: 300,
          },
        ],
        [
          {
            megye: "Teszt",
            megyekod: 1,
            oevk: 1,
            partok: { "party-a": 10, "party-b": 15 },
          },
        ],
        50,
        { "party-a": 0.8, "party-b": 0.2 },
      );
      expect(result).toMatchSnapshot();
    });
    it("should return null if totalVoters exceeds district capacity", () => {
      const result = pipelineTransform.distributeVotesByPartyShare(
        [
          {
            megye: "Teszt",
            megyekod: 1,
            oevk: 1,
            partok: { "party-a": 10, "party-b": 15 },
            telepules: "Teszt",
            jeloltek: {
              "party-a": ["candidate A"],
              "party-b": ["candidate B"],
            },
            valasztopolgar: 300,
          },
        ],
        [
          {
            megye: "Teszt",
            megyekod: 1,
            oevk: 1,
            partok: { "party-a": 10, "party-b": 15 },
          },
        ],
        276,
        { "party-a": 1 },
      );
      expect(result).toBeNull();
    });
    it("should never exceeds district capacity", () => {
      const config: VoterEnvironmentConfig = {
        eligibleVoters: 1000,
        maxTurnout: 100,
        listData: [
          {
            megye: "Teszt",
            megyekod: 1,
            oevk: 1,
            partok: { "party-a": 0 },
            telepules: "Teszt",
            jeloltek: { "party-a": ["A"] },
            valasztopolgar: 10,
          },
        ],
      };
      container.resolve(VoterEnvironment).configure(config);

      const result = pipelineTransform.distributeVotesByPartyShare(
        config.listData,
        [
          {
            megye: "Teszt",
            megyekod: 1,
            oevk: 1,
            partok: { "party-a": 10, "party-b": 15 },
          },
        ],
        10,
        {
          "party-a": 1,
        },
      );

      expect(result).not.toBeNull();

      const district = result?.candidateList[0];
      const sum = Object.values(district?.partok ?? {}).reduce(
        (a, b) => (a ?? 0) + (b ?? 0),
        0,
      );

      expect(sum).toBeLessThanOrEqual(district?.valasztopolgar ?? 0);
    });
    it("should distributes exactly totalVoters additional votes", () => {
      const config: VoterEnvironmentConfig = {
        eligibleVoters: 1000,
        maxTurnout: 100,
        listData: [
          {
            megye: "Teszt",
            megyekod: 1,
            oevk: 1,
            partok: { "party-a": 5 },
            telepules: "Teszt",
            jeloltek: { "party-a": ["A"] },
            valasztopolgar: 100,
          },
        ],
      };

      const beforeVotes = Object.values(
        config.listData[0].partok as Record<string, number>,
      ).reduce((a, b) => a + b, 0);

      const result = pipelineTransform.distributeVotesByPartyShare(
        config.listData,
        [
          {
            megye: "Teszt",
            megyekod: 1,
            oevk: 1,
            partok: { "party-a": 10, "party-b": 15 },
          },
        ],
        20,
        {
          "party-a": 1,
        },
      )!;

      const afterVotes =
        Object.values(result.candidateList[0].partok).reduce(
          (a, b) => (a ?? 0) + (b ?? 0),
          0,
        ) ?? 0;

      expect(afterVotes - beforeVotes).toBe(20);
    });
    it("should respects capacity across multiple districts", () => {
      const districts: CandidateListData[] = [
        {
          megye: "A",
          megyekod: 1,
          oevk: 1,
          partok: { "party-a": 0 },
          telepules: "A",
          jeloltek: { "party-a": ["A1"] },
          valasztopolgar: 5,
        },
        {
          megye: "B",
          megyekod: 1,
          oevk: 2,
          partok: { "party-a": 0 },
          telepules: "B",
          jeloltek: { "party-a": ["B1"] },
          valasztopolgar: 15,
        },
      ];
      container.resolve(VoterEnvironment).configure({
        eligibleVoters: 20,
        maxTurnout: 100,
        listData: districts,
      });

      const result = pipelineTransform.distributeVotesByPartyShare(
        districts,
        [
          {
            megye: "A",
            megyekod: 1,
            oevk: 1,
            partok: { "party-a": 0 },
          },
          {
            megye: "B",
            megyekod: 1,
            oevk: 2,
            partok: { "party-a": 0 },
          },
        ],
        20,
        {
          "party-a": 1,
        },
      )!;

      for (const d of result.candidateList) {
        const sum = Object.values(d.partok).reduce(
          (a, b) => (a ?? 0) + (b ?? 0),
          0,
        );
        expect(sum).toBeLessThanOrEqual(d.valasztopolgar!);
      }
    });
  });
  it("keeps new votes under the turnout cap", () => {
    const districts: CandidateListData[] = [
      {
        megye: "A",
        megyekod: 1,
        oevk: 1,
        partok: { "party-a": 0 },
        telepules: "A",
        valasztopolgar: 100,
      },
    ];
    container.resolve(VoterEnvironment).configure({
      eligibleVoters: 100,
      maxTurnout: 80,
      listData: districts,
    });
    const partyList = [
      { megye: "A", megyekod: 1, oevk: 1, partok: { "party-a": 0 } },
    ];

    expect(
      pipelineTransform.distributeVotesByPartyShare(districts, partyList, 81, {
        "party-a": 1,
      }),
    ).toBeNull();
    expect(
      pipelineTransform.distributeVotesByPartyShare(districts, partyList, 80, {
        "party-a": 1,
      }),
    ).not.toBeNull();
  });
  describe("modifyByMotivation", () => {
    it("should modify votes by motivation target", () => {
      const result = pipelineTransform.modifyByMotivation(
        mockCandidateListData,
        mockPartyListData,
        {
          fidesz: 10,
          ellenzek: -5,
        },
      );
      expect(result).toMatchSnapshot();
    });
  });
});
