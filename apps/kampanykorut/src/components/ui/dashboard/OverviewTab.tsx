import type {
  DashboardOverview,
  PublicEvent,
} from "@logic/view/PoliticalDashboard";
import type {
    ActionOverview,
    FocusOverview,
    MeterView,
    RaceView,
} from "@shared/domain";
import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import { t } from "i18next";
import { Emblem, HoverDetail, Tile } from "./DashboardTile";
import { FocusEmblem } from "./FocusEmblem";
import { focusStatusStyle } from "./focusStatusStyle";

export function OverviewTab({
  overview,
  focus,
    action,
  meters = [],
  races = [],
  onOpenFocuses,
}: {
  overview: DashboardOverview;
  focus?: FocusOverview;
    action?: ActionOverview;
  meters?: MeterView[];
  races?: RaceView[];
  onOpenFocuses: () => void;
}) {
  return (
    <section
      aria-label={t("politicalDashboard.tabs.overview")}
      className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
    >
      {focus && focus.branches.length > 0 && (
        <FocusTile focus={focus} onOpenFocuses={onOpenFocuses} />
      )}
            {action?.hasActions ? (
                <ActionTile action={action} races={races} />
            ) : (
                races.map((race) => <RaceNoticeTile key={race.id} race={race} />)
            )}
      {meters.map((meter) => (
        <MeterTile key={meter.id} meter={meter} />
      ))}
      <TurnTile turn={overview.turn} totalTurns={overview.totalTurns} />
      {overview.latestEvent ? (
        <EventTile event={overview.latestEvent} />
      ) : (
        <EmptyTile />
      )}
    </section>
  );
}

function FocusTile({
  focus,
  onOpenFocuses,
}: {
  focus: FocusOverview;
  onOpenFocuses: () => void;
}) {
  const selected = focus.latest;
  if (!selected || focus.current?.state === "open") {
    return (
      <Tile label={t("politicalDashboard.focus.followed")}>
        <Emblem className="bg-slate-400/8 text-slate-300 outline-2 outline-dashed outline-slate-500">
          <Icon name="signpost-split-fill" size={30} color="currentColor" />
        </Emblem>
        <span className="text-xl font-bold text-slate-50">
          {t("politicalDashboard.focus.prompt")}
        </span>
        <Button variant="secondary" size="sm" onClick={onOpenFocuses}>
          <Button.Text>{t("politicalDashboard.focus.choose")}</Button.Text>
        </Button>
      </Tile>
    );
  }

  const style = focusStatusStyle[selected.status];
  return (
    <HoverDetail
      id={`overview-focus-${selected.id}`}
      detail={selected.description}
    >
      <Tile
        label={t("politicalDashboard.focus.followed")}
        className={style.card}
      >
        <FocusEmblem focus={selected} />
        <span className="text-xl font-bold text-slate-50">
          {selected.title}
        </span>
        <span className={`text-sm font-bold ${style.word}`}>
          {t(`politicalDashboard.focus.status.${selected.status}`)}
        </span>
      </Tile>
    </HoverDetail>
  );
}

