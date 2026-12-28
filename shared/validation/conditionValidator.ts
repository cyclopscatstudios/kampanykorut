import { GAME_MODES, GameMode } from "@shared/types";

export interface ConditionReferences {
  questions?: Map<string, Set<string>>;
  candidateIds?: Set<string>;
  playerCandidateIds?: Set<string>;
  eventIds?: Set<string>;
  focusIds?: Set<string>;
  relationIds?: Set<string>;
  meterIds?: Set<string>;
  raceIds?: Set<string>;
  actionOptions?: Map<string, Set<string>>;
  issueIds?: Set<string>;
}

export interface ConditionIssue {
  code: string;
  path: string;
  message: string;
}

const OPERATORS = ["<", "<=", ">", ">="];
const STATUSES = ["active", "inactive", "dormant"];
const TONES = ["good", "calm", "tense", "bad"];
const FOCUS_OUTCOMES = ["completed", "failed"];
const METER_OUTCOMES = ["hit", "miss", "open"];
const RACE_OUTCOMES = ["won", "lost"];
const COMBINATORS = ["and", "or", "not"] as const;

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonNegativeInteger = (value: unknown) =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

const isPositiveInteger = (value: unknown) =>
  isNonNegativeInteger(value) && (value as number) > 0;

const isShare = (value: unknown) =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 1;

export function validateCondition(
  condition: unknown,
  refs: ConditionReferences = {},
  path = "",
): ConditionIssue[] {
  const issues: ConditionIssue[] = [];
  check(condition, refs, path, issues);
  return issues;
}

