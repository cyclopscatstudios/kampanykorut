import { isMayoralElection, type RaceView } from "@shared/domain";
import { AreaIssueView, getAreaIssues } from "@shared/domain/political/Issues";
import {
  CandidateListData,
  CurrentView,
  District,
  DistrictPoligon,
  ElectionConfig,
  RawParty,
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
import { BottomSheet } from "../BottomSheet";
import { getWinnerResultByCandidateList } from "../map.utils";
import { AreaIssues } from "./AreaIssues";
import { DecidedDistrictNote } from "./DecidedDistrictNote";
import {
  formatVoters,
  getDecidedFills,
  getDistrictInsight,
  getDistrictName,
  getSwingColor,
} from "./districtInsight.utils";
import { DistrictList, InsightBadge } from "./DistrictList";
import { FocusRequiredNote } from "./FocusRequiredNote";
import { MapWrapper } from "./MapWrapper";
import { CollapsibleEstimate, EstimateSheetContent } from "./MobileEstimate";
import { getSwingFactorByDistrict } from "./swingFactor.utils";
import {
  getMapChanges,
  getVisibleDeltas,
  type MapChange,
  type VisitChange,
  type VisitChangeView,
} from "./visitChange.utils";
import { VisitChangeSummary } from "./VisitChangeSummary";

type MobileView = "list" | "map";
type SheetMode = "district" | "estimate";

const MOBILE_VIEW_KEY = "kampanykorut_mobileMapView";

const COUNTRY_MAP_RATIO = 0.7;
const CITY_MAP_RATIO = 0.9;

interface MobileMapViewProps {
  isCityMap: boolean;
  districts: DistrictPoligon[];
  capitalCity: DistrictPoligon[];
  candidateListData: CandidateListData[];
  electionConfig: ElectionConfig;
  nationalPercentages?: Record<string, number>;
  selectedDistrict: District | null;
  onSetDistrict: (district: District | null) => void;
  onSetView: (view: CurrentView) => void;
  visitBlocked?: boolean;
  decided?: boolean;
  decidedDistricts?: Set<string>;
  secededMegyekods?: number[];
  isReturning?: boolean;
  mapOverlay?: ReactNode;
  visitChange?: VisitChangeView;
    race?: RaceView;
}

export function MobileMapView({
  isCityMap,
  districts,
  capitalCity,
  candidateListData,
  electionConfig,
  nationalPercentages,
  selectedDistrict,
  onSetDistrict,
  onSetView,
  visitBlocked,
  decided,
  decidedDistricts,
  secededMegyekods,
  isReturning,
  mapOverlay,
  visitChange,
    race,
}: MobileMapViewProps) {
  const changes = visitChange
    ? getMapChanges(visitChange.change, visitChange.partyId)
    : undefined;
  const listChanges = visitChange
    ? getVisibleDeltas(visitChange.change, visitChange.partyId)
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
  const [view, setViewState] = useState<MobileView>(() => {
    try {
      return sessionStorage.getItem(MOBILE_VIEW_KEY) === "map" ? "map" : "list";
    } catch {
      return "list";
    }
  });
  const setView = (next: MobileView) => {
    setViewState(next);
    try {
      sessionStorage.setItem(MOBILE_VIEW_KEY, next);
    } catch {
      return;
    }
  };
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<SheetMode>("district");

  const openDistrict = (district: District) => {
    onSetDistrict(district);
    setSheetMode("district");
    setIsSheetOpen(true);
  };

  const openEstimate = () => {
    setSheetMode("estimate");
    setIsSheetOpen(true);
  };

  const sheetData = candidateListData.find(
    (district) =>
      district.megyekod === selectedDistrict?.megyekod &&
      district.oevk === selectedDistrict?.oevk,
  );

  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(90%_60%_at_50%_0%,rgba(40,80,160,0.12),transparent_60%)] pt-3">
      {visitBlocked && (
        <FocusRequiredNote className="mx-4 mb-3 flex-wrap rounded-[10px] bg-amber-400/8 px-3 py-2" />
      )}
      <div className="mx-4 mb-3 flex items-center gap-2">
        {mapOverlay && <div className="shrink-0">{mapOverlay}</div>}
        <div className="flex flex-1 gap-1 rounded-[10px] border border-white/8 bg-white/4 p-0.75">
          {(["list", "map"] as const).map((option) => (
            <Button
              key={option}
              variant="tertiary"
              size="md"
              block
              selected={view === option}
              onClick={() => setView(option)}
              className="flex-1"
            >
              <Button.Text>{t(`districtList.view.${option}`)}</Button.Text>
            </Button>
          ))}
        </div>
      </div>

      {visitChange?.isSummaryOpen && (
        <VisitChangeSummary
          view={visitChange}
          parties={electionConfig.parties}
          className="mx-4 mb-3 w-auto!"
        />
      )}

      {!selectedDistrict && !visitBlocked && (
        <p className="mx-4 mb-3 text-sm font-semibold text-slate-200">
          {t("districtList.selectPrompt")}
        </p>
      )}

      {view === "list" ? (
        <DistrictList
          isCityMap={isCityMap}
          candidateListData={candidateListData}
          parties={electionConfig.parties}
          selectedDistrict={selectedDistrict}
          changes={listChanges}
          decidedDistricts={decidedDistricts}
          scrollToSelected={!visitChange?.isSummaryOpen}
          onSelect={(district) =>
            openDistrict(getWinnerResultByCandidateList(district))
          }
        />
      ) : (
        <MobileMap
          isCityMap={isCityMap}
          districts={districts}
          capitalCity={capitalCity}
          candidateListData={candidateListData}
          electionConfig={electionConfig}
          selectedDistrict={selectedDistrict}
          onSelect={openDistrict}
          onOpenEstimate={openEstimate}
          changes={changes}
          fills={decidedFills}
        />
      )}

      <BottomSheet
        open={isSheetOpen}
        title={
          sheetMode === "estimate"
            ? t(
                isCityMap
                  ? "estimatePanel.cityTitle"
                  : "estimatePanel.nationalTitle",
              )
            : (sheetData?.megye ?? "")
        }
        onClose={() => setIsSheetOpen(false)}
        hideTitle
        fitContent
        tall
        footer={
          sheetMode === "district" &&
          sheetData && (
            <DistrictSheetFooter
              onVisit={() => onSetView("QuestionView")}
              visitBlocked={visitBlocked}
              decided={decided}
              isReturning={isReturning}
            />
          )
        }
      >
        {sheetMode === "estimate" ? (
          <EstimateSheetContent
            key={`${sheetData?.megyekod}-${sheetData?.oevk}`}
            district={sheetData}
            swingFactor={getSwingFactorByDistrict(undefined, sheetData)}
            parties={electionConfig.parties}
            nationalPercentages={nationalPercentages}
            isCityMap={isCityMap}
            isMayoral={isMayoralElection(electionConfig)}
            visitChange={visitChange?.change}
                        race={race}
            onClose={() => setIsSheetOpen(false)}
          />
        ) : (
          sheetData && (
            <DistrictSheetContent
              key={`${sheetData.megyekod}-${sheetData.oevk}`}
              isCityMap={isCityMap}
              district={sheetData}
              parties={electionConfig.parties}
              nationalPercentages={nationalPercentages}
              onClose={() => setIsSheetOpen(false)}
              issues={getAreaIssues(electionConfig, sheetData.megyekod)}
              visitChange={visitChange?.change}
                            race={race}
            />
          )
        )}
      </BottomSheet>
    </div>
  );
}

