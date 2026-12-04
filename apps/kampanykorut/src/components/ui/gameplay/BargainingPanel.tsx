import {
  askedParty,
  type BargainingRow,
  type DealPartnerView,
  type PlanChoice,
} from "@shared/domain";
import type { District, DistrictPoligon, RawParty } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import { Tooltip } from "@shared/ui/Tooltip";
import classNames from "classnames";
import { t } from "i18next";
import {
  type CSSProperties,
  type RefObject,
  useMemo,
  useRef,
  useState,
} from "react";
import { useResizeObserver } from "usehooks-ts";
import type { SecondRoundPlan } from "../../../logic/application/hooks/useSecondRoundPlan";
import { adjustLightness } from "../color.utils";
import { HATCH_FILL, inkFor, keyOf, mood } from "./bargaining.utils";
import { HatchPattern, MoodFace, PartyAvatar } from "./BargainingParts";
import { MapWrapper } from "./MapWrapper";
import { NegotiationTable } from "./NegotiationTable";

type PartyLookup = (id: string) => RawParty | undefined;

const CARD = "rounded-md border border-white/10 bg-blue-400/10";
const WON = "#bbf7d0";
const OUT = "#232e44";
const CAPITAL_WIDTH = 220;
const CLOSE_LEAD = 10;
const STRIPES =
  "repeating-linear-gradient(45deg,#64748b 0 4px,#334155 4px 8px)";

const isClose = (row: BargainingRow) =>
  row.rank >= 2 || Math.abs(row.lead) < CLOSE_LEAD;

const behindColor = (color: string) => adjustLightness(color, -0.45);

function choiceFill(row: BargainingRow, color: string, party: PartyLookup) {
  const asked = askedParty(row.choice);
  if (asked) return party(asked)?.color ?? "#64748b";
  if (row.choice === "withdraw") return HATCH_FILL;
  return row.rank === 1 ? color : behindColor(color);
}

function choiceLabel(choice: PlanChoice, party: PartyLookup): string {
  const asked = askedParty(choice);
  if (!asked) {
    return choice === "withdraw"
      ? t("roundBreak.choice.withdraw")
      : t("roundBreak.choice.stay");
  }
  const info = party(asked);
  return t("roundBreak.choice.ask", {
    party: info?.shortName ?? info?.name ?? asked,
  });
}

const lookup =
  (parties: RawParty[]): PartyLookup =>
  (id) =>
    parties.find((p) => p.id === id);

