import "reflect-metadata";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CampaignEngine } from "@shared/domain/engine/CampaignEngine";
import { CampaignEventEngine } from "@shared/domain/engine/CampaignEventEngine";
import { DistrictGroupEngine } from "@shared/domain/engine/DistrictGroupEngine";
import { EffectApplier } from "@shared/domain/engine/EffectApplier";
import { PollsterEngine } from "@shared/domain/engine/PollsterEngine";
import { VoterEnvironment } from "@shared/domain/engine/VoterEnvironment";
import {
  chooseAction,
  getPendingAction,
} from "@shared/domain/political/CampaignActions";
import {
  buildCoalitionResult,
  buildCoalitionView,
  getGovernmentOutcome,
  needsCoalitionOffer,
  submitCoalitionOffer,
} from "@shared/domain/political/Coalition";
import {
  autoSelectCompletedFocus,
  buildFocusOverview,
  canSelectFocus,
  selectFocus,
} from "@shared/domain/political/PoliticalFocus";
import { getPrimaryRaceOutcome } from "@shared/domain/political/Races";
import { getPlayerVoteKey } from "@shared/domain/results/ElectionType";
import { getMajorityThresholds } from "@shared/domain/results/Majority";
import { MandateCalculator } from "@shared/domain/results/MandateCalculator";
import { MayoralResultCalculator } from "@shared/domain/results/MayoralResultCalculator";
import { ResultModifier } from "@shared/domain/results/ResultModifier";
import { CandidateWithdrawalTransformer } from "@shared/domain/results/ResultTransformer/CandidateWithdrawalTransformer";
import type {
  CampaignConfig,
  CampaignState,
  Decision,
  ElectionConfig,
  GameMode,
  GovernmentOutcome,
  HistoryItem,
  RawAnsweEffectProps,
  Strategy,
} from "@shared/types";
import { container } from "tsyringe";

export const campaignsDir = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../apps/kampanykorut/public/campaigns",
);

export const winningPathsDir = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "winningPaths",
);

export interface Government {
  partners: string[];
  outcome: GovernmentOutcome;
}

export interface WinningLine {
  name: string;
  side: string;
  focuses: string[];
  // Options picked on the action screens that pop up after a focus.
  actions?: string[];
  strategy?: string;
  // A campaign event the line must trigger, e.g. the branch of a turning point.
  event?: string;
  // The branch cannot win: the line is its best path, without a government.
  noGovernment?: boolean;
  // Focuses the branch cannot complete.
  unfinished?: string[];
  governments: Government[];
  answers: Record<string, string>;
}

export interface WinningPathsFile {
  campaign: string;
  gameMode?: GameMode;
  lines: WinningLine[];
}

export interface LineResult {
  focuses: { id: string; status: string }[];
  governments: Government[];
  seats: Record<string, number>;
  strategyMatches: Record<string, number>;
  answers: Record<string, string>;
  missingAnswers: string[];
  events: string[];
}

const STRONG: GovernmentOutcome[] = ["single-majority", "coalition"];

function partnerSets(ids: string[]): string[][] {
  const sets: string[][] = [];
  const walk = (start: number, current: string[]) => {
    for (let i = start; i < ids.length; i++) {
      const next = [...current, ids[i]];
      sets.push(next);
      walk(i + 1, next);
    }
  };
  walk(0, []);
  return sets;
}

function campaignFiles(campaign: string, side: string) {
  const root = join(campaignsDir, campaign);
  const read = (file: string) =>
    JSON.parse(readFileSync(join(root, file), "utf8"));
  const { files } = read("manifest.json");
  const [party, candidate] = side.split("/");
  return {
    read,
    files,
    party,
    candidate,
    sideFiles: files.playableSides[party][candidate],
  };
}

