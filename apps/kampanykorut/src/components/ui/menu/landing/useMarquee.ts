import {
  type DragEvent,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

const SPEED_PX_PER_SECOND = 28;
const NUDGE_DURATION_MS = 450;
const DRAG_THRESHOLD_PX = 6;
export const MARQUEE_COPIES = 3;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

interface Nudge {
  from: number;
  to: number;
  start: number;
}

interface Drag {
  pointerId: number;
  startX: number;
  startOffset: number;
  moved: boolean;
}

export function useMarquee(
  trackRef: RefObject<HTMLElement | null>,
  itemCount: number,
) {
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const offset = useRef(0);
  const hovered = useRef(false);
  const focused = useRef(false);
  const nudge = useRef<Nudge | null>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);

  const loopWidth = useCallback(() => {
    const track = trackRef.current;
    return track ? track.scrollWidth / MARQUEE_COPIES : 0;
  }, [trackRef]);

  const cardWidth = useCallback(() => {
    const first = trackRef.current?.firstElementChild as HTMLElement | null;
    return first?.offsetWidth ?? 0;
  }, [trackRef]);

  const apply = useCallback(() => {
    const track = trackRef.current;
    const width = loopWidth();
    if (!track || width === 0) return;
    offset.current = ((offset.current % width) + width) % width;
    track.style.transform = `translate3d(${-offset.current}px, 0, 0)`;
  }, [trackRef, loopWidth]);

  useEffect(() => {
    if (itemCount === 0) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100) / 1000;
      last = now;
      const activeNudge = nudge.current;
      if (activeNudge) {
        const t = Math.min((now - activeNudge.start) / NUDGE_DURATION_MS, 1);
        offset.current =
          activeNudge.from +
          (activeNudge.to - activeNudge.from) * easeOutCubic(t);
        if (t === 1) nudge.current = null;
      } else if (
        playing &&
        !hovered.current &&
        !focused.current &&
        !drag.current
      ) {
        offset.current += SPEED_PX_PER_SECOND * dt;
      }
      apply();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [itemCount, playing, apply]);

  const step = (direction: 1 | -1) => {
    const size = cardWidth();
    const from = offset.current;
    const target = Math.round((from + direction * size) / size) * size;
    nudge.current = { from, to: target, start: performance.now() };
  };

  return {
    playing,
    togglePlaying: () => setPlaying((value) => !value),
    next: () => step(1),
    previous: () => step(-1),
    trackHandlers: {
      onPointerEnter: (event: PointerEvent) => {
        if (event.pointerType === "mouse") hovered.current = true;
      },
      onPointerLeave: () => {
        hovered.current = false;
      },
      onPointerDown: (event: PointerEvent) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        nudge.current = null;
        drag.current = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startOffset: offset.current,
          moved: false,
        };
      },
      onPointerMove: (event: PointerEvent) => {
        const active = drag.current;
        if (!active || active.pointerId !== event.pointerId) return;
        const dx = event.clientX - active.startX;
        if (!active.moved && Math.abs(dx) > DRAG_THRESHOLD_PX) {
          active.moved = true;
          (event.currentTarget as HTMLElement).setPointerCapture(
            event.pointerId,
          );
        }
        if (active.moved) offset.current = active.startOffset - dx;
      },
      onPointerUp: () => {
        suppressClick.current = drag.current?.moved ?? false;
        drag.current = null;
      },
      onPointerCancel: () => {
        drag.current = null;
      },
      onClickCapture: (event: MouseEvent) => {
        if (suppressClick.current) {
          event.preventDefault();
          event.stopPropagation();
          suppressClick.current = false;
        }
      },
      onDragStart: (event: DragEvent) => event.preventDefault(),
      onFocus: (event: FocusEvent) => {
        focused.current = true;
        const item = (event.target as HTMLElement).closest("li");
        if (item) offset.current = item.offsetLeft;
      },
      onBlur: () => {
        focused.current = false;
      },
    },
  };
}
