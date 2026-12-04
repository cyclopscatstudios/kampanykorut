import { evaluateCondition } from "@shared/domain/conditions/ConditionEvaluator";
import { getQuestionCondition } from "@shared/domain/conditions/QuestionEligibility";
import { defaultGroups } from "@shared/domain/defaults/DefaultGroups";
import {
  filterByGameMode,
  getAvailableGameModes,
} from "@shared/domain/engine/GameMode";
import { DEFAULT_TWO_ROUND_RULES } from "@shared/domain/results/TwoRoundMixedCalculator";
import {
  ACTION_TONES,
  ActionTone,
  CandidateStatus,
  Condition,
  GAME_MODES,
  GameMode,
  GOVERNMENT_OUTCOMES,
  GovernmentOutcome,
  PoliticalConfig,
  RawQuestion,
  RELATION_TONES,
  RelationTone,
} from "@shared/types";
import { ConditionReferences, validateCondition } from "./conditionValidator";

export type Severity = "error" | "warning";

export interface Diagnostic {
  severity: Severity;
  code: string;
  file: string;
  path: string;
  message: string;
}

export interface CampaignHeaderInput {
  id: string;
  route: string;
  campaignBanner?: string;
  thinCampaignBanner?: string;
}

export type ReadResult =
  | { ok: true; data: unknown }
  | { ok: false; reason: "missing" | "invalid-json"; message?: string };

export interface CampaignSource {
  readCampaignFile(route: string, relativePath: string): ReadResult;
  publicFileExists(publicPath: string): boolean;
}

export const SUPPORTED_SCHEMA_VERSIONS = [1];

const EFFECT_TYPES = [
  "uniform-swing",
  "vote-allocation",
  "turnout-change",
  "district-vote-transfer",
  "issue-stance",
];

const DISTRICT_MAPS = [
  "2011",
  "2024",
  "budapest-districts",
  "1945",
  "1990",
  "1848",
];

const ELECTION_TYPES = [
  "parliamentary",
  "mayoral",
  "proportional",
  "two-round-mixed",
];

const RESULT_RULES = ["plurality"];

const WITHDRAW_REASONS = ["withdrawal", "disqualification", "other"];

type Json = Record<string, unknown>;

interface QuestionInfo {
  index: number;
  answers: Set<string>;
}

interface Context {
  diagnostics: Diagnostic[];
  source: CampaignSource;
  route: string;
  parties: Set<string>;
  groups: Set<string>;
  districts: Set<string>;
  electionType?: string;
  regionMegyekods?: Set<number>;
  regionIds?: Set<string>;
  expectedDistricts?: number;
  issueIds: Set<string>;
  playableCandidates: Set<string>;
  eventIds: Set<string>;
  focusIds: Set<string>;
  relationIds: Set<string>;
  meterIds: Set<string>;
  raceCandidates: Map<string, Set<string>>;
  actionOptions: Map<string, Set<string>>;
  dormantParties: Set<string>;
  earlyEndings: Set<string>;
  hasEndResults: boolean;
}

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const districtKey = (megyekod: unknown, oevk: unknown) => `${megyekod}-${oevk}`;

function report(
  ctx: Context,
  severity: Severity,
  code: string,
  file: string,
  path: string,
  message: string,
) {
  ctx.diagnostics.push({ severity, code, file, path, message });
}

function isInsideBundle(relativePath: string) {
  const segments = relativePath.split(/[\\/]/);
  return (
    !relativePath.startsWith("/") &&
    !/^[a-zA-Z]:/.test(relativePath) &&
    !segments.includes("..")
  );
}

function readFile(
  ctx: Context,
  relativePath: unknown,
  referencedFrom: string,
  path: string,
): unknown {
  if (typeof relativePath !== "string" || !relativePath) {
    report(
      ctx,
      "error",
      "manifest-path-invalid",
      referencedFrom,
      path,
      "file path must be a non-empty string",
    );
    return undefined;
  }
  if (!isInsideBundle(relativePath)) {
    report(
      ctx,
      "error",
      "manifest-path-outside-bundle",
      referencedFrom,
      path,
      `"${relativePath}" points outside the campaign folder`,
    );
    return undefined;
  }

  const result = ctx.source.readCampaignFile(ctx.route, relativePath);
  if (!result.ok) {
    report(
      ctx,
      "error",
      result.reason === "missing" ? "file-missing" : "file-invalid-json",
      relativePath,
      "",
      result.reason === "missing"
        ? `referenced from ${referencedFrom}${path} but does not exist`
        : `invalid JSON: ${result.message ?? ""}`,
    );
    return undefined;
  }
  return result.data;
}

function checkPublicAsset(
  ctx: Context,
  file: string,
  path: string,
  publicPath: unknown,
) {
  if (typeof publicPath !== "string" || !publicPath) {
    report(
      ctx,
      "error",
      "asset-path-invalid",
      file,
      path,
      "asset path must be a non-empty string",
    );
    return;
  }
  if (!ctx.source.publicFileExists(publicPath)) {
    report(
      ctx,
      "error",
      "asset-missing",
      file,
      path,
      `"${publicPath}" does not exist`,
    );
  }
}

function checkParty(ctx: Context, file: string, path: string, party: unknown) {
  if (typeof party !== "string" || !ctx.parties.has(party)) {
    report(
      ctx,
      "error",
      "unknown-party",
      file,
      path,
      `unknown party "${String(party)}"`,
    );
  }
}

function checkPartyNumberMap(
  ctx: Context,
  file: string,
  path: string,
  params: unknown,
) {
  if (!isObject(params) || Object.keys(params).length === 0) {
    report(
      ctx,
      "error",
      "effect-params-invalid",
      file,
      path,
      "params must be a non-empty object of party -> number",
    );
    return;
  }
  for (const [party, value] of Object.entries(params)) {
    checkParty(ctx, file, `${path}/${party}`, party);
    if (!isFiniteNumber(value)) {
      report(
        ctx,
        "error",
        "effect-value-invalid",
        file,
        `${path}/${party}`,
        "value must be a finite number",
      );
    }
  }
}

function checkVoteSource(
  ctx: Context,
  file: string,
  path: string,
  from: unknown,
) {
  if (from === undefined) {
    return;
  }
  if (!isObject(from)) {
    report(
      ctx,
      "error",
      "vote-source-invalid",
      file,
      path,
      "from must be an object",
    );
    return;
  }
  if (from.type === "bizonytalan") {
    return;
  }
  if (from.type === "party") {
    checkParty(ctx, file, `${path}/party`, from.party);
    return;
  }
  report(
    ctx,
    "error",
    "vote-source-invalid",
    file,
    `${path}/type`,
    `unknown vote source type "${String(from.type)}"`,
  );
}

function checkDistrictTransfer(
  ctx: Context,
  file: string,
  path: string,
  params: unknown,
) {
  if (!Array.isArray(params) || params.length === 0) {
    report(
      ctx,
      "error",
      "effect-params-invalid",
      file,
      path,
      "params must be a non-empty array",
    );
    return;
  }

  const isGroupForm = isObject(params[0]) && "groupId" in params[0];

  params.forEach((target, i) => {
    const targetPath = `${path}/${i}`;
    if (!isObject(target)) {
      report(
        ctx,
        "error",
        "effect-params-invalid",
        file,
        targetPath,
        "target must be an object",
      );
      return;
    }
    if ("type" in target) {
      report(
        ctx,
        "error",
        "effect-nested",
        file,
        targetPath,
        "an effect is nested inside params; move it to the effects array",
      );
      return;
    }
    if (isGroupForm !== "groupId" in target) {
      report(
        ctx,
        "error",
        "district-target-mixed",
        file,
        targetPath,
        "all targets of one effect must use the same form (groupId or megyekod/oevk)",
      );
      return;
    }
    if (isGroupForm) {
      if (
        typeof target.groupId !== "string" ||
        !ctx.groups.has(target.groupId)
      ) {
        report(
          ctx,
          "error",
          "unknown-group",
          file,
          `${targetPath}/groupId`,
          `unknown district group "${String(target.groupId)}"`,
        );
      }
    } else if (!ctx.districts.has(districtKey(target.megyekod, target.oevk))) {
      report(
        ctx,
        "error",
        "unknown-district",
        file,
        targetPath,
        `unknown district ${districtKey(target.megyekod, target.oevk)}`,
      );
    }
    checkParty(ctx, file, `${targetPath}/targetParty`, target.targetParty);
    if (!isFiniteNumber(target.amount)) {
      report(
        ctx,
        "error",
        "effect-value-invalid",
        file,
        `${targetPath}/amount`,
        "amount must be a finite number",
      );
    }
    checkVoteSource(ctx, file, `${targetPath}/from`, target.from);
  });
}

function checkGameModes(ctx: Context, file: string, path: string, item: Json) {
  const modes = item.gameModes;
  if (modes === undefined) {
    return;
  }
  if (
    !Array.isArray(modes) ||
    modes.length === 0 ||
    !modes.every((mode) => GAME_MODES.includes(mode as GameMode))
  ) {
    report(
      ctx,
      "error",
      "game-mode-invalid",
      file,
      `${path}/gameModes`,
      `gameModes must be a non-empty array of ${GAME_MODES.join(", ")}`,
    );
  }
}

function checkEffect(
  ctx: Context,
  file: string,
  path: string,
  effect: unknown,
) {
  if (!isObject(effect)) {
    report(
      ctx,
      "error",
      "effect-invalid",
      file,
      path,
      "effect must be an object",
    );
    return;
  }
  checkGameModes(ctx, file, path, effect);
  if (typeof effect.type !== "string" || !EFFECT_TYPES.includes(effect.type)) {
    report(
      ctx,
      "error",
      "effect-type-unknown",
      file,
      path,
      effect.type === undefined
        ? "effect has no type (is it a bare params object?)"
        : `unknown effect type "${String(effect.type)}"`,
    );
    return;
  }

  const paramsPath = `${path}/params`;
  switch (effect.type) {
    case "uniform-swing":
    case "turnout-change":
      checkPartyNumberMap(ctx, file, paramsPath, effect.params);
      break;
    case "vote-allocation": {
      const params = effect.params;
      if (!isObject(params) || !isFiniteNumber(params.newVotes)) {
        report(
          ctx,
          "error",
          "effect-params-invalid",
          file,
          paramsPath,
          "params must contain a finite newVotes and a share map",
        );
        return;
      }
      checkPartyNumberMap(ctx, file, `${paramsPath}/share`, params.share);
      break;
    }
    case "district-vote-transfer":
      checkDistrictTransfer(ctx, file, paramsPath, effect.params);
      break;
    case "issue-stance":
      checkIssueStance(ctx, file, paramsPath, effect.params);
      break;
  }
}

const isIssuePosition = (value: unknown) =>
  isFiniteNumber(value) && value >= -2 && value <= 2;

function checkIssueStance(
  ctx: Context,
  file: string,
  path: string,
  params: unknown,
) {
  const error = (at: string, message: string) =>
    report(ctx, "error", "effect-params-invalid", file, at, message);
  if (!isObject(params)) {
    error(path, "params must be an object");
    return;
  }
  if (typeof params.issueId !== "string" || !ctx.issueIds.has(params.issueId)) {
    report(
      ctx,
      "error",
      "unknown-issue",
      file,
      `${path}/issueId`,
      `unknown issue "${String(params.issueId)}" (is the issues file listed in the manifest?)`,
    );
  }
  if (params.party !== undefined) {
    checkParty(ctx, file, `${path}/party`, params.party);
  }
  const hasShift = params.shift !== undefined;
  const hasPosition = params.position !== undefined;
  if (hasShift === hasPosition) {
    error(path, "give exactly one of shift or position");
  } else if (hasShift && !isFiniteNumber(params.shift)) {
    error(`${path}/shift`, "shift must be a finite number");
  } else if (hasPosition && !isIssuePosition(params.position)) {
    error(`${path}/position`, "position must be a number from -2 to 2");
  }
}

function checkIssueArea(
  ctx: Context,
  file: string,
  path: string,
  area: unknown,
) {
  if (
    !isObject(area) ||
    !isFiniteNumber(area.strength) ||
    area.strength < 0 ||
    area.strength > 3 ||
    !isIssuePosition(area.opinion)
  ) {
    report(
      ctx,
      "error",
      "issues-invalid",
      file,
      path,
      "an area needs strength (0 to 3) and opinion (-2 to 2)",
    );
  }
}

function checkIssues(ctx: Context, file: string, data: unknown) {
  const error = (path: string, message: string) =>
    report(ctx, "error", "issues-invalid", file, path, message);
  if (!Array.isArray(data)) {
    error("", "issues must be an array");
    return;
  }
  data.forEach((issue, i) => {
    const path = `/${i}`;
    if (!isObject(issue)) {
      error(path, "issue must be an object");
      return;
    }
    if (typeof issue.id !== "string" || typeof issue.name !== "string") {
      error(path, "issue needs a string id and name");
    } else if (ctx.issueIds.has(issue.id)) {
      report(
        ctx,
        "error",
        "duplicate-id",
        file,
        `${path}/id`,
        `duplicate issue id "${issue.id}"`,
      );
    } else {
      ctx.issueIds.add(issue.id);
    }
    if (issue.default !== undefined) {
      checkIssueArea(ctx, file, `${path}/default`, issue.default);
    }
    if (issue.areas !== undefined && !isObject(issue.areas)) {
      error(`${path}/areas`, "areas must be an object");
    }
    Object.entries(isObject(issue.areas) ? issue.areas : {}).forEach(
      ([key, area]) => {
        const known =
          ctx.regionIds?.has(key) ||
          [...ctx.districts].some((d) => d.startsWith(`${key}-`));
        if (!known) {
          error(
            `${path}/areas/${key}`,
            `"${key}" is neither a region id nor a megyekod`,
          );
        }
        checkIssueArea(ctx, file, `${path}/areas/${key}`, area);
      },
    );
    if (!isObject(issue.positions)) {
      error(`${path}/positions`, "positions must map parties to -2..2");
      return;
    }
    Object.entries(issue.positions).forEach(([party, position]) => {
      checkParty(ctx, file, `${path}/positions/${party}`, party);
      if (!isIssuePosition(position)) {
        error(
          `${path}/positions/${party}`,
          "position must be a number from -2 to 2",
        );
      }
    });
  });
}

