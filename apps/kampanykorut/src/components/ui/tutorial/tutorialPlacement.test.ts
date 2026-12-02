import { describe, expect, it } from "vitest";
import { clipToViewport, placeBubble } from "./tutorialPlacement";

const viewport = { width: 1280, height: 800 };
const bubble = { width: 320, height: 180 };

describe("placeBubble", () => {
  it("puts the bubble under a header button and points the arrow at it", () => {
    const placement = placeBubble(
      { top: 10, left: 600, width: 80, height: 40 },
      bubble,
      viewport,
    );
    expect(placement.side).toBe("bottom");
    expect(placement.top).toBe(64);
    expect(placement.left + placement.arrowOffset).toBe(640);
  });

  it("goes above a target at the bottom of the screen", () => {
    const placement = placeBubble(
      { top: 700, left: 1000, width: 220, height: 50 },
      bubble,
      viewport,
    );
    expect(placement.side).toBe("top");
    expect(placement.top).toBe(700 - 14 - 180);
    expect(placement.left).toBe(1280 - 320 - 12);
  });

  it("goes beside a large target that leaves no room above or below", () => {
    const placement = placeBubble(
      { top: 110, left: 120, width: 700, height: 600 },
      bubble,
      viewport,
    );
    expect(placement.side).toBe("right");
    expect(placement.left).toBe(834);
  });

  it("covers the target when no side has room", () => {
    const placement = placeBubble(
      { top: 0, left: 0, width: 390, height: 844 },
      bubble,
      { width: 390, height: 844 },
    );
    expect(placement.side).toBe("over");
    expect(placement.top).toBe(844 - 180 - 12);
  });

  it("keeps the arrow away from the bubble's corners", () => {
    const placement = placeBubble(
      { top: 10, left: 1240, width: 30, height: 30 },
      bubble,
      viewport,
    );
    expect(placement.arrowOffset).toBeLessThanOrEqual(320 - 22);
  });
});

describe("clipToViewport", () => {
  it("cuts a long list to its visible part", () => {
    expect(
      clipToViewport(
        { top: 200, left: 0, width: 390, height: 2000 },
        {
          width: 390,
          height: 844,
        },
      ),
    ).toEqual({ top: 200, left: 0, width: 390, height: 644 });
  });
});
