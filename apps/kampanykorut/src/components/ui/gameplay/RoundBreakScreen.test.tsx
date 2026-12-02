import type { BargainingRow } from "@shared/domain";
import { fireEvent, render, screen } from "@testing-library/react";
import type { SecondRoundPlan } from "../../../logic/application/hooks/useSecondRoundPlan";
import { RoundBreakScreen } from "./RoundBreakScreen";

const parties = [
  { id: "a", name: "A", color: "#0a0" },
  { id: "b", name: "B", color: "#00a" },
];

const row: BargainingRow = {
  megyekod: 1,
  oevk: 2,
  name: "Baranya 2.",
  seat: "Pécs",
  rank: 3,
  lead: -12,
  choice: "ask:b",
  recommended: "withdraw",
  askable: ["b"],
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
    rows: [row],
    partners: [
      {
        party: "b",
        affinity: 60,
        offer: {
          theirs: [{ megyekod: 1, oevk: 2, party: "b" }],
          ours: [],
        },
        chance: 64,
        canAskMore: true,
        canGiveMore: false,
      },
    ],
    gains: { b: 2 },
    withdrawals: [],
    wonKeys: new Set(["1-1"]),
    mapResults: [],
    projectedWins: 12,
    districtCount: 20,
    withdrawCount: 0,
    askCount: 1,
    recommendedWithdrawCount: 1,
    recommendedAskCount: 0,
    isRecommended: false,
    cycle: vi.fn(),
    askMore: vi.fn(),
    askLess: vi.fn(),
    giveMore: vi.fn(),
    giveLess: vi.fn(),
    choose: vi.fn(),
    askOptions: vi.fn(() => [{ ...row, oevk: 3, name: "Baranya 3." }]),
    giveOptions: vi.fn(() => []),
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
      <RoundBreakScreen
        plan={p}
        parties={parties}
        districts={[]}
        capitalCity={[]}
        onContinue={onContinue}
      />,
    );
    expect(screen.getByTestId("statDecided").textContent).toContain("3 / 20");

    fireEvent.click(screen.getByTestId("roundBreakToBargain"));
    expect(screen.getByTestId("bargainMap")).toBeTruthy();
    expect(screen.getByTestId("projectedWins").textContent).toContain("12");
    expect(screen.getByTestId("planNow").textContent).toContain("1");

    fireEvent.click(screen.getByTestId("bargainView-list"));
    expect(screen.getAllByTestId("bargainRow")).toHaveLength(1);
    const cycle = screen.getByTestId("bargainCycle");
    expect(cycle.textContent).toContain("B");
    fireEvent.click(cycle);
    expect(p.cycle).toHaveBeenCalledWith(row);

    fireEvent.click(screen.getByTestId("roundBreakReset"));
    expect(p.reset).toHaveBeenCalled();

    expect(screen.getByTestId("dealGain").textContent).toBe("+2");
    expect(screen.getByTestId("dealAskValue").textContent).toBe("1");
    fireEvent.click(screen.getByTestId("dealAskMore"));
    expect(p.askMore).toHaveBeenCalledWith("b");
    expect(screen.getByTestId("dealGiveMore").hasAttribute("disabled")).toBe(
      true,
    );
    fireEvent.click(screen.getByTestId("dealSit"));
    expect(screen.getByTestId("negotiationTable")).toBeTruthy();
    expect(screen.getByTestId("tableTheirs").textContent).toContain(
      "Baranya 2.",
    );
    fireEvent.click(screen.getByText("Baranya 2."));
    expect(p.choose).toHaveBeenCalledWith(row, "stay");
    fireEvent.click(screen.getByText(/Baranya 3\./));
    expect(p.choose).toHaveBeenCalledWith(
      expect.objectContaining({ oevk: 3 }),
      "ask:b",
    );
    expect(screen.queryByTestId("handGive")).toBeNull();
    fireEvent.click(screen.getByTestId("dealOffer"));
    expect(p.propose).toHaveBeenCalledWith("b");

    fireEvent.click(screen.getByTestId("roundBreakContinue"));
    expect(onContinue).toHaveBeenCalled();
  });

  it("goes straight to the second round when there is nothing to bargain", () => {
    const onContinue = vi.fn();
    render(
      <RoundBreakScreen
        plan={plan({ rows: [], partners: [] })}
        parties={parties}
        districts={[]}
        capitalCity={[]}
        onContinue={onContinue}
      />,
    );
    expect(screen.queryByTestId("roundBreakToBargain")).toBeNull();
    fireEvent.click(screen.getByTestId("roundBreakContinue"));
    expect(onContinue).toHaveBeenCalled();
  });
});