function checkEffects(
  ctx: Context,
  file: string,
  path: string,
  effects: unknown,
) {
  if (!Array.isArray(effects)) {
    report(
      ctx,
      "error",
      "effects-invalid",
      file,
      path,
      "effects must be an array",
    );
    return;
  }
  effects.forEach((effect, i) =>
    checkEffect(ctx, file, `${path}/${i}`, effect),
  );
}

function checkAnswerConditions(
  ctx: Context,
  questions: Map<string, QuestionInfo>,
  file: string,
  path: string,
  conditions: unknown,
  beforeQuestionIndex?: number,
) {
  if (!Array.isArray(conditions)) {
    report(
      ctx,
      "error",
      "conditions-invalid",
      file,
      path,
      "conditions must be an array",
    );
    return;
  }
  conditions.forEach((condition, i) => {
    const conditionPath = `${path}/${i}`;
    if (!isObject(condition)) {
      report(
        ctx,
        "error",
        "conditions-invalid",
        file,
        conditionPath,
        "condition must be an object",
      );
      return;
    }
    const question = questions.get(String(condition.questionId));
    if (!question) {
      report(
        ctx,
        "error",
        "unknown-question",
        file,
        `${conditionPath}/questionId`,
        `unknown question "${String(condition.questionId)}"`,
      );
      return;
    }
    if (!question.answers.has(String(condition.answerId))) {
      report(
        ctx,
        "error",
        "unknown-answer",
        file,
        `${conditionPath}/answerId`,
        `question "${String(condition.questionId)}" has no answer "${String(condition.answerId)}"`,
      );
    }
    if (
      beforeQuestionIndex !== undefined &&
      question.index >= beforeQuestionIndex
    ) {
      report(
        ctx,
        "warning",
        "condition-not-yet-answered",
        file,
        conditionPath,
        `"${String(condition.questionId)}" is not answered before this point, so the condition can never match`,
      );
    }
  });
}

function checkQuestions(
  ctx: Context,
  file: string,
  data: unknown,
  eventIds: Set<string> = ctx.eventIds,
) {
  const questions = new Map<string, QuestionInfo>();
  if (!Array.isArray(data) || data.length === 0) {
    report(
      ctx,
      "error",
      "questions-invalid",
      file,
      "",
      "questions must be a non-empty array",
    );
    return questions;
  }
  data.forEach((question, index) => {
    const path = `/${index}`;
    if (!isObject(question) || typeof question.id !== "string") {
      report(
        ctx,
        "error",
        "question-invalid",
        file,
        path,
        "question must be an object with a string id",
      );
      return;
    }
    if (questions.has(question.id)) {
      report(
        ctx,
        "error",
        "duplicate-id",
        file,
        `${path}/id`,
        `duplicate question id "${question.id}"`,
      );
    }
    const answers = new Set<string>();
    if (
      !Array.isArray(question.possibleAnswers) ||
      question.possibleAnswers.length === 0
    ) {
      report(
        ctx,
        "error",
        "question-invalid",
        file,
        `${path}/possibleAnswers`,
        "possibleAnswers must be a non-empty array",
      );
    } else {
      question.possibleAnswers.forEach((answer, i) => {
        if (
          !isObject(answer) ||
          typeof answer.id !== "string" ||
          typeof answer.label !== "string"
        ) {
          report(
            ctx,
            "error",
            "question-invalid",
            file,
            `${path}/possibleAnswers/${i}`,
            "answer must have a string id and label",
          );
          return;
        }
        if (answers.has(answer.id)) {
          report(
            ctx,
            "error",
            "duplicate-id",
            file,
            `${path}/possibleAnswers/${i}/id`,
            `duplicate answer id "${answer.id}"`,
          );
        }
        answers.add(answer.id);
      });
    }
    checkGameModes(ctx, file, path, question);
    questions.set(question.id, { index, answers });
  });
  checkQuestionAlternatives(ctx, file, data);
  checkQuestionRounds(ctx, file, data);
  checkQuestionConditions(ctx, file, data, questions, eventIds);
  return questions;
}

function checkQuestionRounds(ctx: Context, file: string, data: unknown[]) {
  let secondRoundSeen = false;
  data.forEach((question, index) => {
    if (!isObject(question)) return;
    const path = `/${index}/round`;
    const error = (message: string) =>
      report(ctx, "error", "question-invalid", file, path, message);
    if (question.round === undefined || question.round === 1) {
      if (secondRoundSeen) {
        error("first-round questions must come before the second-round ones");
      }
      return;
    }
    if (question.round !== 2) {
      error("round must be 1 or 2");
    } else if (ctx.electionType !== "two-round-mixed") {
      error("second-round questions need a two-round-mixed election");
    }
    secondRoundSeen = true;
  });
}

function checkQuestionAlternatives(
  ctx: Context,
  file: string,
  data: unknown[],
) {
  const byId = new Map(
    data.flatMap((question) =>
      isObject(question) && typeof question.id === "string"
        ? [[question.id, question] as const]
        : [],
    ),
  );
  data.forEach((question, index) => {
    if (!isObject(question) || question.alternativeTo === undefined) {
      return;
    }
    const path = `/${index}/alternativeTo`;
    const main = byId.get(question.alternativeTo as string);
    if (!main || main === question) {
      report(
        ctx,
        "error",
        "unknown-question",
        file,
        path,
        `alternativeTo must name another question, got "${String(question.alternativeTo)}"`,
      );
    } else if (main.alternativeTo !== undefined) {
      report(
        ctx,
        "error",
        "question-invalid",
        file,
        path,
        `"${String(question.alternativeTo)}" is itself an alternative`,
      );
    }
  });
}

function buildConditionRefs(
  ctx: Context,
  questions: Map<string, Set<string>>,
  eventIds: Set<string> = ctx.eventIds,
): ConditionReferences {
  return {
    questions,
    candidateIds: ctx.parties,
    playerCandidateIds: ctx.playableCandidates,
    eventIds,
    focusIds: ctx.focusIds,
    relationIds: ctx.relationIds,
    meterIds: ctx.meterIds,
    raceIds: new Set(ctx.raceCandidates.keys()),
    actionOptions: ctx.actionOptions,
    issueIds: ctx.issueIds,
  };
}

function checkQuestionConditions(
  ctx: Context,
  file: string,
  data: unknown[],
  questions: Map<string, QuestionInfo>,
  eventIds: Set<string>,
) {
  const refs = buildConditionRefs(
    ctx,
    new Map([...questions].map(([id, info]) => [id, info.answers] as const)),
    eventIds,
  );
  let valid = true;
  data.forEach((question, index) => {
    if (!isObject(question)) {
      return;
    }
    if (question.visibleIf !== undefined) {
      const issues = validateCondition(
        question.visibleIf,
        refs,
        `/${index}/visibleIf`,
      );
      issues.forEach((issue) =>
        report(ctx, "error", issue.code, file, issue.path, issue.message),
      );
      valid &&= issues.length === 0;
    }
    for (const key of ["requires", "blocks"] as const) {
      if (question[key] !== undefined) {
        const before = ctx.diagnostics.length;
        checkAnswerConditions(
          ctx,
          questions,
          file,
          `/${index}/${key}`,
          question[key],
          index,
        );
        valid &&= ctx.diagnostics.length === before;
      }
    }
  });
  if (valid) {
    checkQuestionCountBalance(ctx, file, data as RawQuestion[]);
  }
}

function collectStatusCandidates(
  condition: Condition,
  candidates: Set<string>,
): boolean {
  if ("and" in condition || "or" in condition) {
    const children = "and" in condition ? condition.and : condition.or;
    return children.every((child) =>
      collectStatusCandidates(child, candidates),
    );
  }
  if ("not" in condition) {
    return collectStatusCandidates(condition.not, candidates);
  }
  if (condition.type === "candidate-status") {
    candidates.add(condition.candidateId);
    return true;
  }
  return false;
}

const MAX_BALANCE_CANDIDATES = 8;

function checkQuestionCountBalance(
  ctx: Context,
  file: string,
  questions: RawQuestion[],
) {
  if (questions.some((q) => q.gameModes !== undefined)) {
    for (const mode of GAME_MODES) {
      checkModeQuestionCountBalance(
        ctx,
        file,
        filterByGameMode(questions, mode),
        mode,
      );
    }
    return;
  }
  checkModeQuestionCountBalance(ctx, file, questions);
}

function checkModeQuestionCountBalance(
  ctx: Context,
  file: string,
  questions: RawQuestion[],
  mode?: GameMode,
) {
  const conditions = questions.map(getQuestionCondition);
  const candidates = new Set<string>();
  const verifiable = conditions.every(
    (condition) => !condition || collectStatusCandidates(condition, candidates),
  );
  if (
    !verifiable ||
    candidates.size === 0 ||
    candidates.size > MAX_BALANCE_CANDIDATES
  ) {
    return;
  }

  const ids = [...candidates].sort();
  const counts = new Map<number, string>();
  for (let mask = 0; mask < 1 << ids.length; mask++) {
    const inactive = ids.filter((_, i) => mask & (1 << i));
    const status = (id: string): CandidateStatus =>
      inactive.includes(id) ? "inactive" : "active";
    const context = {
      turn: 0,
      answers: [],
      getSupport: () => undefined,
      getStandings: () => undefined,
      getCandidateStatus: status,
      triggeredEventIds: [],
      gameMode: mode,
    };
    const visible = conditions.filter(
      (condition) => !condition || evaluateCondition(condition, context),
    ).length;
    if (!counts.has(visible)) {
      counts.set(
        visible,
        inactive.length ? `${inactive.join(", ")} inactive` : "all active",
      );
    }
  }

  if (counts.size > 1) {
    const summary = [...counts]
      .sort(([a], [b]) => b - a)
      .map(([count, label]) => `${count} (${label})`)
      .join(", ");
    const scope = mode ? ` in ${mode} mode` : "";
    report(
      ctx,
      "warning",
      "question-count-differs",
      file,
      "",
      `the number of shown questions${scope} depends on candidate status: ${summary}; every branch must replace exactly the questions it skips`,
    );
  }
}

function checkAnswerEffects(
  ctx: Context,
  questions: Map<string, QuestionInfo>,
  file: string,
  data: unknown,
) {
  if (!Array.isArray(data)) {
    report(
      ctx,
      "error",
      "answer-effects-invalid",
      file,
      "",
      "answer effects must be an array",
    );
    return;
  }
  const covered = new Map<string, Set<string>>();
  data.forEach((entry, index) => {
    const path = `/${index}`;
    if (!isObject(entry) || typeof entry.id !== "string") {
      report(
        ctx,
        "error",
        "answer-effects-invalid",
        file,
        path,
        "entry must be an object with a string id",
      );
      return;
    }
    if (covered.has(entry.id)) {
      report(
        ctx,
        "error",
        "duplicate-id",
        file,
        `${path}/id`,
        `duplicate answer effects for question "${entry.id}"`,
      );
    }
    const question = questions.get(entry.id);
    if (!question) {
      report(
        ctx,
        "error",
        "unknown-question",
        file,
        `${path}/id`,
        `unknown question "${entry.id}"`,
      );
    }
    if (!Array.isArray(entry.answers)) {
      report(
        ctx,
        "error",
        "answer-effects-invalid",
        file,
        `${path}/answers`,
        "answers must be an array",
      );
      return;
    }
    const answerIds = new Set<string>();
    entry.answers.forEach((answer, i) => {
      const answerPath = `${path}/answers/${i}`;
      if (!isObject(answer) || typeof answer.id !== "string") {
        report(
          ctx,
          "error",
          "answer-effects-invalid",
          file,
          answerPath,
          "answer must have a string id",
        );
        return;
      }
      if (question && !question.answers.has(answer.id)) {
        report(
          ctx,
          "error",
          "unknown-answer",
          file,
          `${answerPath}/id`,
          `question "${entry.id}" has no answer "${answer.id}"`,
        );
      }
      answerIds.add(answer.id);
      checkEffects(ctx, file, `${answerPath}/effects`, answer.effects);
      if (answer.conditionalEffects !== undefined) {
        if (!Array.isArray(answer.conditionalEffects)) {
          report(
            ctx,
            "error",
            "conditional-effects-invalid",
            file,
            `${answerPath}/conditionalEffects`,
            "conditionalEffects must be an array",
          );
          return;
        }
        answer.conditionalEffects.forEach((cond, c) => {
          const condPath = `${answerPath}/conditionalEffects/${c}`;
          if (!isObject(cond)) {
            report(
              ctx,
              "error",
              "conditional-effects-invalid",
              file,
              condPath,
              "conditional effect must be an object",
            );
            return;
          }
          checkGameModes(ctx, file, condPath, cond);
          if (cond.mode !== "merge" && cond.mode !== "replace") {
            report(
              ctx,
              "error",
              "conditional-effects-invalid",
              file,
              `${condPath}/mode`,
              'mode must be "merge" or "replace"',
            );
          }
          checkAnswerConditions(
            ctx,
            questions,
            file,
            `${condPath}/if`,
            cond.if,
            question?.index,
          );
          checkEffects(ctx, file, `${condPath}/effects`, cond.effects);
        });
      }
    });
    covered.set(entry.id, answerIds);
  });

  for (const [questionId, question] of questions) {
    const answerIds = covered.get(questionId);
    if (!answerIds) {
      report(
        ctx,
        "error",
        "missing-answer-effects",
        file,
        "",
        `question "${questionId}" has no answer effects`,
      );
      continue;
    }
    for (const answerId of question.answers) {
      if (!answerIds.has(answerId)) {
        report(
          ctx,
          "error",
          "missing-answer-effects",
          file,
          "",
          `answer "${answerId}" of question "${questionId}" has no effects entry`,
        );
      }
    }
  }
}

