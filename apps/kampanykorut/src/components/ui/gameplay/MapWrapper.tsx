import { isCityDistrictMap } from "@shared/domain";
import {
  CandidateListData,
  District,
  DistrictPoligon,
  ElectionConfig,
} from "@shared/types";
import { Button } from "@shared/ui/Button";
import classNames from "classnames";
import { t } from "i18next";
import { type ReactNode, useState } from "react";
import { useWheelZoom, type ViewBox } from "../../../hooks/useWheelZoom";
import { DistrictMap } from "../../DistrictMap/DistrictMap";
import type { MapChange } from "./visitChange.utils";

export function MapWrapper({
  districts,
  handleDistrict,
  selectedDistrict,
  results,
  className,
  width = 800,
  height = 550,
  isGameEnded = false,
  stroke = "#000000FF",
  view,
  electionConfig,
  overlay,
  changes,
  fills,
  defs,
  controls = true,
    locked,
}: {
  districts: DistrictPoligon[];
  handleDistrict?: (r: District) => void;
  results: CandidateListData[];
  selectedDistrict?: District | null;
  className?: string;
  width?: number;
  height?: number;
  isGameEnded?: boolean;
  stroke?: string;
  view?: ViewBox;
  electionConfig?: ElectionConfig;
  overlay?: ReactNode;
  changes?: Record<string, MapChange>;
  fills?: Record<string, string>;
  defs?: ReactNode;
  controls?: boolean;
    locked?: boolean;
}) {
  const initialView = view ?? { x: 0, y: 0, w: width, h: height };
  const [viewBox, setViewBox] = useState<ViewBox>(initialView);
  const [size, setSize] = useState({ width, height });
  if (size.width !== width || size.height !== height) {
    setSize({ width, height });
    setViewBox(initialView);
  }

  const wheel = useWheelZoom(setViewBox, width, height);

  const BASE_STROKE_WIDTH = 0.8;
  const zoomRatio = viewBox.w / initialView.w;
  const dynamicStrokeWidth = Math.max(0.05, BASE_STROKE_WIDTH * zoomRatio);

  return (
    <div
      style={{ width, height }}
      data-surface="card"
      className={classNames(
        "relative overflow-hidden rounded-md bg-blue-400/10 border border-blue-50/10",
        className,
      )}
    >
      <DistrictMap
        districts={districts}
        result={results}
        onClick={handleDistrict}
        onDoubleClick={handleDistrict}
        width={width}
        height={height}
        stroke={stroke}
        strokeWidth={dynamicStrokeWidth}
        selectedDistrict={selectedDistrict}
        viewBox={viewBox}
        wheel={wheel}
        isGameEnded={isGameEnded}
        changes={changes}
        electionConfig={electionConfig}
        fills={fills}
        defs={defs}
                locked={locked}
      />
      {overlay && <div className="absolute left-2 top-2 z-10">{overlay}</div>}
      {isCityDistrictMap(electionConfig) && (
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-1 left-2 text-xs text-slate-400 hover:text-slate-200"
        >
          © OpenStreetMap
        </a>
      )}
      {controls && (
        <div className="absolute bottom-2 right-2 flex gap-1">
          <Button
            variant="tertiary"
            aria-label={t("mapControls.zoomIn")}
            onClick={() => wheel.zoomIn()}
            className="border border-blue-50/10"
          >
            <Button.Icon name="plus" />
          </Button>
          <Button
            variant="tertiary"
            aria-label={t("mapControls.reset")}
            onClick={() => wheel.resetViewBox(initialView)}
            className="border border-blue-50/10"
          >
            <Button.Icon name="fullscreen" />
          </Button>
          <Button
            variant="tertiary"
            aria-label={t("mapControls.zoomOut")}
            onClick={() => wheel.zoomOut()}
            className="border border-blue-50/10"
          >
            <Button.Icon name="dash" />
          </Button>
        </div>
      )}
    </div>
  );
}
