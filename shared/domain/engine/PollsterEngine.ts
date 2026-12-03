import { defaultPollsters as DEFAULT_POLLSTERS } from "@shared/domain/defaults/DefaultPollsters";
import { MandateCalculator } from "@shared/domain/results/MandateCalculator";
import { createLogger } from "@shared/logger";
import { CampaignState } from "@shared/types";
import { Pollster } from "@shared/types/pollsters";
import { injectable } from "tsyringe";

const log = createLogger("PollsterEngine");

export const AGGREGATE_POLLSTER_ID = "aggregate";
const ALL_POLLSTER_IDS = "all_pollsters";

@injectable()
export class PollsterEngine {
  private pollsters: Pollster[] = [];

  constructor(private mandateCalculator: MandateCalculator) {
    log.debug("pollsterEngine initialized");
  }

  configure(customPollsters?: Pollster[]) {
    const excludeDefaults = customPollsters?.some(
      (p) => p.id === ALL_POLLSTER_IDS && p.exclude,
    );
    const pollsters = new Map(
      excludeDefaults ? [] : DEFAULT_POLLSTERS.map((p) => [p.id, p]),
    );

    if (customPollsters) {
      log.debug("configuring PollsterEngine with custom pollsters", {
        customPollsters,
      });

      for (const pollster of customPollsters) {
        if (pollster.id === ALL_POLLSTER_IDS) continue;
        if (pollster.exclude) {
          pollsters.delete(pollster.id);
        } else {
          pollsters.set(pollster.id, pollster);
        }
      }
    }

    this.pollsters = [...pollsters.values()];
  }

  getPollsters() {
    return this.pollsters;
  }

  getPolls(state: CampaignState) {
    const percentages = this.getActualPercentages(state);

    if (!percentages) {
      log.error("cannot get polls, missing actual results percentages");
      return;
    }
    if (this.pollsters.length === 0) {
      log.error("cannot get polls, no pollsters configured");
      return;
    }

    const partyIds = Object.keys(percentages.candidateListResults).filter(
      (k) => k !== "_total",
    );
    const differences: Record<string, number> = {};

    for (const partyId of partyIds) {
      const pollsterDiffs = this.pollsters.map((pollster) => {
        const estimate = this.normalizeResults(
          this.applyMarginErrors(percentages.candidateListResults, pollster),
        );
        return (
          (estimate?.[partyId] ?? 0) -
          (percentages.candidateListResults[partyId] ?? 0)
        );
      });
      differences[partyId] =
        (pollsterDiffs.reduce((acc, d) => acc + d, 0) / pollsterDiffs.length) *
        100;
    }

    log.info("PollsterEngine provided poll results", { differences });

    return differences;
  }

  getPollsByPollsterId(pollsterId: string, state: CampaignState) {
    if (pollsterId === AGGREGATE_POLLSTER_ID) {
      const differences = this.getPolls(state);
      if (!differences) return undefined;
      return { id: pollsterId, differences };
    }
    const percentages = this.getActualPercentages(state);
    const pollster = this.pollsters.find((p) => p.id === pollsterId);
    if (!pollster) {
      log.error("pollster not found for id", { pollsterId });
      return;
    }
    if (!percentages) {
      log.error("cannot get polls, missing actual results percentages");
      return;
    }
    const pollEstimate = this.normalizeResults(
      this.applyMarginErrors(percentages.candidateListResults, pollster),
    );
    const differences: Record<string, number> = {};
    for (const partyId in pollEstimate) {
      if (partyId === "_total") {
        continue;
      }
      differences[partyId] =
        (pollEstimate[partyId] -
          (percentages.candidateListResults[partyId] ?? 0)) *
        100;
    }
    return {
      id: pollsterId,
      differences,
    };
  }

  private getActualPercentages(state: CampaignState) {
    if (!state.candidateListData) {
      return undefined;
    }
    const totals = this.mandateCalculator.sumPartyTotals(
      state.candidateListData,
    );
    return {
      candidateListResults: this.mandateCalculator.calculatePercentages(totals),
    };
  }

  private normalizeResults(results?: Record<string, number>) {
    if (!results) {
      return;
    }
    const normalized = { ...results };
    const total = Object.values(normalized).reduce((sum, v) => sum + v, 0);
    if (total > 0) {
      for (const partyId in normalized) {
        normalized[partyId] /= total;
      }
    }
    normalized._total = Object.entries(normalized)
      .filter(([key]) => key !== "_total")
      .reduce((sum, [, v]) => sum + v, 0);
    return normalized;
  }

  private getBiasResults(pollster: Pollster) {
    return pollster.bias?.find((b) => b.type === "result")?.partyBias ?? {};
  }

  private applyMarginErrors(
    percentages: Record<string, number>,
    pollster: Pollster,
  ) {
    const bias = this.getBiasResults(pollster);
    if (!pollster.errorMargin) {
      return;
    }
    const globalError =
      this.getRandomMargin(
        -pollster.errorMargin?.max,
        pollster.errorMargin?.max,
      ) / 100;
    const results: Record<string, number> = {};

    for (const partyId in percentages) {
      if (partyId === "_total") {
        continue;
      }

      const actual = percentages[partyId];
      const biasPoints = (bias[partyId] ?? 0) / 100;

      const localNoise =
        this.getRandomMargin(
          -pollster.errorMargin.max / 4,
          pollster.errorMargin.max / 4,
        ) / 100;

      let value = actual;

      value += biasPoints;
      value *= 1 + globalError;
      value *= 1 + localNoise;

      results[partyId] = Math.max(0, value);
    }

    return results;
  }

  private getRandomMargin(min: number, max: number) {
    return Math.random() * (max - min) + min;
  }
}
