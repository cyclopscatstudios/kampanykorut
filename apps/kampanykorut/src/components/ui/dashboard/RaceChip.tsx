import type { RaceView } from "@shared/domain";
import { Icon } from "@shared/ui/Icon";
import { Tooltip } from "@shared/ui/Tooltip";
import classNames from "classnames";
import { t } from "i18next";

const standingText: Record<RaceView["standing"], string> = {
  lead: "text-green-300",
  tight: "text-amber-200",
  behind: "text-red-300",
};

export function RaceChip({
  race,
  onOpen,
  compact = false,
}: {
  race: RaceView;
  onOpen?: () => void;
  compact?: boolean;
}) {
  const player = race.candidates.find((c) => c.player)!;
  const rival = race.candidates
    .filter((c) => !c.player)
    .sort((a, b) => b.share - a.share)[0];
  if (!rival) {
    return null;
  }
  const label = t("politicalDashboard.race.chip", {
    title: race.title,
    player: player.name,
    playerShare: Math.round(player.share),
    rival: rival.name,
    rivalShare: Math.round(rival.share),
  });
  return (
    <Tooltip content={label} position="bottom">
      <button
        type="button"
        aria-label={label}
        data-testid={`raceChip-${race.id}`}
        onClick={onOpen}
        className={classNames(
          "flex items-center gap-2 rounded-full bg-slate-400/8 pr-3 pl-2 text-sm font-bold tabular-nums shadow-[inset_0_0_0_1px_rgba(148,163,184,0.22)] focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none",
          compact ? "h-8" : "h-10",
          onOpen ? "cursor-pointer hover:bg-slate-400/14" : "cursor-default",
        )}
      >
        <Icon
          name={race.icon ?? "person-badge-fill"}
          size={compact ? 16 : 20}
          color="currentColor"
          className="text-amber-200"
        />
        <span className={standingText[race.standing]}>
          {Math.round(player.share)}
        </span>
        <span className="text-slate-500">–</span>
        <span className="text-slate-200">{Math.round(rival.share)}</span>
      </button>
    </Tooltip>
  );
}
