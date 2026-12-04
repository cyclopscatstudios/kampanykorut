import {
  type Answers,
  createConditionCheck,
} from "@shared/domain/conditions/ConditionCheck";
import { getStateGameMode } from "@shared/domain/engine/GameMode";
import {
  CampaignConfig,
  CampaignState,
  Condition,
  Race,
  RaceCandidate,
  RaceOutcome,
  RaceState,
  RawParty,
  ShiftRaceEffect,
} from "@shared/types";

type RaceConfig = Pick<CampaignConfig, "politicalConfig" | "electionConfig">;

export type RaceStanding = "lead" | "tight" | "behind";

const TIGHT_MARGIN = 2;

export interface RaceCandidateView {
  id: string;
  name: string;
  initials: string;
  color: string;
  share: number;
  player: boolean;
}

export interface RaceView {
  id: string;
  title: string;
  description: string;
  icon?: Race["icon"];
    decidesOutcome?: boolean;
  candidates: RaceCandidateView[];
  playerShare: number;
  trend?: number;
  standing: RaceStanding;
  outcome: RaceOutcome;
}

export interface RaceRegionView {
  id: string;
  name: string;
  seceded: boolean;
  winnerId?: string;
  playerShare?: number;
}

export interface RaceResultSummary {
    ranked: RaceCandidateView[];
    winnerId?: string;
    margin: number;
    regions: RaceRegionView[];
    regionsWon: number;
    regionsCounted: number;
    colors: Record<string, string>;
}