function check(
  condition: unknown,
  refs: ConditionReferences,
  path: string,
  issues: ConditionIssue[],
) {
  const issue = (code: string, at: string, message: string) =>
    issues.push({ code, path: at, message });

  if (!isObject(condition)) {
    issue("condition-invalid", path, "condition must be an object");
    return;
  }

  const keys = [
    ...COMBINATORS.filter((key) => key in condition),
    ...("type" in condition ? ["type"] : []),
  ];
  if (keys.length !== 1) {
    issue(
      "condition-invalid",
      path,
      "condition must have exactly one of and, or, not, type",
    );
    return;
  }

  if ("and" in condition || "or" in condition) {
    const key = "and" in condition ? "and" : "or";
    const children = condition[key];
    if (!Array.isArray(children) || children.length === 0) {
      issue(
        "condition-invalid",
        `${path}/${key}`,
        `${key} must be a non-empty array`,
      );
      return;
    }
    children.forEach((child, i) =>
      check(child, refs, `${path}/${key}/${i}`, issues),
    );
    return;
  }

  if ("not" in condition) {
    check(condition.not, refs, `${path}/not`, issues);
    return;
  }

  switch (condition.type) {
    case "turn": {
      const { min, max } = condition;
      if (min === undefined && max === undefined) {
        issue("condition-invalid", path, "turn needs min, max or both");
      }
      for (const [key, value] of Object.entries({ min, max })) {
        if (value !== undefined && !isNonNegativeInteger(value)) {
          issue(
            "condition-invalid",
            `${path}/${key}`,
            `${key} must be a non-negative integer`,
          );
        }
      }
      if (
        isNonNegativeInteger(min) &&
        isNonNegativeInteger(max) &&
        (min as number) > (max as number)
      ) {
        issue("condition-invalid", path, "min must not be greater than max");
      }
      return;
    }
    case "candidate-support":
      checkCandidate(condition.candidateId, refs, `${path}/candidateId`, issue);
      if (!OPERATORS.includes(String(condition.operator))) {
        issue(
          "condition-invalid",
          `${path}/operator`,
          `operator must be one of ${OPERATORS.join(", ")}`,
        );
      }
      if (!isShare(condition.value)) {
        issue(
          "condition-invalid",
          `${path}/value`,
          "value must be a share between 0 and 1",
        );
      }
      return;
    case "candidate-rank": {
      checkCandidate(condition.candidateId, refs, `${path}/candidateId`, issue);
      const { min, max, minGapBehind, maxGapBehind } = condition;
      if (min === undefined && max === undefined) {
        issue(
          "condition-invalid",
          path,
          "candidate-rank needs min, max or both",
        );
      }
      for (const [key, value] of Object.entries({ min, max })) {
        if (value !== undefined && !isPositiveInteger(value)) {
          issue(
            "condition-invalid",
            `${path}/${key}`,
            `${key} must be a positive integer`,
          );
        }
      }
      if (
        isPositiveInteger(min) &&
        isPositiveInteger(max) &&
        (min as number) > (max as number)
      ) {
        issue("condition-invalid", path, "min must not be greater than max");
      }
      for (const [key, value] of Object.entries({
        minGapBehind,
        maxGapBehind,
      })) {
        if (value !== undefined && !isShare(value)) {
          issue(
            "condition-invalid",
            `${path}/${key}`,
            `${key} must be a share between 0 and 1`,
          );
        }
      }
      if (
        isShare(minGapBehind) &&
        isShare(maxGapBehind) &&
        (minGapBehind as number) > (maxGapBehind as number)
      ) {
        issue(
          "condition-invalid",
          path,
          "minGapBehind must not be greater than maxGapBehind",
        );
      }
      return;
    }
    case "candidate-status":
      checkCandidate(condition.candidateId, refs, `${path}/candidateId`, issue);
      if (!STATUSES.includes(String(condition.status))) {
        issue(
          "condition-invalid",
          `${path}/status`,
          `status must be one of ${STATUSES.join(", ")}`,
        );
      }
      return;
    case "player-candidate":
      checkCandidate(
        condition.candidateId,
        {
          candidateIds:
            refs.playerCandidateIds && refs.candidateIds
              ? new Set([...refs.candidateIds, ...refs.playerCandidateIds])
              : (refs.playerCandidateIds ?? refs.candidateIds),
        },
        `${path}/candidateId`,
        issue,
      );
      return;
    case "answer-selected": {
      const questionId = String(condition.questionId);
      const answers = refs.questions?.get(questionId);
      if (typeof condition.questionId !== "string") {
        issue(
          "condition-invalid",
          `${path}/questionId`,
          "questionId must be a string",
        );
      } else if (refs.questions && !answers) {
        issue(
          "unknown-question",
          `${path}/questionId`,
          `unknown question "${questionId}"`,
        );
      }
      if (typeof condition.answerId !== "string") {
        issue(
          "condition-invalid",
          `${path}/answerId`,
          "answerId must be a string",
        );
      } else if (answers && !answers.has(condition.answerId)) {
        issue(
          "unknown-answer",
          `${path}/answerId`,
          `question "${questionId}" has no answer "${condition.answerId}"`,
        );
      }
      return;
    }
    case "event-triggered":
      if (typeof condition.eventId !== "string") {
        issue(
          "condition-invalid",
          `${path}/eventId`,
          "eventId must be a string",
        );
      } else if (refs.eventIds && !refs.eventIds.has(condition.eventId)) {
        issue(
          "unknown-event",
          `${path}/eventId`,
          `unknown event "${condition.eventId}"`,
        );
      }
      return;
    case "focus-selected":
      if (typeof condition.focusId !== "string") {
        issue(
          "condition-invalid",
          `${path}/focusId`,
          "focusId must be a string",
        );
      } else if (refs.focusIds && !refs.focusIds.has(condition.focusId)) {
        issue(
          "unknown-focus",
          `${path}/focusId`,
          `unknown focus "${condition.focusId}"`,
        );
      }
      return;
    case "focus-status":
      if (typeof condition.focusId !== "string") {
        issue(
          "condition-invalid",
          `${path}/focusId`,
          "focusId must be a string",
        );
      } else if (refs.focusIds && !refs.focusIds.has(condition.focusId)) {
        issue(
          "unknown-focus",
          `${path}/focusId`,
          `unknown focus "${condition.focusId}"`,
        );
      }
      if (
        typeof condition.status !== "string" ||
        !FOCUS_OUTCOMES.includes(condition.status)
      ) {
        issue(
          "condition-invalid",
          `${path}/status`,
          `status must be one of ${FOCUS_OUTCOMES.join(", ")}`,
        );
      }
      return;
    case "action-selected": {
      if (typeof condition.actionId !== "string") {
        issue(
          "condition-invalid",
          `${path}/actionId`,
          "actionId must be a string",
        );
        return;
      }
      const options = refs.actionOptions?.get(condition.actionId);
      if (refs.actionOptions && !options) {
        issue(
          "unknown-action",
          `${path}/actionId`,
          `unknown action "${condition.actionId}"`,
        );
      } else if (
        condition.optionId !== undefined &&
        (typeof condition.optionId !== "string" ||
          (options && !options.has(condition.optionId)))
      ) {
        issue(
          "unknown-action",
          `${path}/optionId`,
          `unknown option "${String(condition.optionId)}" of action "${condition.actionId}"`,
        );
      }
      return;
    }
    case "race": {
      if (typeof condition.raceId !== "string") {
        issue("condition-invalid", `${path}/raceId`, "raceId must be a string");
      } else if (refs.raceIds && !refs.raceIds.has(condition.raceId)) {
        issue(
          "unknown-race",
          `${path}/raceId`,
          `unknown race "${condition.raceId}"`,
        );
      }
      const { min, max, outcome } = condition;
      if (min === undefined && max === undefined && outcome === undefined) {
        issue("condition-invalid", path, "race needs min, max or outcome");
      }
      for (const [key, value] of Object.entries({ min, max })) {
        if (
          value !== undefined &&
          (typeof value !== "number" || !Number.isFinite(value))
        ) {
          issue(
            "condition-invalid",
            `${path}/${key}`,
            `${key} must be a number`,
          );
        }
      }
      if (
        outcome !== undefined &&
        (typeof outcome !== "string" || !RACE_OUTCOMES.includes(outcome))
      ) {
        issue(
          "condition-invalid",
          `${path}/outcome`,
          `outcome must be one of ${RACE_OUTCOMES.join(", ")}`,
        );
      }
      return;
    }
    case "meter": {
      if (typeof condition.meterId !== "string") {
        issue(
          "condition-invalid",
          `${path}/meterId`,
          "meterId must be a string",
        );
      } else if (refs.meterIds && !refs.meterIds.has(condition.meterId)) {
        issue(
          "unknown-meter",
          `${path}/meterId`,
          `unknown meter "${condition.meterId}"`,
        );
      }
      const { min, max, outcome } = condition;
      if (min === undefined && max === undefined && outcome === undefined) {
        issue("condition-invalid", path, "meter needs min, max or outcome");
      }
      for (const [key, value] of Object.entries({ min, max })) {
        if (
          value !== undefined &&
          (typeof value !== "number" || !Number.isFinite(value))
        ) {
          issue(
            "condition-invalid",
            `${path}/${key}`,
            `${key} must be a number`,
          );
        }
      }
      if (typeof min === "number" && typeof max === "number" && min > max) {
        issue("condition-invalid", path, "min must not exceed max");
      }
      if (
        outcome !== undefined &&
        (typeof outcome !== "string" || !METER_OUTCOMES.includes(outcome))
      ) {
        issue(
          "condition-invalid",
          `${path}/outcome`,
          `outcome must be one of ${METER_OUTCOMES.join(", ")}`,
        );
      }
      return;
    }
    case "issue-position": {
      if (typeof condition.issueId !== "string") {
        issue(
          "condition-invalid",
          `${path}/issueId`,
          "issueId must be a string",
        );
      } else if (refs.issueIds && !refs.issueIds.has(condition.issueId)) {
        issue(
          "unknown-issue",
          `${path}/issueId`,
          `unknown issue "${condition.issueId}"`,
        );
      }
      if (condition.party !== undefined) {
        checkCandidate(condition.party, refs, `${path}/party`, issue);
      }
      const { min, max } = condition;
      if (min === undefined && max === undefined) {
        issue(
          "condition-invalid",
          path,
          "issue-position needs min, max or both",
        );
      }
      for (const [key, value] of Object.entries({ min, max })) {
        if (
          value !== undefined &&
          (typeof value !== "number" || value < -2 || value > 2)
        ) {
          issue(
            "condition-invalid",
            `${path}/${key}`,
            `${key} must be a number between -2 and 2`,
          );
        }
      }
      if (typeof min === "number" && typeof max === "number" && min > max) {
        issue("condition-invalid", path, "min must not exceed max");
      }
      return;
    }
    case "relation":
      if (typeof condition.relationId !== "string") {
        issue(
          "condition-invalid",
          `${path}/relationId`,
          "relationId must be a string",
        );
      } else if (
        refs.relationIds &&
        !refs.relationIds.has(condition.relationId)
      ) {
        issue(
          "unknown-relation",
          `${path}/relationId`,
          `unknown relation "${condition.relationId}"`,
        );
      }
      if (
        !Array.isArray(condition.tone) ||
        condition.tone.length === 0 ||
        condition.tone.some(
          (tone) => typeof tone !== "string" || !TONES.includes(tone),
        )
      ) {
        issue(
          "condition-invalid",
          `${path}/tone`,
          `tone must be a non-empty array of ${TONES.join(", ")}`,
        );
      }
      return;
    case "coalition-partner":
      checkCandidate(condition.partyId, refs, `${path}/partyId`, issue);
      return;
    case "list-threshold":
      checkCandidate(condition.partyId, refs, `${path}/partyId`, issue);
      if (typeof condition.passed !== "boolean") {
        issue(
          "condition-invalid",
          `${path}/passed`,
          "passed must be a boolean",
        );
      }
      return;
    case "game-mode":
      if (
        typeof condition.mode !== "string" ||
        !GAME_MODES.includes(condition.mode as GameMode)
      ) {
        issue(
          "condition-invalid",
          `${path}/mode`,
          `mode must be one of ${GAME_MODES.join(", ")}`,
        );
      }
      return;
    default:
      issue(
        "condition-type-unknown",
        `${path}/type`,
        `unknown condition type "${String(condition.type)}"`,
      );
  }
}

function checkCandidate(
  candidateId: unknown,
  refs: ConditionReferences,
  path: string,
  issue: (code: string, at: string, message: string) => void,
) {
  if (typeof candidateId !== "string") {
    issue("condition-invalid", path, "candidateId must be a string");
  } else if (refs.candidateIds && !refs.candidateIds.has(candidateId)) {
    issue("unknown-candidate", path, `unknown candidate "${candidateId}"`);
  }
}
