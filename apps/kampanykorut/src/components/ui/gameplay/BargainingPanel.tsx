import type { BargainingRow, DealPartnerView } from "@shared/domain";
import type { RawParty, SecondRoundDealMode } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Text } from "@shared/ui/Text";
import { Tooltip } from "@shared/ui/Tooltip";
import classNames from "classnames";
import { t } from "i18next";
import { useState } from "react";
import type { SecondRoundPlan } from "../../../logic/application/hooks/useSecondRoundPlan";

type PartyLookup = (id: string) => RawParty | undefined;

export function BargainingPanel({
  plan,
  parties,
}: {
  plan: SecondRoundPlan;
  parties: RawParty[];
}) {
  const [tab, setTab] = useState<"own" | "deal">("own");
  const party: PartyLookup = (id) => parties.find((p) => p.id === id);

  return (
    <div className="flex flex-col gap-3" data-testid="bargainingPanel">
      <Text size="xs" color="gray">
        {t("roundBreak.bargainHint")}
      </Text>
      <div role="tablist" className="flex gap-4 border-b border-white/10">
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
      <div className="flex max-h-[34vh] flex-col gap-2 overflow-y-auto pr-1 md:max-h-[45vh]">
        {tab === "own" ? (
          plan.rows.length ? (
            plan.rows.map((row) => (
              <DistrictRow
                key={`${row.megyekod}-${row.oevk}`}
                row={row}
                party={party}
                onToggle={() => plan.toggle(row)}
              />
            ))
          ) : (
            <Text size="sm" color="gray">
              {t("roundBreak.noRunoffs")}
            </Text>
          )
        ) : plan.partners.length ? (
          plan.partners.map((partner) => (
            <PartnerCard
              key={partner.party}
              partner={partner}
              info={party(partner.party)}
              onPropose={(mode) => plan.propose(partner.party, mode)}
            />
          ))
        ) : (
          <Text size="sm" color="gray">
            {t("roundBreak.noPartners")}
          </Text>
        )}
      </div>
      <div className="flex items-center gap-3 rounded-lg bg-white/5 p-3">
        <Tooltip content={t("roundBreak.projectedHint")}>
          <div className="flex flex-col" data-testid="projectedWins">
            <Text size="xs" color="gray">
              {t("roundBreak.projected")}
            </Text>
            <span className="text-2xl font-bold">
              {plan.projectedWins}
              <span className="text-sm font-normal text-slate-400">
                {" "}
                / {plan.districtCount}
              </span>
            </span>
          </div>
        </Tooltip>
        <div className="flex-1" />
        <Text size="xs" color="gray">
          {t("roundBreak.counts", {
            stay: plan.stayCount,
            withdraw: plan.withdrawCount,
          })}
        </Text>
        <Tooltip content={t("roundBreak.reset")}>
          <Button
            variant="tertiary"
            iconOnly
            aria-label={t("roundBreak.reset")}
            disabled={plan.isRecommended}
            onClick={plan.reset}
            testId="roundBreakReset"
          >
            <Button.Icon name="arrow-counterclockwise" />
          </Button>
        </Tooltip>
      </div>
    </div>
  );
}

