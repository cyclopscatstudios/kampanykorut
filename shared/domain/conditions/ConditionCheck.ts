import {
  CampaignState,
  Condition,
  ElectionConfig,
  GameMode,
  HistoryItem,
  Relation,
} from "@shared/types";
import { createConditionContext } from "./ConditionContext";
import {
  ConditionEvaluationError,
  evaluateCondition,
} from "./ConditionEvaluator";

export type Answers = Pick<HistoryItem, "questionId" | "answerId">[];

export function createConditionCheck(
  state: CampaignState,
  answers: Answers,
  electionConfig: ElectionConfig,
  relations?: Pick<Relation, "id" | "tone">[],
  gameMode?: GameMode,
): (condition?: Condition) => boolean {
  let context: ReturnType<typeof createConditionContext> | undefined;
  return (condition) => {
    if (!condition) {
      return false;
    }
    context ??= createConditionContext(
      state,
      answers,
      electionConfig,
      relations,
      gameMode,
    );
    try {
      return evaluateCondition(condition, context);
    } catch (error) {
      if (error instanceof ConditionEvaluationError) {
        return false;
      }
      throw error;
    }
  };
}