function MobileMap({
  isCityMap,
  districts,
  capitalCity,
  candidateListData,
  electionConfig,
  selectedDistrict,
  onSelect,
  onOpenEstimate,
  changes,
  fills,
}: {
  isCityMap: boolean;
  districts: DistrictPoligon[];
  capitalCity: DistrictPoligon[];
  candidateListData: CandidateListData[];
  electionConfig: ElectionConfig;
  selectedDistrict: District | null;
  onSelect: (district: District) => void;
  onOpenEstimate: () => void;
  changes?: Record<string, MapChange>;
  fills?: Record<string, string>;
}) {
  const [showCapital, setShowCapital] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const { width = 0 } = useResizeObserver({
    ref: mapRef as RefObject<HTMLDivElement>,
  });
  const visibleDistricts = showCapital ? capitalCity : districts;
  const mapWidth = Math.floor(width);
  const mapHeight = showCapital
    ? mapWidth
    : Math.round(mapWidth * (isCityMap ? CITY_MAP_RATIO : COUNTRY_MAP_RATIO));
  const titleKey = isCityMap
    ? "districtList.map.cityTitle"
    : showCapital
      ? "districtList.map.capitalTitle"
      : "districtList.map.countryTitle";

  return (
    <div className="mx-4 flex flex-col gap-2.5 pb-6">
      <div className="relative rounded-2xl border border-white/8 bg-[rgba(15,29,54,0.55)] p-4">
        <div className="mb-2 flex min-h-[30px] items-center justify-between gap-2">
          <span className="text-xs uppercase tracking-[1.4px] text-slate-400">
            {t(titleKey, { count: visibleDistricts.length })}
          </span>
          {capitalCity.length > 0 && (
            <Button
              variant="tertiary"
              size="sm"
              onClick={() => setShowCapital((value) => !value)}
              className="shrink-0"
            >
              {t(
                showCapital
                  ? "districtList.map.showCountry"
                  : "districtList.map.showCapital",
              )}
            </Button>
          )}
          <Button
            onClick={onOpenEstimate}
            variant="tertiary"
            size="sm"
            className="shrink-0"
          >
            <Button.Icon name="bar-chart-fill" size="xs" color="lightBlue" />
            {t("estimatePanel.mobile.open")}
          </Button>
        </div>
        <div ref={mapRef} className="w-full" style={{ height: mapHeight }}>
          {mapWidth > 0 && (
            <MapWrapper
              key={`${showCapital}-${mapWidth}`}
              width={mapWidth}
              height={mapHeight}
              districts={visibleDistricts}
              results={candidateListData}
              handleDistrict={onSelect}
              selectedDistrict={selectedDistrict}
              electionConfig={electionConfig}
              changes={changes}
              fills={fills}
            />
          )}
        </div>
      </div>
      <MapLegend
        parties={electionConfig.parties}
        candidateListData={candidateListData}
      />
    </div>
  );
}