function checkStrategies(
  ctx: Context,
  questions: Map<string, QuestionInfo>,
  file: string,
  data: unknown,
) {
  if (!Array.isArray(data)) {
    report(
      ctx,
      "error",
      "strategies-invalid",
      file,
      "",
      "strategies must be an array",
    );
    return;
  }
  const ids = new Set<string>();
  data.forEach((strategy, index) => {
    const path = `/${index}`;
    if (!isObject(strategy) || typeof strategy.id !== "string") {
      report(
        ctx,
        "error",
        "strategies-invalid",
        file,
        path,
        "strategy must have a string id",
      );
      return;
    }
    if (ids.has(strategy.id)) {
      report(
        ctx,
        "error",
        "duplicate-id",
        file,
        `${path}/id`,
        `duplicate strategy id "${strategy.id}"`,
      );
    }
    ids.add(strategy.id);
    checkAnswerConditions(
      ctx,
      questions,
      file,
      `${path}/conditions`,
      strategy.conditions,
    );
    const conditionCount = Array.isArray(strategy.conditions)
      ? strategy.conditions.length
      : 0;
    if (!Array.isArray(strategy.rewards) || strategy.rewards.length === 0) {
      report(
        ctx,
        "error",
        "strategies-invalid",
        file,
        `${path}/rewards`,
        "rewards must be a non-empty array",
      );
      return;
    }
    strategy.rewards.forEach((reward, r) => {
      const rewardPath = `${path}/rewards/${r}`;
      if (
        !isObject(reward) ||
        !Number.isInteger(reward.minMatches) ||
        (reward.minMatches as number) < 1
      ) {
        report(
          ctx,
          "error",
          "strategies-invalid",
          file,
          `${rewardPath}/minMatches`,
          "minMatches must be a positive integer",
        );
        return;
      }
      if ((reward.minMatches as number) > conditionCount) {
        report(
          ctx,
          "warning",
          "strategy-unreachable",
          file,
          `${rewardPath}/minMatches`,
          `needs ${reward.minMatches} matches but the strategy has only ${conditionCount} conditions`,
        );
      }
      checkEffects(ctx, file, `${rewardPath}/effects`, reward.effects);
    });
    if (isObject(strategy.asset) && strategy.asset.badge !== undefined) {
      checkPublicAsset(ctx, file, `${path}/asset/badge`, strategy.asset.badge);
    }
  });
}

function checkAdvisorFeedback(
  ctx: Context,
  questions: Map<string, QuestionInfo>,
  file: string,
  data: unknown,
) {
  if (!Array.isArray(data)) {
    report(
      ctx,
      "error",
      "advisor-feedback-invalid",
      file,
      "",
      "advisor feedback must be an array",
    );
    return;
  }
  data.forEach((entry, index) => {
    const path = `/${index}`;
    if (!isObject(entry)) {
      report(
        ctx,
        "error",
        "advisor-feedback-invalid",
        file,
        path,
        "entry must be an object",
      );
      return;
    }
    const question = questions.get(String(entry.questionId));
    if (!question) {
      report(
        ctx,
        "error",
        "unknown-question",
        file,
        `${path}/questionId`,
        `unknown question "${String(entry.questionId)}"`,
      );
      return;
    }
    const checkAnswerId = (answerId: unknown, answerPath: string) => {
      if (!question.answers.has(String(answerId))) {
        report(
          ctx,
          "error",
          "unknown-answer",
          file,
          answerPath,
          `question "${String(entry.questionId)}" has no answer "${String(answerId)}"`,
        );
      }
    };
    if (Array.isArray(entry.answers)) {
      entry.answers.forEach((answer, i) =>
        checkAnswerId(
          isObject(answer) ? answer.answerId : undefined,
          `${path}/answers/${i}/answerId`,
        ),
      );
    }
    if (Array.isArray(entry.conditionalAnswers)) {
      entry.conditionalAnswers.forEach((cond, c) => {
        const condPath = `${path}/conditionalAnswers/${c}`;
        if (!isObject(cond) || !isObject(cond.answer)) {
          report(
            ctx,
            "error",
            "advisor-feedback-invalid",
            file,
            condPath,
            "conditional answer must have an answer object",
          );
          return;
        }
        checkAnswerId(cond.answer.answerId, `${condPath}/answer/answerId`);
        checkAnswerConditions(
          ctx,
          questions,
          file,
          `${condPath}/if`,
          cond.if,
          question.index,
        );
      });
    }
  });
}

function checkImageFields(
  ctx: Context,
  file: string,
  data: unknown,
  path = "",
) {
  if (Array.isArray(data)) {
    data.forEach((item, i) =>
      checkImageFields(ctx, file, item, `${path}/${i}`),
    );
    return;
  }
  if (!isObject(data)) {
    return;
  }
  for (const [key, value] of Object.entries(data)) {
    if (
      /(imageuri|image|portrait|slogan|logo|badge)$/i.test(key) &&
      typeof value === "string"
    ) {
      checkPublicAsset(ctx, file, `${path}/${key}`, value);
    } else {
      checkImageFields(ctx, file, value, `${path}/${key}`);
    }
  }
}

function checkElectionDefinition(
  ctx: Context,
  file: string,
  election: unknown,
): string | undefined {
  if (election === undefined) {
    return "parliamentary";
  }
  if (!isObject(election)) {
    report(
      ctx,
      "error",
      "election-config-invalid",
      file,
      "/election",
      "election must be an object",
    );
    return undefined;
  }
  if (!ELECTION_TYPES.includes(String(election.type))) {
    report(
      ctx,
      "error",
      "election-config-invalid",
      file,
      "/election/type",
      `election type must be one of ${ELECTION_TYPES.join(", ")}`,
    );
    return undefined;
  }
  if (
    election.resultRule !== undefined &&
    !RESULT_RULES.includes(String(election.resultRule))
  ) {
    report(
      ctx,
      "error",
      "election-config-invalid",
      file,
      "/election/resultRule",
      `resultRule must be one of ${RESULT_RULES.join(", ")}`,
    );
  }
  if (election.type !== "mayoral" && election.resultRule !== undefined) {
    report(
      ctx,
      "warning",
      "result-rule-ignored",
      file,
      "/election/resultRule",
      "resultRule only applies to mayoral elections",
    );
  }
  return String(election.type);
}

interface RegionsFile {
  file: string;
  data: unknown;
}

function checkProportionalRegions(
  ctx: Context,
  file: string,
  data: Json,
  regionsFile: RegionsFile | undefined,
) {
  const election = data.election as Json;
  if (election.regions !== undefined) {
    report(
      ctx,
      "error",
      "election-config-invalid",
      file,
      "/election/regions",
      "regions belong in their own file (manifest files.regions)",
    );
  }
  if (!regionsFile) {
    report(
      ctx,
      "error",
      "election-config-invalid",
      "manifest.json",
      "/files/regions",
      `a ${String(election.type)} election needs a regions file`,
    );
    return;
  }
  const regions = regionsFile.data;
  const error = (path: string, message: string) =>
    report(
      ctx,
      "error",
      "election-config-invalid",
      regionsFile.file,
      path,
      message,
    );
  if (!Array.isArray(regions) || regions.length === 0) {
    error("", "regions must be a non-empty array");
    return;
  }
  const ids = new Set<string>();
  const counties = new Set<number>();
  let regionSeats = 0;
  regions.forEach((region, i) => {
    const path = `/${i}`;
    if (!isObject(region)) {
      error(path, "region must be an object");
      return;
    }
    if (typeof region.id !== "string" || typeof region.name !== "string") {
      error(path, "region needs a string id and name");
    } else if (ids.has(region.id)) {
      report(
        ctx,
        "error",
        "duplicate-id",
        regionsFile.file,
        `${path}/id`,
        `duplicate region id "${region.id}"`,
      );
    } else {
      ids.add(region.id);
    }
    if (!Number.isInteger(region.seats) || (region.seats as number) <= 0) {
      error(`${path}/seats`, "seats must be a positive integer");
    } else {
      regionSeats += region.seats as number;
    }
    if (!Array.isArray(region.megyekods) || region.megyekods.length === 0) {
      error(`${path}/megyekods`, "megyekods must be a non-empty array");
      return;
    }
    region.megyekods.forEach((code, j) => {
      if (!Number.isInteger(code)) {
        error(`${path}/megyekods/${j}`, "megyekod must be an integer");
      } else if (counties.has(code as number)) {
        error(
          `${path}/megyekods/${j}`,
          `megyekod ${String(code)} belongs to more than one region`,
        );
      } else {
        counties.add(code as number);
      }
    });
  });
  ctx.regionMegyekods = counties;
  ctx.regionIds = ids;
  if (election.type === "two-round-mixed") {
    if (isFiniteNumber(data.listSeats) && isFiniteNumber(data.allSeats)) {
      ctx.expectedDistricts = data.allSeats - regionSeats - data.listSeats;
    }
    return;
  }
  if (
    isFiniteNumber(data.listSeats) &&
    isFiniteNumber(data.allSeats) &&
    regionSeats + data.listSeats !== data.allSeats
  ) {
    report(
      ctx,
      "error",
      "election-config-invalid",
      file,
      "/allSeats",
      `allSeats (${data.allSeats}) must equal the region seats (${regionSeats}) plus listSeats (${data.listSeats})`,
    );
  }
}

function checkRegionCoverage(ctx: Context, file: string, data: unknown) {
  if (!ctx.regionMegyekods || !Array.isArray(data)) {
    return;
  }
  const missing = new Set<number>();
  data.filter(isObject).forEach((row) => {
    if (
      Number.isInteger(row.megyekod) &&
      !ctx.regionMegyekods?.has(row.megyekod as number)
    ) {
      missing.add(row.megyekod as number);
    }
  });
  if (missing.size > 0) {
    report(
      ctx,
      "error",
      "region-missing",
      file,
      "",
      `megyekod ${[...missing].sort((a, b) => a - b).join(", ")} is not in any region, so its votes would be lost`,
    );
  }
  if (
    ctx.expectedDistricts !== undefined &&
    data.length !== ctx.expectedDistricts
  ) {
    report(
      ctx,
      "error",
      "election-config-invalid",
      file,
      "",
      `${data.length} districts, but allSeats minus the region seats and listSeats leaves ${ctx.expectedDistricts}`,
    );
  }
}

const TWO_ROUND_PERCENT_RULES = new Set([
  "firstRoundTurnoutPercent",
  "majorityPercent",
  "qualifyPercent",
  "secondRoundTurnoutPercent",
]);

function checkTwoRoundRule(key: string, value: unknown): string | undefined {
  if (!(key in DEFAULT_TWO_ROUND_RULES)) return `unknown rule "${key}"`;
  if (!isFiniteNumber(value)) return `${key} must be a number`;
  if (TWO_ROUND_PERCENT_RULES.has(key) && (value < 0 || value > 100)) {
    return `${key} must be a percent between 0 and 100`;
  }
  if (key === "secondRoundTurnoutFactor" && (value < 0 || value > 1)) {
    return `${key} must be between 0 and 1`;
  }
  if (key === "minFinalists" && (!Number.isInteger(value) || value < 1)) {
    return `${key} must be a positive whole number`;
  }
  return undefined;
}

function checkTwoRoundRules(ctx: Context, file: string, data: Json) {
  const election = data.election as Json;
  const error = (path: string, message: string) =>
    report(ctx, "error", "election-config-invalid", file, path, message);
  if (election.rules !== undefined) {
    if (!isObject(election.rules)) {
      error("/election/rules", "rules must be an object");
    } else {
      for (const [key, value] of Object.entries(election.rules)) {
        const message = checkTwoRoundRule(key, value);
        if (message) error(`/election/rules/${key}`, message);
      }
    }
  }
  if (Array.isArray(data.parties)) {
    data.parties.forEach((party, i) => {
      if (!isObject(party) || party.jointOf === undefined) return;
      const path = `/parties/${i}/jointOf`;
      if (!isObject(party.jointOf)) {
        error(path, "jointOf must be an object of party -> percent");
        return;
      }
      let total = 0;
      for (const [member, pct] of Object.entries(party.jointOf)) {
        checkParty(ctx, file, `${path}/${member}`, member);
        if (!isFiniteNumber(pct) || pct < 0) {
          error(`${path}/${member}`, "a share must be a non-negative percent");
        } else {
          total += pct;
        }
      }
      if (total > 100) {
        error(path, `shares add up to ${total}%, more than 100%`);
      }
    });
  }
  if (election.transfers === undefined) {
    return;
  }
  if (!isObject(election.transfers)) {
    error("/election/transfers", "transfers must be an object");
    return;
  }
  for (const [party, row] of Object.entries(election.transfers)) {
    const path = `/election/transfers/${party}`;
    if (!party.startsWith("_")) checkParty(ctx, file, path, party);
    if (!isObject(row)) {
      error(path, "a transfer row must be an object of percents");
      continue;
    }
    let total = 0;
    for (const [target, pct] of Object.entries(row)) {
      if (target !== "_abstain")
        checkParty(ctx, file, `${path}/${target}`, target);
      if (!isFiniteNumber(pct) || pct < 0) {
        error(`${path}/${target}`, "a transfer must be a non-negative percent");
      } else if (target !== "_abstain") {
        total += pct;
      }
    }
    if (total > 100) {
      error(path, `transfers add up to ${total}%, more than 100%`);
    }
  }
}