function DistrictRow({
  row,
  party,
  onToggle,
}: {
  row: BargainingRow;
  party: PartyLookup;
  onToggle: () => void;
}) {
  const legend = row.shares
    .map((s) => `${party(s.party)?.name ?? s.party} ${s.percent.toFixed(0)}%`)
    .join(" · ");
  return (
    <div
      className="flex items-center gap-3 rounded-md border border-white/10 bg-blue-400/10 p-2"
      data-testid="bargainRow"
    >
      <span
        className={classNames(
          "flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-400/15 text-sm font-bold",
          row.rank >= 3 ? "text-amber-400" : "text-slate-50",
        )}
      >
        {row.rank}.
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline gap-2">
          <Text size="sm" weight="bold">
            {row.name}
          </Text>
          {row.recommended && (
            <Tooltip content={t("roundBreak.recommendedHint")}>
              <span className="text-xs text-amber-400">
                {t("roundBreak.recommended")}
              </span>
            </Tooltip>
          )}
        </div>
        <Tooltip content={legend} block>
          <div className="flex h-2 overflow-hidden rounded-sm bg-slate-800">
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
      {row.lockedBy ? (
        <span className="shrink-0 rounded-full bg-emerald-600/20 px-3 py-1.5 text-xs font-bold text-emerald-300">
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
            "h-8 min-w-24 shrink-0 cursor-pointer rounded-full px-3 text-xs font-bold",
            row.withdrawn
              ? "bg-slate-700 text-slate-300"
              : "bg-emerald-700 text-white",
          )}
        >
          {t(row.withdrawn ? "roundBreak.withdraw" : "roundBreak.stay")}
        </button>
      )}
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
  onPropose: (mode: SecondRoundDealMode) => void;
}) {
  const hasMutual = partner.offer.ours.length > 0;
  const [mode, setMode] = useState<SecondRoundDealMode>(
    hasMutual ? "mutual" : "oneSided",
  );
  const level = Math.min(5, Math.round(partner.affinity / 20));
  const canOffer =
    partner.partner && !partner.deal && partner.offer.theirs.length > 0;

  return (
    <div
      className={classNames(
        "flex flex-col gap-2 rounded-md border border-white/10 bg-blue-400/10 p-3",
        !partner.partner && "opacity-60",
      )}
      data-testid="dealPartner"
    >
      <div className="flex items-center gap-3">
        <span
          className="size-9 shrink-0 rounded-full"
          style={{ backgroundColor: info?.color ?? "#64748b" }}
        />
        <div className="flex flex-1 flex-col">
          <Text size="sm" weight="bold">
            {info?.name ?? partner.party}
          </Text>
          <Tooltip
            content={t("roundBreak.affinityHint", {
              percent: partner.affinity,
            })}
          >
            <span className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((d) => (
                <span
                  key={d}
                  className={classNames(
                    "size-2 rounded-full",
                    d <= level ? "bg-blue-300" : "bg-slate-700",
                  )}
                />
              ))}
              <span className="ml-1 text-xs text-slate-400">
                {t(partner.partner ? "roundBreak.close" : "roundBreak.far")}
              </span>
            </span>
          </Tooltip>
        </div>
        <DealStatus partner={partner} />
      </div>
      {partner.partner && !partner.offer.theirs.length && !partner.deal && (
        <Text size="xs" color="gray">
          {t("roundBreak.nothingToOffer")}
        </Text>
      )}
      {canOffer && (
        <div className="flex flex-wrap items-center gap-2">
          <Tooltip content={t("roundBreak.giveHint")}>
            <span className="text-sm font-bold text-emerald-200">
              {t("roundBreak.give", { count: partner.offer.theirs.length })}
            </span>
          </Tooltip>
          {mode === "mutual" && (
            <Tooltip content={t("roundBreak.takeHint")}>
              <span className="text-sm font-bold text-amber-200">
                {t("roundBreak.take", { count: partner.offer.ours.length })}
              </span>
            </Tooltip>
          )}
          <div className="flex-1" />
          {hasMutual && (
            <div className="flex rounded-md bg-white/5 p-0.5">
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
          )}
          <Text size="xs" color="gray">
            {t("roundBreak.chance", { percent: partner.chance[mode] })}
          </Text>
          <Button size="sm" onClick={() => onPropose(mode)} testId="dealOffer">
            {t("roundBreak.offer")}
          </Button>
        </div>
      )}
    </div>
  );
}

function DealStatus({ partner }: { partner: DealPartnerView }) {
  if (!partner.partner) {
    return (
      <span className="text-xs text-slate-400">{t("roundBreak.noTalks")}</span>
    );
  }
  if (!partner.deal) return null;
  return partner.deal.accepted ? (
    <span className="rounded-full bg-emerald-600/20 px-3 py-1 text-xs font-bold text-emerald-300">
      {t("roundBreak.accepted")}
    </span>
  ) : (
    <span className="rounded-full bg-red-600/20 px-3 py-1 text-xs font-bold text-red-300">
      {t("roundBreak.rejected")}
    </span>
  );
}