function MapLegend({
  parties,
  candidateListData,
}: {
  parties: RawParty[];
  candidateListData: CandidateListData[];
}) {
  const leadingPartyIds = new Set<string>(
    candidateListData.map(
      (district) => getWinnerResultByCandidateList(district).winner,
    ),
  );
  const leadingParties = parties.filter((party) =>
    leadingPartyIds.has(party.id),
  );

  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 px-1 text-xs text-slate-400">
      {leadingParties.map((party) => (
        <span key={party.id} className="flex items-center gap-1.5">
          <span
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: party.color }}
          />
          {t("districtList.map.leads", { party: party.name })}
        </span>
      ))}
    </div>
  );
}

function DistrictSheetContent({
  isCityMap,
  district,
  parties,
  nationalPercentages,
  onClose,
  issues,
  visitChange,
    race,
}: {
  isCityMap: boolean;
  district: CandidateListData;
  issues: AreaIssueView[];
  parties: RawParty[];
  nationalPercentages?: Record<string, number>;
  onClose: () => void;
  visitChange?: VisitChange;
    race?: RaceView;
}) {
  const { leadingParty, swingFactor } = getDistrictInsight(district, parties);

  return (
    <div className="flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-[1.6px] text-slate-400">
            {t(
              isCityMap
                ? "districtList.sheet.cityLabel"
                : "districtList.sheet.label",
            )}
          </div>
          <div className="mt-0.5 text-xl font-bold tracking-[-0.3px] text-slate-100">
            {isCityMap
              ? getDistrictName(district, isCityMap)
              : district.telepules === district.megye
                ? district.megye
                : `${district.megye} · ${getDistrictName(district, isCityMap)}`}
          </div>
          {!isCityMap && district.telepules !== district.megye && (
            <div className="mt-px text-xs text-blue-400">
              {district.telepules}
            </div>
          )}
        </div>
        <Button
          variant="tertiary"
          size="sm"
          iconOnly
          onClick={onClose}
          className="rounded-full!"
          aria-label={t("bottomSheet.close")}
        >
          <Button.Icon name="x-lg" />
        </Button>
      </div>

      <div className="mt-4.5 grid grid-cols-2 gap-3">
        <SheetMetric label={t("bottomBar.population")}>
          {formatVoters(district.valasztopolgar)}
          {t("bottomBar.k")}
        </SheetMetric>
        <SheetMetric label={t("bottomBar.swingFactor")}>
          <span style={{ color: getSwingColor(swingFactor) }}>
            {swingFactor.label}
          </span>
        </SheetMetric>
        {leadingParty && (
          <div className="col-span-2">
            <SheetMetric label={t("districtList.sheet.currentLead")}>
              <InsightBadge
                color={leadingParty.color}
                label={leadingParty.name}
              />
            </SheetMetric>
          </div>
        )}
        {issues.length > 0 && (
          <div className="col-span-2">
            <AreaIssues issues={issues} collapsible />
          </div>
        )}
      </div>

      <div className="mt-4.5">
        <CollapsibleEstimate
          district={district}
          swingFactor={swingFactor}
          parties={parties}
          nationalPercentages={nationalPercentages}
          isCityMap={isCityMap}
          visitChange={visitChange}
                    race={race}
        />
      </div>
    </div>
  );
}

function DistrictSheetFooter({
  onVisit,
  visitBlocked,
  decided,
  isReturning,
}: {
  onVisit: () => void;
  visitBlocked?: boolean;
  decided?: boolean;
  isReturning?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      {visitBlocked && (
        <FocusRequiredNote className="flex-wrap justify-center" />
      )}
      {decided && !visitBlocked && (
        <DecidedDistrictNote className="justify-center" />
      )}
      <Button
        size="large"
        block
        onClick={onVisit}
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
  );
}

function SheetMetric({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="text-xs uppercase tracking-[1.2px] text-slate-400">
        {label}
      </div>
      <div className="mt-1 text-sm font-semibold text-slate-100">
        {children}
      </div>
    </div>
  );
}
