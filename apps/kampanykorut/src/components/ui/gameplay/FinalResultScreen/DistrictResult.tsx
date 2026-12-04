import { CampaignConfig, District, RawParty } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Text } from "@shared/ui/Text";
import { t } from "i18next";
import { useState } from "react";
import { Badge } from "../../Badge";
import { CommonWrapper } from "../../CommonWrapper";
import {
  type Candidate,
  getPartyById,
  getResultTitle,
  type TwoRoundPanel,
} from "./electionMap.utils";

interface DistrictResultProps {
  district: District | null;
  candidates: Candidate[];
  config: CampaignConfig;
  regionSeats?: number;
  twoRound?: TwoRoundPanel;
    seceded?: boolean;
}

export function DistrictResult({
  district,
  candidates,
  config,
  regionSeats,
  twoRound,
    seceded,
}: DistrictResultProps) {
  const [picked, setPicked] = useState<{ key: string; round: 1 | 2 } | null>(
    null,
  );
  const districtKey = district ? `${district.megyekod}-${district.oevk}` : "";
  const round =
    picked?.key === districtKey ? picked.round : twoRound?.decidingRound;
  const shown =
    twoRound?.rounds.find((r) => r.round === round)?.candidates ?? candidates;
  return (
    <CommonWrapper fullHeight={false} className="w-full md:w-auto min-w-0">
      <div
        className="w-full md:w-[400px] md:h-[444px] shrink-0 p-2"
        data-testid="districtResult"
      >
        <div className="text-center">
          <Text>{district && getResultTitle(district)}</Text>
          {district && district.telepules !== district.megye && (
            <Text size="xs">{district.telepules}</Text>
          )}
          {regionSeats !== undefined && (
            <Text size="xs">
              {t("endResult.electionMap.regionSeats", { count: regionSeats })}
            </Text>
          )}
        </div>
        {twoRound && (
          <div className="mt-2 flex flex-col items-center gap-1">
            {twoRound.rounds.length > 1 && (
              <div role="tablist" className="flex gap-4">
                {twoRound.rounds.map((r) => (
                  <Button
                    key={r.round}
                    role="tab"
                    aria-selected={round === r.round}
                    variant="subtab"
                    size="sm"
                    selected={round === r.round}
                    onClick={() =>
                      setPicked({ key: districtKey, round: r.round })
                    }
                    testId={`districtRound-${r.round}`}
                  >
                    {t("endResult.electionMap.round", { round: r.round })}
                  </Button>
                ))}
              </div>
            )}
            {twoRound.vacant && (
              <Text size="xs" color="yellow">
                {t("endResult.electionMap.vacant")}
              </Text>
            )}
          </div>
        )}
                {seceded ? (
                    <div className="mt-4 px-3 text-center">
                        <Text size="sm" color="gray">
                            {t("endResult.electionMap.seceded")}
                        </Text>
          </div>
                ) : (
                    <div className="">
                        <div className="md:max-h-[400px] md:overflow-y-auto md:pr-2">
                            {shown.map((candidate) => {
                                const party = getPartyById(candidate.party, config);
                                return (
                                    <CandidateResult
                                        key={`${candidate.party}-${candidate.name}`}
                                        candidate={candidate}
                                        party={party}
                                    />
                                );
                            })}
                        </div>
                    </div>
                )}
      </div>
    </CommonWrapper>
  );
}

function CandidateResult({
  candidate,
  party,
}: {
  candidate: Candidate;
  party?: RawParty;
}) {
  return (
    <div className="flex justify-between gap-2 m-1.5">
      <div>
        <div className="flex justify-center items-center">
          <div
            className="size-[15px] shrink-0 rounded-full mr-1.5"
            style={{ backgroundColor: party?.color ?? "#8b8b8b" }}
          />
          <div>
            <Text weight="bold" size="xs">
              {candidate.name}
            </Text>
            {candidate.name !== party?.name && (
              <Text size="xs">{party?.name ?? "Független"}</Text>
            )}
            {candidate.withdrawn && (
              <Text size="xs" color="gray">
                {t("endResult.electionMap.withdrawn")}
              </Text>
            )}
          </div>
        </div>
        <div className="ml-[15px]">
          {candidate.seats !== undefined
            ? candidate.seats > 0 && (
                <Badge
                  label={t("endResult.electionMap.seats", {
                    count: candidate.seats,
                  })}
                  color="green"
                  icon="check-circle-fill"
                />
              )
            : candidate.isWinner && (
                <Badge
                  label={t("endResult.electionMap.winner")}
                  color="green"
                  icon="check-circle-fill"
                />
              )}
        </div>
      </div>
      <div>
        <Text weight="bold" size="xs">
          {candidate.percentage} %
        </Text>
        <Text size="xs">({candidate.votes})</Text>
      </div>
    </div>
  );
}
