import type { BargainingRow, DealPartnerView } from "@shared/domain";
import { askedParty } from "@shared/domain";
import type { District, DistrictPoligon, RawParty } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Tooltip } from "@shared/ui/Tooltip";
import classNames from "classnames";
import { t } from "i18next";
import { type RefObject, useMemo, useRef } from "react";
import { useMediaQuery, useResizeObserver } from "usehooks-ts";
import type { SecondRoundPlan } from "../../../logic/application/hooks/useSecondRoundPlan";
import { HATCH_FILL, keyOf, mood } from "./bargaining.utils";
import { HatchPattern, MoodFace, PartyAvatar } from "./BargainingParts";
import { MapWrapper } from "./MapWrapper";

const DIM = "#1e293b";
const HAND_SIZE = 4;

type Line =
  | "pact"
  | "accepted"
  | "rejected"
  | "empty"
  | "eager"
  | "leaning"
  | "leaningGive"
  | "hesitant"
  | "refuses";

function lineOf(partner: DealPartnerView): Line {
  if (partner.deal?.pact) return "pact";
  if (partner.deal) return partner.deal.accepted ? "accepted" : "rejected";
  if (!partner.offer.theirs.length) return "empty";
  const id = mood(partner.chance).id;
  return id === "leaning" && partner.offer.ours.length ? "leaningGive" : id;
}

