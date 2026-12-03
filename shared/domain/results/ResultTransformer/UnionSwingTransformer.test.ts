import { VoterEnvironment } from "@shared/domain/engine/VoterEnvironment";
import { CandidateListData } from "@shared/types";
import { describe, expect, it } from "vitest";
import { UnionSwingTransformer } from "./UnionSwingTransformer";

describe("NationalSwingTransform", () => {
  it("asd", () => {
    const districtCandidateData: CandidateListData[] = [
      {
        megye: "megye",
        megyekod: 1,
        oevk: 1,
        partok: {
          "party-A": 100,
          "party-B": 200,
          "party-C": 50,
        },
        telepules: "település",
        valasztopolgar: 450,
      },
    ];
    const baseShare = {
      "party-A": 30,
      "party-B": 65,
      "party-C": 5,
    };
    const targetShare = {
      "party-A": 45,
      "party-B": 50,
      "party-C": 5,
    };

    const nationalSwingTransform = new UnionSwingTransformer(
      new VoterEnvironment(),
    );
    const result = nationalSwingTransform.applyUniformSwingToDistricts(
      districtCandidateData,
      baseShare,
      targetShare,
    );
    expect(result).toEqual([
      {
        megye: "megye",
        megyekod: 1,
        oevk: 1,
        partok: {
          "party-A": 153,
          "party-B": 148,
          "party-C": 50,
        },
        telepules: "település",
        valasztopolgar: 450,
      },
    ]);
  });

  const district = (partok: Record<string, number>): CandidateListData => ({
    megye: "megye",
    megyekod: 1,
    oevk: 1,
    partok,
    telepules: "település",
    valasztopolgar: 1000,
  });
  const withTurnout = (maxTurnout: number) => {
    const env = new VoterEnvironment();
    env.configure({ eligibleVoters: 1000, maxTurnout, listData: [] });
    return new UnionSwingTransformer(env);
  };

  it("scales a positive swing down to the turnout cap, keeping the new shares", () => {
    const [result] = withTurnout(80).applyUniformSwingToDistricts(
      [district({ a: 400, b: 380 })],
      { a: 50, b: 50 },
      { a: 60, b: 50 },
    );

    expect(result.partok).toEqual({ a: 445, b: 354 });
    expect(result.partok.a! + result.partok.b!).toBeLessThanOrEqual(800);
  });

  it("does not cut turnout that was already above the cap", () => {
    const [result] = withTurnout(80).applyUniformSwingToDistricts(
      [district({ a: 450, b: 450 })],
      { a: 50, b: 50 },
      { a: 55, b: 50 },
    );

    expect(result.partok.a! + result.partok.b!).toBeLessThanOrEqual(900);
    expect(result.partok.a! + result.partok.b!).toBeGreaterThanOrEqual(899);
    expect(result.partok.a).toBeGreaterThan(450);
  });

  it("leaves a swing under the cap unchanged", () => {
    const [result] = withTurnout(80).applyUniformSwingToDistricts(
      [district({ a: 300, b: 300 })],
      { a: 50, b: 50 },
      { a: 55, b: 50 },
    );

    expect(result.partok).toEqual({ a: 330, b: 300 });
  });
});
