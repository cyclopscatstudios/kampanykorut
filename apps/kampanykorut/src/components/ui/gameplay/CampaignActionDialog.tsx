import { useTranslate } from "@shared/logic/hooks/useTranslateLang";
import type {
  ActionTone,
  CampaignAction,
  CampaignActionOption,
  RawParty,
} from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import classNames from "classnames";
import { useState } from "react";
import { Dialog } from "../Dialog";

const toneStyle: Record<ActionTone, { mark: string; className: string }> = {
  good: { mark: "▲", className: "bg-green-600/20 text-green-300" },
  even: { mark: "●", className: "bg-yellow-400/15 text-yellow-200" },
  bad: { mark: "▼", className: "bg-red-600/20 text-red-300" },
};

export function CampaignActionDialog({
  action,
  focusTitle,
  parties,
  onChoose,
}: {
  action: CampaignAction | undefined;
  focusTitle?: string;
  parties: RawParty[];
  onChoose: (actionId: string, optionId: string) => void;
}) {
  const t = useTranslate();
  const [picked, setPicked] = useState<{
    actionId: string;
    optionId: string;
  }>();
  const selected =
    picked && picked.actionId === action?.id
      ? action.options.find((o) => o.id === picked.optionId)
      : undefined;

  return (
    <Dialog
      open={Boolean(action)}
      onClose={() => undefined}
      closeOnBackdrop={false}
      closeOnEsc={false}
      panelClassName="w-full md:w-[1000px] md:max-w-[1000px]"
    >
      <div
        role="dialog"
        aria-labelledby="campaign-action-title"
        data-testid="campaignAction"
        className="flex flex-col"
      >
        <div className="flex flex-col items-start gap-2 px-4 pt-4 pb-3 md:px-7 md:pt-6 md:pb-4">
          {focusTitle && (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-green-600/15 pr-3 pl-2 text-xs font-semibold text-green-300 md:text-sm">
              <Icon name="check-circle-fill" size={16} color="currentColor" />
              {t("campaignAction.focusCompleted", { focus: focusTitle })}
            </span>
          )}
          <h1
            id="campaign-action-title"
            className="m-0 text-2xl font-bold tracking-tight text-slate-50 md:text-[32px] md:leading-[38px]"
          >
            {action?.title}
          </h1>
        </div>
        <div className="grid grid-cols-1 gap-3 px-4 md:grid-cols-2 md:gap-5 md:px-7">
          {action?.options.map((option) => (
            <OptionCard
              key={option.id}
              option={option}
              parties={parties}
              selected={selected?.id === option.id}
              onPick={() =>
                setPicked({ actionId: action.id, optionId: option.id })
              }
            />
          ))}
        </div>
        <div className="sticky bottom-0 mt-4 flex flex-col-reverse gap-3 rounded-b-xl bg-[#1d2840] px-4 py-3 md:mt-5 md:flex-row md:items-center md:justify-between md:px-7">
          <span className="flex items-center gap-2 text-xs text-slate-400 md:text-sm">
            <Icon name="lock" size={16} color="currentColor" />
            {t("campaignAction.final")}
          </span>
          <Button
            size="lg"
            disabled={!selected}
            testId="campaignActionConfirm"
            onClick={() =>
              action && selected && onChoose(action.id, selected.id)
            }
          >
            <Button.Text>
              {selected
                ? t("campaignAction.confirm", { option: selected.title })
                : t("campaignAction.pick")}
            </Button.Text>
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

function OptionCard({
  option,
  parties,
  selected,
  onPick,
}: {
  option: CampaignActionOption;
  parties: RawParty[];
  selected: boolean;
  onPick: () => void;
}) {
  const t = useTranslate();
  const opponent = option.opponent;
  const party = parties.find((p) => p.id === opponent?.partyId);
  const tone = option.tone ? toneStyle[option.tone] : undefined;

  return (
    <button
      type="button"
      aria-pressed={selected}
      data-testid={`campaignActionOption-${option.id}`}
      onClick={onPick}
      className={classNames(
        "flex flex-col overflow-hidden rounded-[10px] p-0 text-left text-inherit transition-colors duration-150 ease-out hover:border-blue-400/70 hover:bg-blue-400/10 focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-blue-400",
        selected
          ? "border-2 border-blue-400 bg-blue-400/15"
          : "border border-blue-50/12 bg-blue-400/6",
      )}
    >
      <div className="relative h-[170px] w-full bg-[#26324d] md:h-[220px]">
        <img
          src={option.imageUri}
          alt=""
          decoding="async"
          className="size-full object-cover"
        />
        {selected && (
          <span className="absolute top-3 right-3 inline-flex size-[30px] items-center justify-center rounded-full bg-blue-400 text-[#0f172a]">
            <Icon name="check-lg" size={18} color="currentColor" />
          </span>
        )}
      </div>
      <div className="flex w-full flex-col gap-1.5 px-4 pt-3 pb-4 md:px-5 md:pt-4">
        <span className="text-lg font-bold tracking-tight text-slate-50 md:text-[22px] md:leading-7">
          {option.title}
        </span>
        <span className="text-[13px] font-semibold text-blue-300 md:text-sm">
          {option.caption}
        </span>
        <p className="mt-0.5 text-[13px] leading-[19px] text-slate-300 md:text-sm md:leading-5">
          {option.description}
        </p>
        {opponent && (
          <div className="mt-2 flex items-center gap-2.5 border-t border-blue-50/10 pt-3">
            <span
              className="flex size-[34px] flex-none items-center justify-center rounded-full border-[3px] bg-[#1d2840] text-xs font-bold text-slate-50"
              style={{
                borderColor: opponent.color ?? party?.color ?? "#64748b",
              }}
            >
              {opponent.initials ?? initialsOf(opponent.name)}
            </span>
            <span className="flex min-w-0 flex-grow flex-col">
              <span className="text-[10px] font-semibold tracking-[1px] text-slate-300 uppercase">
                {t("campaignAction.opponent")}
              </span>
              <span className="text-sm font-bold text-slate-50">
                {opponent.name}
              </span>
            </span>
            {tone && option.tone && (
              <span
                className={classNames(
                  "inline-flex h-[26px] items-center gap-1.5 rounded-full px-2.5 text-xs font-bold whitespace-nowrap",
                  tone.className,
                )}
              >
                <span aria-hidden="true">{tone.mark}</span>
                {t(`campaignAction.tone.${option.tone}`)}
              </span>
            )}
          </div>
        )}
      </div>
    </button>
  );
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}
