import type { RoundBreakSummary } from "@shared/domain";
import { Button } from "@shared/ui/Button";
import { Text } from "@shared/ui/Text";
import { t } from "i18next";
import { Dialog, DialogBody, DialogHeader } from "../Dialog";
import { Heading } from "../Heading";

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
  onContinue,
}: {
  open: boolean;
  summary: RoundBreakSummary;
  onContinue: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onContinue}
      closeOnBackdrop={false}
      closeOnEsc={false}
      panelClassName="md:w-[520px]"
      buttons={{
        primary: (
          <Button onClick={onContinue} testId="roundBreakContinue">
            <Button.Text>{t("roundBreak.continue")}</Button.Text>
          </Button>
        ),
      }}
    >
      <DialogHeader>
        <Text size="xs" color="gray" className="uppercase tracking-[1.2px]">
          {t("roundBreak.label")}
        </Text>
        <Heading color="lightBlue" level={3}>
          {t("roundBreak.title")}
        </Heading>
      </DialogHeader>
      <DialogBody>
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
      </DialogBody>
    </Dialog>
  );
}
