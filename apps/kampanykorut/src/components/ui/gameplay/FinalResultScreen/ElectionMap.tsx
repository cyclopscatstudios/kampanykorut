import { StateEngine } from "@logic/application";
import {
    getDecidingRoundRows,
    getSecededMegyekods,
    getWinnerMapRows,
} from "@shared/domain";
import { CampaignConfig, District, MayoralResult } from "@shared/types";
import { useState } from "react";
import { container } from "tsyringe";
import { useMediaQuery } from "usehooks-ts";
import { BottomSheet } from "../../BottomSheet";
import { getSecededFills } from "../districtInsight.utils";
import { MapWrapper } from "../MapWrapper";
import { DistrictResult } from "./DistrictResult";
import {
  calculateVotePercentages,
  getCandidates,
  getDistrictRegion,
  getPartyRows,
  getResultTitle,
  getTwoRoundPanel,
} from "./electionMap.utils";
import { MayoralDistrictPanel } from "./MayoralDistricts";

export function ElectionMap({
  config,
  mayoralResult,
}: {
  config: CampaignConfig;
  mayoralResult?: MayoralResult;
}) {
  const stateEngine = container.resolve(StateEngine);
  const state = stateEngine.getCampaignState();
  const [district, setDistrict] = useState<District | null>(null);
  const rows = state?.candidateListData;
  const results = state?.results;
    const secededMegyekods = getSecededMegyekods(state ?? undefined);
  const mapRows = getWinnerMapRows(rows ?? [], results);
    const secededFills = getSecededFills(mapRows, secededMegyekods);
  const decidingRows = getDecidingRoundRows(rows ?? [], results);
    const isDistrictSeceded = Boolean(
        district && secededMegyekods.includes(district.megyekod),
    );
  const selectDistrict = (picked: District) => {
    const row = decidingRows.find(
      (r) => r.megyekod === picked.megyekod && r.oevk === picked.oevk,
    );
    setDistrict(
      row
        ? {
            ...picked,
            partok: row.partok,
            jeloltek: row.jeloltek ?? picked.jeloltek,
          }
        : picked,
    );
  };
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const closeDistrict = () => setDistrict(null);
  const votes = calculateVotePercentages(district?.partok);
  const twoRound = getTwoRoundPanel(
    district,
    state?.results,
    state?.twoRound?.withdrawals,
    config,
  );
  const region = twoRound
    ? undefined
    : getDistrictRegion(district, config, state?.results);
  const candidates = district?.jeloltek
    ? getCandidates(district.jeloltek, votes)
    : getPartyRows(votes, config, region);
  const districtDetails = mayoralResult ? (
    <MayoralDistrictPanel
      district={district}
      mayoralResult={mayoralResult}
      config={config}
    />
  ) : (
    <DistrictResult
      candidates={candidates}
      config={config}
      district={district}
      regionSeats={region?.seats}
      twoRound={twoRound}
            seceded={isDistrictSeceded}
    />
  );

  return (
    <div className="w-full md:h-full flex flex-col md:flex-row justify-center items-stretch md:items-center gap-4">
      <div className="w-full min-w-0 md:contents [&>div]:!w-full md:[&>div]:!w-[750px] [&_svg]:max-w-full [&_svg]:h-full">
        <MapWrapper
          districts={config.districts}
          results={mapRows}
          isGameEnded
          handleDistrict={selectDistrict}
          width={750}
          height={444}
          selectedDistrict={district}
          className="max-md:!h-[300px]"
          electionConfig={config.electionConfig}
                    fills={secededFills}
        />
      </div>
      {isDesktop ? (
        districtDetails
      ) : (
        <BottomSheet
          open={district !== null}
          onClose={closeDistrict}
          title={district ? getResultTitle(district) : ""}
          fitContent
        >
          {district && districtDetails}
        </BottomSheet>
      )}
    </div>
  );
}
