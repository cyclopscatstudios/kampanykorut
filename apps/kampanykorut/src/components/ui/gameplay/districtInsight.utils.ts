import { CandidateListData, RawParty } from "@shared/types";
import { SwingFactorId } from "../../../types/utils";
import { adjustLightness } from "../color.utils";
import { getWinnerResultByCandidateList } from "../map.utils";
import { getSwingFactorByDistrict, SwingFactor } from "./swingFactor.utils";
import { districtKey } from "./visitChange.utils";

export type DistrictInsight = {
  district: CandidateListData;
  leadingParty?: RawParty;
  swingFactor: SwingFactor;
};

const SWING_COLORS: Record<SwingFactorId, string> = {
  [SwingFactorId.High]: "#93c5fd",
  [SwingFactorId.Medium]: "#cbd5e1",
  [SwingFactorId.Low]: "#94a3b8",
};

const SWING_ORDER: Record<SwingFactorId, number> = {
  [SwingFactorId.High]: 0,
  [SwingFactorId.Medium]: 1,
  [SwingFactorId.Low]: 2,
};

export function getDistrictInsight(
  district: CandidateListData,
  parties: RawParty[],
): DistrictInsight {
  const { winner } = getWinnerResultByCandidateList(district);

  return {
    district,
    leadingParty: parties.find((party) => party.id === winner),
    swingFactor: getSwingFactorByDistrict(undefined, district),
  };
}

export function getSwingColor(swingFactor: SwingFactor) {
  return SWING_COLORS[swingFactor.id];
}

export function compareBySwing(a: DistrictInsight, b: DistrictInsight) {
  return SWING_ORDER[a.swingFactor.id] - SWING_ORDER[b.swingFactor.id];
}

export function formatVoters(voters: number) {
  return `${Math.round(voters / 1000)}`;
}

export function isSameDistrict(
  a?: Pick<CandidateListData, "megyekod" | "oevk"> | null,
  b?: Pick<CandidateListData, "megyekod" | "oevk"> | null,
) {
  return !!a && !!b && a.megyekod === b.megyekod && a.oevk === b.oevk;
}

// A district that covers a whole county (the 1945 map) is named after the
// county alone; otherwise the county is followed by the district name.
export function getDistrictTitle(
  district: Pick<CandidateListData, "megye" | "oevk" | "telepules">,
  isCityMap: boolean,
): string {
  return district.telepules === district.megye
    ? district.megye
    : `${district.megye} ${getDistrictName(district, isCityMap)}`;
}

export function getDistrictName(
  district: Pick<CandidateListData, "oevk" | "telepules">,
  isCityMap: boolean,
): string {
  return isCityMap ? district.telepules : `${district.oevk}. OEVK`;
}

const DECIDED_DIM = -0.6;
const DECIDED_FALLBACK = "#1e293b";
const SECEDED_FILL = "#475569";

export function getSecededFills(
    rows: CandidateListData[],
    secededMegyekods: number[] | undefined,
): Record<string, string> | undefined {
    if (!secededMegyekods?.length) return undefined;
    const out = new Set(secededMegyekods);
    const entries = rows
        .filter((row) => out.has(row.megyekod))
        .map((row) => [districtKey(row), SECEDED_FILL] as const);
    return entries.length ? Object.fromEntries(entries) : undefined;
}

export function getDecidedFills(
  rows: CandidateListData[],
  decided: Set<string> | undefined,
  parties: RawParty[],
    secededMegyekods?: number[],
): Record<string, string> | undefined {
    const seceded = getSecededFills(rows, secededMegyekods);
    if (!decided?.size) return seceded;
    const decidedEntries = rows
        .filter((row) => decided.has(districtKey(row)))
        .map((row) => {
            const color = getDistrictInsight(row, parties).leadingParty?.color;
            return [
                districtKey(row),
                color ? adjustLightness(color, DECIDED_DIM) : DECIDED_FALLBACK,
            ] as const;
        });
    return { ...Object.fromEntries(decidedEntries), ...seceded };
}
