import type { HistoryItem } from "@shared/types";

type TwoRoundResult = NonNullable<HistoryItem["results"]["twoRound"]>;
type District = TwoRoundResult["districts"][number];
type StoredTurn = Omit<HistoryItem, "results"> & {
  results: Omit<HistoryItem["results"], "twoRound"> & {
    twoRound?: Omit<TwoRoundResult, "districts"> & { districts: number[] };
  };
};
type StoredHistory = {
  version: 1;
  turns: StoredTurn[];
  districts: District[][];
};

export function readTurnHistory(value: string): HistoryItem[] {
  const stored = JSON.parse(value) as HistoryItem[] | StoredHistory;
  if (Array.isArray(stored)) {
    return stored;
  }
  const districts = stored.districts;
  return stored.turns.map((turn) => {
    const result = turn.results?.twoRound;
    if (!result) {
      return {
        ...turn,
        results: turn.results && { ...turn.results, twoRound: undefined },
      };
    }
    return {
      ...turn,
      results: {
        ...turn.results,
        twoRound: {
          ...result,
          districts: result.districts.map(
            (index, position) => districts[position][index],
          ),
        },
      },
    };
  });
}