function ActionTile({
    action,
    races,
}: {
    action: ActionOverview;
    races: RaceView[];
}) {
    const chosen = action.chosen;
    if (!chosen) {
        return (
            <Tile label={t("politicalDashboard.action.pendingLabel")}>
                <Emblem className="bg-slate-400/8 text-slate-400 outline-2 outline-dashed outline-slate-500">
                    <Icon name="signpost-2-fill" size={28} color="currentColor" />
                </Emblem>
                <span className="text-xl font-bold text-slate-50">
                    {t("politicalDashboard.action.pendingTitle")}
                </span>
                <span className="text-sm text-slate-400">
                    {t("politicalDashboard.action.pendingBody")}
                </span>
            </Tile>
        );
    }

    const activeRace = races[0];
    const detail = activeRace
        ? `${chosen.description} ${activeRace.description}`
        : chosen.description;

    return (
        <HoverDetail id={`action-${chosen.actionId}`} detail={detail}>
            <Tile
                label={chosen.actionTitle}
                className="bg-blue-400/8 shadow-[inset_0_0_0_1px_rgba(96,165,250,0.28)]"
            >
                {chosen.opponent ? (
                    <span
                        aria-hidden="true"
                        className="flex size-[72px] shrink-0 items-center justify-center rounded-full border-4 bg-[#1d2840] text-xl font-extrabold text-slate-50"
                        style={{ borderColor: chosen.opponent.color }}
                    >
                        {chosen.opponent.initials}
                    </span>
                ) : (
                    <Emblem className="bg-blue-400/12 text-blue-300 shadow-[inset_0_0_0_2px_currentColor]">
                        <Icon name="flag-fill" size={28} color="currentColor" />
                    </Emblem>
                )}
                <span
                    className="text-xl font-bold text-slate-50"
                    data-testid={`action-${chosen.actionId}`}
                >
                    {chosen.title}
                </span>
                <span className="text-sm font-medium text-blue-200">
                    {chosen.caption}
                </span>
                {activeRace && (
                    <span
                        data-testid={`race-${activeRace.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/12 px-3 py-1 text-xs font-bold text-amber-200 shadow-[inset_0_0_0_1px_rgba(251,191,36,0.35)]"
                    >
                        <Icon
                            name={activeRace.icon ?? "person-badge-fill"}
                            size={14}
                            color="currentColor"
                        />
                        {t("politicalDashboard.race.activeBadge", {
                            title: activeRace.title,
                        })}
                    </span>
                )}
            </Tile>
        </HoverDetail>
    );
}

function RaceNoticeTile({ race }: { race: RaceView }) {
    return (
        <HoverDetail id={`race-${race.id}`} detail={race.description}>
            <Tile
                label={race.title}
                className="bg-amber-400/6 shadow-[inset_0_0_0_1px_rgba(253,230,138,0.3)]"
            >
                <Emblem className="bg-amber-400/12 text-amber-300 shadow-[inset_0_0_0_2px_currentColor]">
                    <Icon
                        name={race.icon ?? "person-badge-fill"}
                        size={28}
                        color="currentColor"
                    />
                </Emblem>
                <span
                    data-testid={`race-${race.id}`}
                    className="text-xl font-bold text-slate-50"
                >
                    {t("politicalDashboard.race.activeBadge", { title: race.title })}
                </span>
            </Tile>
        </HoverDetail>
    );
}

function MeterTile({ meter }: { meter: MeterView }) {
  const share = (meter.value - meter.min) / (meter.max - meter.min);
  const tone =
    share >= 0.66
      ? { text: "text-red-300", bar: "bg-red-500" }
      : share >= 0.33
        ? { text: "text-amber-200", bar: "bg-amber-400" }
        : { text: "text-green-300", bar: "bg-green-500" };
  return (
    <HoverDetail id={`meter-${meter.id}`} detail={meter.description}>
      <Tile label={meter.title}>
        <span
          className={`text-5xl font-extrabold ${tone.text}`}
          data-testid={`meter-${meter.id}`}
        >
          {Math.round(meter.value)}%
        </span>
        <span
          aria-hidden="true"
          className="h-2 w-40 overflow-hidden rounded-full bg-slate-400/25"
        >
          <span
            className={`block h-full rounded-full ${tone.bar}`}
            style={{ width: `${Math.round(share * 100)}%` }}
          />
        </span>
        {meter.outcome && (
          <span className="text-sm font-bold text-slate-200">
            {t(`politicalDashboard.meter.${meter.outcome}`)}
          </span>
        )}
      </Tile>
    </HoverDetail>
  );
}

function TurnTile({ turn, totalTurns }: { turn: number; totalTurns: number }) {
  return (
    <Tile label={t("politicalDashboard.progress")}>
      <span className="text-4xl font-extrabold text-slate-50">
        {turn}
        <span className="text-base font-semibold text-slate-400">
          {` / ${totalTurns}`}
        </span>
      </span>
      {totalTurns > 0 && (
        <span
          aria-hidden="true"
          className="flex flex-wrap justify-center gap-1"
        >
          {Array.from({ length: totalTurns }, (_, i) => (
            <span
              key={i}
              className={
                i < turn
                  ? "h-1.5 w-4 rounded-full bg-blue-400"
                  : "h-1.5 w-4 rounded-full bg-slate-400/25"
              }
            />
          ))}
        </span>
      )}
    </Tile>
  );
}

function EventTile({ event }: { event: PublicEvent }) {
  return (
    <HoverDetail id={`event-${event.id}`} detail={event.body}>
      <Tile label={t("politicalDashboard.latestEvent")}>
        <Emblem className="bg-amber-400/12 text-amber-400 shadow-[inset_0_0_0_2px_currentColor]">
          <Icon name="megaphone-fill" size={30} color="currentColor" />
        </Emblem>
        <span className="text-xl font-bold text-slate-50">{event.title}</span>
      </Tile>
    </HoverDetail>
  );
}

function EmptyTile() {
  return (
    <Tile label={t("politicalDashboard.latestEvent")}>
      <Emblem className="bg-slate-400/8 text-slate-400 shadow-[inset_0_0_0_2px_rgba(148,163,184,0.4)]">
        <Icon name="moon-stars" size={30} color="currentColor" />
      </Emblem>
      <span className="text-xl font-bold text-slate-50">
        {t("politicalDashboard.empty.title")}
      </span>
      <span className="text-sm text-slate-400">
        {t("politicalDashboard.empty.body")}
      </span>
    </Tile>
  );
}
