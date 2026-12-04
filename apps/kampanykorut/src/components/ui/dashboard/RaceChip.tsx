import { getRaceMatchupCandidates, type RaceView } from "@shared/domain";
import { Button } from "@shared/ui/Button";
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
  const { player, rival } = getRaceMatchupCandidates(race);
  if (!rival) {
    return null;
  }
  const playerShare = Math.round(player.share);
  const rivalShare =
    race.candidates.length === 2 ? 100 - playerShare : Math.round(rival.share);
  const label = t("politicalDashboard.race.chip", {
    title: race.title,
    player: player.name,
    playerShare,
    rival: rival.name,
    rivalShare,
  });
  return (
    <Tooltip content={label} position="bottom">
      <Button
        variant="tertiary"
        size="sm"
        aria-label={label}
        testId={`raceChip-${race.id}`}
        onClick={onOpen}
        className={classNames(
          "!rounded-full !bg-slate-400/8 !pr-3 !pl-2 text-sm font-bold tabular-nums shadow-[inset_0_0_0_1px_rgba(148,163,184,0.22)]",
          compact ? "!h-8" : "!h-10",
          !onOpen && "pointer-events-none",
        )}
      >
        <span className="flex items-center gap-2">
          <Icon
            name={race.icon ?? "person-badge-fill"}
            size={compact ? 16 : 20}
            color="currentColor"
            className="text-slate-300"
          />
          <span className={standingText[race.standing]}>{playerShare}</span>
          <span className="text-slate-500">–</span>
          <span className="text-slate-200">{rivalShare}</span>
        </span>
      </Button>
    </Tooltip>
  );
}
