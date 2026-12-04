import type { RaceView } from "@shared/domain";
import { CandidateListData, RawParty } from "@shared/types";
import { SwingFactorId } from "../../../types/utils";
import type { SwingFactor } from "./swingFactor.utils";

export type EstimateStatus = "safe" | "likely" | "tossup";

export type EstimateRow = {
  partyId: string;
  partyName: string;
  shortName: string;
  color: string;
  candidateName?: string;
  percent: number;
  low: number;
  high: number;
};

export type EstimateScope = "district" | "national" | "race";

export type Estimate = {
  rows: EstimateRow[];
  margin: number;
  status: EstimateStatus;
  leader?: EstimateRow;
};

const MARGIN_BY_SWING: Record<SwingFactorId, number> = {
  [SwingFactorId.Low]: 3,
  [SwingFactorId.Medium]: 5,
  [SwingFactorId.High]: 7,
};

export const NATIONAL_MARGIN = 2;
const SAFE_LEAD = 15;
const FALLBACK_COLOR = "#94a3b8";

const MIN_BAR_SCALE = 65;

export function getBarScale(estimate: Estimate) {
  return Math.max(MIN_BAR_SCALE, estimate.rows[0]?.high ?? 0);
}

export function getScopedEstimate({
  scope,
  district,
  swingFactor,
  parties,
  nationalPercentages,
    race,
}: {
  scope: EstimateScope;
  district?: Pick<CandidateListData, "partok" | "jeloltek">;
  swingFactor: SwingFactor;
  parties: RawParty[];
  nationalPercentages?: Record<string, number>;
    race?: RaceView;
}): Estimate | null {
    if (scope === "race") {
        return race ? getRaceEstimate(race) : null;
    }
  if (scope === "national") {
    return getNationalEstimate(nationalPercentages, parties);
  }
  return district
    ? getDistrictEstimate(district, parties, getMarginBySwing(swingFactor.id))
    : null;
}

export function getRaceEstimate(
    race: RaceView,
    margin = NATIONAL_MARGIN,
): Estimate | null {
    if (race.candidates.length === 0) {
        return null;
    }
    const rows = [...race.candidates]
        .sort((a, b) => b.share - a.share)
        .map((candidate): EstimateRow => {
            const percent = Math.round(candidate.share);
            return {
                partyId: candidate.id,
                partyName: candidate.name,
                shortName: candidate.name,
                color: candidate.color,
                percent,
                low: Math.max(0, percent - margin),
                high: Math.min(100, percent + margin),
            };
        });
    const status = getStatus(rows, margin);
    return {
        rows,
        margin,
        status,
        leader: status === "tossup" ? undefined : rows[0],
    };
}

export function getMarginBySwing(swingFactorId: SwingFactorId) {
  return MARGIN_BY_SWING[swingFactorId];
}

export function getDistrictEstimate(
  district: Pick<CandidateListData, "partok" | "jeloltek">,
  parties: RawParty[],
  margin: number,
): Estimate | null {
  const shares = toShares(district.partok);
  if (!shares.length) {
    return null;
  }
  return buildEstimate(shares, parties, margin, district.jeloltek);
}

export function getNationalEstimate(
  percentages: Record<string, number> | undefined,
  parties: RawParty[],
  margin = NATIONAL_MARGIN,
): Estimate | null {
  if (!percentages) {
    return null;
  }
  const shares = Object.entries(percentages)
    .filter(([partyId, share]) => partyId !== "_total" && share > 0)
    .map(([partyId, share]) => [partyId, share * 100] as const);
  if (!shares.length) {
    return null;
  }
  return buildEstimate(shares, parties, margin);
}

export function toShares(partok: Record<string, number | undefined>) {
  const entries = Object.entries(partok).filter(
    (entry): entry is [string, number] =>
      typeof entry[1] === "number" && entry[1] > 0,
  );
  const total = entries.reduce((sum, [, votes]) => sum + votes, 0);
  if (!total) {
    return [];
  }
  return entries.map(
    ([partyId, votes]) => [partyId, (votes / total) * 100] as const,
  );
}

function buildEstimate(
  shares: ReadonlyArray<readonly [string, number]>,
  parties: RawParty[],
  margin: number,
  candidates?: Record<string, string[] | undefined>,
): Estimate {
  const rows = [...shares]
    .sort((a, b) => b[1] - a[1])
    .map(([partyId, share]): EstimateRow => {
      const party = parties.find((p) => p.id === partyId);
      const percent = Math.round(share);
      return {
        partyId,
        partyName: party?.name ?? partyId,
        shortName: party?.shortName ?? partyId,
        color: party?.color ?? FALLBACK_COLOR,
        candidateName: candidates?.[partyId]?.[0] ?? party?.leader,
        percent,
        low: Math.max(0, percent - margin),
        high: Math.min(100, percent + margin),
      };
    })
    .filter((row) => row.partyId !== "_other");

  const status = getStatus(rows, margin);
  return {
    rows,
    margin,
    status,
    leader: status === "tossup" ? undefined : rows[0],
  };
}

function getStatus(rows: EstimateRow[], margin: number): EstimateStatus {
  const [first, second] = rows;
  if (!first) {
    return "tossup";
  }
  const lead = first.percent - (second?.percent ?? 0);
  if (lead <= margin * 2) {
    return "tossup";
  }
  return lead >= SAFE_LEAD ? "safe" : "likely";
}