export function loadSide(campaign: string, side: string, gameMode?: GameMode) {
  const { read, files, party, candidate, sideFiles } = campaignFiles(
    campaign,
    side,
  );

  const districts = read(files.candidateListData);
  const electionConfig = read(files.electionConfig);
  if (files.regions) electionConfig.election.regions = read(files.regions);
  if (files.issues) electionConfig.issues = read(files.issues);
  const questions = read(sideFiles.questions);
  const answerEffects: RawAnsweEffectProps[] = read(sideFiles.answerEffect);
  const eventsFile = sideFiles.campaignEvents ?? files.campaignEvents;
  const events = eventsFile ? read(eventsFile) : undefined;
  const strategies: Strategy[] | undefined = sideFiles.campaignStrategies
    ? read(sideFiles.campaignStrategies)
    : undefined;
  const groups = files.customGroups ? read(files.customGroups) : [];
  const politicalConfig = sideFiles.politicalConfig
    ? read(sideFiles.politicalConfig)
    : undefined;

  container.resolve(DistrictGroupEngine).configure(districts, groups);
  container.resolve(VoterEnvironment).configure({
    ...read(files.voterEnvironmentConfig),
    listData: districts,
  });

  const engine = new CampaignEngine(
    districts,
    questions,
    answerEffects,
    container.resolve(ResultModifier),
    container.resolve(EffectApplier),
    container.resolve(MandateCalculator),
    container.resolve(PollsterEngine),
    container.resolve(MayoralResultCalculator),
    container.resolve(CampaignEventEngine),
    container.resolve(CandidateWithdrawalTransformer),
    files.partyListData ? read(files.partyListData) : undefined,
    undefined,
    events,
    politicalConfig?.relations,
    politicalConfig,
  );
  const config = { politicalConfig, electionConfig } as never;
  const playerSide = { partyId: party, candidateId: candidate };
  const playerKey = getPlayerVoteKey(electionConfig, playerSide) ?? party;

  function play(
    focuses: string[],
    pick: (
      questionId: string,
      options: string[],
      state: CampaignState,
    ) => string | undefined,
    actions: string[] = [],
  ): LineResult {
    let state: CampaignState = {
      ...engine.createInitialState(
        campaign,
        (gameMode ? { gameMode } : null) as CampaignState | null,
        electionConfig,
        party,
      ),
      playerSide,
    };
    const history: HistoryItem[] = [];
    const missingAnswers: string[] = [];
    const pickFocuses = () => {
      for (const focus of focuses) {
        if (canSelectFocus(state, config, focus)) {
          state = selectFocus(state, config, focus);
        }
      }
      const action = getPendingAction(state, config);
      if (action) {
        const option =
          action.options.find((o) => actions.includes(o.id)) ??
          action.options[0];
        state = chooseAction(state, config, action.id, option.id);
        state = engine.applyActionChoice(state, history, electionConfig);
      } else {
        state = engine.refreshCurrentQuestion(state, history, electionConfig);
      }
    };

    pickFocuses();
    while (!state.isEnded) {
      const question = state.currentQuestion!;
      const options = question.possibleAnswers.map((a) => a.id);
      let answerId = pick(question.id, options, state);
      if (!answerId || !options.includes(answerId)) {
        missingAnswers.push(question.id);
        answerId = options[0];
      }
      const entry = answerEffects
        .find((e) => e.id === question.id)!
        .answers.find((a) => a.id === answerId)!;
      state = engine.processTurn(
        state,
        {
          questionId: question.id,
          answerId,
          effects: entry.effects,
          conditionalEffects: entry.conditionalEffects,
        } as Decision,
        history,
        { showAdvisorFeedback: false, language: "hu" } as never,
        electionConfig,
        strategies,
        false,
        playerKey,
      );
      history.push({ questionId: question.id, answerId } as HistoryItem);
      if (state.twoRound?.awaitingSecondRound) {
        state = engine.startSecondRound(
          state,
          undefined,
          history,
          electionConfig,
          strategies,
        );
      }
      state = autoSelectCompletedFocus(state, config, history);
      pickFocuses();
    }

    const governments: Government[] = [];
    const mayoral = state.mayoralResult;
    const primaryRace = getPrimaryRaceOutcome(state, config);
    const outcome = mayoral
      ? getMayoralOutcome(state)
      : (getGovernmentOutcome(state, config) ?? getClassicOutcome(state));
    if (primaryRace !== "lost") {
      if (outcome === "single-majority") {
        governments.push({ partners: [], outcome });
      } else if (!mayoral && needsCoalitionOffer(state, config)) {
        const ids = buildCoalitionView(state, config)!.partners.map(
          (p) => p.partyId,
        );
        for (const partners of partnerSets(ids)) {
          const result = buildCoalitionResult(
            submitCoalitionOffer(state, config, history, partners),
            config,
          );
          if (
            result &&
            result.responses.every((r) => r.accepted) &&
            STRONG.includes(result.outcome)
          ) {
            governments.push({ partners, outcome: result.outcome });
          }
        }
      }
    }

    return {
      focuses: buildFocusOverview(state, config, history).selected.map((f) => ({
        id: f.id,
        status: f.status,
      })),
      governments,
      seats: mayoral
        ? Object.fromEntries(
            Object.entries(mayoral.percentages).map(([id, share]) => [
              id,
              Math.round(share * 1000),
            ]),
          )
        : Object.fromEntries(
            (state.results?.mandates ?? []).map((m) => [m.party, m.totalSeats]),
          ),
      strategyMatches: Object.fromEntries(
        (strategies ?? []).map((strategy) => [
          strategy.id,
          strategy.conditions.filter((c) =>
            history.some(
              (h) => h.questionId === c.questionId && h.answerId === c.answerId,
            ),
          ).length,
        ]),
      ),
      answers: Object.fromEntries(
        history.map((h) => [h.questionId, h.answerId]),
      ),
      missingAnswers,
      events: state.campaignEvents?.triggeredEventIds ?? [],
    };
  }

  function getMayoralOutcome(state: CampaignState) {
    const outcome = state.mayoralResult?.outcome;
    return outcome?.kind === "winner" && outcome.candidateId === playerKey
      ? ("single-majority" as const)
      : undefined;
  }

  function getClassicOutcome(state: CampaignState) {
    const seats =
      state.results?.mandates.find((m) => m.party === party)?.totalSeats ?? 0;
    const allSeats = electionConfig.allSeats as number;
    return seats >= getMajorityThresholds(allSeats).simple
      ? ("single-majority" as const)
      : undefined;
  }

  const playLine = (
    line: Pick<WinningLine, "focuses" | "answers" | "actions">,
  ) =>
    play(line.focuses, (questionId) => line.answers[questionId], line.actions);

  const strategyTarget = (id?: string) =>
    Math.max(
      0,
      ...(strategies?.find((s) => s.id === id)?.rewards ?? []).map(
        (r) => r.minMatches,
      ),
    );

  return {
    play,
    playLine,
    party: playerKey,
    strategyTarget,
    config: { politicalConfig, electionConfig } as Pick<
      CampaignConfig,
      "politicalConfig" | "electionConfig"
    >,
    electionConfig: electionConfig as ElectionConfig,
  };
}