export function NegotiationTable({
  plan,
  partner,
  info,
  color,
  districts,
}: {
  plan: SecondRoundPlan;
  partner: DealPartnerView;
  info?: RawParty;
  color: string;
  districts: DistrictPoligon[];
}) {
  const ref = useRef<HTMLDivElement>(null);
    const isDesktop = useMediaQuery("(min-width: 768px)");
  const { width = 0 } = useResizeObserver({
    ref: ref as RefObject<HTMLDivElement>,
  });
  const mapWidth = Math.floor(width);
  const mapHeight = Math.round(Math.min(340, Math.max(280, mapWidth * 0.6)));
  const id = partner.party;
  const open = !partner.deal;
  const feeling = mood(partner.chance);
  const partnerColor = info?.color ?? "#64748b";

  const byKey = useMemo(
    () => new Map(plan.rows.map((row) => [keyOf(row), row])),
    [plan.rows],
  );
  const related = (row: BargainingRow) =>
    row.askable.includes(id) || row.shares.some((s) => s.party === id);
  const fills = useMemo(
    () =>
      Object.fromEntries(
        districts.map((d) => {
          const key = `${Number(d.maz)}-${Number(d.evk)}`;
          const row = byKey.get(key);
          const fill = !row
            ? DIM
            : askedParty(row.choice) === id
              ? partnerColor
              : row.choice === "withdraw" &&
                  row.shares.some((s) => s.party === id)
                ? HATCH_FILL
                : related(row)
                  ? color
                  : DIM;
          return [key, fill];
        }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [districts, byKey, id, partnerColor, color],
  );

  const toggle = (row: BargainingRow) => {
    if (!open || row.lockedBy) return;
    const givable = row.shares.some((s) => s.party === id);
    if (givable && row.choice === "withdraw") {
      plan.choose(row, "stay");
    } else if (row.askable.includes(id)) {
      plan.choose(row, askedParty(row.choice) === id ? "stay" : `ask:${id}`);
    } else if (givable) {
      plan.choose(row, "withdraw");
    }
  };
  const onDistrict = (district: District) => {
    const row = byKey.get(keyOf(district));
    if (row) toggle(row);
  };
  const rowsFor = (list: { megyekod: number; oevk: number }[]) =>
    list
      .map((w) => byKey.get(keyOf(w)))
      .filter((row): row is BargainingRow => Boolean(row));
  const theirs = rowsFor(partner.offer.theirs);
  const ours = rowsFor(partner.offer.ours);
  const leader = info?.leader ?? info?.name ?? id;

  return (
    <div className="mt-3 flex flex-col gap-3" data-testid="negotiationTable">
      <div className="flex items-end gap-3 md:gap-4">
        <PartyAvatar
          info={info}
          fallback={id}
          className="size-14 text-sm ring-4 ring-slate-900 md:size-[72px] md:text-base"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-base font-extrabold md:text-xl">
              {leader}
            </span>
            {info?.leader && (
              <span className="text-xs text-slate-400">{info.name}</span>
            )}
          </div>
          <div
            className="relative self-start rounded-2xl bg-slate-50 px-3 py-2 text-[13px] font-semibold text-slate-900 italic shadow-lg md:text-[15px]"
            data-testid="tableLine"
          >
            „{t(`roundBreak.table.line.${lineOf(partner)}`)}”
            <span className="absolute bottom-2.5 -left-1.5 size-3 rotate-45 bg-slate-50" />
          </div>
        </div>
        {open && (
          <Tooltip
            content={t("roundBreak.moodHint", { percent: partner.chance })}
          >
            <div
              className="flex flex-col items-center gap-0.5"
              data-testid="tableMood"
            >
              <MoodFace chance={partner.chance} size={48} />
              <span
                className="text-[11px] font-extrabold"
                style={{ color: feeling.color }}
              >
                {t(`roundBreak.mood.${feeling.id}`)}
              </span>
            </div>
          </Tooltip>
        )}
      </div>

      <div
        ref={ref}
        className="relative overflow-hidden rounded-xl border border-white/10 bg-slate-950/70"
      >
        {mapWidth > 0 && (
          <MapWrapper
            districts={districts}
            results={plan.mapResults}
            handleDistrict={onDistrict}
            fills={fills}
            defs={<HatchPattern />}
            stroke="#0f172a"
            width={mapWidth}
            height={mapHeight}
            controls={false}
                        locked={!isDesktop}
            className="!border-0 !bg-transparent"
          />
        )}
        <ChipRow
          label={t("roundBreak.table.theirs", {
            party: info?.shortName ?? info?.name ?? id,
            count: theirs.length,
          })}
          rows={theirs}
          tone="bg-amber-50 text-amber-950"
          open={open}
          onTake={(row) => plan.choose(row, "stay")}
          className="top-0"
          testId="tableTheirs"
        />
        <ChipRow
          label={t("roundBreak.table.ours", { count: ours.length })}
          rows={ours}
          tone="bg-slate-300 text-slate-900"
          open={open}
          onTake={(row) => plan.choose(row, "stay")}
          className="bottom-0 flex-col-reverse"
          testId="tableOurs"
        />
        {partner.deal && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span
              className={classNames(
                "-rotate-6 rounded-xl border-4 bg-slate-950/70 px-4 py-2 text-xl font-black tracking-widest uppercase md:text-2xl",
                partner.deal.accepted
                  ? "border-green-300 text-green-300"
                  : "border-red-300 text-red-300",
              )}
              data-testid="tableStamp"
            >
              {t(
                partner.deal.pact
                  ? "roundBreak.table.stampPact"
                  : partner.deal.accepted
                    ? "roundBreak.table.stampAccepted"
                    : "roundBreak.table.stampRejected",
              )}
            </span>
          </div>
        )}
      </div>

      {open && (
        <div className="flex flex-col gap-3 md:flex-row md:items-start">
          <Hand
            label={t("roundBreak.table.canAsk")}
            rows={plan.askOptions(id).slice(0, HAND_SIZE)}
            onPut={(row) => plan.choose(row, `ask:${id}`)}
            testId="handAsk"
          />
          <Hand
            label={t("roundBreak.table.canGive")}
            rows={plan.giveOptions(id).slice(0, HAND_SIZE)}
            onPut={(row) => plan.choose(row, "withdraw")}
            testId="handGive"
          />
          <Tooltip content={t("roundBreak.offerHint")}>
            <Button
              size="lg"
              disabled={!partner.offer.theirs.length}
              onClick={() => plan.propose(id)}
              testId="dealOffer"
              className="w-full md:mt-4 md:w-auto"
            >
              <HandshakeIcon />
              <Button.Text>{t("roundBreak.table.handshake")}</Button.Text>
            </Button>
          </Tooltip>
        </div>
      )}
    </div>
  );
}

function ChipRow({
  label,
  rows,
  tone,
  open,
  onTake,
  className,
  testId,
}: {
  label: string;
  rows: BargainingRow[];
  tone: string;
  open: boolean;
  onTake: (row: BargainingRow) => void;
  className: string;
  testId: string;
}) {
  return (
    <div
      className={classNames(
        "pointer-events-none absolute right-0 left-0 flex flex-col gap-1.5 p-2.5 md:p-3",
        className,
      )}
      data-testid={testId}
    >
      <span className="text-[11px] font-extrabold tracking-wider text-slate-200 uppercase">
        {label}
      </span>
      <div className="pointer-events-auto flex max-h-16 max-w-full flex-wrap content-start gap-1.5 self-start overflow-y-auto pt-0.5">
        {rows.map((row) => (
          <Tooltip key={keyOf(row)} content={t("roundBreak.table.takeBack")}>
            <button
              type="button"
              disabled={!open || Boolean(row.lockedBy)}
              onClick={() => onTake(row)}
              className={classNames(
                "pointer-events-auto rounded-lg px-2.5 py-1 text-xs font-bold shadow-[0_2px_0_rgba(0,0,0,.35)]",
                open && !row.lockedBy
                  ? "cursor-pointer hover:-translate-y-0.5"
                  : "cursor-default",
                tone,
              )}
            >
              {row.name}
            </button>
          </Tooltip>
        ))}
      </div>
    </div>
  );
}

function Hand({
  label,
  rows,
  onPut,
  testId,
}: {
  label: string;
  rows: BargainingRow[];
  onPut: (row: BargainingRow) => void;
  testId: string;
}) {
  if (!rows.length) return null;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1" data-testid={testId}>
      <span className="text-[11px] text-slate-400">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {rows.map((row) => (
          <Tooltip key={keyOf(row)} content={`${row.seat} · ${row.rank}.`}>
            <button
              type="button"
              onClick={() => onPut(row)}
              className="cursor-pointer rounded-lg border border-white/20 bg-white/5 px-2.5 py-1 text-xs font-bold text-slate-200 hover:-translate-y-0.5 hover:bg-white/10"
            >
              + {row.name}
            </button>
          </Tooltip>
        ))}
      </div>
    </div>
  );
}

function HandshakeIcon() {
  return (
    <svg
      width="20"
      height="20"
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