export function BargainingStep({
  plan,
  parties,
  districts,
  capitalCity,
  onFinish,
}: {
  plan: SecondRoundPlan;
  parties: RawParty[];
  districts: DistrictPoligon[];
  capitalCity: DistrictPoligon[];
  onFinish: () => void;
}) {
  const [view, setView] = useState<"map" | "list" | "table">("map");
  const [table, setTable] = useState<string>();
    const sectionRef = useRef<HTMLElement>(null);
  const sit = (id: string) => {
    setTable(id);
    setView("table");
        sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const seated = plan.partners.find((p) => p.party === table);
  const party = lookup(parties);
  const playerColor = party(plan.player)?.color ?? "#3f8f4f";

  return (
    <div className="flex flex-col text-slate-50" data-testid="bargainingPanel">
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_340px]">
        <section
                    ref={sectionRef}
          className={classNames(CARD, "flex min-w-0 flex-col p-3 md:p-4")}
        >
                    <div className="flex flex-wrap items-center gap-1.5">
            {(["map", "list"] as const).map((mode) => (
              <Button
                key={mode}
                size="sm"
                variant="tab"
                selected={view === mode}
                aria-pressed={view === mode}
                onClick={() => setView(mode)}
                testId={`bargainView-${mode}`}
              >
                <Button.Icon name={mode === "map" ? "map" : "list-ul"} />
                <Button.Text>{t(`roundBreak.view.${mode}`)}</Button.Text>
              </Button>
            ))}
            {seated && (
              <Button
                size="sm"
                variant="tab"
                selected={view === "table"}
                aria-pressed={view === "table"}
                onClick={() => setView("table")}
                testId="bargainView-table"
              >
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: party(seated.party)?.color }}
                />
                <Button.Text>
                  {t("roundBreak.view.table", {
                    party:
                      party(seated.party)?.shortName ??
                      party(seated.party)?.name,
                  })}
                </Button.Text>
              </Button>
            )}
            <div className="flex-1" />
            <Projected plan={plan} />
          </div>
          {view === "table" && seated ? (
            <NegotiationTable
              plan={plan}
              partner={seated}
              info={party(seated.party)}
              color={playerColor}
              districts={districts}
            />
          ) : view === "map" ? (
            <BargainingMap
              plan={plan}
              parties={parties}
              color={playerColor}
              districts={districts}
              capitalCity={capitalCity}
            />
          ) : (
            <DistrictRows plan={plan} party={party} color={playerColor} />
          )}
        </section>

        <aside className="flex min-w-0 flex-col gap-3">
          <Recommendation plan={plan} />
          {plan.partners.length ? (
            plan.partners.map((partner) => (
              <PartnerCard
                key={partner.party}
                partner={partner}
                info={party(partner.party)}
                gain={plan.gains[partner.party] ?? 0}
                plan={plan}
                seated={view === "table" && table === partner.party}
                onSit={() => sit(partner.party)}
              />
            ))
          ) : (
            <span className="px-1 text-sm text-slate-400">
              {t("roundBreak.noPartners")}
            </span>
          )}
        </aside>
      </div>

      <div className="sticky bottom-0 -mx-4 mt-4 flex justify-end border-t border-white/10 bg-slate-950 px-4 py-3 md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <Button
          size="lg"
          onClick={onFinish}
          testId="roundBreakContinue"
          className="w-full md:w-auto"
        >
          <Button.Text>{t("roundBreak.finish")}</Button.Text>
          <Button.Icon name="arrow-right" />
        </Button>
      </div>
    </div>
  );
}

function Projected({ plan }: { plan: SecondRoundPlan }) {
  return (
    <Tooltip content={t("roundBreak.projectedHint")}>
      <div
        className="flex h-9 items-center gap-2 rounded-full bg-slate-900/50 px-3 whitespace-nowrap"
        data-testid="projectedWins"
      >
        <ChartIcon />
        <span className="hidden text-xs text-slate-300 md:inline">
          {t("roundBreak.projected")}
        </span>
        <span className="text-lg font-bold">{plan.projectedWins}</span>
        <span className="text-xs text-slate-400">/ {plan.districtCount}</span>
      </div>
    </Tooltip>
  );
}

