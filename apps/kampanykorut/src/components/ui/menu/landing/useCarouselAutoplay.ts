import {
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
  type WheelEvent,
} from "react";

const AUTOPLAY_INTERVAL_MS = 4000;
const RESUME_AFTER_INTERACTION_MS = 8000;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

function stepWidth(track: HTMLElement) {
  const first = track.firstElementChild as HTMLElement | null;
  if (!first) return track.clientWidth;
  const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
  return first.offsetWidth + gap;
}

export function useCarouselAutoplay(
  trackRef: RefObject<HTMLElement | null>,
  itemCount: number,
) {
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [hovered, setHovered] = useState(false);
  const [interactedAt, setInteractedAt] = useState(0);
  const [edges, setEdges] = useState({ atStart: true, atEnd: false });
  const resumeTimer = useRef<number | undefined>(undefined);

  const updateEdges = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const maxScroll = track.scrollWidth - track.clientWidth;
    setEdges({
      atStart: track.scrollLeft <= 1,
      atEnd: track.scrollLeft >= maxScroll - 1,
    });
  }, [trackRef]);

  const scrollByStep = useCallback(
    (direction: 1 | -1, wrap = false) => {
      const track = trackRef.current;
      if (!track) return;
      const maxScroll = track.scrollWidth - track.clientWidth;
      if (wrap && direction === 1 && track.scrollLeft >= maxScroll - 1) {
        track.scrollTo({ left: 0, behavior: "smooth" });
        return;
      }
      track.scrollBy({
        left: direction * stepWidth(track),
        behavior: "smooth",
      });
    },
    [trackRef],
  );

  const markInteraction = useCallback(() => {
    setInteractedAt(Date.now());
    window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(
      () => setInteractedAt(0),
      RESUME_AFTER_INTERACTION_MS,
    );
  }, []);

  useEffect(() => () => window.clearTimeout(resumeTimer.current), []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    updateEdges();
    track.addEventListener("scroll", updateEdges, { passive: true });
    const observer = new ResizeObserver(updateEdges);
    observer.observe(track);
    return () => {
      track.removeEventListener("scroll", updateEdges);
      observer.disconnect();
    };
  }, [trackRef, updateEdges, itemCount]);

  const paused = !playing || hovered || interactedAt !== 0;

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      scrollByStep(1, true);
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [paused, scrollByStep]);

  return {
    playing,
    togglePlaying: () => setPlaying((value) => !value),
    next: () => {
      markInteraction();
      scrollByStep(1);
    },
    previous: () => {
      markInteraction();
      scrollByStep(-1);
    },
    edges,
    trackHandlers: {
      onPointerEnter: (event: PointerEvent) => {
        if (event.pointerType === "mouse") setHovered(true);
      },
      onPointerLeave: () => setHovered(false),
      onPointerDown: markInteraction,
      onWheel: (event: WheelEvent) => {
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) markInteraction();
      },
      onFocus: () => setHovered(true),
      onBlur: () => setHovered(false),
    },
  };
}
