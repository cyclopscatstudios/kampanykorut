import {
  type CampaignEngine,
  getBargainingCounties,
  getBargainingRows,
  getChosenWithdrawals,
  getDealPartners,
  getFirstRoundOverview,
  getInitialChoice,
  getSecondRoundTransfers,
} from "@shared/domain";
import type {
  CampaignState,
  ElectionConfig,
  SecondRoundDealMode,
  TwoRoundState,
} from "@shared/types";
import { useMemo, useState } from "react";

interface Plan {
  source: TwoRoundState["firstRound"];
  chosen: Set<string> | null;
}

export function useSecondRoundPlan({
  state,
  electionConfig,
  engine,
  commit,
}: {
  state: CampaignState;
  electionConfig: ElectionConfig;
  engine: CampaignEngine;
  commit: (next: CampaignState) => void;
}) {
  const player = state.playerSide?.partyId ?? "";
  const awaiting = Boolean(state.twoRound?.awaitingSecondRound);
  const source = state.twoRound?.firstRound;
  const transfers = getSecondRoundTransfers(electionConfig);
  const deals = state.twoRound?.deals;
  const [plan, setPlan] = useState<Plan>({ source: undefined, chosen: null });

  const recommended = useMemo(
    () => getInitialChoice(state.results, player, transfers),
    [state.results, player, transfers],
  );
  const chosen =
    plan.source === source && plan.chosen ? plan.chosen : recommended;

  const rows = useMemo(
    () =>
      awaiting
        ? getBargainingRows(
            state.results,
            state.candidateListData ?? [],
            player,
            transfers,
            chosen,
            deals,
          )
        : [],
    [
      awaiting,
      state.results,
      state.candidateListData,
      player,
      transfers,
      chosen,
      deals,
    ],
  );
  const partners = useMemo(
    () =>
      awaiting ? getDealPartners(state.results, player, transfers, deals) : [],
    [awaiting, state.results, player, transfers, deals],
  );
  const withdrawals = useMemo(
    () =>
      getChosenWithdrawals(
        new Set(
          rows
            .filter((row) => row.withdrawn && !row.lockedBy)
            .map((row) => `${row.megyekod}-${row.oevk}`),
        ),
        player,
      ),
    [rows, player],
  );
  const projectedWins = useMemo(() => {
    if (!awaiting) return 0;
    const preview = engine.previewSecondRound(
      state,
      withdrawals,
      electionConfig,
    );
    return (preview?.districts ?? []).filter((d) => d.winner === player).length;
  }, [awaiting, engine, state, withdrawals, electionConfig, player]);

  const overview = useMemo(
    () =>
      getFirstRoundOverview(
        state.results,
        state.candidateListData ?? [],
        player,
        electionConfig,
      ),
    [state.results, state.candidateListData, player, electionConfig],
  );
  const counties = useMemo(
    () =>
      awaiting
        ? getBargainingCounties(
            state.results,
            state.candidateListData ?? [],
            player,
            rows,
          )
        : [],
    [awaiting, state.results, state.candidateListData, player, rows],
  );

  const toggle = (row: { megyekod: number; oevk: number }) => {
    const key = `${row.megyekod}-${row.oevk}`;
    const next = new Set(chosen);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setPlan({ source, chosen: next });
  };

  return {
    player,
    overview,
    counties,
    rows,
    partners,
    withdrawals,
    projectedWins,
    districtCount: state.results?.twoRound?.districts.length ?? 0,
    withdrawCount: rows.filter((row) => row.withdrawn).length,
    stayCount: rows.filter((row) => !row.withdrawn).length,
    isRecommended: rows.every(
      (row) => row.lockedBy || row.withdrawn === row.recommended,
    ),
    toggle,
    reset: () => setPlan({ source, chosen: null }),
    propose: (party: string, mode: SecondRoundDealMode, extra = 0) =>
      commit(engine.proposeDeal(state, party, mode, electionConfig, extra)),
  };
}

export type SecondRoundPlan = ReturnType<typeof useSecondRoundPlan>;