function checkElectionConfig(
  ctx: Context,
  file: string,
  data: unknown,
  regionsFile?: RegionsFile,
) {
  if (!isObject(data)) {
    report(
      ctx,
      "error",
      "election-config-invalid",
      file,
      "",
      "election config must be an object",
    );
    return undefined;
  }
  const electionType = checkElectionDefinition(ctx, file, data.election);
  ctx.electionType = electionType;
  const seatKeys =
    electionType === "parliamentary" ||
    electionType === "proportional" ||
    electionType === "two-round-mixed"
      ? ["listSeats", "allSeats", "thresholdPercent"]
      : [];
  for (const key of seatKeys) {
    const zeroAllowed =
      key === "thresholdPercent" && electionType === "proportional";
    const value = data[key];
    if (!isFiniteNumber(value) || value < 0 || (value === 0 && !zeroAllowed)) {
      report(
        ctx,
        "error",
        "election-config-invalid",
        file,
        `/${key}`,
        zeroAllowed
          ? `${key} must be zero or a positive number`
          : `${key} must be a positive number`,
      );
    }
  }
  if (electionType === "proportional" || electionType === "two-round-mixed") {
    checkProportionalRegions(ctx, file, data, regionsFile);
  }
  if (!DISTRICT_MAPS.includes(String(data.districtMap))) {
    report(
      ctx,
      "error",
      "election-config-invalid",
      file,
      "/districtMap",
      `districtMap must be one of ${DISTRICT_MAPS.join(", ")}`,
    );
  }
  if (!Array.isArray(data.parties) || data.parties.length === 0) {
    report(
      ctx,
      "error",
      "election-config-invalid",
      file,
      "/parties",
      "parties must be a non-empty array",
    );
  } else {
    data.parties.forEach((party, i) => {
      if (!isObject(party) || typeof party.id !== "string") {
        report(
          ctx,
          "error",
          "election-config-invalid",
          file,
          `/parties/${i}`,
          "party must have a string id",
        );
        return;
      }
      if (ctx.parties.has(party.id)) {
        report(
          ctx,
          "error",
          "duplicate-id",
          file,
          `/parties/${i}/id`,
          `duplicate party id "${party.id}"`,
        );
      }
      ctx.parties.add(party.id);
      if (party.dormant !== undefined && typeof party.dormant !== "boolean") {
        report(
          ctx,
          "error",
          "election-config-invalid",
          file,
          `/parties/${i}/dormant`,
          "dormant must be a boolean",
        );
      } else if (party.dormant) {
        ctx.dormantParties.add(party.id);
      }
      if (party.leader !== undefined && typeof party.leader !== "string") {
        report(
          ctx,
          "error",
          "election-config-invalid",
          file,
          `/parties/${i}/leader`,
          "leader must be a string",
        );
      }
    });
  }
  if (electionType === "two-round-mixed") {
    checkTwoRoundRules(ctx, file, data);
  }
  if (isObject(data.partyListVotes)) {
    for (const [party, votes] of Object.entries(data.partyListVotes)) {
      if (!party.startsWith("_")) {
        checkParty(ctx, file, `/partyListVotes/${party}`, party);
      }
      if (!isFiniteNumber(votes) || votes < 0) {
        report(
          ctx,
          "error",
          "election-config-invalid",
          file,
          `/partyListVotes/${party}`,
          "votes must be a non-negative number",
        );
      }
    }
  }
  const sides = new Map<
    string,
    { candidates: Set<string>; playable?: Set<string> }
  >();
  if (Array.isArray(data.playableSides)) {
    data.playableSides.forEach((side, i) => {
      if (!isObject(side) || typeof side.id !== "string") {
        report(
          ctx,
          "error",
          "election-config-invalid",
          file,
          `/playableSides/${i}`,
          "side must have a string id",
        );
        return;
      }
      if (electionType !== "mayoral") {
        checkParty(ctx, file, `/playableSides/${i}/id`, side.id);
      }
      const candidates = new Set(
        Array.isArray(side.mainCandidates)
          ? side.mainCandidates.filter(isObject).map((c) => String(c.id))
          : [],
      );
      if (electionType === "mayoral") {
        candidates.forEach((id) => {
          if (!ctx.parties.has(id)) {
            report(
              ctx,
              "error",
              "mayoral-candidate-not-on-ballot",
              file,
              `/playableSides/${i}/mainCandidates`,
              `mayoral candidate "${id}" must also be listed in parties`,
            );
          }
        });
      }
      const playable = Array.isArray(side.playableCandidates)
        ? new Set(side.playableCandidates.map(String))
        : undefined;
      playable?.forEach((id) => {
        if (!candidates.has(id)) {
          report(
            ctx,
            "error",
            "unknown-candidate",
            file,
            `/playableSides/${i}/playableCandidates`,
            `"${id}" is not a main candidate of "${side.id}"`,
          );
        }
      });
      sides.set(side.id, { candidates, playable });
      candidates.forEach((id) => ctx.playableCandidates.add(id));
    });
  }
  checkImageFields(ctx, file, data.electionAssets, "/electionAssets");
  checkBaseResults(ctx, file, data.baseResults, sides);
  checkIntro(ctx, file, data.intro);
  return sides;
}

function checkIntro(ctx: Context, file: string, intro: unknown) {
  if (intro === undefined) {
    return;
  }
  const valid =
    isObject(intro) &&
    typeof intro.text === "string" &&
    intro.text.trim() !== "" &&
    ["title", "subtitle"].every(
      (key) => intro[key] === undefined || typeof intro[key] === "string",
    );
  if (!valid) {
    report(
      ctx,
      "error",
      "election-config-invalid",
      file,
      "/intro",
      "intro needs a non-empty string text; title and subtitle must be strings",
    );
  }
}

// baseResults is keyed by the player's side, then by party; a flat party map
// is silently ignored by the engine, so it is rejected here.
function checkBaseResults(
  ctx: Context,
  file: string,
  baseResults: unknown,
  sides: Map<string, unknown>,
) {
  if (baseResults === undefined) {
    return;
  }
  if (!isObject(baseResults)) {
    report(
      ctx,
      "error",
      "base-results-invalid",
      file,
      "/baseResults",
      "baseResults must be an object of side -> party -> number",
    );
    return;
  }
  for (const [side, swings] of Object.entries(baseResults)) {
    const path = `/baseResults/${side}`;
    if (!sides.has(side)) {
      report(
        ctx,
        "error",
        "base-results-invalid",
        file,
        path,
        `"${side}" is not a playable side`,
      );
    }
    if (!isObject(swings)) {
      report(
        ctx,
        "error",
        "base-results-invalid",
        file,
        path,
        "must be an object of party -> number",
      );
      continue;
    }
    for (const [party, value] of Object.entries(swings)) {
      if (!party.startsWith("_")) {
        checkParty(ctx, file, `${path}/${party}`, party);
      }
      if (!isFiniteNumber(value)) {
        report(
          ctx,
          "error",
          "base-results-invalid",
          file,
          `${path}/${party}`,
          "value must be a finite number",
        );
      }
    }
  }
}

function checkCandidateListData(ctx: Context, file: string, data: unknown) {
  if (!Array.isArray(data) || data.length === 0) {
    report(
      ctx,
      "error",
      "list-data-invalid",
      file,
      "",
      "candidate list data must be a non-empty array",
    );
    return;
  }
  data.forEach((row, i) => {
    if (
      !isObject(row) ||
      !isFiniteNumber(row.megyekod) ||
      !isFiniteNumber(row.oevk)
    ) {
      report(
        ctx,
        "error",
        "list-data-invalid",
        file,
        `/${i}`,
        "row must have numeric megyekod and oevk",
      );
      return;
    }
    const key = districtKey(row.megyekod, row.oevk);
    if (ctx.districts.has(key)) {
      report(
        ctx,
        "error",
        "duplicate-id",
        file,
        `/${i}`,
        `duplicate district ${key}`,
      );
    }
    ctx.districts.add(key);
    if (isObject(row.partok)) {
      for (const [party, votes] of Object.entries(row.partok)) {
        if (votes !== null && (!isFiniteNumber(votes) || votes < 0)) {
          report(
            ctx,
            "error",
            "list-data-invalid",
            file,
            `/${i}/partok/${party}`,
            "votes must be a non-negative number",
          );
        }
      }
    }
  });
}

function checkCustomGroups(ctx: Context, file: string, data: unknown) {
  if (!Array.isArray(data)) {
    report(
      ctx,
      "error",
      "custom-groups-invalid",
      file,
      "",
      "custom groups must be an array",
    );
    return;
  }
  data.forEach((group, i) => {
    if (!isObject(group) || typeof group.id !== "string") {
      report(
        ctx,
        "error",
        "custom-groups-invalid",
        file,
        `/${i}`,
        "group must have a string id",
      );
      return;
    }
    if (ctx.groups.has(group.id)) {
      report(
        ctx,
        "error",
        "duplicate-id",
        file,
        `/${i}/id`,
        `group id "${group.id}" already exists`,
      );
    }
    ctx.groups.add(group.id);
    if (!Array.isArray(group.districts) || group.districts.length === 0) {
      report(
        ctx,
        "error",
        "custom-groups-invalid",
        file,
        `/${i}/districts`,
        "districts must be a non-empty array",
      );
      return;
    }
    group.districts.forEach((d, j) => {
      if (!isObject(d) || !ctx.districts.has(districtKey(d.megyekod, d.oevk))) {
        report(
          ctx,
          "error",
          "unknown-district",
          file,
          `/${i}/districts/${j}`,
          `unknown district ${isObject(d) ? districtKey(d.megyekod, d.oevk) : "?"}`,
        );
      }
    });
  });
}

function checkPlayableSides(
  ctx: Context,
  playableSides: Json,
  sides: ReturnType<typeof checkElectionConfig>,
  electionConfigFile: string,
  allQuestions: Map<string, Set<string>>,
  eventIdsFor: (side: string) => Set<string>,
) {
  for (const [partyId, candidates] of Object.entries(playableSides)) {
    const sidePath = `/files/playableSides/${partyId}`;
    const side = sides?.get(partyId);
    if (sides && !side) {
      report(
        ctx,
        "error",
        "unknown-side",
        "manifest.json",
        sidePath,
        `"${partyId}" is not a playable side in ${electionConfigFile}`,
      );
    }
    if (!isObject(candidates)) {
      continue;
    }
    for (const [candidateId, paths] of Object.entries(candidates)) {
      const candidatePath = `${sidePath}/${candidateId}`;
      if (side && !side.candidates.has(candidateId)) {
        report(
          ctx,
          "error",
          "unknown-candidate",
          "manifest.json",
          candidatePath,
          `"${candidateId}" is not a main candidate of "${partyId}"`,
        );
      } else if (side?.playable && !side.playable.has(candidateId)) {
        report(
          ctx,
          "warning",
          "candidate-not-playable",
          "manifest.json",
          candidatePath,
          `"${candidateId}" has content but is not listed in playableCandidates`,
        );
      }
      if (!isObject(paths)) {
        report(
          ctx,
          "error",
          "manifest-invalid",
          "manifest.json",
          candidatePath,
          "candidate entry must be an object",
        );
        continue;
      }
      const read = (key: string) =>
        paths[key] === undefined
          ? undefined
          : readFile(
              ctx,
              paths[key],
              "manifest.json",
              `${candidatePath}/${key}`,
            );

      const questions = checkQuestions(
        ctx,
        String(paths.questions),
        read("questions"),
        eventIdsFor(`${partyId}/${candidateId}`),
      );
      questions.forEach(({ answers }, questionId) => {
        const known = allQuestions.get(questionId) ?? new Set<string>();
        answers.forEach((answerId) => known.add(answerId));
        allQuestions.set(questionId, known);
      });
      const answerEffects = read("answerEffect");
      if (answerEffects !== undefined) {
        checkAnswerEffects(
          ctx,
          questions,
          String(paths.answerEffect),
          answerEffects,
        );
      }
      const strategies = read("campaignStrategies");
      if (strategies !== undefined) {
        checkStrategies(
          ctx,
          questions,
          String(paths.campaignStrategies),
          strategies,
        );
      }
      const feedback = read("advisorFeedback");
      if (feedback !== undefined) {
        checkAdvisorFeedback(
          ctx,
          questions,
          String(paths.advisorFeedback),
          feedback,
        );
      }
      for (const key of ["advisorFeedbackAssets", "endResults"]) {
        const data = read(key);
        if (data !== undefined) {
          checkImageFields(ctx, String(paths[key]), data);
          if (key === "endResults" && isObject(data)) {
            ctx.hasEndResults = true;
            if (isObject(data.earlyEndings)) {
              Object.keys(data.earlyEndings).forEach((id) =>
                ctx.earlyEndings.add(id),
              );
            }
          }
        }
      }
    }
  }
}

const EVENT_ONLY_EFFECT_TYPES = new Set([
  "withdraw-candidate",
  "withdraw-district-candidates",
  "split-party",
  "replace-player-candidate",
  "set-slogan",
  "shift-relation",
  "set-relation",
  "set-meter",
  "shift-meter",
  "resolve-meter",
  "shift-race",
  "end-campaign",
  "set-county-status",
]);

