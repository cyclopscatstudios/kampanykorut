import { fireEvent, render, screen } from "@testing-library/react";
import type { SecondRoundPlan } from "../../../logic/application/hooks/useSecondRoundPlan";
import { RoundBreakScreen } from "./RoundBreakScreen";

const parties = [
  { id: "a", name: "A", color: "#0a0" },
  { id: "b", name: "B", color: "#00a" },
];

const row = {
  megyekod: 1,
  oevk: 2,
  name: "Baranya 2.",
  rank: 3,
  recommended: true,
  withdrawn: true,
  shares: [{ party: "b", percent: 40 }],
};

function plan(overrides: Partial<SecondRoundPlan> = {}): SecondRoundPlan {
  return {
    player: "a",
    overview: {
      turnout: 65.1,
      districts: 20,
      decided: 3,
      won: 1,
      runoffs: 17,
      inRunoff: 2,
      threshold: 4,
      validTurnout: 50,
      qualify: 15,
      lists: [
        { party: "a", percent: 24.7, seats: 40, passed: true },
        { party: "b", percent: 3.2, seats: 0, passed: false },
      ],
      unfilled: 2,
    },
    counties: [
      {
        megyekod: 1,
        name: "Baranya",
        tiles: [
          { megyekod: 1, oevk: 1, status: "won" },
          { megyekod: 1, oevk: 2, status: "withdraw", row },
        ],
      },
    ],
    rows: [row],
    partners: [
      {
        party: "b",
        affinity: 60,
        partner: true,
        offer: {
          theirs: [{ megyekod: 1, oevk: 3, party: "b" }],
          ours: [{ megyekod: 1, oevk: 2, party: "a" }],
        },
        automatic: 0,
        sweeteners: 2,
        chance: { mutual: 95, oneSided: 45 },
      },
    ],
    withdrawals: [],
    projectedWins: 12,
    districtCount: 20,
    withdrawCount: 1,
    stayCount: 0,
    isRecommended: true,
    toggle: vi.fn(),
    reset: vi.fn(),
    propose: vi.fn(),
    ...overrides,
  };
}

describe("RoundBreakScreen", () => {
  it("moves from the first-round summary to the bargaining", () => {
    const p = plan();
    const onContinue = vi.fn();
    render(
      <RoundBreakScreen plan={p} parties={parties} onContinue={onContinue} />,
    );
    expect(screen.getByTestId("statDecided").textContent).toContain("3 / 20");

    fireEvent.click(screen.getByTestId("roundBreakToBargain"));
    expect(screen.getAllByTestId("bargainRow")).toHaveLength(1);
    expect(screen.getByTestId("projectedWins").textContent).toContain("12");

    fireEvent.click(screen.getByTestId("bargainToggle"));
    expect(p.toggle).toHaveBeenCalledWith(row);

    const tiles = screen.getAllByTestId("bargainTile");
    expect(tiles.map((tile) => tile.dataset.status)).toEqual([
      "won",
      "withdraw",
    ]);
    fireEvent.click(tiles[1]);
    expect(p.toggle).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByTestId("bargainTab-deal"));
    fireEvent.click(screen.getByTestId("dealOffer"));
    expect(p.propose).toHaveBeenCalledWith("b", "mutual", 0);

    fireEvent.click(screen.getByTestId("roundBreakContinue"));
    expect(onContinue).toHaveBeenCalled();
  });

  it("goes straight to the second round when there is nothing to bargain", () => {
    const onContinue = vi.fn();
    render(
      <RoundBreakScreen
        plan={plan({ rows: [], partners: [] })}
        parties={parties}
        onContinue={onContinue}
      />,
    );
    expect(screen.queryByTestId("roundBreakToBargain")).toBeNull();
    fireEvent.click(screen.getByTestId("roundBreakContinue"));
    expect(onContinue).toHaveBeenCalled();
  });
});
