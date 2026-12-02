export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export type BubbleSide = "top" | "bottom" | "left" | "right" | "over";

export interface BubblePlacement {
  top: number;
  left: number;
  side: BubbleSide;
  // Where the arrow sits along the bubble's edge facing the target.
  arrowOffset: number;
}

const GAP = 14;
const MARGIN = 12;
const ARROW_INSET = 22;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

// Tall targets (a long list) are cut to the visible part before placing.
export function clipToViewport(target: Box, viewport: Size): Box {
  const top = clamp(target.top, 0, viewport.height);
  const left = clamp(target.left, 0, viewport.width);
  const bottom = clamp(target.top + target.height, 0, viewport.height);
  const right = clamp(target.left + target.width, 0, viewport.width);
  return { top, left, width: right - left, height: bottom - top };
}

// Below, above, right, left: the first side with room for the whole bubble.
// With no room anywhere the bubble covers the target's lower part.
export function placeBubble(
  target: Box,
  bubble: Size,
  viewport: Size,
): BubblePlacement {
  const t = clipToViewport(target, viewport);
  const centerX = t.left + t.width / 2;
  const centerY = t.top + t.height / 2;
  const below = viewport.height - (t.top + t.height);
  const above = t.top;
  const right = viewport.width - (t.left + t.width);
  const left = t.left;
  const needY = bubble.height + GAP + MARGIN;
  const needX = bubble.width + GAP + MARGIN;

  const horizontal = (side: "top" | "bottom", top: number) => {
    const x = clamp(
      centerX - bubble.width / 2,
      MARGIN,
      viewport.width - bubble.width - MARGIN,
    );
    return {
      side,
      top,
      left: x,
      arrowOffset: clamp(centerX - x, ARROW_INSET, bubble.width - ARROW_INSET),
    };
  };
  const vertical = (side: "left" | "right", x: number) => {
    const y = clamp(
      centerY - bubble.height / 2,
      MARGIN,
      viewport.height - bubble.height - MARGIN,
    );
    return {
      side,
      top: y,
      left: x,
      arrowOffset: clamp(centerY - y, ARROW_INSET, bubble.height - ARROW_INSET),
    };
  };

  if (below >= needY) return horizontal("bottom", t.top + t.height + GAP);
  if (above >= needY) return horizontal("top", t.top - GAP - bubble.height);
  if (right >= needX) return vertical("right", t.left + t.width + GAP);
  if (left >= needX) return vertical("left", t.left - GAP - bubble.width);

  return {
    side: "over",
    top: clamp(
      viewport.height - bubble.height - MARGIN,
      MARGIN,
      viewport.height - bubble.height - MARGIN,
    ),
    left: clamp(
      centerX - bubble.width / 2,
      MARGIN,
      viewport.width - bubble.width - MARGIN,
    ),
    arrowOffset: 0,
  };
}