function checkEventEffects(
  ctx: Context,
  file: string,
  path: string,
  effects: unknown,
  guard?: unknown,
  sideCandidates?: Set<string>,
) {
  if (!Array.isArray(effects)) {
    checkEffects(ctx, file, path, effects);
    return;
  }
  effects.forEach((effect, i) => {
    const effectPath = `${path}/${i}`;
    if (
      isObject(effect) &&
      typeof effect.type === "string" &&
      EVENT_ONLY_EFFECT_TYPES.has(effect.type)
    ) {
      checkGameModes(ctx, file, effectPath, effect);
    }
    if (isObject(effect) && effect.type === "withdraw-candidate") {
      checkWithdrawEffect(ctx, file, effectPath, effect, guard);
    } else if (
      isObject(effect) &&
      effect.type === "withdraw-district-candidates"
    ) {
      checkDistrictWithdrawEffect(ctx, file, effectPath, effect);
    } else if (isObject(effect) && effect.type === "split-party") {
      checkSplitEffect(ctx, file, effectPath, effect);
    } else if (isObject(effect) && effect.type === "replace-player-candidate") {
      const allowedCandidates = sideCandidates ?? ctx.playableCandidates;
      if (
        typeof effect.candidateId !== "string" ||
        !allowedCandidates.has(effect.candidateId)
      ) {
        report(
          ctx,
          "error",
          "unknown-candidate",
          file,
          `${effectPath}/candidateId`,
          sideCandidates
            ? `candidateId must be a main candidate of this side (got "${String(effect.candidateId)}")`
            : `candidateId must be a main candidate of a playable side (got "${String(effect.candidateId)}")`,
        );
      }
    } else if (isObject(effect) && effect.type === "shift-relation") {
      checkRelationId(ctx, file, effectPath, effect);
      if (
        typeof effect.steps !== "number" ||
        !Number.isInteger(effect.steps) ||
        effect.steps === 0
      ) {
        report(
          ctx,
          "error",
          "relation-invalid",
          file,
          `${effectPath}/steps`,
          "steps must be a non-zero whole number",
        );
      }
      if (typeof effect.description !== "string" || !effect.description) {
        report(
          ctx,
          "error",
          "relation-invalid",
          file,
          `${effectPath}/description`,
          "description must be a non-empty string",
        );
      }
    } else if (isObject(effect) && effect.type === "set-slogan") {
      if (typeof effect.slogan !== "string" || !effect.slogan) {
        report(
          ctx,
          "error",
          "effect-invalid",
          file,
          `${effectPath}/slogan`,
          "slogan must be an image path",
        );
      } else {
        checkPublicAsset(ctx, file, `${effectPath}/slogan`, effect.slogan);
      }
    } else if (isObject(effect) && effect.type === "set-relation") {
      checkRelationId(ctx, file, effectPath, effect);
      checkRelationStanding(ctx, file, effectPath, effect);
    } else if (
      isObject(effect) &&
      (effect.type === "set-meter" ||
        effect.type === "shift-meter" ||
        effect.type === "resolve-meter")
    ) {
      checkMeterEffect(ctx, file, effectPath, effect);
    } else if (isObject(effect) && effect.type === "shift-race") {
      checkRaceEffect(ctx, file, effectPath, effect);
    } else if (isObject(effect) && effect.type === "end-campaign") {
      if (typeof effect.endingId !== "string" || !effect.endingId) {
        report(
          ctx,
          "error",
          "effect-invalid",
          file,
          `${effectPath}/endingId`,
          "endingId must be a non-empty string",
        );
      } else if (ctx.hasEndResults && !ctx.earlyEndings.has(effect.endingId)) {
        report(
          ctx,
          "error",
          "effect-invalid",
          file,
          `${effectPath}/endingId`,
          `unknown early ending "${effect.endingId}"`,
        );
      }
    } else if (isObject(effect) && effect.type === "set-county-status") {
      checkCountyStatusEffect(ctx, file, effectPath, effect);
    } else {
      checkEffect(ctx, file, effectPath, effect);
    }
  });
}

function checkCountyStatusEffect(
  ctx: Context,
  file: string,
  path: string,
  effect: Json,
) {
  const invalid = (at: string, message: string) =>
    report(ctx, "error", "effect-invalid", file, at, message);
  if (effect.status !== "seceded" && effect.status !== "active") {
    invalid(`${path}/status`, 'status must be "seceded" or "active"');
  }
  if (!Array.isArray(effect.megyekods) || effect.megyekods.length === 0) {
    invalid(`${path}/megyekods`, "megyekods must be a non-empty array");
    return;
  }
  const known = new Set(
    [...ctx.districts].map((key) => Number(key.split("-")[0])),
  );
  effect.megyekods.forEach((code, i) => {
    if (typeof code !== "number" || !Number.isInteger(code)) {
      invalid(`${path}/megyekods/${i}`, "megyekod must be an integer");
    } else if (known.size > 0 && !known.has(code)) {
      invalid(`${path}/megyekods/${i}`, `unknown megyekod ${code}`);
    }
  });
}

function checkMeterEffect(
  ctx: Context,
  file: string,
  path: string,
  effect: Json,
) {
  const invalid = (at: string, message: string) =>
    report(ctx, "error", "meter-invalid", file, at, message);
  if (typeof effect.meterId !== "string" || !ctx.meterIds.has(effect.meterId)) {
    report(
      ctx,
      "error",
      "unknown-meter",
      file,
      `${path}/meterId`,
      `unknown meter "${String(effect.meterId)}"`,
    );
  }
  if (
    effect.type === "set-meter" &&
    (typeof effect.value !== "number" || !Number.isFinite(effect.value))
  ) {
    invalid(`${path}/value`, "value must be a number");
  }
  if (
    effect.type === "shift-meter" &&
    (typeof effect.delta !== "number" ||
      !Number.isFinite(effect.delta) ||
      effect.delta === 0)
  ) {
    invalid(`${path}/delta`, "delta must be a non-zero number");
  }
}

function checkRaceEffect(
  ctx: Context,
  file: string,
  path: string,
  effect: Json,
) {
  const candidates =
    typeof effect.raceId === "string"
      ? ctx.raceCandidates.get(effect.raceId)
      : undefined;
  if (!candidates) {
    report(
      ctx,
      "error",
      "unknown-race",
      file,
      `${path}/raceId`,
      `unknown race "${String(effect.raceId)}"`,
    );
  } else if (
    typeof effect.candidateId !== "string" ||
    !candidates.has(effect.candidateId)
  ) {
    report(
      ctx,
      "error",
      "unknown-race",
      file,
      `${path}/candidateId`,
      `unknown candidate "${String(effect.candidateId)}" of race "${String(effect.raceId)}"`,
    );
  }
  if (
    typeof effect.delta !== "number" ||
    !Number.isFinite(effect.delta) ||
    effect.delta === 0
  ) {
    report(
      ctx,
      "error",
      "race-invalid",
      file,
      `${path}/delta`,
      "delta must be a non-zero number",
    );
  }
}

function checkRaces(
  ctx: Context,
  file: string,
  data: Json,
  refs: ConditionRefs,
) {
  if (data.races === undefined) {
    return;
  }
  const invalid = (path: string, message: string) =>
    report(ctx, "error", "race-invalid", file, path, message);
  if (!Array.isArray(data.races)) {
    invalid("/races", "races must be an array");
    return;
  }
  const seen = new Set<string>();
  data.races.forEach((race, i) => {
    const path = `/races/${i}`;
    if (!isObject(race)) {
      invalid(path, "race must be an object");
      return;
    }
    for (const key of ["id", "title", "description"] as const) {
      if (typeof race[key] !== "string" || !race[key]) {
        invalid(`${path}/${key}`, `${key} must be a non-empty string`);
      }
    }
    if (typeof race.id === "string") {
      if (seen.has(race.id)) {
        invalid(`${path}/id`, `duplicate race id "${race.id}"`);
      }
      seen.add(race.id);
    }
    checkConditionField(ctx, file, race.activeWhen, refs, `${path}/activeWhen`);
    if (
      race.decidesOutcome !== undefined &&
      typeof race.decidesOutcome !== "boolean"
    ) {
      invalid(`${path}/decidesOutcome`, "decidesOutcome must be a boolean");
    }
    if (!Array.isArray(race.candidates) || race.candidates.length < 2) {
      invalid(`${path}/candidates`, "candidates must list at least two");
      return;
    }
    const ids = new Set<string>();
    let players = 0;
    race.candidates.forEach((candidate, j) => {
      const at = `${path}/candidates/${j}`;
      if (!isObject(candidate)) {
        invalid(at, "candidate must be an object");
        return;
      }
      for (const key of ["id", "name"] as const) {
        if (typeof candidate[key] !== "string" || !candidate[key]) {
          invalid(`${at}/${key}`, `${key} must be a non-empty string`);
        }
      }
      if (typeof candidate.id === "string") {
        if (ids.has(candidate.id)) {
          invalid(`${at}/id`, `duplicate candidate id "${candidate.id}"`);
        }
        ids.add(candidate.id);
      }
      if (candidate.player === true) {
        players++;
      }
      if (
        candidate.partyId !== undefined &&
        (typeof candidate.partyId !== "string" ||
          !ctx.parties.has(candidate.partyId))
      ) {
        invalid(
          `${at}/partyId`,
          `unknown party "${String(candidate.partyId)}"`,
        );
      }
      if (!isObject(candidate.support)) {
        invalid(`${at}/support`, "support must map parties to weights");
      } else {
        for (const [partyId, weight] of Object.entries(candidate.support)) {
          if (!ctx.parties.has(partyId)) {
            invalid(`${at}/support/${partyId}`, `unknown party "${partyId}"`);
          }
          if (!isFiniteNumber(weight) || weight < 0) {
            invalid(
              `${at}/support/${partyId}`,
              "weight must be a non-negative number",
            );
          }
        }
      }
      checkConditionField(ctx, file, candidate.when, refs, `${at}/when`);
    });
    if (players !== 1) {
      invalid(`${path}/candidates`, "exactly one candidate must be the player");
    }
  });
}

function checkMeters(ctx: Context, file: string, data: Json) {
  if (data.meters === undefined) {
    return;
  }
  const invalid = (path: string, message: string) =>
    report(ctx, "error", "meter-invalid", file, path, message);
  if (!Array.isArray(data.meters)) {
    invalid("/meters", "meters must be an array");
    return;
  }
  const seen = new Set<string>();
  data.meters.forEach((meter, i) => {
    const path = `/meters/${i}`;
    if (!isObject(meter)) {
      invalid(path, "meter must be an object");
      return;
    }
    for (const key of ["id", "title", "description"] as const) {
      if (typeof meter[key] !== "string" || !meter[key]) {
        invalid(`${path}/${key}`, `${key} must be a non-empty string`);
      }
    }
    if (typeof meter.id === "string") {
      if (seen.has(meter.id)) {
        invalid(`${path}/id`, `duplicate meter id "${meter.id}"`);
      }
      seen.add(meter.id);
    }
    for (const key of ["min", "max"] as const) {
      const value = meter[key];
      if (
        value !== undefined &&
        (typeof value !== "number" || !Number.isFinite(value))
      ) {
        invalid(`${path}/${key}`, `${key} must be a number`);
      }
    }
    const min = typeof meter.min === "number" ? meter.min : 0;
    const max = typeof meter.max === "number" ? meter.max : 100;
    if (min >= max) {
      invalid(path, "min must be below max");
    }
    if (meter.initialValue !== undefined) {
      if (
        typeof meter.initialValue !== "number" ||
        !Number.isFinite(meter.initialValue)
      ) {
        invalid(`${path}/initialValue`, "initialValue must be a number");
      } else if (meter.initialValue < min || meter.initialValue > max) {
        invalid(
          `${path}/initialValue`,
          `initialValue must be between ${min} and ${max}`,
        );
      }
    }
  });
}

function checkActions(
  ctx: Context,
  file: string,
  data: Json,
  refs: ConditionRefs,
) {
  if (data.actions === undefined) {
    return;
  }
  const invalid = (path: string, message: string) =>
    report(ctx, "error", "action-invalid", file, path, message);
  if (!Array.isArray(data.actions)) {
    invalid("/actions", "actions must be an array");
    return;
  }
  const seen = new Set<string>();
  const afterFocuses = new Set<string>();
  data.actions.forEach((action, i) => {
    const path = `/actions/${i}`;
    if (!isObject(action)) {
      invalid(path, "action must be an object");
      return;
    }
    for (const key of ["id", "title"] as const) {
      if (typeof action[key] !== "string" || !action[key]) {
        invalid(`${path}/${key}`, `${key} must be a non-empty string`);
      }
    }
    if (typeof action.id === "string") {
      if (seen.has(action.id)) {
        invalid(`${path}/id`, `duplicate action id "${action.id}"`);
      }
      seen.add(action.id);
    }
    if (
      typeof action.afterFocus !== "string" ||
      !ctx.focusIds.has(action.afterFocus)
    ) {
      invalid(
        `${path}/afterFocus`,
        `unknown focus "${String(action.afterFocus)}"`,
      );
    } else if (afterFocuses.has(action.afterFocus)) {
      invalid(
        `${path}/afterFocus`,
        `focus "${action.afterFocus}" already opens another action`,
      );
    } else {
      afterFocuses.add(action.afterFocus);
    }
    if (!Array.isArray(action.options) || action.options.length < 2) {
      invalid(`${path}/options`, "options must list at least two choices");
      return;
    }
    const optionIds = new Set<string>();
    action.options.forEach((option, j) => {
      const optionPath = `${path}/options/${j}`;
      if (!isObject(option)) {
        invalid(optionPath, "option must be an object");
        return;
      }
      for (const key of [
        "id",
        "title",
        "caption",
        "description",
        "imageUri",
      ] as const) {
        if (typeof option[key] !== "string" || !option[key]) {
          invalid(`${optionPath}/${key}`, `${key} must be a non-empty string`);
        }
      }
      if (typeof option.id === "string") {
        if (optionIds.has(option.id)) {
          invalid(`${optionPath}/id`, `duplicate option id "${option.id}"`);
        }
        optionIds.add(option.id);
      }
      if (typeof option.imageUri === "string" && option.imageUri) {
        checkPublicAsset(ctx, file, `${optionPath}/imageUri`, option.imageUri);
      }
      if (
        option.tone !== undefined &&
        !ACTION_TONES.includes(option.tone as ActionTone)
      ) {
        invalid(
          `${optionPath}/tone`,
          `tone must be one of ${ACTION_TONES.join(", ")}`,
        );
      }
      if (option.toneWhen !== undefined) {
        if (!Array.isArray(option.toneWhen)) {
          invalid(`${optionPath}/toneWhen`, "toneWhen must be an array");
        } else {
          option.toneWhen.forEach((entry, k) => {
            const at = `${optionPath}/toneWhen/${k}`;
            if (
              !isObject(entry) ||
              !ACTION_TONES.includes(entry.tone as ActionTone)
            ) {
              invalid(
                `${at}/tone`,
                `tone must be one of ${ACTION_TONES.join(", ")}`,
              );
            }
            if (!isObject(entry) || entry.when === undefined) {
              invalid(`${at}/when`, "when is required");
            } else {
              checkConditionField(ctx, file, entry.when, refs, `${at}/when`);
            }
          });
        }
      }
      const opponent = option.opponent;
      if (opponent === undefined) {
        return;
      }
      if (!isObject(opponent)) {
        invalid(`${optionPath}/opponent`, "opponent must be an object");
        return;
      }
      if (typeof opponent.name !== "string" || !opponent.name) {
        invalid(
          `${optionPath}/opponent/name`,
          "name must be a non-empty string",
        );
      }
      if (
        opponent.partyId !== undefined &&
        (typeof opponent.partyId !== "string" ||
          !ctx.parties.has(opponent.partyId))
      ) {
        invalid(
          `${optionPath}/opponent/partyId`,
          `unknown party "${String(opponent.partyId)}"`,
        );
      }
    });
  });
}

