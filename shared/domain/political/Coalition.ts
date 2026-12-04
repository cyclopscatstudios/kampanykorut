import {
  type Answers,
  createConditionCheck,
} from "@shared/domain/conditions/ConditionCheck";
import {
  getStateGameMode,
  isStrategicMode,
} from "@shared/domain/engine/GameMode";
import { getParliamentaryConfig } from "@shared/domain/results/ElectionType";
import { getMajorityThresholds } from "@shared/domain/results/Majority";
import { isProportionalElection } from "@shared/domain/results/ProportionalSeatCalculator";
import { getSeatedElectionConfig } from "@shared/domain/results/Secession";
import { isTwoRoundMixedElection } from "@shared/domain/results/TwoRoundMixedCalculator";
import {
  CampaignConfig,
  CampaignState,
  CoalitionPartner,
  Epilogue,
  GovernmentOutcome,
    RaceOutcome,
} from "@shared/types";

type CoalitionConfig = Pick<
  CampaignConfig,
  "politicalConfig" | "electionConfig"
>;

export interface SeatParty {
  partyId: string;
  name: string;
  color: string;
  seats: number;
}

export interface PartnerSeatParty extends SeatParty {
  weight: number;
}

export interface CoalitionView {
  player: SeatParty;
  partners: PartnerSeatParty[];
  allSeats: number;
  majority: number;
}

export interface CoalitionResponseView extends SeatParty {
  accepted: boolean;
  reason: string;
}

export interface CoalitionResult {
  responses: CoalitionResponseView[];
  seats: number;
  majority: number;
  outcome: GovernmentOutcome;
  partnerCount: number;
}

export interface FinalOutcome {
  outcome: GovernmentOutcome;
  playerSeats: number;
  governmentSeats: number;
  majority: number;
  partnerCount: number;
  epilogue?: Epilogue;
  allSeats?: number;
}

// One partner still leaves a working government; every further one waters
// it down, so a broad coalition is never worth it.
export const MAX_STRONG_COALITION_PARTNERS = 1;

export function getMaxStrongCoalitionPartners(
  config: Pick<CampaignConfig, "politicalConfig">,
): number {
  return (
    config.politicalConfig?.coalition?.maxStrongPartners ??
    MAX_STRONG_COALITION_PARTNERS
  );
}

function getSeatSetup(state: CampaignState, config: CoalitionConfig) {
  const parliamentary = getParliamentaryConfig(
    getSeatedElectionConfig(config.electionConfig, state),
  );
  const twoRound = isTwoRoundMixedElection(parliamentary);
  if (
    !(
      twoRound ||
      (isStrategicMode(config, state) && isProportionalElection(parliamentary))
    ) ||
    !state.results
  ) {
    return undefined;
  }
  const mandates = state.results.mandates;
  const toSeatParty = (partyId: string): SeatParty => {
    const party = config.electionConfig.parties.find((p) => p.id === partyId);
    return {
      partyId,
      name: party?.name ?? partyId,
      color: party?.color ?? "#64748b",
      seats: mandates.find((m) => m.party === partyId)?.totalSeats ?? 0,
    };
  };
  const player = toSeatParty(state.playerSide?.partyId ?? "");
  const largestRival = Math.max(
    0,
    ...mandates
      .filter((m) => m.party !== player.partyId)
      .map((m) => m.totalSeats),
  );
  return {
    player,
    toSeatParty,
    allSeats: parliamentary.allSeats,
    majority: getMajorityThresholds(parliamentary.allSeats).simple,
    isLargest: player.seats > 0 && player.seats >= largestRival,
  };
}

function getPartners(config: CoalitionConfig): CoalitionPartner[] {
  return config.politicalConfig?.coalition?.partners ?? [];
}

type ConditionHolds = ReturnType<typeof createConditionCheck>;

function getPartnerWeight(
  partner: CoalitionPartner | undefined,
  holds?: ConditionHolds,
): number {
  return (
    (holds && partner?.weightWhen?.find((w) => holds(w.when))?.weight) ??
    partner?.weight ??
    1
  );
}

function createHolds(
  state: CampaignState,
  config: CoalitionConfig,
  answers: Answers,
) {
  return createConditionCheck(
    state,
    answers,
    config.electionConfig,
    config.politicalConfig?.relations,
    getStateGameMode(state, config.politicalConfig),
  );
}

export function getCoalitionWeight(
  partners: Pick<PartnerSeatParty, "partyId" | "weight">[],
  partyIds: string[],
): number {
  return partyIds.reduce(
    (sum, id) => sum + (partners.find((p) => p.partyId === id)?.weight ?? 1),
    0,
  );
}

export function buildCoalitionView(
  state: CampaignState,
  config: CoalitionConfig,
  answers: Answers = [],
): CoalitionView | undefined {
  const setup = getSeatSetup(state, config);
  if (!setup) {
    return undefined;
  }
  const holds = createHolds(state, config, answers);
  const partners = getPartners(config)
    .filter((partner) => partner.partyId !== setup.player.partyId)
    .map((partner) => ({
      ...setup.toSeatParty(partner.partyId),
      weight: getPartnerWeight(partner, holds),
    }))
    .filter((party) => party.seats > 0)
    .sort((a, b) => b.seats - a.seats);
  return {
    player: setup.player,
    partners,
    allSeats: setup.allSeats,
    majority: setup.majority,
  };
}

