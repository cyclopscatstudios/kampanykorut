import {
  type BargainingCounty,
  type BargainingRow,
  type BargainingTileStatus,
  type DealPartnerView,
  getPartnerDealChance,
} from "@shared/domain";
import type { RawParty, SecondRoundDealMode } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Tooltip } from "@shared/ui/Tooltip";
import classNames from "classnames";
import { t } from "i18next";
import { type CSSProperties, useState } from "react";
import type { SecondRoundPlan } from "../../../logic/application/hooks/useSecondRoundPlan";

type PartyLookup = (id: string) => RawParty | undefined;

const CARD = "rounded-md border border-white/10 bg-blue-400/10";
const STRIPES =
  "repeating-linear-gradient(45deg,#64748b 0 3px,#334155 3px 6px)";
const LEGEND: BargainingTileStatus[] = [
  "stay",
  "withdraw",
  "helped",
  "won",
  "out",
];

function tileStyle(status: BargainingTileStatus, color: string): CSSProperties {
  switch (status) {
    case "stay":
      return { background: color };
    case "withdraw":
      return { background: STRIPES };
    case "helped":
      return { background: color, boxShadow: "inset 0 0 0 2px #fbbf24" };
    case "won":
      return { background: "#a7f3d0" };
    case "out":
      return { background: "#1e293b", boxShadow: "inset 0 0 0 1px #334155" };
  }
}

