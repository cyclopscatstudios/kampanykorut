import {
  type BargainingRow,
  type CampaignEngine,
  type DistrictPlan,
  getAskCandidates,
  getBargainingRows,
  getDealPartners,
  getFirstRoundOverview,
  getGiveCandidates,
  getPlanOffer,
  getPlanWithdrawals,
  getRecommendedPlan,
  nextPlanChoice,
  type PlanChoice,
} from "@shared/domain";
import type {
  CampaignState,
  ElectionConfig,
  SecondRoundDeal,
  TwoRoundState,
} from "@shared/types";
import { useMemo, useState } from "react";

interface Overrides {
  source: TwoRoundState["firstRound"];
  plan: DistrictPlan;
}

const keyOf = (row: { megyekod: number; oevk: number }) =>
  `${row.megyekod}-${row.oevk}`;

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
  const transfers = useMemo(
    () => engine.getSecondRoundTransfers(state, electionConfig),
    [engine, state, electionConfig],
  );
  const deals = useMemo(() => state.twoRound?.deals ?? [], [state.twoRound]);
  const [overrides, setOverrides] = useState<Overrides>({
    source: undefined,
    plan: {},
  });

  const recommended = useMemo(
    () => getRecommendedPlan(state.results, player, transfers, deals),
    [state.results, player, transfers, deals],
  );
  const plan = useMemo(
    () => ({
      ...recommended,
      ...(overrides.source === source ? overrides.plan : {}),
    }),
    [recommended, overrides, source],
  );
  const setPlan = (changes: DistrictPlan) =>
    setOverrides({
      source,
      plan: {
        ...(overrides.source === source ? overrides.plan : {}),
        ...changes,
      },
    });

  const rows = useMemo(
    () =>
      awaiting
        ? getBargainingRows(
            state.results,
            state.candidateListData ?? [],
            player,
            transfers,
            plan,
            deals,
          )
        : [],
    [
      awaiting,
      state.results,
      state.candidateListData,
      player,
      transfers,
      plan,
      deals,
    ],
  );
  const effective = useMemo(
    () => Object.fromEntries(rows.map((row) => [keyOf(row), row.choice])),
    [rows],
  );
  const partners = useMemo(
    () =>
      awaiting
        ? getDealPartners(state.results, player, transfers, effective, deals)
        : [],
    [awaiting, state.results, player, transfers, effective, deals],
  );
  const withdrawals = useMemo(
    () => getPlanWithdrawals(rows, player),
    [rows, player],
  );

  const winsWith = (extra: SecondRoundDeal[]) => {
    const preview = engine.previewSecondRound(
      extra.length && state.twoRound
        ? {
            ...state,
            twoRound: { ...state.twoRound, deals: [...deals, ...extra] },
          }
        : state,
      withdrawals,
      electionConfig,
    );
    return (preview?.districts ?? []).filter((d) => d.winner === player).length;
  };
  const projectedWins = useMemo(
    () => (awaiting ? winsWith([]) : 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [awaiting, engine, state, withdrawals, electionConfig, player],
  );
  const gains = useMemo(
    () =>
      Object.fromEntries(
        partners
          .filter((p) => !p.deal && p.offer.theirs.length)
          .map((p) => [
            p.party,
            winsWith([
              {
                party: p.party,
                mode: p.offer.ours.length ? "mutual" : "oneSided",
                accepted: true,
                theirs: p.offer.theirs,
                ours: p.offer.ours,
              },
            ]) - projectedWins,
          ]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [partners, projectedWins],
  );

  const wonKeys = useMemo(
    () =>
      new Set(
        (state.results?.twoRound?.districts ?? [])
          .filter((d) => d.winner === player && !d.secondRound)
          .map(keyOf),
      ),
    [state.results, player],
  );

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

  const rowsOf = (keys: string[]) => {
    const byKey = new Map(rows.map((row) => [keyOf(row), row]));
    return keys
      .map((key) => byKey.get(key))
      .filter((row): row is BargainingRow => Boolean(row && !row.lockedBy));
  };

  const count = (choice: (c: PlanChoice) => boolean, of: DistrictPlan) =>
    Object.values(of).filter(choice).length;
  const isWithdraw = (c: PlanChoice) => c === "withdraw";
  const isAsk = (c: PlanChoice) => c.startsWith("ask:");

  const step = (keys: string[], choice: PlanChoice) => {
    const [key] = keys;
    if (key) setPlan({ [key]: choice });
  };

  return {
    player,
    overview,
    rows,
    partners,
    gains,
    withdrawals,
    wonKeys,
    mapResults: state.candidateListData ?? [],
    projectedWins,
    districtCount: state.results?.twoRound?.districts.length ?? 0,
    withdrawCount: count(isWithdraw, effective),
    askCount: count(isAsk, effective),
    recommendedWithdrawCount: count(isWithdraw, recommended),
    recommendedAskCount: count(isAsk, recommended),
    isRecommended: rows.every(
      (row) => row.lockedBy || row.choice === row.recommended,
    ),
    cycle: (row: BargainingRow) => {
      if (row.lockedBy) return;
      setPlan({ [keyOf(row)]: nextPlanChoice(row.choice, row.askable) });
    },
    askMore: (party: string) =>
      step(
        getAskCandidates(
          state.results,
          effective,
          player,
          party,
          transfers,
          deals,
        ),
        `ask:${party}`,
      ),
    askLess: (party: string) =>
      step(
        rows
          .filter((row) => !row.lockedBy && row.choice === `ask:${party}`)
          .sort((a, b) => Math.abs(b.lead) - Math.abs(a.lead))
          .map(keyOf),
        "stay",
      ),
    giveMore: (party: string) =>
      step(
        getGiveCandidates(state.results, effective, player, party).filter(
          (key) => !rows.find((row) => keyOf(row) === key)?.lockedBy,
        ),
        "withdraw",
      ),
    giveLess: (party: string) =>
      step(
        rows
          .filter(
            (row) =>
              !row.lockedBy &&
              row.choice === "withdraw" &&
              getPlanOffer(state.results, effective, player, party).ours.some(
                (w) => keyOf(w) === keyOf(row),
              ),
          )
          .sort((a, b) => a.rank - b.rank)
          .map(keyOf),
        "stay",
      ),
    choose: (row: BargainingRow, choice: PlanChoice) => {
      if (!row.lockedBy) setPlan({ [keyOf(row)]: choice });
    },
    askOptions: (party: string) =>
      rowsOf(
        getAskCandidates(
          state.results,
          effective,
          player,
          party,
          transfers,
          deals,
        ),
      ),
    giveOptions: (party: string) =>
      rowsOf(getGiveCandidates(state.results, effective, player, party)),
    reset: () => setOverrides({ source, plan: {} }),
    propose: (party: string) => {
      const partner = partners.find((p) => p.party === party);
      if (partner) {
        commit(engine.proposeDeal(state, party, partner.offer, electionConfig));
      }
    },
  };
}

export type SecondRoundPlan = ReturnType<typeof useSecondRoundPlan>;
