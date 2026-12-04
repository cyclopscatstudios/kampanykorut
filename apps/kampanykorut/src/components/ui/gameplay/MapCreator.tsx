import { isCityDistrictMap, type RaceView } from "@shared/domain";
import {
  CandidateListData,
  CurrentView,
  District,
  DistrictPoligon,
  ElectionConfig,
} from "@shared/types";
import { Button } from "@shared/ui/Button";
import { t } from "i18next";
import {
  type ReactNode,
  type RefObject,
  useMemo,
  useRef,
  useState,
} from "react";
import { useResizeObserver } from "usehooks-ts";
import { getWinnerResultByCandidateList } from "../map.utils";
import { BottomBar } from "./BottomBar";
import { getDecidedFills } from "./districtInsight.utils";
import { DistrictList } from "./DistrictList";
import { MapSidePanel } from "./MapSidePanel";
import { MapWrapper } from "./MapWrapper";
import { getSwingFactorByDistrict } from "./swingFactor.utils";
import {
  getMapChanges,
  getVisibleDeltas,
  type VisitChangeView,
} from "./visitChange.utils";
import { VisitChangeSummary } from "./VisitChangeSummary";

const MAX_MAP_HEIGHT = 450;
const MIN_MAP_HEIGHT = 280;
const MAIN_MAP_WIDTH = 700;
const SIDE_PANEL_WIDTH = 402;
const ROW_GAP = 16;
const MAP_VIEW_MODES = ["map", "list"] as const;
type MapViewMode = (typeof MAP_VIEW_MODES)[number];

interface MapCreatorProps {
  districts: DistrictPoligon[];
  candidateListData: CandidateListData[];
  capitalCity: DistrictPoligon[];
  setCurrentView: (currentView: CurrentView) => void;
  selectedDistrict?: District | null;
  setSelectedDistrict: (district: District | null) => void;
  nationalPercentages?: Record<string, number>;
  electionConfig: ElectionConfig;
  visitBlocked?: boolean;
  decided?: boolean;
  decidedDistricts?: Set<string>;
  secededMegyekods?: number[];
  isReturning?: boolean;
  mapOverlay?: ReactNode;
  visitChange?: VisitChangeView;
    race?: RaceView;
}

export function MapCreator({
  candidateListData,
  capitalCity,
  districts,
  setCurrentView,
  selectedDistrict,
  setSelectedDistrict,
  nationalPercentages,
  electionConfig,
  visitBlocked,
  decided,
  decidedDistricts,
  secededMegyekods,
  isReturning,
  mapOverlay,
  visitChange,
    race,
}: MapCreatorProps) {
  const swingFactor = getSwingFactorByDistrict(selectedDistrict);
  const [view, setView] = useState<MapViewMode>("map");
  const rowRef = useRef<HTMLDivElement>(null);
  const { width: rowWidth = 0, height: rowHeight = 0 } = useResizeObserver({
    ref: rowRef as RefObject<HTMLDivElement>,
  });
  const mapWidth = Math.min(
    MAIN_MAP_WIDTH,
    Math.floor(rowWidth) - SIDE_PANEL_WIDTH - ROW_GAP,
  );
  const mapHeight = Math.max(
    MIN_MAP_HEIGHT,
    Math.min(MAX_MAP_HEIGHT, Math.floor(rowHeight)),
  );
  const isCityMap = isCityDistrictMap(electionConfig);
  const changes = visitChange
    ? getMapChanges(visitChange.change, visitChange.partyId)
    : undefined;
  const decidedFills = useMemo(
    () =>
      getDecidedFills(
        candidateListData,
        decidedDistricts,
        electionConfig.parties,
        secededMegyekods,
      ),
    [
      candidateListData,
      decidedDistricts,
      electionConfig.parties,
      secededMegyekods,
    ],
  );
  const listChanges = visitChange
    ? getVisibleDeltas(visitChange.change, visitChange.partyId)
    : undefined;
  return (
    <div className="flex flex-col h-full overflow-y-auto items-center py-3 px-4">
      <div className="w-full max-w-[1118px] flex items-center gap-1.5 mb-2 mt-auto">
        {MAP_VIEW_MODES.map((mode) => (
          <Button
            key={mode}
            variant="tertiary"
            size="sm"
            selected={view === mode}
            aria-pressed={view === mode}
            onClick={() => setView(mode)}
          >
            <Button.Icon name={mode === "map" ? "map" : "list-ul"} />
            <Button.Text>{t(`districtList.view.${mode}`)}</Button.Text>
          </Button>
        ))}
        {visitChange?.isSummaryOpen && (
          <VisitChangeSummary
            view={visitChange}
            parties={electionConfig.parties}
            variant="strip"
            className="ml-auto"
          />
        )}
      </div>
      <div
        ref={rowRef}
        style={{ minHeight: MIN_MAP_HEIGHT, maxHeight: MAX_MAP_HEIGHT }}
        className="flex flex-1 justify-center gap-4 mb-4 w-full max-w-[1118px]"
      >
        {rowHeight === 0 ? null : view === "map" ? (
          <MapWrapper
            width={mapWidth}
            height={mapHeight}
            districts={districts}
            results={candidateListData}
            handleDistrict={setSelectedDistrict}
            selectedDistrict={selectedDistrict}
            electionConfig={electionConfig}
            className="w-full"
            overlay={mapOverlay}
            changes={changes}
            fills={decidedFills}
          />
        ) : (
          <div
            style={{ width: mapWidth, height: mapHeight }}
            data-surface="card"
            className="overflow-y-auto overscroll-contain rounded-md bg-blue-400/10 border border-blue-50/10 pt-4"
          >
            <DistrictList
              isCityMap={isCityMap}
              candidateListData={candidateListData}
              parties={electionConfig.parties}
              selectedDistrict={selectedDistrict ?? null}
              changes={listChanges}
              decidedDistricts={decidedDistricts}
              onSelect={(district) =>
                setSelectedDistrict(getWinnerResultByCandidateList(district))
              }
            />
          </div>
        )}
        {rowHeight > 0 && (
          <MapSidePanel
            width={SIDE_PANEL_WIDTH}
            height={mapHeight}
            capitalCity={capitalCity}
            candidateListData={candidateListData}
            selectedDistrict={selectedDistrict}
            setSelectedDistrict={setSelectedDistrict}
            swingFactor={swingFactor}
            nationalPercentages={nationalPercentages}
            electionConfig={electionConfig}
            isCityMap={isCityMap}
            changes={changes}
            fills={decidedFills}
            visitChange={visitChange?.change}
                        race={race}
          />
        )}
      </div>
      <div className="w-full max-w-[1118px] mb-auto">
        <BottomBar
          data={selectedDistrict}
          onClick={() => setCurrentView("QuestionView")}
          swingFactor={swingFactor}
          visitBlocked={visitBlocked}
          decided={decided}
          isReturning={isReturning}
        />
      </div>
    </div>
  );
}
