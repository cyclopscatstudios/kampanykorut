export const HATCH_ID = "bargainHatch";
export const HATCH_FILL = `url(#${HATCH_ID})`;

export const keyOf = (row: { megyekod: number; oevk: number }) =>
  `${row.megyekod}-${row.oevk}`;

export function mood(chance: number) {
  if (chance >= 75) return { id: "eager", color: "#4ade80" } as const;
  if (chance >= 55) return { id: "leaning", color: "#a3e635" } as const;
  if (chance >= 35) return { id: "hesitant", color: "#fbbf24" } as const;
  return { id: "refuses", color: "#f87171" } as const;
}

export function inkFor(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#0f172a" : "#ffffff";
}

export function shortName(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  return words.length > 1
    ? words
        .slice(0, 3)
        .map((w) => w[0])
        .join("")
        .toUpperCase()
    : name.slice(0, 4).toUpperCase();
}
