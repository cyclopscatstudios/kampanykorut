import type { RawParty } from "@shared/types";
import classNames from "classnames";
import { HATCH_ID, inkFor, mood, shortName } from "./bargaining.utils";

export function HatchPattern() {
  return (
    <pattern
      id={HATCH_ID}
      patternUnits="userSpaceOnUse"
      width="5"
      height="5"
      patternTransform="rotate(45)"
    >
      <rect width="5" height="5" fill="#334155" />
      <rect width="2" height="5" fill="#94a3b8" />
    </pattern>
  );
}

export function MoodFace({
  chance,
  size = 36,
}: {
  chance: number;
  size?: number;
}) {
  const { color } = mood(chance);
  const curve = Math.round((chance - 50) / 6);
  const frown = Math.max(0, -curve);
  const outer = 34 - frown / 2;
  const inner = 35 + frown / 3;
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
      <g fill="none" stroke={color} strokeLinecap="round">
        <circle cx="40" cy="40" r="34" strokeWidth="5" />
        <path
          d={`M27 ${outer} L36 ${inner} M44 ${inner} L53 ${outer}`}
          strokeWidth="4"
        />
        <path d={`M28 54 Q40 ${54 + curve} 52 54`} strokeWidth="5" />
      </g>
      <circle cx="31" cy="42" r="4" fill={color} />
      <circle cx="49" cy="42" r="4" fill={color} />
    </svg>
  );
}

export function PartyAvatar({
  info,
  fallback,
  className,
}: {
  info?: RawParty;
  fallback: string;
  className?: string;
}) {
  const color = info?.color ?? "#64748b";
  if (info?.leaderImageUri) {
    return (
      <img
        src={info.leaderImageUri}
        alt={info.leader ?? info.name}
        className={classNames("shrink-0 rounded-full object-cover", className)}
        style={{ backgroundColor: color }}
      />
    );
  }
  return (
    <div
      className={classNames(
        "flex shrink-0 items-center justify-center rounded-full font-extrabold",
        className,
      )}
      style={{ backgroundColor: color, color: inkFor(color) }}
    >
      {(info?.shortName ?? shortName(info?.name ?? fallback)).slice(0, 5)}
    </div>
  );
}