function checkRelationId(
  ctx: Context,
  file: string,
  path: string,
  effect: Json,
) {
  if (
    typeof effect.relationId !== "string" ||
    !ctx.relationIds.has(effect.relationId)
  ) {
    report(
      ctx,
      "error",
      "unknown-relation",
      file,
      `${path}/relationId`,
      `unknown relation "${String(effect.relationId)}"`,
    );
  }
}

function checkSplitEffect(
  ctx: Context,
  file: string,
  path: string,
  effect: Json,
) {
  const error = (code: string, at: string, message: string) =>
    report(ctx, "error", code, file, at, message);

  const partyId = effect.partyId;
  if (typeof partyId !== "string" || !ctx.dormantParties.has(partyId)) {
    error(
      "split-party-invalid",
      `${path}/partyId`,
      `partyId must be a dormant party in parties (got "${String(partyId)}")`,
    );
  }
  const checkShares = (shares: unknown, at: string) => {
    if (!isObject(shares) || !Object.keys(shares).length) {
      error("effect-invalid", at, "shares must be a non-empty object");
      return;
    }
    for (const [source, share] of Object.entries(shares)) {
      if (!ctx.parties.has(source) || source === partyId) {
        error(
          "unknown-candidate",
          `${at}/${source}`,
          `"${source}" is not another party in parties`,
        );
      }
      if (!isFiniteNumber(share) || share < 0 || share > 1) {
        error(
          "effect-invalid",
          `${at}/${source}`,
          "share must be between 0 and 1",
        );
      }
    }
  };
  checkShares(effect.from, `${path}/from`);
  if (effect.fromByMegye !== undefined) {
    if (!isObject(effect.fromByMegye)) {
      error(
        "effect-invalid",
        `${path}/fromByMegye`,
        "fromByMegye must be an object",
      );
      return;
    }
    for (const [megyekod, shares] of Object.entries(effect.fromByMegye)) {
      if (!/^\d+$/.test(megyekod)) {
        error(
          "effect-invalid",
          `${path}/fromByMegye/${megyekod}`,
          "fromByMegye keys must be megyekod numbers",
        );
      }
      checkShares(shares, `${path}/fromByMegye/${megyekod}`);
    }
  }
}

function excludesPlayer(condition: unknown, candidateId: string): boolean {
  if (!isObject(condition)) {
    return false;
  }
  if (Array.isArray(condition.and)) {
    return condition.and.some((child) => excludesPlayer(child, candidateId));
  }
  const negated = condition.not;
  return (
    isObject(negated) &&
    negated.type === "player-candidate" &&
    negated.candidateId === candidateId
  );
}

function checkWithdrawEffect(
  ctx: Context,
  file: string,
  path: string,
  effect: Json,
  guard?: unknown,
) {
  const error = (code: string, at: string, message: string) =>
    report(ctx, "error", code, file, at, message);

  if (ctx.electionType !== "mayoral") {
    error(
      "withdraw-not-supported",
      path,
      "withdraw-candidate is only supported in mayoral elections",
    );
  }
  const candidateId = effect.candidateId;
  if (typeof candidateId !== "string" || !ctx.parties.has(candidateId)) {
    error(
      "unknown-candidate",
      `${path}/candidateId`,
      `unknown candidate "${String(candidateId)}"`,
    );
  } else if (
    ctx.playableCandidates.has(candidateId) &&
    !excludesPlayer(guard, candidateId)
  ) {
    error(
      "withdraw-playable-candidate",
      `${path}/candidateId`,
      `"${candidateId}" is playable; the branch must exclude the player's own candidate with { "not": { "type": "player-candidate", "candidateId": "${candidateId}" } }`,
    );
  }
  if (
    effect.endorsedCandidateId !== undefined &&
    (typeof effect.endorsedCandidateId !== "string" ||
      !ctx.parties.has(effect.endorsedCandidateId) ||
      effect.endorsedCandidateId === candidateId)
  ) {
    error(
      "unknown-candidate",
      `${path}/endorsedCandidateId`,
      "endorsedCandidateId must be another candidate in parties",
    );
  }
  if (
    effect.reason !== undefined &&
    !WITHDRAW_REASONS.includes(String(effect.reason))
  ) {
    error(
      "effect-invalid",
      `${path}/reason`,
      `reason must be one of ${WITHDRAW_REASONS.join(", ")}`,
    );
  }
  const redistribution = effect.redistribution;
  if (!isObject(redistribution) || !Object.keys(redistribution).length) {
    error(
      "effect-invalid",
      `${path}/redistribution`,
      "redistribution must be a non-empty object",
    );
    return;
  }
  let total = 0;
  for (const [target, share] of Object.entries(redistribution)) {
    const targetPath = `${path}/redistribution/${target}`;
    if (
      target !== "_abstain" &&
      (!ctx.parties.has(target) || target === candidateId)
    ) {
      error(
        "unknown-candidate",
        targetPath,
        `"${target}" is not another candidate in parties`,
      );
    }
    if (!isFiniteNumber(share) || share < 0 || share > 1) {
      error("effect-invalid", targetPath, "share must be between 0 and 1");
    } else {
      total += share;
    }
  }
  if (Math.abs(total - 1) > 1e-9) {
    error(
      "redistribution-sum",
      `${path}/redistribution`,
      `shares must add up to 1 (got ${total})`,
    );
  }
}

function checkDistrictWithdrawEffect(
  ctx: Context,
  file: string,
  path: string,
  effect: Json,
) {
  const error = (code: string, at: string, message: string) =>
    report(ctx, "error", code, file, at, message);

  if (ctx.electionType === "mayoral") {
    error(
      "withdraw-not-supported",
      path,
      "withdraw-district-candidates needs a parliamentary election",
    );
  }
  const partyId = effect.partyId;
  if (typeof partyId !== "string" || !ctx.parties.has(partyId)) {
    error(
      "unknown-party",
      `${path}/partyId`,
      `unknown party "${String(partyId)}"`,
    );
  }
  const closeRace = effect.closeRace;
  const between = isObject(closeRace) ? closeRace.between : undefined;
  if (
    !Array.isArray(between) ||
    between.length !== 2 ||
    between.some((id) => typeof id !== "string" || !ctx.parties.has(id)) ||
    between[0] === between[1]
  ) {
    error(
      "effect-invalid",
      `${path}/closeRace/between`,
      "between must name two different parties",
    );
  }
  const maxGap = isObject(closeRace) ? closeRace.maxGapPercent : undefined;
  if (!isFiniteNumber(maxGap) || maxGap <= 0 || maxGap > 100) {
    error(
      "effect-invalid",
      `${path}/closeRace/maxGapPercent`,
      "maxGapPercent must be between 0 and 100",
    );
  }
  const redistribution = effect.redistribution;
  if (!isObject(redistribution) || !Object.keys(redistribution).length) {
    error(
      "effect-invalid",
      `${path}/redistribution`,
      "redistribution must be a non-empty object",
    );
    return;
  }
  let total = 0;
  for (const [target, share] of Object.entries(redistribution)) {
    const targetPath = `${path}/redistribution/${target}`;
    if (
      target !== "_abstain" &&
      (!ctx.parties.has(target) || target === partyId)
    ) {
      error("unknown-party", targetPath, `"${target}" is not another party`);
    }
    if (!isFiniteNumber(share) || share < 0 || share > 1) {
      error("effect-invalid", targetPath, "share must be between 0 and 1");
    } else {
      total += share;
    }
  }
  if (Math.abs(total - 1) > 1e-9) {
    error(
      "redistribution-sum",
      `${path}/redistribution`,
      `shares must add up to 1 (got ${total})`,
    );
  }
}

function checkCampaignEvents(
  ctx: Context,
  file: string,
  data: unknown,
  questions: Map<string, Set<string>>,
  sideCandidates?: Set<string>,
) {
  if (data === undefined) {
    return;
  }
  if (!Array.isArray(data)) {
    report(ctx, "error", "events-invalid", file, "", "events must be an array");
    return;
  }
  const eventIds = new Set(
    data
      .filter(isObject)
      .map((event) => event.id)
      .filter((id): id is string => typeof id === "string"),
  );
  const seen = new Set<string>();
  const refs = buildConditionRefs(ctx, questions, eventIds);

  data.forEach((event, index) => {
    const path = `/${index}`;
    if (!isObject(event) || typeof event.id !== "string") {
      report(
        ctx,
        "error",
        "event-invalid",
        file,
        path,
        "event must be an object with a string id",
      );
      return;
    }
    if (seen.has(event.id)) {
      report(
        ctx,
        "error",
        "duplicate-id",
        file,
        `${path}/id`,
        `duplicate event id "${event.id}"`,
      );
    }
    seen.add(event.id);
    checkGameModes(ctx, file, path, event);
    if (event.once !== undefined && typeof event.once !== "boolean") {
      report(
        ctx,
        "error",
        "event-invalid",
        file,
        `${path}/once`,
        "once must be a boolean",
      );
    }
    if (event.priority !== undefined && !isFiniteNumber(event.priority)) {
      report(
        ctx,
        "error",
        "event-invalid",
        file,
        `${path}/priority`,
        "priority must be a number",
      );
    }
    if (!Array.isArray(event.conditions) || event.conditions.length === 0) {
      report(
        ctx,
        "error",
        "event-invalid",
        file,
        `${path}/conditions`,
        "conditions must be a non-empty array of branches",
      );
    } else {
      event.conditions.forEach((branch, i) => {
        const branchPath = `${path}/conditions/${i}`;
        if (!isObject(branch)) {
          report(
            ctx,
            "error",
            "event-invalid",
            file,
            branchPath,
            "branch must be an object",
          );
          return;
        }
        validateCondition(branch.if, refs, `${branchPath}/if`).forEach(
          (issue) =>
            report(ctx, "error", issue.code, file, issue.path, issue.message),
        );
        checkEventEffects(
          ctx,
          file,
          `${branchPath}/effects`,
          branch.effects,
          branch.if,
          sideCandidates,
        );
      });
    }
    if (event.announcement !== undefined) {
      const announcement = event.announcement;
      if (
        !isObject(announcement) ||
        typeof announcement.title !== "string" ||
        typeof announcement.body !== "string"
      ) {
        report(
          ctx,
          "error",
          "event-invalid",
          file,
          `${path}/announcement`,
          "announcement must have a string title and body",
        );
      } else {
        checkImageFields(ctx, file, announcement, `${path}/announcement`);
      }
    }
  });
}

function checkFocusBranches(ctx: Context, file: string, data: Json) {
  const invalid = (path: string, message: string) =>
    report(ctx, "error", "focus-branch-invalid", file, path, message);
  for (const key of ["focusSelection", "focusLockEventId"] as const) {
    if (data[key] !== undefined) {
      invalid(`/${key}`, `${key} is replaced by focusBranches`);
    }
  }
  if (data.focusBranches === undefined) {
    return;
  }
  if (!Array.isArray(data.focusBranches)) {
    invalid("/focusBranches", "focusBranches must be an array");
    return;
  }
  const focusIds = new Set(
    (Array.isArray(data.focuses) ? data.focuses : [])
      .filter(isObject)
      .map((focus) => focus.id)
      .filter((id): id is string => typeof id === "string"),
  );
  const branchIds = new Set<string>();
  const placed = new Set<string>();
  data.focusBranches.forEach((branch, i) => {
    const path = `/focusBranches/${i}`;
    if (!isObject(branch)) {
      invalid(path, "branch must be an object");
      return;
    }
    if (typeof branch.id !== "string" || !branch.id) {
      invalid(`${path}/id`, "id must be a non-empty string");
    } else if (branchIds.has(branch.id)) {
      invalid(`${path}/id`, `duplicate branch id "${branch.id}"`);
    } else {
      branchIds.add(branch.id);
    }
    if (branch.title !== undefined && typeof branch.title !== "string") {
      invalid(`${path}/title`, "title must be a string");
    }
    if (!Array.isArray(branch.focuses) || branch.focuses.length < 2) {
      invalid(`${path}/focuses`, "a branch needs at least two focuses");
    } else {
      branch.focuses.forEach((id, j) => {
        if (typeof id !== "string" || !focusIds.has(id)) {
          invalid(`${path}/focuses/${j}`, `unknown focus "${String(id)}"`);
        } else if (placed.has(id)) {
          invalid(
            `${path}/focuses/${j}`,
            `focus "${id}" is already in an earlier branch`,
          );
        }
      });
    }
    if (
      branch.requires !== undefined &&
      (typeof branch.requires !== "string" || !placed.has(branch.requires))
    ) {
      invalid(
        `${path}/requires`,
        "requires must name a focus of an earlier branch",
      );
    }
    if (
      branch.requiresCompleted !== undefined &&
      (typeof branch.requiresCompleted !== "boolean" ||
        branch.requires === undefined)
    ) {
      invalid(
        `${path}/requiresCompleted`,
        "requiresCompleted must be a boolean beside requires",
      );
    }
    for (const key of ["availableFromTurn", "requiredBeforeTurn"] as const) {
      const value = branch[key];
      if (
        value !== undefined &&
        (!Number.isInteger(value) || (value as number) < 1)
      ) {
        invalid(`${path}/${key}`, `${key} must be a turn number from 1`);
      }
    }
    if (
      Number.isInteger(branch.availableFromTurn) &&
      Number.isInteger(branch.requiredBeforeTurn) &&
      (branch.requiredBeforeTurn as number) <
        (branch.availableFromTurn as number)
    ) {
      invalid(
        `${path}/requiredBeforeTurn`,
        "a branch cannot be required before it opens",
      );
    } else if (
      Number.isInteger(branch.availableFromTurn) &&
      Number.isInteger(branch.requiredBeforeTurn) &&
      branch.availableFromTurn === branch.requiredBeforeTurn &&
      (branch.requiredBeforeTurn as number) % 2 === 0
    ) {
      invalid(
        `${path}/requiredBeforeTurn`,
        "focuses are chosen on the map, so the branch must open on an odd turn",
      );
    }
    if (Array.isArray(branch.focuses)) {
      branch.focuses.forEach((id) => {
        if (typeof id === "string") {
          placed.add(id);
        }
      });
    }
  });
  focusIds.forEach((id) => {
    if (!placed.has(id)) {
      report(
        ctx,
        "warning",
        "focus-unused",
        file,
        "/focusBranches",
        `focus "${id}" is in no branch`,
      );
    }
  });
}

