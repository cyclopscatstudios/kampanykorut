import type { RoundBreakSummary } from "@shared/domain";
import { Button } from "@shared/ui/Button";
import { Text } from "@shared/ui/Text";
import { t } from "i18next";
import { Dialog, DialogBody, DialogHeader } from "../Dialog";
import { Heading } from "../Heading";

export function RoundBreakDialog({
  open,
  summary,
  onContinue,
}: {
  open: boolean;
  summary: RoundBreakSummary;
  onContinue: () => void;
}) {
  const stats = [
    { label: t("roundBreak.decided"), value: summary.decided },
    { label: t("roundBreak.won"), value: summary.won },
    { label: t("roundBreak.runoffs"), value: summary.runoffs },
    {
      label: t("roundBreak.withdrawals"),
      value: summary.withdrawals,
      hint: t("roundBreak.withdrawalsHint"),
    },
  ];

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
          {stats.map((stat) => (
            <div
              key={stat.label}
              title={stat.hint}
              className="flex flex-col items-center gap-1 rounded-lg bg-white/5 p-3"
            >
              <span className="text-3xl font-bold">{stat.value}</span>
              <Text size="xs" color="gray" className="text-center">
                {stat.label}
              </Text>
            </div>
          ))}
        </div>
      </DialogBody>
    </Dialog>
  );
}
