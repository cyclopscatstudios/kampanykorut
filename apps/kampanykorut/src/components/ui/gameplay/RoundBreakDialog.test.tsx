import { fireEvent, render, screen } from "@testing-library/react";
import type { SecondRoundPlan } from "../../../logic/application/hooks/useSecondRoundPlan";
import { RoundBreakDialog } from "./RoundBreakDialog";

const summary = { decided: 3, won: 1, runoffs: 2, withdrawals: 1 };
const parties = [
  { id: "a", name: "A", color: "#0a0" },
  { id: "b", name: "B", color: "#00a" },
];

function plan(overrides: Partial<SecondRoundPlan> = {}): SecondRoundPlan {
  return {
    rows: [
      {
        megyekod: 1,
        oevk: 2,
        name: "Baranya 2.",
        rank: 3,
        recommended: true,
        withdrawn: true,
        shares: [
          { party: "b", percent: 40 },
          { party: "a", percent: 20 },
        ],
      },
    ],
    partners: [
      {
        party: "b",
        affinity: 60,
        partner: true,
        offer: {
          theirs: [{ megyekod: 1, oevk: 3, party: "b" }],
          ours: [{ megyekod: 1, oevk: 2, party: "a" }],
        },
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

describe("RoundBreakDialog", () => {
  it("moves from the summary to the bargaining", () => {
    const p = plan();
    const onContinue = vi.fn();
    render(
      <RoundBreakDialog
        open
        summary={summary}
        plan={p}
        parties={parties}
        onContinue={onContinue}
      />,
    );
    fireEvent.click(screen.getByTestId("roundBreakToBargain"));
    expect(screen.getAllByTestId("bargainRow")).toHaveLength(1);
    expect(screen.getByTestId("projectedWins").textContent).toContain("12");

    fireEvent.click(screen.getByTestId("bargainToggle"));
    expect(p.toggle).toHaveBeenCalledWith(p.rows[0]);

    fireEvent.click(screen.getByTestId("bargainTab-deal"));
    fireEvent.click(screen.getByTestId("dealOffer"));
    expect(p.propose).toHaveBeenCalledWith("b", "mutual");

    fireEvent.click(screen.getByTestId("roundBreakContinue"));
    expect(onContinue).toHaveBeenCalled();
  });

  it("goes straight to the second round when there is nothing to bargain", () => {
    const onContinue = vi.fn();
    render(
      <RoundBreakDialog
        open
        summary={summary}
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
