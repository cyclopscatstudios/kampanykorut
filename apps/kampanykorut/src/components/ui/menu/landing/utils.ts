export function truncate(text: string, maxLength: number) {
  if (text.length <= maxLength) {
    return text;
  }
    const sliced = text.slice(0, maxLength);
    const lastSpace = sliced.lastIndexOf(" ");
    const boundary =
        lastSpace > maxLength * 0.6 ? sliced.slice(0, lastSpace) : sliced;
    return `${boundary.replace(/[\s,.;:!?–—-]+$/, "")}…`;
}