export function needsCoalitionOffer(
  state: CampaignState,
  config: CoalitionConfig,
): boolean {
  if (!state.isEnded || state.coalition || state.earlyEnd) {
    return false;
  }
  const view = buildCoalitionView(state, config);
  return (
    view !== undefined &&
    getSeatSetup(state, config)?.isLargest === true &&
    view.partners.length > 0 &&
    view.player.seats < view.majority
  );
}

export function submitCoalitionOffer(
  state: CampaignState,
  config: CoalitionConfig,
  answers: Answers,
  partyIds: string[],
): CampaignState {
  const view = buildCoalitionView(state, config, answers);
  const offered = view?.partners.filter((p) => partyIds.includes(p.partyId));
  if (!needsCoalitionOffer(state, config) || !offered?.length) {
    return state;
  }
  const holds = createHolds(state, config, answers);
  const partners = getPartners(config);
  return {
    ...state,
    coalition: {
      responses: offered.map(({ partyId, weight }) => {
        const partner = partners.find((p) => p.partyId === partyId);
        return {
          partyId,
          accepted: !partner?.acceptWhen || holds(partner.acceptWhen),
          ...(partner?.weightWhen && { weight }),
        };
      }),
    },
  };
}

export function buildCoalitionResult(
  state: CampaignState,
  config: CoalitionConfig,
): CoalitionResult | undefined {
  const setup = getSeatSetup(state, config);
  if (!setup || !state.coalition) {
    return undefined;
  }
  const partners = getPartners(config);
  const weights = state.coalition.responses.map(({ partyId, weight }) => ({
    partyId,
    weight:
      weight ?? getPartnerWeight(partners.find((p) => p.partyId === partyId)),
  }));
  const responses = state.coalition.responses.map(
    ({ partyId, accepted }): CoalitionResponseView => {
      const partner = partners.find((p) => p.partyId === partyId);
      return {
        ...setup.toSeatParty(partyId),
        accepted,
        reason:
          (accepted ? partner?.acceptReason : partner?.rejectReason) ?? "",
      };
    },
  );
  const accepted = responses.filter((r) => r.accepted);
  const seats =
    setup.player.seats + accepted.reduce((sum, r) => sum + r.seats, 0);
  return {
    responses,
    seats,
    majority: setup.majority,
    outcome:
      seats < setup.majority
        ? "failed"
        : getCoalitionWeight(
              weights,
              accepted.map((r) => r.partyId),
            ) > getMaxStrongCoalitionPartners(config)
          ? "weak-coalition"
          : "coalition",
    partnerCount: accepted.length,
  };
}

export function getGovernmentOutcome(
  state: CampaignState,
  config: CoalitionConfig,
): GovernmentOutcome | undefined {
  const setup = getSeatSetup(state, config);
  if (!setup) {
    return undefined;
  }
  if (setup.player.seats >= setup.majority) {
    return "single-majority";
  }
  if (!setup.isLargest) {
    return "opposition";
  }
  return buildCoalitionResult(state, config)?.outcome ?? "failed";
}

export function buildFinalOutcome(
  state: CampaignState,
  config: CoalitionConfig,
  answers: Answers,
): FinalOutcome | undefined {
  const setup = getSeatSetup(state, config);
  const outcome = getGovernmentOutcome(state, config);
  if (!setup || !outcome) {
    return undefined;
  }
  const holds = createHolds(state, config, answers);
  const epilogue = config.politicalConfig?.epilogues?.find(
    (e) =>
      (!e.outcomes || e.outcomes.includes(outcome)) &&
      (!e.when || holds(e.when)),
  );
  const coalition = buildCoalitionResult(state, config);
  const inCoalition =
    (outcome === "coalition" || outcome === "weak-coalition") &&
    coalition !== undefined;
  return {
    outcome,
    playerSeats: setup.player.seats,
    governmentSeats: inCoalition ? coalition.seats : setup.player.seats,
    majority: setup.majority,
    partnerCount: inCoalition ? coalition.partnerCount : 0,
    allSeats: setup.allSeats,
    epilogue,
  };
}

export type EndResultStory =
  | "playerSideVictory"
  | "playerSideDefeat"
  | "deadlock";

export function getEndResultStory(
  outcome: GovernmentOutcome | undefined,
  playerWon: boolean,
  noWinner: boolean,
  allowDeadlock = true,
    primaryRaceOutcome?: RaceOutcome,
): EndResultStory {
    if (primaryRaceOutcome) {
        return primaryRaceOutcome === "won"
            ? "playerSideVictory"
            : "playerSideDefeat";
    }
  const story = pickEndResultStory(outcome, playerWon, noWinner);
  return story === "deadlock" && !allowDeadlock ? "playerSideDefeat" : story;
}

function pickEndResultStory(
  outcome: GovernmentOutcome | undefined,
  playerWon: boolean,
  noWinner: boolean,
): EndResultStory {
  switch (outcome) {
    case "single-majority":
    case "coalition":
    case "weak-coalition":
      return "playerSideVictory";
    case "failed":
      return "deadlock";
    case "opposition":
      return noWinner ? "deadlock" : "playerSideDefeat";
    default:
      if (noWinner) {
        return "deadlock";
      }
      return playerWon ? "playerSideVictory" : "playerSideDefeat";
  }
}
