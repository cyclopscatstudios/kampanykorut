import { ConfigEngine } from "@logic/application";
import type { CampaignState, IconName } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import { Tooltip } from "@shared/ui/Tooltip";
import { t } from "i18next";
import { useState } from "react";
import { container } from "tsyringe";
import {
  canDeadlock,
  getJumpTargets,
  type JumpOutcome,
  type JumpTarget,
} from "./autoPlay";
import { type CheatSettings, updateCheatSettings } from "./cheatStore";
import { jumpTo } from "./jump";

const OUTCOME_ICONS: Record<JumpOutcome, IconName> = {
  win: "trophy-fill",
  lose: "hand-thumbs-down-fill",
  deadlock: "pause-circle-fill",
};

const TARGET_ICONS: Record<JumpTarget, IconName> = {
  secondRound: "arrow-left-right",
  coalition: "people-fill",
  end: "flag-fill",
};

export function JumpSection({
  settings,
  state,
}: {
  settings: CheatSettings;
  state: CampaignState;
}) {
  const [running, setRunning] = useState<JumpTarget>();
  const config = container
    .resolve(ConfigEngine)
    .getCampaignConfig(state.activeCampaignId);
  if (!config?.electionConfig) {
    return null;
  }
  const outcomes: JumpOutcome[] = canDeadlock(config)
    ? ["win", "lose", "deadlock"]
    : ["win", "lose"];
  const outcome = outcomes.includes(settings.jumpOutcome)
    ? settings.jumpOutcome
    : "win";
  const targets = getJumpTargets(state, config);

  const run = async (target: JumpTarget) => {
    setRunning(target);
    updateCheatSettings({ lastJump: undefined });
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      const status = await jumpTo(state, target, outcome);
      if (status === "unreachable") setRunning(undefined);
    } catch (error) {
      console.error("Cheat jump failed", error);
      setRunning(undefined);
    }
  };

  return (
    <div className="flex flex-col gap-2 border-t border-slate-700 pt-3">
      <Tooltip content={t("cheat.jump.hint")} position="right" block>
        <div className="flex items-center gap-2 text-sm">
          <Icon name="fast-forward-fill" size="sm" color="yellow" />
          {t("cheat.jump.label")}
        </div>
      </Tooltip>
      <div className="grid grid-cols-3 gap-1" role="radiogroup">
        {outcomes.map((id) => (
          <Tooltip key={id} content={t(`cheat.jump.outcome.${id}.hint`)} block>
            <Button
              variant="tertiary"
              size="sm"
              block
              className="px-1.5"
              selected={id === outcome}
              role="radio"
              aria-checked={id === outcome}
              testId={`cheatOutcome-${id}`}
              onClick={() => updateCheatSettings({ jumpOutcome: id })}
            >
              <Button.Icon name={OUTCOME_ICONS[id]} />
              {t(`cheat.jump.outcome.${id}.label`)}
            </Button>
          </Tooltip>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-1">
        {targets.map((target) => (
          <Tooltip
            key={target}
            content={t(`cheat.jump.target.${target}.hint`)}
            block
          >
            <Button
              variant="secondary"
              size="sm"
              block
              className="px-1.5"
              disabled={running !== undefined}
              testId={`cheatJump-${target}`}
              onClick={() => void run(target)}
            >
              <Button.Icon
                name={
                  running === target ? "hourglass-split" : TARGET_ICONS[target]
                }
              />
              {t(`cheat.jump.target.${target}.label`)}
            </Button>
          </Tooltip>
        ))}
      </div>
      {settings.lastJump && settings.lastJump !== "matched" && !running && (
        <p className="m-0 flex items-center gap-2 text-xs text-amber-300">
          <Icon
            name="exclamation-triangle-fill"
            size="xs"
            color="currentColor"
          />
          {t(`cheat.jump.${settings.lastJump}`)}
        </p>
      )}
    </div>
  );
}
