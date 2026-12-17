import { createConditionContext } from "@shared/domain/conditions/ConditionContext";
import { evaluateCondition } from "@shared/domain/conditions/ConditionEvaluator";
import { createLogger } from "@shared/logger";
import {
  CampaignEvent,
  CampaignEventEffect,
  CampaignState,
  ElectionConfig,
  GameMode,
  HistoryItem,
  Relation,
} from "@shared/types";
import { injectable } from "tsyringe";
import { getCampaignEventState } from "./CampaignStateAccess";

const log = createLogger("CampaignEventEngine");

export type ApplyEventEffects = (
  state: CampaignState,
  effects: CampaignEventEffect[],
) => CampaignState;

@injectable()
export class CampaignEventEngine {
  run(
    events: CampaignEvent[],
    state: CampaignState,
    answers: Pick<HistoryItem, "questionId" | "answerId">[],
    electionConfig: ElectionConfig,
    applyEffects: ApplyEventEffects,
    relations?: Pick<Relation, "id" | "tone">[],
    gameMode?: GameMode,
  ): CampaignState {
    let current = state;

    for (const event of this.order(events)) {
      const { triggeredEventIds } = getCampaignEventState(current);
      const once = event.once ?? true;
      if (once && triggeredEventIds.includes(event.id)) {
        continue;
      }

      const context = createConditionContext(
        current,
        answers,
        electionConfig,
        relations,
        gameMode,
      );
      const branch = event.conditions.find((b) =>
        evaluateCondition(b.if, context),
      );
      if (!branch) {
        continue;
      }

      log.info("Campaign event triggered", {
        eventId: event.id,
        turn: current.turn,
      });

      const applied = branch.effects.length
        ? applyEffects(current, branch.effects)
        : current;
      current = this.record(applied, event);
    }

    return current;
  }

  private order(events: CampaignEvent[]): CampaignEvent[] {
    return events
      .map((event, index) => ({ event, index }))
      .sort(
        (a, b) =>
          (b.event.priority ?? 0) - (a.event.priority ?? 0) ||
          a.index - b.index,
      )
      .map(({ event }) => event);
  }

  private record(state: CampaignState, event: CampaignEvent): CampaignState {
    const { triggeredEventIds, pendingAnnouncementIds, triggeredAtTurn } =
      getCampaignEventState(state);
    const isFirstTrigger = !triggeredEventIds.includes(event.id);
    return {
      ...state,
      campaignEvents: {
        triggeredAtTurn: isFirstTrigger
          ? { ...triggeredAtTurn, [event.id]: state.turn }
          : triggeredAtTurn,
        triggeredEventIds: isFirstTrigger
          ? [...triggeredEventIds, event.id]
          : triggeredEventIds,
        pendingAnnouncementIds:
          event.announcement && isFirstTrigger
            ? [...pendingAnnouncementIds, event.id]
            : pendingAnnouncementIds,
      },
    };
  }
}