function BargainingMap({
  plan,
  parties,
  color,
  districts,
  capitalCity,
}: {
  plan: SecondRoundPlan;
  parties: RawParty[];
  color: string;
  districts: DistrictPoligon[];
  capitalCity: DistrictPoligon[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { width = 0 } = useResizeObserver({
    ref: ref as RefObject<HTMLDivElement>,
  });
  const hasCapital = capitalCity.length > 0;
  const wide = width >= 640;
  const mapWidth = Math.max(
    0,
    Math.floor(wide && hasCapital ? width - CAPITAL_WIDTH - 12 : width),
  );
  const mapHeight = Math.round(Math.min(440, mapWidth * 0.68));

  const byKey = useMemo(
    () => new Map(plan.rows.map((row) => [keyOf(row), row])),
    [plan.rows],
  );
  const fills = useMemo(() => {
    const party = lookup(parties);
    return Object.fromEntries(
      districts.map((d) => {
        const key = `${Number(d.maz)}-${Number(d.evk)}`;
        const row = byKey.get(key);
        const fill = row
          ? choiceFill(row, color, party)
          : plan.wonKeys.has(key)
            ? WON
            : OUT;
        return [key, fill];
      }),
    );
  }, [districts, byKey, color, parties, plan.wonKeys]);

  const onDistrict = (district: District) => {
    const row = byKey.get(keyOf(district));
    if (row) plan.cycle(row);
  };
  const mapProps = {
    results: plan.mapResults,
    handleDistrict: onDistrict,
    fills,
    stroke: "#0f172a",
    defs: <HatchPattern />,
  };

  return (
    <div
      ref={ref}
      className="mt-3 flex flex-col gap-3"
      data-testid="bargainMap"
    >
      {mapWidth > 0 && (
        <div className={classNames("flex gap-3", !wide && "flex-col")}>
          <MapWrapper
            {...mapProps}
            districts={districts}
            width={mapWidth}
            height={mapHeight}
          />
          {hasCapital && (
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-slate-400">
                {t("roundBreak.capital")}
              </span>
              <MapWrapper
                {...mapProps}
                districts={capitalCity}
                controls={false}
                width={wide ? CAPITAL_WIDTH : mapWidth}
                height={
                  wide
                    ? CAPITAL_WIDTH
                    : Math.round(Math.min(220, mapWidth * 0.6))
                }
              />
            </div>
          )}
        </div>
      )}
      <Legend color={color} />
    </div>
  );
}

function Legend({ color }: { color: string }) {
  const items: [
    "lead" | "behind" | "withdraw" | "ask" | "won" | "out",
    CSSProperties,
  ][] = [
    ["lead", { background: color }],
    ["behind", { background: behindColor(color) }],
    ["withdraw", { background: STRIPES }],
    ["ask", { background: "linear-gradient(135deg,#f59e0b 50%,#2563eb 50%)" }],
    ["won", { background: WON }],
    ["out", { background: OUT, boxShadow: "inset 0 0 0 1px #475569" }],
  ];
  return (
    <Tooltip content={t("roundBreak.mapHint")} block>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-300">
        {items.map(([id, style]) => (
          <span key={id} className="flex items-center gap-1.5">
            <span className="size-3 rounded-[3px]" style={style} />
            {t(`roundBreak.legend.${id}`)}
          </span>
        ))}
      </div>
    </Tooltip>
  );
}

function DistrictRows({
  plan,
  party,
  color,
}: {
  plan: SecondRoundPlan;
  party: PartyLookup;
  color: string;
}) {
  const [filter, setFilter] = useState<"close" | "all">("close");
  const rows = filter === "close" ? plan.rows.filter(isClose) : plan.rows;
  return (
    <div className="mt-3 flex min-h-0 flex-col">
      <div className="flex w-fit gap-1 rounded-lg bg-slate-400/10 p-[3px]">
        {(["close", "all"] as const).map((id) => (
          <Button
            key={id}
            size="sm"
            variant="tab"
            selected={filter === id}
            onClick={() => setFilter(id)}
            testId={`bargainFilter-${id}`}
          >
            {t(`roundBreak.filter.${id}`)}
          </Button>
        ))}
      </div>
      <div className="mt-2.5 flex max-h-[60vh] flex-col gap-1.5 overflow-y-auto md:max-h-[420px]">
        {rows.length ? (
          rows.map((row) => (
            <DistrictRow
              key={keyOf(row)}
              row={row}
              party={party}
              color={color}
              onCycle={() => plan.cycle(row)}
            />
          ))
        ) : (
          <span className="text-sm text-slate-400">
            {t("roundBreak.noRunoffs")}
          </span>
        )}
      </div>
    </div>
  );
}

function DistrictRow({
  row,
  party,
  color,
  onCycle,
}: {
  row: BargainingRow;
  party: PartyLookup;
  color: string;
  onCycle: () => void;
}) {
  const legend = row.shares
    .map((s) => `${party(s.party)?.name ?? s.party} ${s.percent.toFixed(0)}%`)
    .join(" · ");
  const fill = choiceFill(row, color, party);
  const changed = !row.lockedBy && row.choice !== row.recommended;
  return (
    <div
      className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-md bg-slate-900/45 p-2.5 md:grid-cols-[32px_170px_minmax(0,1fr)_150px] md:py-2"
      data-testid="bargainRow"
    >
      <span
        className={classNames(
          "flex size-8 items-center justify-center rounded-full bg-slate-400/15 text-sm font-bold",
          row.rank >= 3 ? "text-amber-400" : "text-slate-50",
        )}
      >
        {row.rank}.
      </span>
      <div className="min-w-0">
        <div className="truncate text-[13px] font-bold">{row.name}</div>
        <div className="truncate text-[11px] text-slate-400">{row.seat}</div>
      </div>
      <div className="col-span-3 row-start-2 md:col-span-1 md:col-start-3 md:row-start-1">
        <Tooltip content={legend} block>
          <div className="flex h-2.5 overflow-hidden rounded-sm bg-slate-800 md:h-3.5">
            {row.shares.map((s) => (
              <div
                key={s.party}
                style={{
                  width: `${s.percent}%`,
                  backgroundColor: party(s.party)?.color ?? "#64748b",
                }}
              />
            ))}
          </div>
        </Tooltip>
      </div>
      <Tooltip
        content={t(
          row.lockedBy ? "roundBreak.lockedHint" : "roundBreak.cycleHint",
        )}
      >
        <button
          type="button"
          onClick={onCycle}
          disabled={Boolean(row.lockedBy)}
          data-testid="bargainCycle"
          data-choice={row.choice}
          className={classNames(
            "flex h-9 w-full min-w-[120px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-bold text-white",
            row.lockedBy ? "cursor-default opacity-80" : "cursor-pointer",
            changed && "ring-2 ring-amber-300/70",
          )}
          style={
            fill.startsWith("#")
              ? { background: fill, color: inkFor(fill) }
              : { background: STRIPES }
          }
        >
          {row.lockedBy && <LockIcon />}
          <span className="truncate">{choiceLabel(row.choice, party)}</span>
        </button>
      </Tooltip>
    </div>
  );
}

function Recommendation({ plan }: { plan: SecondRoundPlan }) {
  return (
    <section className={classNames(CARD, "flex flex-col gap-3 p-4")}>
      <Tooltip content={t("roundBreak.recommendationHint")} block>
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15">
            <Icon
              name="magic"
              color="currentColor"
              className="text-amber-300"
            />
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-bold">
              {t("roundBreak.recommendation", {
                withdraw: plan.recommendedWithdrawCount,
                ask: plan.recommendedAskCount,
              })}
            </div>
            <div className="text-xs text-slate-400" data-testid="planNow">
              {t("roundBreak.current", {
                withdraw: plan.withdrawCount,
                ask: plan.askCount,
              })}
            </div>
          </div>
        </div>
      </Tooltip>
      <Button
        variant="secondary"
        size="sm"
        block
        disabled={plan.isRecommended}
        onClick={plan.reset}
        testId="roundBreakReset"
      >
        <Button.Icon name="arrow-counterclockwise" />
        <Button.Text>{t("roundBreak.reset")}</Button.Text>
      </Button>
    </section>
  );
}

function PartnerCard({
  partner,
  info,
  gain,
  plan,
  seated,
  onSit,
}: {
  partner: DealPartnerView;
  info?: RawParty;
  gain: number;
  plan: SecondRoundPlan;
  seated: boolean;
  onSit: () => void;
}) {
  const name = info?.name ?? partner.party;
  const asks = partner.offer.theirs.length;
  const gives = partner.offer.ours.length;
  const feeling = mood(partner.chance);
  const open = !partner.deal;

  return (
    <section
      className={classNames(
        CARD,
        "flex flex-col gap-3 p-4",
        seated && "ring-2 ring-blue-300",
      )}
      data-testid="dealPartner"
      data-party={partner.party}
    >
      <div className="flex items-center gap-3">
        <PartyAvatar
          info={info}
          fallback={partner.party}
          className="size-11 text-[11px]"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-bold">{name}</div>
          {info?.leader && (
            <div className="truncate text-xs text-slate-400">{info.leader}</div>
          )}
        </div>
        {open && (
          <Tooltip
            content={t("roundBreak.moodHint", { percent: partner.chance })}
          >
            <div
              className="flex flex-col items-center gap-0.5"
              data-testid="dealMood"
            >
              <MoodFace chance={partner.chance} size={32} />
              <span
                className="text-[10px] font-extrabold"
                style={{ color: feeling.color }}
              >
                {t(`roundBreak.mood.${feeling.id}`)}
              </span>
            </div>
          </Tooltip>
        )}
        {open && gain > 0 && (
          <Tooltip content={t("roundBreak.gainHint")}>
            <span
              className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300"
              data-testid="dealGain"
            >
              +{gain}
            </span>
          </Tooltip>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Stepper
          label={t("roundBreak.ask")}
          hint={t("roundBreak.askHint")}
          value={asks}
          tone="text-emerald-200"
          locked={!open}
          canLess={asks > 0}
          canMore={partner.canAskMore}
          onLess={() => plan.askLess(partner.party)}
          onMore={() => plan.askMore(partner.party)}
          testId="dealAsk"
        />
        <Stepper
          label={t("roundBreak.give")}
          hint={t("roundBreak.giveHint")}
          value={gives}
          tone="text-amber-200"
          locked={!open}
          canLess={gives > 0}
          canMore={partner.canGiveMore}
          onLess={() => plan.giveLess(partner.party)}
          onMore={() => plan.giveMore(partner.party)}
          testId="dealGive"
        />
      </div>

      {partner.deal ? (
        <button
          type="button"
          onClick={onSit}
          className={classNames(
            "flex h-9 cursor-pointer items-center justify-center rounded-full text-[13px] font-bold",
            partner.deal.accepted
              ? "bg-green-600/20 text-green-300"
              : "bg-red-600/18 text-red-300",
          )}
          data-testid="dealStatus"
        >
          {t(
            partner.deal.pact
              ? "roundBreak.pact"
              : partner.deal.accepted
                ? "roundBreak.accepted"
                : "roundBreak.rejected",
          )}
        </button>
      ) : (
        <Button size="sm" block onClick={onSit} testId="dealSit">
          <HandshakeSmall />
          <Button.Text>{t("roundBreak.table.sit")}</Button.Text>
        </Button>
      )}
    </section>
  );
}

function Stepper({
  label,
  hint,
  value,
  tone,
  locked,
  canLess,
  canMore,
  onLess,
  onMore,
  testId,
}: {
  label: string;
  hint: string;
  value: number;
  tone: string;
  locked: boolean;
  canLess: boolean;
  canMore: boolean;
  onLess: () => void;
  onMore: () => void;
  testId: string;
}) {
  return (
    <Tooltip content={hint} block>
      <div
        className="flex flex-col gap-1 rounded-lg bg-slate-900/45 p-2"
        data-testid={testId}
      >
        <span className="text-[11px] text-slate-400">{label}</span>
        <div className="flex items-center justify-between gap-1">
          {!locked && (
            <Button
              size="sm"
              variant="tertiary"
              iconOnly
              aria-label={t("roundBreak.less", { label })}
              disabled={!canLess}
              onClick={onLess}
              testId={`${testId}Less`}
            >
              <Button.Icon name="dash" />
            </Button>
          )}
          <span
            className={classNames("flex-1 text-center text-lg font-bold", tone)}
            data-testid={`${testId}Value`}
          >
            {value}
          </span>
          {!locked && (
            <Button
              size="sm"
              variant="tertiary"
              iconOnly
              aria-label={t("roundBreak.more", { label })}
              disabled={!canMore}
              onClick={onMore}
              testId={`${testId}More`}
            >
              <Button.Icon name="plus" />
            </Button>
          )}
        </div>
      </div>
    </Tooltip>
  );
}

function LockIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#93c5fd"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 19V5 M4 19h16 M8 15l4-4 3 3 5-6" />
    </svg>
  );
}

function HandshakeSmall() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 11l3-3 3 1 4-3 4 4-6 6-2-1-2 2-4-3z M3 10l4 1 M17 6l4 4" />
    </svg>
  );
}