const govKey = (g: Government) => `${g.outcome}:${g.partners.join("+")}`;

export type LineGoal = Pick<
  WinningLine,
  "event" | "noGovernment" | "unfinished" | "actions"
>;

export const expectedFocusStatus = (id: string, goal: LineGoal = {}) =>
  goal.unfinished?.includes(id) ? "selected" : "completed";

export function isWinning(
  result: LineResult,
  focuses: string[],
  strategy?: { id: string; target: number },
  goal: LineGoal = {},
): boolean {
  return (
    result.missingAnswers.length === 0 &&
    (!strategy ||
      (result.strategyMatches[strategy.id] ?? 0) >= strategy.target) &&
    result.focuses.map((f) => f.id).join("/") === focuses.join("/") &&
    result.focuses.every((f) => f.status === expectedFocusStatus(f.id, goal)) &&
    (!goal.event || result.events.includes(goal.event)) &&
    (goal.noGovernment ? true : result.governments.length > 0)
  );
}

export function describeGovernments(governments: Government[]): string[] {
  return governments.map(govKey).sort();
}

export function improveLine(
  side: ReturnType<typeof loadSide>,
  focuses: string[],
  start: Record<string, string>,
  rounds = 6,
  strategyId?: string,
  goal: LineGoal = {},
): LineResult {
  const strategy = strategyId
    ? { id: strategyId, target: side.strategyTarget(strategyId) }
    : undefined;
  const score = (r: LineResult) => {
    const matches = strategy
      ? Math.min(r.strategyMatches[strategy.id] ?? 0, strategy.target)
      : 0;
    const completed = r.focuses.filter(
      (f) => f.status === expectedFocusStatus(f.id, goal),
    ).length;
    const onPath = r.focuses.map((f) => f.id).join("/") === focuses.join("/");
    const best = r.governments.some((g) => g.outcome === "single-majority")
      ? 3
      : r.governments.length > 0
        ? 2
        : 0;
    const onBranch = !goal.event || r.events.includes(goal.event);
    return (
      (onBranch ? 1e7 : 0) +
      (onPath ? 1 : 0) * 1e6 +
      (isWinning(r, focuses, strategy, goal) ? 1e5 : 0) +
      matches * 5000 +
      completed * 2000 +
      best * 1000 +
      (r.seats[side.party] ?? 0)
    );
  };
  let best = side.play(
    focuses,
    (q, options) => start[q] ?? options[0],
    goal.actions,
  );
  let bestScore = score(best);
  for (let round = 0; round < rounds; round++) {
    const base = best;
    for (const questionId of Object.keys(base.answers)) {
      for (const answerId of ["A", "B", "C", "D"]) {
        if (answerId === base.answers[questionId]) continue;
        const answers = { ...base.answers, [questionId]: answerId };
        const candidate = side.play(
          focuses,
          (q, options) => answers[q] ?? options[0],
          goal.actions,
        );
        const candidateScore = score(candidate);
        if (candidateScore > bestScore) {
          best = candidate;
          bestScore = candidateScore;
        }
      }
    }
    if (best === base) break;
  }
  return best;
}

