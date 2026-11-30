import type { CalculateResults, DistrictWithdrawal } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Text } from "@shared/ui/Text";
import { t } from "i18next";
import { Dialog, DialogBody, DialogHeader } from "../Dialog";
import { Heading } from "../Heading";

export function RoundBreakDialog({
  open,
  results,
  partyId,
  withdrawals,
  onContinue,
}: {
  open: boolean;
  results: CalculateResults | undefined;
  partyId: string | undefined;
  withdrawals: DistrictWithdrawal[];
  onContinue: () => void;
}) {
  const districts = results?.twoRound?.districts ?? [];
  const decided = districts.filter((d) => !d.secondRound);
  const stats = [
    { label: t("roundBreak.decided"), value: decided.length },
    {
      label: t("roundBreak.won"),
      value: decided.filter((d) => d.winner === partyId).length,
    },
    {
      label: t("roundBreak.runoffs"),
      value: districts.filter(
        (d) => d.secondRound && partyId && d.finalists.includes(partyId),
      ).length,
    },
    {
      label: t("roundBreak.withdrawals"),
      value: withdrawals.length,
      hint: t("roundBreak.withdrawalsHint"),
    },
  ];

  return (
    <Dialog
      open={open}
      onClose={onContinue}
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
