import type { RoundBreakSummary } from "@shared/domain";
import type { RawParty } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Text } from "@shared/ui/Text";
import { t } from "i18next";
import { useState } from "react";
import type { SecondRoundPlan } from "../../../logic/application/hooks/useSecondRoundPlan";
import { Dialog, DialogBody, DialogHeader } from "../Dialog";
import { Heading } from "../Heading";
import { BargainingPanel } from "./BargainingPanel";

const STATS = [
  { key: "decided", label: "roundBreak.decided" },
  { key: "won", label: "roundBreak.won" },
  { key: "runoffs", label: "roundBreak.runoffs" },
  {
    key: "withdrawals",
    label: "roundBreak.withdrawals",
    hint: "roundBreak.withdrawalsHint",
  },
] as const;

export function RoundBreakDialog({
  open,
  summary,
  plan,
  parties,
  onContinue,
}: {
  open: boolean;
  summary: RoundBreakSummary;
  plan: SecondRoundPlan;
  parties: RawParty[];
  onContinue: () => void;
}) {
  const [step, setStep] = useState<"summary" | "bargain">("summary");
  const canBargain = plan.rows.length > 0 || plan.partners.length > 0;
  const bargaining = step === "bargain" && canBargain;

  const primary = bargaining ? (
    <Button onClick={onContinue} testId="roundBreakContinue">
      <Button.Text>{t("roundBreak.finish")}</Button.Text>
    </Button>
  ) : canBargain ? (
    <Button onClick={() => setStep("bargain")} testId="roundBreakToBargain">
      <Button.Text>{t("roundBreak.toBargain")}</Button.Text>
      <Button.Icon name="arrow-right" />
    </Button>
  ) : (
    <Button onClick={onContinue} testId="roundBreakContinue">
      <Button.Text>{t("roundBreak.continue")}</Button.Text>
    </Button>
  );

  return (
    <Dialog
      open={open}
      onClose={onContinue}
      closeOnBackdrop={false}
      closeOnEsc={false}
      panelClassName={bargaining ? "md:w-[760px]" : "md:w-[520px]"}
      buttons={{
        primary,
      }}
    >
      <DialogHeader>
        <Text size="xs" color="gray" className="uppercase tracking-[1.2px]">
          {t("roundBreak.label")}
        </Text>
        <Heading color="lightBlue" level={3}>
          {t(bargaining ? "roundBreak.bargainTitle" : "roundBreak.title")}
        </Heading>
      </DialogHeader>
      <DialogBody>
        {bargaining ? (
          <BargainingPanel plan={plan} parties={parties} />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {STATS.map((stat) => (
              <div
                key={stat.key}
                title={"hint" in stat ? t(stat.hint) : undefined}
                className="flex flex-col items-center gap-1 rounded-lg bg-white/5 p-3"
              >
                <span className="text-3xl font-bold">{summary[stat.key]}</span>
                <Text size="xs" color="gray" className="text-center">
                  {t(stat.label)}
                </Text>
              </div>
            ))}
          </div>
        )}
      </DialogBody>
    </Dialog>
  );
}
