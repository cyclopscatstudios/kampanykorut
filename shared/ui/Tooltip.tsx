import { useRef, useState } from "react";
import { createPortal } from "react-dom";

type TooltipPosition = "top" | "bottom" | "left" | "right";

const WARM_WINDOW_MS = 300;
let lastHiddenAt = 0;

const originByPosition: Record<TooltipPosition, string> = {
    top: "origin-bottom",
    bottom: "origin-top",
    left: "origin-right",
    right: "origin-left",
};

interface TooltipProps {
  children: React.ReactElement;
  content: React.ReactNode;
  delay?: number;
  position?: TooltipPosition;
  block?: boolean;
}

export function Tooltip({
  children,
  content,
  delay = 200,
  position = "top",
  block = false,
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
    const [instant, setInstant] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const show = () => {
    if (timeoutRef.current) return;

        const warm = Date.now() - lastHiddenAt < WARM_WINDOW_MS;

    timeoutRef.current = setTimeout(() => {
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;

      const offset = 8;

      let top = 0;
      let left = 0;

      switch (position) {
        case "top":
          top = rect.top - offset;
          left = rect.left + rect.width / 2;
          break;
        case "bottom":
          top = rect.bottom + offset;
          left = rect.left + rect.width / 2;
          break;
        case "left":
          top = rect.top + rect.height / 2;
          left = rect.left - offset;
          break;
        case "right":
          top = rect.top + rect.height / 2;
          left = rect.right + offset;
          break;
      }

      setCoords({ top, left });
            setInstant(warm);
      setVisible(true);
        }, warm ? 0 : delay);
  };

  const hide = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
        if (visible) lastHiddenAt = Date.now();
    setVisible(false);
  };

  const getTransform = () => {
    switch (position) {
      case "top":
        return "translate(-50%, -100%)";
      case "bottom":
        return "translate(-50%, 0)";
      case "left":
        return "translate(-100%, -50%)";
      case "right":
        return "translate(0, -50%)";
    }
  };

  return (
    <>
      <div
        ref={ref}
        className={block ? "block" : "inline-block"}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {children}
      </div>

      {visible &&
        createPortal(
          <div
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              transform: getTransform(),
              zIndex: 9999,
            }}
                        className="pointer-events-none"
          >
                        <div
                            className={`rounded-md border border-[#4462aa] bg-[#161e30] px-2 py-1 text-sm text-slate-100 shadow-lg transition-[opacity,scale] ease-out-strong starting:scale-97 starting:opacity-0 ${originByPosition[position]} ${instant ? "duration-0" : "duration-125"}`}
                        >
              {content}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