function checkPoliticalConfig(
  ctx: Context,
  file: string,
  data: unknown,
  questions: Map<string, Set<string>>,
  eventIds: Set<string> = ctx.eventIds,
) {
  if (data === undefined) {
    return;
  }
  if (!isObject(data)) {
    report(
      ctx,
      "error",
      "political-config-invalid",
      file,
      "",
      "political config must be an object",
    );
    return;
  }
  if (data.gameModes !== undefined) {
    checkGameModes(ctx, file, "", data);
  }
  if (
    (data.gameMode !== undefined || data.gameModes === undefined) &&
    !GAME_MODES.includes(data.gameMode as GameMode)
  ) {
    report(
      ctx,
      "error",
      "game-mode-invalid",
      file,
      "/gameMode",
      data.gameModes !== undefined
        ? `gameMode must be one of ${GAME_MODES.join(", ")}`
        : `gameMode or gameModes must name ${GAME_MODES.join(", ")}`,
    );
  }
    if (
        data.totalTurns !== undefined &&
        (typeof data.totalTurns !== "number" ||
            !Number.isInteger(data.totalTurns) ||
            data.totalTurns < 1)
    ) {
        report(
            ctx,
            "error",
            "total-turns-invalid",
            file,
            "/totalTurns",
            "totalTurns must be a positive integer",
        );
    }
  checkRelations(ctx, file, data);
  checkMeters(ctx, file, data);
  const refs = buildConditionRefs(ctx, questions, eventIds);
  checkActions(ctx, file, data, refs);
  checkFocusBranches(ctx, file, data);
  checkRaces(ctx, file, data, refs);
  checkCoalition(ctx, file, data, refs);
  checkEpilogues(ctx, file, data, refs);
  checkRelationPacts(ctx, file, data, refs);
  if (data.focuses === undefined) {
    return;
  }
  if (!Array.isArray(data.focuses)) {
    report(
      ctx,
      "error",
      "focus-invalid",
      file,
      "/focuses",
      "focuses must be an array",
    );
    return;
  }
  const seen = new Set<string>();
  data.focuses.forEach((focus, index) => {
    const path = `/focuses/${index}`;
    if (!isObject(focus)) {
      report(
        ctx,
        "error",
        "focus-invalid",
        file,
        path,
        "focus must be an object",
      );
      return;
    }
    for (const key of ["id", "title", "summary", "description"] as const) {
      if (typeof focus[key] !== "string" || !focus[key]) {
        report(
          ctx,
          "error",
          "focus-invalid",
          file,
          `${path}/${key}`,
          `${key} must be a non-empty string`,
        );
      }
    }
    if (typeof focus.id === "string") {
      if (seen.has(focus.id)) {
        report(
          ctx,
          "error",
          "focus-duplicate",
          file,
          `${path}/id`,
          `duplicate focus id "${focus.id}"`,
        );
      }
      seen.add(focus.id);
    }
    if (focus.excludes !== undefined) {
      report(
        ctx,
        "error",
        "focus-invalid",
        file,
        `${path}/excludes`,
        "excludes is replaced by focusBranches",
      );
    }
    for (const key of ["completeWhen", "failWhen"] as const) {
      if (focus[key] !== undefined) {
        validateCondition(focus[key], refs, `${path}/${key}`).forEach((issue) =>
          report(ctx, "error", issue.code, file, issue.path, issue.message),
        );
      }
    }
    if (focus.failEffects !== undefined) {
      checkEffects(ctx, file, `${path}/failEffects`, focus.failEffects);
    }
  });
}

type ConditionRefs = ConditionReferences;

function checkNewspaper(
  ctx: Context,
  file: string,
  data: unknown,
  strategic: boolean,
  questions: Map<string, Set<string>>,
) {
  if (data === undefined) {
    return;
  }
  const invalid = (path: string, message: string) =>
    report(ctx, "error", "newspaper-invalid", file, path, message);
  if (!isObject(data)) {
    invalid("", "newspaper must be an object");
    return;
  }
  if (!strategic) {
    report(
      ctx,
      "warning",
      "newspaper-unused",
      file,
      "",
      "the newspaper only shows in strategic mode",
    );
  }
  if (data.cadence !== undefined) {
    const cadence = data.cadence;
    if (
      !isObject(cadence) ||
      !Number.isInteger(cadence.minTurns) ||
      !Number.isInteger(cadence.maxTurns) ||
      (cadence.minTurns as number) < 1 ||
      (cadence.maxTurns as number) < (cadence.minTurns as number)
    ) {
      invalid(
        "/cadence",
        "cadence needs whole minTurns >= 1 and maxTurns >= minTurns",
      );
    }
  }
  const paperIds = new Set<string>();
  if (!Array.isArray(data.papers) || data.papers.length === 0) {
    invalid("/papers", "papers must be a non-empty array");
  } else {
    data.papers.forEach((paper, index) => {
      const path = `/papers/${index}`;
      if (!isObject(paper)) {
        invalid(path, "paper must be an object");
        return;
      }
      for (const key of ["id", "name"] as const) {
        if (typeof paper[key] !== "string" || !paper[key]) {
          invalid(`${path}/${key}`, `${key} must be a non-empty string`);
        }
      }
      if (typeof paper.id === "string") {
        if (paperIds.has(paper.id)) {
          invalid(`${path}/id`, `duplicate paper id "${paper.id}"`);
        }
        paperIds.add(paper.id);
      }
      if (paper.logo !== undefined) {
        checkPublicAsset(ctx, file, `${path}/logo`, paper.logo);
      }
    });
  }
  if (!Array.isArray(data.items)) {
    invalid("/items", "items must be an array");
    return;
  }
  const refs = buildConditionRefs(ctx, questions);
  const itemIds = new Set<string>();
  data.items.forEach((item, index) => {
    const path = `/items/${index}`;
    if (!isObject(item)) {
      invalid(path, "item must be an object");
      return;
    }
    for (const key of ["id", "headline", "lead"] as const) {
      if (typeof item[key] !== "string" || !item[key]) {
        invalid(`${path}/${key}`, `${key} must be a non-empty string`);
      }
    }
    if (typeof item.id === "string") {
      if (itemIds.has(item.id)) {
        invalid(`${path}/id`, `duplicate item id "${item.id}"`);
      }
      itemIds.add(item.id);
    }
    if (item.paper !== undefined && !paperIds.has(String(item.paper))) {
      invalid(`${path}/paper`, `unknown paper "${String(item.paper)}"`);
    }
    if (item.image !== undefined) {
      checkPublicAsset(ctx, file, `${path}/image`, item.image);
    }
    if (
      item.weight !== undefined &&
      (typeof item.weight !== "number" || item.weight < 0)
    ) {
      invalid(`${path}/weight`, "weight must be a number >= 0");
    }
    if (item.priority !== undefined && item.priority !== "pinned") {
      invalid(`${path}/priority`, 'priority must be "pinned"');
    }
    checkConditionField(ctx, file, item.when, refs, `${path}/when`);
  });
}

function checkConditionField(
  ctx: Context,
  file: string,
  condition: unknown,
  refs: ConditionRefs,
  path: string,
) {
  if (condition !== undefined) {
    validateCondition(condition, refs, path).forEach((issue) =>
      report(ctx, "error", issue.code, file, issue.path, issue.message),
    );
  }
}

function checkCoalition(
  ctx: Context,
  file: string,
  data: Record<string, unknown>,
  refs: ConditionRefs,
) {
  if (data.coalition === undefined) {
    return;
  }
  const partners = isObject(data.coalition)
    ? data.coalition.partners
    : undefined;
  if (!Array.isArray(partners)) {
    report(
      ctx,
      "error",
      "coalition-invalid",
      file,
      "/coalition",
      "coalition needs a partners array",
    );
    return;
  }
  const maxStrongPartners = (data.coalition as Record<string, unknown>)
    .maxStrongPartners;
  if (
    maxStrongPartners !== undefined &&
    (!Number.isInteger(maxStrongPartners) || (maxStrongPartners as number) < 1)
  ) {
    report(
      ctx,
      "error",
      "coalition-invalid",
      file,
      "/coalition/maxStrongPartners",
      "coalition maxStrongPartners must be a positive whole number",
    );
  }
  const seen = new Set<string>();
  partners.forEach((partner, index) => {
    const path = `/coalition/partners/${index}`;
    if (
      !isObject(partner) ||
      typeof partner.acceptReason !== "string" ||
      typeof partner.rejectReason !== "string"
    ) {
      report(
        ctx,
        "error",
        "coalition-invalid",
        file,
        path,
        "coalition partner needs a partyId, acceptReason and rejectReason",
      );
      return;
    }
    const partyId = String(partner.partyId);
    if (!ctx.parties.has(partyId)) {
      report(
        ctx,
        "error",
        "unknown-party",
        file,
        `${path}/partyId`,
        `unknown party "${partyId}"`,
      );
    } else if (seen.has(partyId)) {
      report(
        ctx,
        "error",
        "coalition-duplicate",
        file,
        `${path}/partyId`,
        `duplicate coalition partner "${partyId}"`,
      );
    }
    seen.add(partyId);
    if (
      partner.weight !== undefined &&
      (typeof partner.weight !== "number" || !(partner.weight > 0))
    ) {
      report(
        ctx,
        "error",
        "coalition-invalid",
        file,
        `${path}/weight`,
        "coalition partner weight must be a positive number",
      );
    }
    if (partner.weightWhen !== undefined) {
      if (!Array.isArray(partner.weightWhen)) {
        report(
          ctx,
          "error",
          "coalition-invalid",
          file,
          `${path}/weightWhen`,
          "weightWhen must be an array of { when, weight }",
        );
      } else {
        partner.weightWhen.forEach((entry: unknown, i: number) => {
          const entryPath = `${path}/weightWhen/${i}`;
          if (
            !isObject(entry) ||
            typeof entry.weight !== "number" ||
            !(entry.weight > 0)
          ) {
            report(
              ctx,
              "error",
              "coalition-invalid",
              file,
              entryPath,
              "weightWhen entry needs a condition and a positive weight",
            );
            return;
          }
          checkConditionField(ctx, file, entry.when, refs, `${entryPath}/when`);
        });
      }
    }
    checkConditionField(
      ctx,
      file,
      partner.acceptWhen,
      refs,
      `${path}/acceptWhen`,
    );
  });
}

function checkEpilogues(
  ctx: Context,
  file: string,
  data: Record<string, unknown>,
  refs: ConditionRefs,
) {
  if (data.epilogues === undefined) {
    return;
  }
  if (!Array.isArray(data.epilogues)) {
    report(
      ctx,
      "error",
      "epilogue-invalid",
      file,
      "/epilogues",
      "epilogues must be an array",
    );
    return;
  }
  const seen = new Set<string>();
  data.epilogues.forEach((epilogue, index) => {
    const path = `/epilogues/${index}`;
    if (
      !isObject(epilogue) ||
      typeof epilogue.id !== "string" ||
      typeof epilogue.title !== "string" ||
      typeof epilogue.body !== "string"
    ) {
      report(
        ctx,
        "error",
        "epilogue-invalid",
        file,
        path,
        "epilogue needs a string id, title and body",
      );
      return;
    }
    if (seen.has(epilogue.id)) {
      report(
        ctx,
        "error",
        "epilogue-duplicate",
        file,
        `${path}/id`,
        `duplicate epilogue id "${epilogue.id}"`,
      );
    }
    seen.add(epilogue.id);
    if (
      epilogue.outcomes !== undefined &&
      (!Array.isArray(epilogue.outcomes) ||
        epilogue.outcomes.some(
          (o) => !GOVERNMENT_OUTCOMES.includes(o as GovernmentOutcome),
        ))
    ) {
      report(
        ctx,
        "error",
        "epilogue-invalid",
        file,
        `${path}/outcomes`,
        `outcomes must be a list of ${GOVERNMENT_OUTCOMES.join(", ")}`,
      );
    }
    checkConditionField(ctx, file, epilogue.when, refs, `${path}/when`);
  });
}

