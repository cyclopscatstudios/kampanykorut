import { District } from "@shared/types";
import { Button } from "@shared/ui/Button";
import { Icon } from "@shared/ui/Icon";
import { Text } from "@shared/ui/Text";
import { t } from "i18next";
import { CommonWrapper } from "../CommonWrapper";
import { DecidedDistrictNote } from "./DecidedDistrictNote";
import { getSwingColor } from "./districtInsight.utils";
import { FocusRequiredNote } from "./FocusRequiredNote";
import type { SwingFactor } from "./swingFactor.utils";

interface BottomBarProps {
  data?: District | null;
  onClick: () => void;
  swingFactor?: SwingFactor;
  visitBlocked?: boolean;
  decided?: boolean;
  isReturning?: boolean;
}

export function BottomBar({
  data,
  onClick,
  swingFactor,
  visitBlocked,
  decided,
  isReturning,
}: BottomBarProps) {
  const population = Math.round((data?.valasztopolgar ?? 0) / 1000);

  return (
    <CommonWrapper block fullHeight={false}>
      <div className="h-20 bg-dark-blue flex justify-between items-center">
        {data ? (
          <>
            <div className="flex items-center px-5">
              <Icon
                name="geo-alt-fill"
                color="currentColor"
                className="text-blue-300"
                size="large"
              />
              <div className="pl-5">
                <Text weight="bold" className="text-xl">
                  {data?.megye}
                </Text>
                <Text>{data?.telepules}</Text>
              </div>
            </div>
            <div className="flex items-center">
              {visitBlocked ? (
                <FocusRequiredNote />
              ) : decided ? (
                <DecidedDistrictNote />
              ) : (
                <>
                  <div>
                    <Text color="gray" weight="medium">
                      {t("bottomBar.population")}
                    </Text>
                    <Text>
                      {population}
                      {t("bottomBar.k")}
                    </Text>
                  </div>
                  <div className="pl-5">
                    <Text color="gray" weight="medium">
                      {t("bottomBar.swingFactor")}
                    </Text>
                    <div
                      className="font-bold"
                      style={{
                        color: swingFactor
                          ? getSwingColor(swingFactor)
                          : undefined,
                      }}
                    >
                      {swingFactor?.label}
                    </div>
                  </div>
                </>
              )}
              <div className="px-5">
                <Button
                  onClick={onClick}
                  disabled={visitBlocked || decided}
                  testId="visitDistrict"
                >
                  <Button.Text>
                    {t(
                      isReturning
                        ? "bottomBar.returnToDistrict"
                        : "bottomBar.visitDistrict",
                    )}
                  </Button.Text>
                  <Button.Icon name="arrow-right" color="white" />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="bg-gray-800/50 size-full flex justify-center items-center">
            {visitBlocked ? (
              <FocusRequiredNote />
            ) : (
              <div className="flex items-center gap-3 px-5">
                <Icon name="hand-index-thumb" className="text-blue-300" />
                <Text weight="bold">{t("bottomBar.selectPrompt")}</Text>
              </div>
            )}
          </div>
        )}
      </div>
    </CommonWrapper>
  );
}
