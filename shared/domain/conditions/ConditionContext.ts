import {
  getCampaignEventState,
  getCandidateStatus,
  getSelectedFocusIds,
} from "@shared/domain/engine/CampaignStateAccess";
import { getIssuePosition, getIssues } from "@shared/domain/political/Issues";
import {
  getParliamentaryConfig,
  isMayoralElection,
} from "@shared/domain/results/ElectionType";
import {
  CampaignState,
  ConditionContext,
  ElectionConfig,
  GameMode,
  HistoryItem,
  Relation,
} from "@shared/types";

export function createConditionContext(
  state: CampaignState,
  answers: Pick<HistoryItem, "questionId" | "answerId">[],
  electionConfig: ElectionConfig,
  relations: Pick<Relation, "id" | "tone">[] = [],
  gameMode?: GameMode,
): ConditionContext {
  const ballotIds = new Set(electionConfig.parties.map((p) => p.id));
  const shares = isMayoralElection(electionConfig)
    ? state.mayoralResult?.percentages
    : state.results?.percentages.candidateListResults;

  const standings = shares
    ? [...ballotIds]
        .filter((id) => getCandidateStatus(state, id) === "active")
        .map((candidateId) => ({
          candidateId,
          share: shares[candidateId] ?? 0,
        }))
        .sort(
          (a, b) =>
            b.share - a.share ||
            (a.candidateId < b.candidateId
              ? -1
              : a.candidateId > b.candidateId
                ? 1
                : 0),
        )
    : undefined;

  return {
    turn: state.turn,
    answers,
    getSupport: (candidateId) =>
      shares && ballotIds.has(candidateId)
        ? (shares[candidateId] ?? 0)
        : undefined,
    getStandings: () => standings,
    getCandidateStatus: (candidateId) => getCandidateStatus(state, candidateId),
    playerCandidateId: state.playerSide?.candidateId,
    triggeredEventIds: getCampaignEventState(state).triggeredEventIds,
    selectedFocusIds: getSelectedFocusIds(state),
    focusOutcomes: state.politicalDashboard?.focusOutcomes,
    getMeter: (meterId) => state.politicalDashboard?.meters?.[meterId],
    getRace: (raceId) => state.politicalDashboard?.races?.[raceId],
    chosenActions: Object.fromEntries(
      Object.entries(state.politicalDashboard?.actions ?? {}).map(
        ([actionId, { optionId }]) => [actionId, optionId],
      ),
    ),
    getRelationTone: (relationId) =>
      state.politicalDashboard?.relations?.[relationId]?.tone ??
      relations.find((r) => r.id === relationId)?.tone,
    coalitionPartnerIds: state.coalition?.responses
      .filter((r) => r.accepted)
      .map((r) => r.partyId),
    gameMode: gameMode ?? state.gameMode,
    passesListThreshold: (partyId) => {
      const passed = state.results?.twoRound?.thresholdParties;
      if (passed) return passed.includes(partyId);
      const share = state.results?.percentages.partyListResults[partyId];
      const threshold =
        getParliamentaryConfig(electionConfig)?.thresholdPercent;
      return share === undefined || threshold === undefined
        ? undefined
        : share * 100 >= threshold;
    },
    getIssuePosition: (issueId, party = state.playerSide?.partyId) => {
      const issue = getIssues(electionConfig).find((i) => i.id === issueId);
      return issue && party
        ? getIssuePosition(issue, state.issuePositions, party)
        : undefined;
    },
  };
}
