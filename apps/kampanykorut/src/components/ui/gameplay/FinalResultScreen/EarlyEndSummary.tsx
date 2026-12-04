import { buildMeterViews, getTotalTurns } from "@shared/domain";
import { useTranslate } from "@shared/logic/hooks/useTranslateLang";
import type { Asset, CampaignConfig, CampaignState } from "@shared/types";
import { Icon } from "@shared/ui/Icon";
import { Text } from "@shared/ui/Text";
import { Heading } from "../../Heading";
import { ImageWrapper } from "../ImageWrapper";

export function EarlyEndSummary({
  state,
  config,
  asset,
}: {
  state: CampaignState;
  config: CampaignConfig;
  asset?: Asset;
}) {
  const t = useTranslate();
  const remaining = Math.max(
    0,
        getTotalTurns(state, config) - (state.earlyEnd?.turn ?? state.turn),
  );
  const meters = buildMeterViews(state, config);

  return (
    <div data-testid="earlyEndSummary">
      <div className="border-b border-slate-200/65 p-3">
        <Heading color="lightBlue" className="text-center mb-1">
          {asset?.title}
        </Heading>
        <Text color="gray" className="text-center text-sm">
          {asset?.subtitle}
        </Text>
      </div>
      <div className="flex flex-col md:flex-row gap-4 md:gap-6 px-3 md:px-6 pt-5 pb-5">
        <div className="flex basis-full flex-col gap-4 md:basis-1/2">
          <ImageWrapper
            src={asset?.imageUri ?? ""}
            type="final"
            className="object-cover rounded-xl grayscale"
          />
        </div>
        <div className="flex basis-full flex-col gap-4 md:basis-1/2">
          <div className="flex items-center gap-3 rounded-xl bg-red-400/8 px-4 py-3 text-red-200 shadow-[inset_0_0_0_2px_#f87171]">
            <Icon name="x-octagon-fill" size={28} color="currentColor" />
            <span className="flex min-w-0 flex-col">
              <span className="text-xs font-bold uppercase tracking-[0.06em] text-blue-200">
                {t("endResult.earlyEnd.label")}
              </span>
              <span className="text-lg font-extrabold text-slate-50">
                {t("endResult.earlyEnd.title")}
              </span>
            </span>
            {remaining > 0 && (
              <span className="ml-auto text-sm font-semibold">
                {t("endResult.earlyEnd.remaining", { count: remaining })}
              </span>
            )}
          </div>
          {meters.map((meter) => (
            <div
              key={meter.id}
              className="flex items-center gap-3 rounded-xl bg-blue-400/8 px-4 py-3 shadow-[inset_0_0_0_1px_rgba(239,246,255,0.12)]"
            >
              <Icon
                name={meter.icon ?? "speedometer2"}
                size={20}
                color="currentColor"
              />
              <span className="text-sm font-semibold text-slate-200">
                {meter.title}
              </span>
              <span className="ml-auto text-lg font-extrabold text-slate-50">
                {meter.value}%
              </span>
            </div>
          ))}
          <Text color="gray" className="leading-relaxed">
            {asset?.description}
          </Text>
        </div>
      </div>
    </div>
  );
}