export function BargainingStep({
  plan,
  parties,
  onFinish,
}: {
  plan: SecondRoundPlan;
  parties: RawParty[];
  onFinish: () => void;
}) {
  const [tab, setTab] = useState<"own" | "deal">("own");
  const party: PartyLookup = (id) => parties.find((p) => p.id === id);
  const playerColor = party(plan.player)?.color ?? "#3f8f4f";

  return (
    <div className="flex flex-col text-slate-50" data-testid="bargainingPanel">
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,460px)_1fr]">
        <DistrictTiles
          counties={plan.counties}
          color={playerColor}
          onToggle={plan.toggle}
        />
        <section
          className={classNames(
            CARD,
            "flex min-w-0 flex-col px-3 pt-1.5 pb-3 md:h-[520px] md:px-5 md:pb-4",
          )}
        >
          <div role="tablist" className="flex gap-6 border-b border-white/10">
            {(["own", "deal"] as const).map((id) => (
              <Button
                key={id}
                role="tab"
                aria-selected={tab === id}
                variant="subtab"
                selected={tab === id}
                onClick={() => setTab(id)}
                testId={`bargainTab-${id}`}
              >
                {t(id === "own" ? "roundBreak.ownTab" : "roundBreak.dealTab")}
              </Button>
            ))}
          </div>
          {tab === "own" && plan.rows.length > 0 && (
            <div className="mt-3 flex items-center gap-2.5">
              <span className="text-[13px] text-slate-300">
                {t("roundBreak.closeRaces")}
              </span>
              <div className="flex-1" />
              <Tooltip content={t("roundBreak.recommendedHint")}>
                <span className="inline-flex items-center gap-1.5 text-xs text-blue-300">
                  <InfoIcon />
                  {t("roundBreak.whatRecommend")}
                </span>
              </Tooltip>
            </div>
          )}
          <div className="mt-2.5 flex flex-1 flex-col gap-1.5 md:overflow-y-auto">
            {tab === "own" ? (
              plan.rows.length ? (
                plan.rows.map((row) => (
                  <DistrictRow
                    key={`${row.megyekod}-${row.oevk}`}
                    row={row}
                    party={party}
                    color={playerColor}
                    onToggle={() => plan.toggle(row)}
                  />
                ))
              ) : (
                <span className="text-sm text-slate-400">
                  {t("roundBreak.noRunoffs")}
                </span>
              )
            ) : plan.partners.length ? (
              <div className="flex flex-col gap-2.5">
                {plan.partners.map((partner) => (
                  <PartnerCard
                    key={partner.party}
                    partner={partner}
                    info={party(partner.party)}
                    onPropose={(mode, extra) =>
                      plan.propose(partner.party, mode, extra)
                    }
                  />
                ))}
              </div>
            ) : (
              <span className="text-sm text-slate-400">
                {t("roundBreak.noPartners")}
              </span>
            )}
          </div>
        </section>
      </div>

      <div className="sticky bottom-0 -mx-4 mt-4 flex flex-wrap items-center gap-3 border-t border-white/10 bg-slate-950 px-4 py-3 md:static md:mx-0 md:flex-nowrap md:gap-3.5 md:border-0 md:bg-transparent md:p-0">
        <Tooltip content={t("roundBreak.projectedHint")}>
          <div
            className={classNames(
              CARD,
              "flex h-[52px] items-center gap-3 px-4",
            )}
            data-testid="projectedWins"
          >
            <ChartIcon />
            <span className="hidden text-[13px] text-slate-300 md:inline">
              {t("roundBreak.projected")}
            </span>
            <span className="text-[22px] font-bold">{plan.projectedWins}</span>
            <span className="text-[13px] text-slate-400">
              / {plan.districtCount}
            </span>
          </div>
        </Tooltip>
        <span className="text-[13px] text-slate-300">
          <b className="text-slate-50">{plan.stayCount}</b>{" "}
          {t("roundBreak.stayCount")} ·{" "}
          <b className="text-slate-50">{plan.withdrawCount}</b>{" "}
          {t("roundBreak.withdrawCount")}
        </span>
        <div className="hidden flex-1 md:block" />
        <div className="flex w-full gap-2.5 md:w-auto">
          <Button
            variant="tertiary"
            size="lg"
            aria-label={t("roundBreak.reset")}
            disabled={plan.isRecommended}
            onClick={plan.reset}
            testId="roundBreakReset"
            className="px-3.5"
          >
            <Button.Icon name="arrow-counterclockwise" />
            <span className="hidden md:inline">{t("roundBreak.reset")}</span>
          </Button>
          <Button
            size="lg"
            onClick={onFinish}
            testId="roundBreakContinue"
            className="flex-1 md:flex-none"
          >
            <Button.Text>{t("roundBreak.finish")}</Button.Text>
            <Button.Icon name="arrow-right" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function DistrictTiles({
  counties,
  color,
  onToggle,
}: {
  counties: BargainingCounty[];
  color: string;
  onToggle: (row: BargainingRow) => void;
}) {
  return (
    <section
      className={classNames(
        CARD,
        "relative hidden h-[520px] flex-col px-5 py-4 md:flex",
      )}
      data-testid="bargainMap"
    >
      <div className="flex items-center justify-between">
        <h2 className="m-0 text-base font-bold">{t("roundBreak.mapTitle")}</h2>
        <span className="text-xs text-slate-400">
          {t("roundBreak.mapHint")}
        </span>
      </div>
      <div className="mt-3.5 flex flex-1 flex-wrap content-start gap-x-3.5 gap-y-2.5 overflow-y-auto">
        {counties.map((county) => (
          <div key={county.megyekod} className="flex flex-col gap-1">
            <span className="text-[10.5px] font-semibold text-slate-400">
              {county.name}
            </span>
            <div
              className="flex flex-wrap gap-[3px]"
              style={{ width: Math.min(county.tiles.length, 6) * 17 - 3 }}
            >
              {county.tiles.map((tile) => {
                const row = tile.row;
                const label = `${county.name} ${tile.oevk}. · ${t(`roundBreak.tile.${tile.status}`)}`;
                const toggleable = row && !row.lockedBy;
                return (
                  <button
                    key={tile.oevk}
                    type="button"
                    aria-label={label}
                    title={label}
                    disabled={!toggleable}
                    onClick={() => row && onToggle(row)}
                    data-testid="bargainTile"
                    data-status={tile.status}
                    className={classNames(
                      "size-3.5 rounded-[3px] border-0 p-0",
                      toggleable
                        ? "cursor-pointer hover:outline-2 hover:outline-offset-1 hover:outline-slate-50"
                        : "cursor-default",
                    )}
                    style={tileStyle(tile.status, color)}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-300">
        {LEGEND.map((status) => (
          <span key={status} className="flex items-center gap-1.5">
            <span
              className="size-3 rounded-[3px]"
              style={tileStyle(status, color)}
            />
            {t(`roundBreak.tile.${status}`)}
          </span>
        ))}
      </div>
    </section>
  );
}

function DistrictRow({
  row,
  party,
  color,
  onToggle,
}: {
  row: BargainingRow;
  party: PartyLookup;
  color: string;
  onToggle: () => void;
}) {
  const legend = row.shares
    .map((s) => `${party(s.party)?.name ?? s.party} ${s.percent.toFixed(0)}%`)
    .join(" · ");
  const rankColor = row.rank >= 3 ? "text-amber-400" : "text-slate-50";
  return (
    <div
      className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 rounded-md bg-slate-900/45 p-2.5 md:h-[50px] md:grid-cols-[150px_1fr_44px_112px] md:py-0"
      data-testid="bargainRow"
    >
      <div className="order-1 flex min-w-0 items-center gap-2.5">
        <span
          className={classNames(
            "flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-400/15 text-sm font-bold md:hidden",
            rankColor,
          )}
        >
          {row.rank}.
        </span>
        <div className="min-w-0">
          <div className="truncate text-[13px] font-bold">{row.name}</div>
          {row.recommended && (
            <div className="text-[11px] text-amber-400">
              {t("roundBreak.recommended")}
            </div>
          )}
        </div>
      </div>
      <div className="order-3 col-span-2 md:order-2 md:col-span-1">
        <Tooltip content={legend} block>
          <div className="flex h-2.5 overflow-hidden rounded-sm bg-slate-800 md:h-4">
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
      <span
        className={classNames(
          "order-3 hidden text-center text-lg font-bold md:block",
          rankColor,
        )}
      >
        {row.rank}.
      </span>
      <div className="order-2 md:order-4">
        {row.lockedBy ? (
          <span className="flex h-9 items-center justify-center rounded-full bg-emerald-600/20 px-3 text-center text-[11px] leading-tight font-bold text-emerald-300">
            {t(
              row.lockedBy === "ours"
                ? "roundBreak.lockedOurs"
                : "roundBreak.lockedTheirs",
            )}
          </span>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={row.withdrawn}
            data-testid="bargainToggle"
            className={classNames(
              "h-9 w-full min-w-[92px] cursor-pointer rounded-full px-3 text-xs font-bold",
              row.withdrawn ? "bg-slate-700 text-slate-300" : "text-white",
            )}
            style={row.withdrawn ? undefined : { backgroundColor: color }}
          >
            {t(row.withdrawn ? "roundBreak.withdraw" : "roundBreak.stay")}
          </button>
        )}
      </div>
    </div>
  );
}

function PartnerCard({
  partner,
  info,
  onPropose,
}: {
  partner: DealPartnerView;
  info?: RawParty;
  onPropose: (mode: SecondRoundDealMode, extra: number) => void;
}) {
  const hasMutual = partner.offer.ours.length > 0 || partner.sweeteners > 0;
  const [mode, setMode] = useState<SecondRoundDealMode>(
    hasMutual ? "mutual" : "oneSided",
  );
  const [extra, setExtra] = useState(
    partner.offer.ours.length > 0 ? 0 : Math.min(1, partner.sweeteners),
  );
  const level = Math.min(5, Math.round(partner.affinity / 20));
  const canDeal = partner.partner && partner.offer.theirs.length > 0;
  const given = mode === "mutual" ? extra : 0;
  const chance = getPartnerDealChance(partner, mode, given);
  const gets = partner.deal
    ? partner.deal.theirs.length
    : partner.offer.theirs.length - given;
  const gives = partner.deal
    ? partner.deal.ours.length
    : partner.offer.ours.length + given;
  const showGives = partner.deal
    ? partner.deal.mode === "mutual"
    : mode === "mutual";
  const name = info?.name ?? partner.party;

  return (
    <div
      className={classNames(
        "grid grid-cols-[48px_1fr] items-center gap-x-3.5 gap-y-3 rounded-lg bg-slate-900/45 p-3.5 md:grid-cols-[48px_minmax(0,1fr)_150px] md:py-3",
        !partner.partner && "opacity-55",
      )}
      data-testid="dealPartner"
    >
      <div
        className="flex size-12 items-center justify-center rounded-full text-[13px] font-extrabold text-white md:row-span-2"
        style={{ backgroundColor: info?.color ?? "#64748b" }}
      >
        {shortName(name)}
      </div>
      <div className="min-w-0">
        <div className="truncate text-[15px] font-bold">{name}</div>
        <Tooltip
          content={t("roundBreak.affinityHint", { percent: partner.affinity })}
        >
          <span className="mt-1.5 inline-flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((d) => (
              <span
                key={d}
                className={classNames(
                  "size-2.5 rounded-full",
                  d <= level ? "bg-blue-300" : "bg-slate-700",
                )}
              />
            ))}
            <span className="ml-1.5 text-xs text-slate-400">
              {t(partner.partner ? "roundBreak.close" : "roundBreak.far")}
            </span>
          </span>
        </Tooltip>
      </div>
      <div className="col-span-2 md:col-span-1 md:col-start-2 md:row-start-2">
        {!partner.partner ? (
          <span className="text-[13px] text-slate-400">
            {t("roundBreak.noTalks")}
          </span>
        ) : !canDeal ? (
          partner.automatic > 0 ? (
            <Tooltip content={t("roundBreak.automaticHint")}>
              <span className="text-[13px] font-semibold text-emerald-200">
                {t("roundBreak.automatic", { count: partner.automatic })}
              </span>
            </Tooltip>
          ) : (
            <span className="text-[13px] text-slate-400">
              {t("roundBreak.nothingToOffer")}
            </span>
          )
        ) : (
          <>
            <div className="flex items-center gap-2 text-[13px]">
              <Tooltip content={t("roundBreak.giveHint")}>
                <span>
                  <b className="text-emerald-200">
                    {t("roundBreak.districts", { count: gets })}
                  </b>{" "}
                  <span className="text-slate-400">{t("roundBreak.toUs")}</span>
                </span>
              </Tooltip>
              {showGives && (
                <>
                  <SwapSmallIcon />
                  <Tooltip content={t("roundBreak.takeHint")}>
                    <span>
                      <b className="text-amber-200">
                        {t("roundBreak.districts", { count: gives })}
                      </b>{" "}
                      <span className="text-slate-400">
                        {t("roundBreak.toThem")}
                      </span>
                    </span>
                  </Tooltip>
                </>
              )}
            </div>
            {hasMutual && !partner.deal && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <div className="flex w-fit gap-1 rounded-lg bg-slate-400/10 p-[3px]">
                  {(["mutual", "oneSided"] as const).map((m) => (
                    <Button
                      key={m}
                      size="sm"
                      variant="tab"
                      selected={mode === m}
                      onClick={() => setMode(m)}
                    >
                      {t(`roundBreak.${m}`)}
                    </Button>
                  ))}
                </div>
                {mode === "mutual" && partner.sweeteners > 0 && (
                  <Tooltip content={t("roundBreak.sweetenHint")}>
                    <div
                      className="flex items-center gap-1 rounded-lg bg-amber-400/10 p-[3px]"
                      data-testid="dealSweeten"
                    >
                      <Button
                        size="sm"
                        variant="tertiary"
                        iconOnly
                        aria-label={t("roundBreak.sweetenLess")}
                        disabled={extra <= 0}
                        onClick={() => setExtra(extra - 1)}
                        testId="dealSweetenLess"
                      >
                        <Button.Icon name="dash" />
                      </Button>
                      <span className="min-w-14 text-center text-xs font-bold text-amber-200">
                        +{extra} {t("roundBreak.sweeten")}
                      </span>
                      <Button
                        size="sm"
                        variant="tertiary"
                        iconOnly
                        aria-label={t("roundBreak.sweetenMore")}
                        disabled={extra >= partner.sweeteners || chance >= 95}
                        onClick={() => setExtra(extra + 1)}
                        testId="dealSweetenMore"
                      >
                        <Button.Icon name="plus" />
                      </Button>
                    </div>
                  </Tooltip>
                )}
              </div>
            )}
          </>
        )}
      </div>
      <div className="col-span-2 flex flex-col gap-1.5 md:col-span-1 md:col-start-3 md:row-span-2 md:row-start-1 md:self-center">
        {canDeal && !partner.deal && (
          <>
            <Tooltip content={t("roundBreak.chanceHint")} block>
              <div className="flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-sm bg-slate-800">
                  <div
                    className="h-1.5 rounded-sm"
                    style={{
                      width: `${chance}%`,
                      backgroundColor:
                        chance >= 60
                          ? "#4ade80"
                          : chance >= 35
                            ? "#fbbf24"
                            : "#f87171",
                    }}
                  />
                </div>
                <span className="text-xs font-bold text-slate-300">
                  {chance}%
                </span>
              </div>
            </Tooltip>
            <Button
              size="sm"
              onClick={() => onPropose(mode, given)}
              testId="dealOffer"
            >
              {t("roundBreak.offer")}
            </Button>
          </>
        )}
        {partner.deal && <DealStatus accepted={partner.deal.accepted} />}
      </div>
    </div>
  );
}

function shortName(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  return words.length > 1
    ? words
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase()
    : name.slice(0, 4).toUpperCase();
}

function DealStatus({ accepted }: { accepted: boolean }) {
  return (
    <span
      className={classNames(
        "flex h-9 items-center justify-center gap-1.5 rounded-full text-[13px] font-bold",
        accepted
          ? "bg-green-600/20 text-green-300"
          : "bg-red-600/18 text-red-300",
      )}
    >
      {t(accepted ? "roundBreak.accepted" : "roundBreak.rejected")}
    </span>
  );
}

function InfoIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6 M12 7.5v.5" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg
      width="26"
      height="26"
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

function SwapSmallIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#94a3b8"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M7 7h12l-3-3 M17 17H5l3 3" />
    </svg>
  );
}
