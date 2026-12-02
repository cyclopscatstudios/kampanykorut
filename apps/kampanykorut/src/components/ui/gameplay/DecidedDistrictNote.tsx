import { Icon } from "@shared/ui/Icon";
import { Tooltip } from "@shared/ui/Tooltip";
import classNames from "classnames";
import { t } from "i18next";

export function DecidedDistrictNote({ className }: { className?: string }) {
  return (
    <Tooltip content={t("bottomBar.decidedHint")}>
      <div
        role="status"
        data-testid="decidedDistrictNote"
        className={classNames("flex items-center gap-2", className)}
      >
        <Icon name="check-circle-fill" className="text-emerald-300" />
        <span className="text-sm font-semibold text-emerald-200">
          {t("bottomBar.decided")}
        </span>
      </div>
    </Tooltip>
  );
}