function collectPoliticalIds(ctx: Context, data: unknown) {
  if (!isObject(data)) {
    return;
  }
  const collect = (items: unknown, ids: Set<string>) => {
    if (Array.isArray(items)) {
      items.filter(isObject).forEach((item) => {
        if (typeof item.id === "string") {
          ids.add(item.id);
        }
      });
    }
  };
  collect(data.focuses, ctx.focusIds);
  collect(data.relations, ctx.relationIds);
  collect(data.meters, ctx.meterIds);
  if (Array.isArray(data.races)) {
    data.races.filter(isObject).forEach((race) => {
      if (typeof race.id === "string") {
        ctx.raceCandidates.set(
          race.id,
          new Set(
            (Array.isArray(race.candidates) ? race.candidates : [])
              .filter(isObject)
              .map((c) => c.id)
              .filter((id): id is string => typeof id === "string"),
          ),
        );
      }
    });
  }
  if (Array.isArray(data.actions)) {
    data.actions.filter(isObject).forEach((action) => {
      if (typeof action.id === "string") {
        ctx.actionOptions.set(
          action.id,
          new Set(
            (Array.isArray(action.options) ? action.options : [])
              .filter(isObject)
              .map((option) => option.id)
              .filter((id): id is string => typeof id === "string"),
          ),
        );
      }
    });
  }
}

function checkRelationStanding(
  ctx: Context,
  file: string,
  path: string,
  standing: Json,
) {
  if (!RELATION_TONES.includes(standing.tone as RelationTone)) {
    report(
      ctx,
      "error",
      "relation-invalid",
      file,
      `${path}/tone`,
      `tone must be one of ${RELATION_TONES.join(", ")}`,
    );
  }
  for (const key of ["label", "description"] as const) {
    if (typeof standing[key] !== "string" || !standing[key]) {
      report(
        ctx,
        "error",
        "relation-invalid",
        file,
        `${path}/${key}`,
        `${key} must be a non-empty string`,
      );
    }
  }
}

function checkRelationPacts(
  ctx: Context,
  file: string,
  data: Json,
  refs: ConditionRefs,
) {
  if (!Array.isArray(data.relations)) return;
  data.relations.forEach((relation, index) => {
    if (!isObject(relation) || relation.pact === undefined) return;
    const path = `/relations/${index}/pact`;
    const pact = relation.pact;
    if (
      !isObject(pact) ||
      typeof pact.against !== "string" ||
      !ctx.parties.has(pact.against) ||
      pact.against === relation.partyId ||
      relation.partyId === undefined
    ) {
      report(
        ctx,
        "error",
        "relation-invalid",
        file,
        path,
        "pact needs a partyId on the relation and another known party in against",
      );
      return;
    }
    checkConditionField(ctx, file, pact.when, refs, `${path}/when`);
  });
}

function checkRelations(ctx: Context, file: string, data: Json) {
  const groupIds = new Set<string>();
  if (data.relationGroups !== undefined) {
    if (!Array.isArray(data.relationGroups)) {
      report(
        ctx,
        "error",
        "relation-invalid",
        file,
        "/relationGroups",
        "relationGroups must be an array",
      );
    } else {
      data.relationGroups.forEach((group, index) => {
        if (
          !isObject(group) ||
          typeof group.id !== "string" ||
          typeof group.title !== "string" ||
          !group.title
        ) {
          report(
            ctx,
            "error",
            "relation-invalid",
            file,
            `/relationGroups/${index}`,
            "relation group needs a string id and title",
          );
          return;
        }
        groupIds.add(group.id);
      });
    }
  }
  if (data.relations === undefined) {
    return;
  }
  if (!Array.isArray(data.relations)) {
    report(
      ctx,
      "error",
      "relation-invalid",
      file,
      "/relations",
      "relations must be an array",
    );
    return;
  }
  const seen = new Set<string>();
  data.relations.forEach((relation, index) => {
    const path = `/relations/${index}`;
    if (!isObject(relation)) {
      report(
        ctx,
        "error",
        "relation-invalid",
        file,
        path,
        "relation must be an object",
      );
      return;
    }
    if (typeof relation.id !== "string" || typeof relation.name !== "string") {
      report(
        ctx,
        "error",
        "relation-invalid",
        file,
        path,
        "relation needs a string id and name",
      );
    } else if (seen.has(relation.id)) {
      report(
        ctx,
        "error",
        "relation-duplicate",
        file,
        `${path}/id`,
        `duplicate relation id "${relation.id}"`,
      );
    }
    if (typeof relation.id === "string") {
      seen.add(relation.id);
    }
    if (
      typeof relation.groupId !== "string" ||
      !groupIds.has(relation.groupId)
    ) {
      report(
        ctx,
        "error",
        "unknown-relation-group",
        file,
        `${path}/groupId`,
        `unknown relation group "${String(relation.groupId)}"`,
      );
    }
    checkRelationStanding(ctx, file, path, relation);
    if (relation.labels !== undefined) {
      const labels = relation.labels;
      if (
        !isObject(labels) ||
        Object.entries(labels).some(
          ([tone, label]) =>
            !RELATION_TONES.includes(tone as RelationTone) ||
            typeof label !== "string" ||
            !label,
        )
      ) {
        report(
          ctx,
          "error",
          "relation-invalid",
          file,
          `${path}/labels`,
          `labels must map ${RELATION_TONES.join(", ")} to non-empty strings`,
        );
      } else if (RELATION_TONES.some((tone) => !(tone in labels))) {
        report(
          ctx,
          "warning",
          "relation-labels-incomplete",
          file,
          `${path}/labels`,
          "labels should name every tone, or a shift into a missing tone keeps the previous label",
        );
      }
    }
    if (
      relation.partyId !== undefined &&
      !ctx.parties.has(String(relation.partyId))
    ) {
      report(
        ctx,
        "error",
        "unknown-party",
        file,
        `${path}/partyId`,
        `unknown party "${String(relation.partyId)}"`,
      );
    }
    if (relation.bargaining !== undefined) {
      const bargaining = relation.bargaining;
      if (
        !isObject(bargaining) ||
        Object.entries(bargaining).some(
          ([tone, bonus]) =>
            !RELATION_TONES.includes(tone as RelationTone) ||
            typeof bonus !== "number",
        )
      ) {
        report(
          ctx,
          "error",
          "relation-invalid",
          file,
          `${path}/bargaining`,
          `bargaining must map ${RELATION_TONES.join(", ")} to numbers`,
        );
      } else if (relation.partyId === undefined) {
        report(
          ctx,
          "error",
          "relation-invalid",
          file,
          `${path}/bargaining`,
          "bargaining needs a partyId",
        );
      }
    }
  });
}

function readSideFiles(
  ctx: Context,
  playableSides: unknown,
  key: "politicalConfig" | "campaignEvents",
) {
  if (!isObject(playableSides)) {
    return [];
  }
  return Object.entries(playableSides).flatMap(([partyId, candidates]) =>
    isObject(candidates)
      ? Object.entries(candidates).flatMap(([candidateId, paths]) =>
          isObject(paths) && paths[key] !== undefined
            ? [
                {
                  side: `${partyId}/${candidateId}`,
                  partyId,
                  file: String(paths[key]),
                  data: readFile(
                    ctx,
                    paths[key],
                    "manifest.json",
                    `/files/playableSides/${partyId}/${candidateId}/${key}`,
                  ),
                },
              ]
            : [],
        )
      : [],
  );
}

export function validateCampaign(
  header: CampaignHeaderInput,
  source: CampaignSource,
): Diagnostic[] {
  const ctx: Context = {
    diagnostics: [],
    source,
    route: header.route,
    parties: new Set(),
    groups: new Set(defaultGroups.map((g) => g.id)),
    districts: new Set(),
    playableCandidates: new Set(),
    eventIds: new Set(),
    focusIds: new Set(),
    relationIds: new Set(),
    meterIds: new Set(),
    raceCandidates: new Map(),
    actionOptions: new Map(),
    issueIds: new Set(),
    dormantParties: new Set(),
    earlyEndings: new Set(),
    hasEndResults: false,
  };

  for (const banner of ["campaignBanner", "thinCampaignBanner"] as const) {
    if (header[banner]) {
      checkPublicAsset(
        ctx,
        "manifest.json",
        `/listing/${banner}`,
        `/images/${header.route}/${header[banner]}`,
      );
    }
  }

  const manifest = readFile(ctx, "manifest.json", "manifest.json", "");
  if (!isObject(manifest)) {
    if (manifest !== undefined) {
      report(
        ctx,
        "error",
        "manifest-invalid",
        "manifest.json",
        "",
        "manifest must be an object",
      );
    }
    return ctx.diagnostics;
  }
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(manifest.schemaVersion as number)) {
    report(
      ctx,
      "error",
      "schema-version-unsupported",
      "manifest.json",
      "/schemaVersion",
      `unsupported schemaVersion ${String(manifest.schemaVersion)}`,
    );
  }
  const files = manifest.files;
  if (!isObject(files)) {
    report(
      ctx,
      "error",
      "manifest-invalid",
      "manifest.json",
      "/files",
      "files must be an object",
    );
    return ctx.diagnostics;
  }

  const electionConfigFile = String(files.electionConfig);
  const regionsFile =
    files.regions === undefined
      ? undefined
      : {
          file: String(files.regions),
          data: readFile(ctx, files.regions, "manifest.json", "/files/regions"),
        };
  const sides = checkElectionConfig(
    ctx,
    electionConfigFile,
    readFile(
      ctx,
      files.electionConfig,
      "manifest.json",
      "/files/electionConfig",
    ),
    regionsFile,
  );
  readFile(
    ctx,
    files.voterEnvironmentConfig,
    "manifest.json",
    "/files/voterEnvironmentConfig",
  );
  const candidateListData = readFile(
    ctx,
    files.candidateListData,
    "manifest.json",
    "/files/candidateListData",
  );
  checkCandidateListData(
    ctx,
    String(files.candidateListData),
    candidateListData,
  );
  checkRegionCoverage(ctx, String(files.candidateListData), candidateListData);
  if (files.issues !== undefined) {
    checkIssues(
      ctx,
      String(files.issues),
      readFile(ctx, files.issues, "manifest.json", "/files/issues"),
    );
  }
  for (const optional of ["partyListData", "customPollsters"] as const) {
    if (files[optional] !== undefined) {
      readFile(ctx, files[optional], "manifest.json", `/files/${optional}`);
    }
  }
  if (files.customGroups !== undefined) {
    checkCustomGroups(
      ctx,
      String(files.customGroups),
      readFile(ctx, files.customGroups, "manifest.json", "/files/customGroups"),
    );
  }

  const politicalData =
    files.politicalConfig === undefined
      ? undefined
      : readFile(
          ctx,
          files.politicalConfig,
          "manifest.json",
          "/files/politicalConfig",
        );
  const politicalFiles: { file: string; data: unknown; side?: string }[] = [
    { file: String(files.politicalConfig), data: politicalData },
    ...readSideFiles(ctx, files.playableSides, "politicalConfig"),
  ];
  politicalFiles.forEach(({ data }) => collectPoliticalIds(ctx, data));

  const eventFiles: {
    file: string;
    data: unknown;
    side?: string;
    partyId?: string;
  }[] = [
    ...(files.campaignEvents === undefined
      ? []
      : [
          {
            file: String(files.campaignEvents),
            data: readFile(
              ctx,
              files.campaignEvents,
              "manifest.json",
              "/files/campaignEvents",
            ),
          },
        ]),
    ...readSideFiles(ctx, files.playableSides, "campaignEvents"),
  ];
  // A side's own event file replaces the campaign-wide one, so its questions
  // and political config may only refer to the events that side really runs.
  const campaignEventIds = new Set<string>();
  const sideEventIds = new Map<string, Set<string>>();
  eventFiles.forEach(({ data, side }) => {
    const ids = side ? new Set<string>() : campaignEventIds;
    if (side) {
      sideEventIds.set(side, ids);
    }
    if (Array.isArray(data)) {
      data.filter(isObject).forEach((event) => {
        if (typeof event.id === "string") {
          ids.add(event.id);
          ctx.eventIds.add(event.id);
        }
      });
    }
  });
  const eventIdsFor = (side: string) =>
    sideEventIds.get(side) ?? campaignEventIds;

  const allQuestions = new Map<string, Set<string>>();
  if (isObject(files.playableSides)) {
    checkPlayableSides(
      ctx,
      files.playableSides,
      sides,
      electionConfigFile,
      allQuestions,
      eventIdsFor,
    );
  }

  eventFiles.forEach(({ file, data, partyId }) =>
    checkCampaignEvents(
      ctx,
      file,
      data,
      allQuestions,
      partyId ? sides?.get(partyId)?.candidates : undefined,
    ),
  );

  // The campaign-wide political config is used by every side without its own,
  // so it may only refer to events that all of those sides run.
  const sidesWithOwnConfig = new Set(politicalFiles.map(({ side }) => side));
  const inheritingSides = isObject(files.playableSides)
    ? Object.entries(files.playableSides).flatMap(([partyId, candidates]) =>
        isObject(candidates)
          ? Object.keys(candidates)
              .map((candidateId) => `${partyId}/${candidateId}`)
              .filter((side) => !sidesWithOwnConfig.has(side))
          : [],
      )
    : [];
  const sharedEventIds =
    inheritingSides.length === 0
      ? ctx.eventIds
      : new Set(
          [...ctx.eventIds].filter((id) =>
            inheritingSides.every((side) => eventIdsFor(side).has(id)),
          ),
        );

  politicalFiles.forEach(({ file, data, side }) =>
    checkPoliticalConfig(
      ctx,
      file,
      data,
      allQuestions,
      side ? eventIdsFor(side) : sharedEventIds,
    ),
  );

  if (files.newspaper !== undefined) {
    checkNewspaper(
      ctx,
      String(files.newspaper),
      readFile(ctx, files.newspaper, "manifest.json", "/files/newspaper"),
      politicalFiles.some(
        ({ data }) =>
          isObject(data) &&
          getAvailableGameModes(data as PoliticalConfig).includes("strategic"),
      ),
      allQuestions,
    );
  }

  return ctx.diagnostics;
}

export function formatDiagnostic(campaignId: string, d: Diagnostic) {
  return `${d.severity.toUpperCase()} [${d.code}] ${campaignId}: ${d.file}${d.path ? ` ${d.path}` : ""} - ${d.message}`;
}