export function renderWinningPaths(fixture: WinningPathsFile): string {
  const out: string[] = [];
  const sides = [...new Set(fixture.lines.map((l) => l.side))];
  const first = campaignFiles(fixture.campaign, sides[0]);
  const electionConfig = first.read(first.files.electionConfig);
  const parties = new Map<
    string,
    { name: string; shortName?: string; leader?: string }
  >(electionConfig.parties.map((p: { id: string }) => [p.id, p]));
  const candidateLabel = (sideId: string) => {
    const [partyId, candidateId] = sideId.split("/");
    return (
      electionConfig.playableSides
        ?.find((s: { id: string }) => s.id === partyId)
        ?.mainCandidates?.find((c: { id: string }) => c.id === candidateId)
        ?.label ?? sideId
    );
  };
  const partyName = (id: string) =>
    parties.get(id)?.shortName ?? parties.get(id)?.name ?? id;

  const strategic = fixture.gameMode
    ? fixture.gameMode === "strategic"
    : sides.some(
        (side) =>
          campaignFiles(fixture.campaign, side).sideFiles.politicalConfig,
      );
  const mayoral = electionConfig.election?.type === "mayoral";
  out.push(
    `# ${electionConfig.title ?? fixture.campaign}${fixture.gameMode === "strategic" ? " (stratégiai)" : ""}: győztes utak`,
    "",
    (strategic
      ? `Minden fókuszúthoz egy válaszsor, amellyel mind a ${fixture.lines[0]?.focuses.length ?? 0} fókusz teljesül, és létrejön a kormány. `
      : mayoral
        ? "Minden kampánystratégiához egy válaszsor, amellyel a stratégia teljes jutalma teljesül, és a jelölt megnyeri a választást. "
        : fixture.lines.every((line) =>
              line.governments.some((g) => g.outcome === "single-majority"),
            )
          ? "Minden útvonalhoz egy válaszsor, amellyel a párt önálló többséget szerez. "
          : "Minden útvonalhoz egy válaszsor, amellyel a párt kormányt alakít. ") +
      "A `winningPaths.test.ts` ezeket játssza végig. Hangolás után: `UPDATE_WINNING_PATHS=1 yarn test winningPaths`.",
  );
  if (fixture.lines.some((l) => l.event)) {
    out.push(
      "",
      "Az út neve az ág, amelyre a játék a fordulóponton fut. A `*` jelű fókusz abban az ágban nem teljesülhet, a „nincs kormány” sor pedig egy nem nyerhető ág legjobb útja.",
    );
  }

  for (const sideId of sides) {
    const { read, sideFiles, party } = campaignFiles(fixture.campaign, sideId);
    const questions = new Map<string, string>(
      read(sideFiles.questions).map((q: { id: string; title: string }) => [
        q.id,
        q.title,
      ]),
    );
    const political = sideFiles.politicalConfig
      ? read(sideFiles.politicalConfig)
      : {};
    const focuses = new Map<string, string>(
      [
        ...(political.focuses ?? []),
        ...(political.actions ?? []).flatMap(
          (a: { options: unknown[] }) => a.options,
        ),
      ].map((f: { id: string; title: string }) => [f.id, f.title]),
    );
    const strategies = new Map<string, string>(
      (sideFiles.campaignStrategies
        ? read(sideFiles.campaignStrategies)
        : []
      ).map((s: { id: string; label: string }) => [s.id, s.label]),
    );
    const sideLabel = mayoral
      ? (electionConfig.playableSides?.find(
          (s: { id: string }) => s.id === party,
        )?.label ?? party)
      : partyName(party);
    out.push(
      "",
      `## ${sideLabel}: ${
        sides.filter((s) => s.startsWith(`${party}/`)).length > 1
          ? candidateLabel(sideId)
          : (parties.get(party)?.leader ?? candidateLabel(sideId))
      }`,
    );

    const groups = new Map<string, WinningLine[]>();
    for (const line of fixture.lines.filter((l) => l.side === sideId)) {
      const key = Object.keys(line.answers).join(",");
      groups.set(key, [...(groups.get(key) ?? []), line]);
    }
    for (const [key, lines] of groups) {
      const order = key.split(",");
      out.push(
        "",
        order.map((q, i) => `${i + 1}. ${questions.get(q) ?? q}`).join(" · "),
        "",
        "| Út | Partner | Válaszok |",
        "| --- | --- | --- |",
      );
      for (const line of lines) {
        const path = line.focuses.length
          ? [...line.focuses, ...(line.actions ?? [])]
              .map(
                (f) =>
                  `${focuses.get(f) ?? f}${line.unfinished?.includes(f) ? "*" : ""}`,
              )
              .join(" → ")
          : line.strategy
            ? (strategies.get(line.strategy) ?? line.name)
            : line.name;
        const government =
          line.governments
            .map((g) =>
              g.partners.length
                ? g.partners
                    .map((id) => parties.get(id)?.leader ?? partyName(id))
                    .join(" + ")
                : mayoral
                  ? "győzelem"
                  : "önálló többség",
            )
            .join(" vagy ") || "nincs kormány";
        const answers = order
          .map((q) => line.answers[q])
          .join("")
          .replace(/(.{5})(?=.)/g, "$1 ");
        const label = line.event ? `${line.name}: ${path}` : path;
        out.push(`| ${label} | ${government} | \`${answers}\` |`);
      }
    }
  }
  return `${out.join("\n")}\n`;
}
