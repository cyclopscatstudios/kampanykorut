import {
  mockCandidateListData,
  mockPartyListData,
} from "@shared/testing/mocks/mockListData";
import { DistrictTarget } from "@shared/types";
import { container } from "tsyringe";
import { describe, expect, it } from "vitest";
import { DistrictVoteTransformer } from "./DistrictVoteTransformer";

describe("DistrictTargetTransform", () => {
  const districtTargetTransform = container.resolve(DistrictVoteTransformer);

  it("should apply district target correctly", () => {
    const districtTarget: DistrictTarget = {
      amount: 50,
      targetParty: "ellenzek",
      from: { type: "bizonytalan" },
      megyekod: 1,
      oevk: 1,
    };
    const result = districtTargetTransform.modifyDistricts(
      mockCandidateListData,
      [districtTarget],
      mockPartyListData,
    );

    expect(result).toMatchSnapshot();
  });
});
