import type { RaceView } from "@shared/domain";

export const standingStyle: Record<RaceView["standing"], string> = {
  lead: "bg-green-600/20 text-green-300",
  tight: "bg-amber-400/16 text-amber-200",
  behind: "bg-red-600/20 text-red-300",
};
