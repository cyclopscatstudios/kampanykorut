import type { CampaignState, GameMode } from "@shared/types";
import { useEffect, useState } from "react";
import { useCheatSettings } from "./cheatStore";

export interface WinningLine {
  name: string;
  side: string;
  focuses: string[];
    actions?: string[];
  strategy?: string;
  governments: { partners: string[]; outcome: string }[];
  answers: Record<string, string>;
}

interface WinningPathsFile {
  campaign: string;
  gameMode?: GameMode;
  lines: WinningLine[];
}

const files = import.meta.glob<WinningPathsFile>(
  "@shared/validation/winningPaths/*.json",
  { import: "default" },
);

const cache = new Map<string, Promise<WinningPathsFile[]>>();

// A campaign may have one file per mode: `<id>.json` and `<id>_<mode>.json`.
function loadFiles(campaignId: string): Promise<WinningPathsFile[]> {
  const id = toFileKey(campaignId);
  const loaders = Object.entries(files)
    .filter(([path]) => {
      const name = toFileKey(path.split("/").pop()!).replace(/\.json$/, "");
      return name === id || name.startsWith(`${id}_`);
    })
    .map(([, loader]) => loader);
  if (!cache.has(id)) {
    cache.set(
      id,
      Promise.all(loaders.map((load) => load())).then((all) =>
        all.filter((file) => toFileKey(file.campaign) === id),
      ),
    );
  }
  return cache.get(id)!;
}

function loadLines(
  campaignId: string,
  mode: GameMode | undefined,
): Promise<WinningLine[]> {
  return loadFiles(campaignId).then((all) =>
    all
      .filter((file) => !file.gameMode || !mode || file.gameMode === mode)
      .flatMap((file) => file.lines),
  );
}

function toFileKey(name: string) {
  return name.replaceAll("-", "_");
}

export function getSideKey(state?: CampaignState) {
  const side = state?.playerSide;
  if (!state || !side) {
    return undefined;
  }
  return `${state.activeCampaignId}|${side.partyId}/${side.candidateId ?? ""}${state.gameMode ? `|${state.gameMode}` : ""}`;
}

function getSide(state?: CampaignState) {
  return state?.playerSide
    ? `${state.playerSide.partyId}/${state.playerSide.candidateId ?? ""}`
    : undefined;
}

export async function loadSideLines(
  state: CampaignState,
): Promise<WinningLine[]> {
  const side = getSide(state);
  if (!side) return [];
  const all = await loadLines(state.activeCampaignId, state.gameMode);
  return all.filter((line) => line.side === side);
}

export function useSideLines(state?: CampaignState) {
  const [loaded, setLoaded] = useState<{ key: string; lines: WinningLine[] }>();
  const campaignId = state?.activeCampaignId;
  const side = getSide(state);
  const mode = state?.gameMode;
  const key = getSideKey(state);

  useEffect(() => {
    if (!campaignId || !side || !key) {
      return;
    }
    let active = true;
    loadLines(campaignId, mode).then((all) => {
      if (active) {
        setLoaded({ key, lines: all.filter((line) => line.side === side) });
      }
    });
    return () => {
      active = false;
    };
  }, [campaignId, side, mode, key]);

  return loaded && loaded.key === key ? loaded.lines : [];
}

export function useFollowedLine(state?: CampaignState) {
  const settings = useCheatSettings();
  const lines = useSideLines(
    settings.enabled && settings.followPath ? state : undefined,
  );
  const key = getSideKey(state);
  if (!settings.enabled || !settings.followPath || !key) {
    return undefined;
  }
  return lines.find((line) => line.name === settings.selectedLines[key]);
}