export function getRaces(
  config: Pick<CampaignConfig, "politicalConfig"> | undefined,
): Race[] {
  return config?.politicalConfig?.races ?? [];
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function getRaceMatchupCandidates(race: RaceView): {
    player: RaceCandidateView;
    rivals: RaceCandidateView[];
    rival?: RaceCandidateView;
} {
    const player = race.candidates.find((c) => c.player) ?? race.candidates[0];
    const rivals = race.candidates
        .filter((c) => c.id !== player.id)
        .sort((a, b) => b.share - a.share);
    return { player, rivals, rival: rivals[0] };
}

function roundSharesToTenths(values: number[]): number[] {
    const totalTenths = 1000;
    const sum = values.reduce((a, b) => a + b, 0);
    const exact =
        sum > 0
            ? values.map((v) => (v / sum) * totalTenths)
            : values.map(() => totalTenths / values.length);
    const floors = exact.map((v) => Math.floor(v));
    const remainder = totalTenths - floors.reduce((a, b) => a + b, 0);
    const order = exact
        .map((v, index) => ({ index, frac: v - floors[index] }))
        .sort((a, b) => b.frac - a.frac || a.index - b.index);
    for (let i = 0; i < remainder; i++) {
        floors[order[i % order.length].index] += 1;
    }
    return floors.map((t) => t / 10);
}

export function computeRaceShares(
  candidates: RaceCandidate[],
  votes: Record<string, number>,
  bonus: Record<string, number> = {},
): Record<string, number> {
    if (candidates.length === 0) {
        return {};
    }
  const total = Object.entries(votes)
    .filter(([id]) => !id.startsWith("_"))
    .reduce((sum, [, v]) => sum + v, 0);
  const raw = candidates.map((candidate) => {
    const support = total
      ? Object.entries(candidate.support).reduce(
          (sum, [partyId, weight]) =>
            sum + ((votes[partyId] ?? 0) / total) * 100 * weight,
          0,
        )
      : 0;
    return Math.max(0, support + (bonus[candidate.id] ?? 0));
  });
    const rounded = roundSharesToTenths(raw);
  return Object.fromEntries(
        candidates.map((candidate, i) => [candidate.id, rounded[i]]),
  );
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function nationalVotes(state: CampaignState): Record<string, number> {
  const percentages = state.results?.percentages;
  if (!percentages) {
    return {};
  }
  const list = percentages.partyListResults ?? {};
  return Object.keys(list).length > 0
    ? list
    : (percentages.candidateListResults ?? {});
}

export function applyRaceEffects(
  state: CampaignState,
  effects: ShiftRaceEffect[],
): CampaignState {
  if (effects.length === 0) {
    return state;
  }
  const races = { ...state.politicalDashboard?.races };
  for (const effect of effects) {
    const current = races[effect.raceId] ?? {};
    races[effect.raceId] = {
      ...current,
      bonus: {
        ...current.bonus,
        [effect.candidateId]:
          (current.bonus?.[effect.candidateId] ?? 0) + effect.delta,
      },
    };
  }
  return {
    ...state,
    politicalDashboard: {
      ...state.politicalDashboard,
      seenEventIds: state.politicalDashboard?.seenEventIds ?? [],
      races,
    },
  };
}

// Snapshots every active race after a turn, so conditions, the dashboard and
// the end results read the same shares.
export function recordRaces(
  state: CampaignState,
  config: RaceConfig,
  answers: Answers,
): CampaignState {
  const races = getRaces(config);
  if (races.length === 0 || !state.results) {
    return state;
  }
  const check = createConditionCheck(
    state,
    answers,
    config.electionConfig,
    config.politicalConfig?.relations,
        getStateGameMode(state, config.politicalConfig),
  );
  const holds = (condition?: Condition) => !condition || check(condition);
  const votes = nationalVotes(state);
  const recorded = { ...state.politicalDashboard?.races };
  let changed = false;
  for (const race of races) {
    if (!holds(race.activeWhen)) {
      continue;
    }
    const candidates = race.candidates.filter((c) => holds(c.when));
    const player = candidates.find((c) => c.player);
    if (candidates.length < 2 || !player) {
      continue;
    }
    const current: RaceState = recorded[race.id] ?? {};
    const shares = computeRaceShares(candidates, votes, current.bonus);
    const history = (current.history ?? []).filter(
      (entry) => entry.turn !== state.turn,
    );
    recorded[race.id] = {
      ...current,
      playerId: player.id,
      candidateIds: candidates.map((c) => c.id),
      shares,
      history: [...history, { turn: state.turn, share: shares[player.id] }],
    };
    changed = true;
  }
  if (!changed) {
    return state;
  }
  return {
    ...state,
    politicalDashboard: {
      ...state.politicalDashboard,
      seenEventIds: state.politicalDashboard?.seenEventIds ?? [],
      races: recorded,
    },
  };
}

function candidateColor(candidate: RaceCandidate, parties?: RawParty[]) {
  return (
    candidate.color ??
    parties?.find((p) => p.id === candidate.partyId)?.color ??
    "#94a3b8"
  );
}

export function getRaceOutcome(
  shares: Record<string, number>,
  playerId: string,
): RaceOutcome {
  const share = shares[playerId] ?? 0;
  return Object.entries(shares).every(
    ([id, other]) => id === playerId || other < share,
  )
    ? "won"
    : "lost";
}

function getStrictWinnerId(shares: Record<string, number>): string | undefined {
    const ranked = Object.entries(shares).sort((a, b) => b[1] - a[1]);
    if (ranked.length === 0) {
        return undefined;
    }
    if (ranked.length > 1 && ranked[0][1] === ranked[1][1]) {
        return undefined;
    }
    return ranked[0][0];
}

export function buildRaceViews(
  state: CampaignState,
  config: RaceConfig,
): RaceView[] {
  const recorded = state.politicalDashboard?.races ?? {};
  return getRaces(config).flatMap((race) => {
    const current = recorded[race.id];
    if (!current?.shares || !current.playerId || !current.candidateIds) {
      return [];
    }
    const shares = current.shares;
    const candidates = current.candidateIds.flatMap((id) => {
      const candidate = race.candidates.find((c) => c.id === id);
      return candidate
        ? [
            {
              id,
              name: candidate.name,
              initials: candidate.initials ?? initialsOf(candidate.name),
              color: candidateColor(candidate, config.electionConfig?.parties),
              share: shares[id] ?? 0,
              player: id === current.playerId,
            },
          ]
        : [];
    });
    const playerShare = shares[current.playerId] ?? 0;
    const rival = Math.max(
      ...candidates.filter((c) => !c.player).map((c) => c.share),
    );
    const history = current.history ?? [];
    const latest = history.at(-1);
    const earlier = latest
      ? [...history].reverse().find((entry) => entry.turn <= latest.turn - 2)
      : undefined;
    const margin = playerShare - rival;
    return [
      {
        id: race.id,
        title: race.title,
        description: race.description,
        icon: race.icon,
                decidesOutcome: race.decidesOutcome,
        candidates,
        playerShare,
        trend: earlier ? round(playerShare - earlier.share) : undefined,
        standing:
          Math.abs(margin) < TIGHT_MARGIN
            ? "tight"
            : margin > 0
              ? "lead"
              : "behind",
        outcome: getRaceOutcome(shares, current.playerId),
      },
    ];
  });
}

export function getPrimaryRaceView(
    state: CampaignState | undefined,
    config: RaceConfig | undefined,
): RaceView | undefined {
    if (!state || !config) {
        return undefined;
    }
    return buildRaceViews(state, config).find((race) => race.decidesOutcome);
}

export function getPrimaryRaceOutcome(
    state: CampaignState | undefined,
    config: RaceConfig | undefined,
): RaceOutcome | undefined {
    return getPrimaryRaceView(state, config)?.outcome;
}

export function buildRaceRegions(
  state: CampaignState,
  config: RaceConfig,
  raceId: string,
): RaceRegionView[] {
  const race = getRaces(config).find((r) => r.id === raceId);
  const current = state.politicalDashboard?.races?.[raceId];
    const resultRegions = state.results?.regions;
    if (!race || !current?.candidateIds || !current.playerId || !resultRegions) {
    return [];
  }
  const playerId = current.playerId;
  const candidates = current.candidateIds.flatMap((id) => {
    const candidate = race.candidates.find((c) => c.id === id);
    return candidate ? [candidate] : [];
  });
  const seceded = new Set(state.secededMegyekods ?? []);
  const election = config.electionConfig?.election;
    const resultById = new Map(resultRegions.map((r) => [r.id, r]));
    const allRegions =
        election && "regions" in election && election.regions.length > 0
            ? election.regions.map((r) => ({
                id: r.id,
                name: r.name ?? resultById.get(r.id)?.name ?? r.id,
                megyekods: r.megyekods,
                votes: resultById.get(r.id)?.votes,
            }))
            : resultRegions.map((r) => ({
                id: r.id,
                name: r.name,
                megyekods: [] as number[],
                votes: r.votes,
            }));

    return allRegions.map((region) => {
        if (
            !region.votes ||
            (region.megyekods.length > 0 &&
                region.megyekods.every((m) => seceded.has(m)))
        ) {
      return { id: region.id, name: region.name, seceded: true };
    }
    const shares = computeRaceShares(candidates, region.votes, current.bonus);
    return {
      id: region.id,
      name: region.name,
      seceded: false,
            winnerId: getStrictWinnerId(shares),
      playerShare: shares[playerId],
    };
  });
}

export function buildRaceResultSummary(
    race: RaceView,
    state: CampaignState,
    config: RaceConfig,
): RaceResultSummary {
    const regions = buildRaceRegions(state, config, race.id);
    const ranked = [...race.candidates].sort((a, b) => b.share - a.share);
    const winnerId =
        ranked.length > 1 && ranked[0].share === ranked[1].share
            ? undefined
            : ranked[0]?.id;
    const playerId = race.candidates.find((c) => c.player)?.id;
    const regionsWon = regions.filter(
        (r) => !r.seceded && r.winnerId !== undefined && r.winnerId === playerId,
    ).length;
    const regionsCounted = regions.filter((r) => !r.seceded).length;
    const margin =
        ranked.length > 1 ? round(ranked[0].share - ranked[1].share) : 0;
    const colors = Object.fromEntries(
        race.candidates.map((c) => [c.id, c.color]),
    );
    return {
        ranked,
        winnerId,
        margin,
        regions,
        regionsWon,
        regionsCounted,
        colors,
    };
}
