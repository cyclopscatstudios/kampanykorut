import { StorageEngine } from "@shared/logic/application/StorageEngine";
import { RawParty } from "@shared/types";
import { createContext, useContext } from "react";
import type { SessionKey } from "../../../logic/application/SessionKey";

export interface BaseResultModifier {
  id: string;
  partyId: string;
  delta: number;
}

export interface DraftParty extends RawParty {
  votes: number;
  // true once the user edited the id by hand, so it stops following the name
  isIdCustom: boolean;
}

export interface CampaignDraft {
  title: string;
  year: string;
  listSeats: number;
  allSeats: number;
  thresholdPercent: number;
  districtBoost: boolean;
  baseResultModifiers: BaseResultModifier[];
  parties: DraftParty[];
}

export const OTHER_PARTY_ID = "_other";

function createOtherParty(): DraftParty {
  return {
    id: OTHER_PARTY_ID,
    name: "Egyéb",
    color: "#6C757D",
    votes: 0,
    isIdCustom: true,
  };
}

function withOtherParty(draft: CampaignDraft): CampaignDraft {
  if (draft.parties.some((p) => p.id === OTHER_PARTY_ID)) return draft;
  return { ...draft, parties: [...draft.parties, createOtherParty()] };
}

export function createEmptyCampaignDraft(): CampaignDraft {
  return {
    title: "",
    year: String(new Date().getFullYear()),
    listSeats: 93,
    allSeats: 199,
    thresholdPercent: 5,
    districtBoost: true,
    baseResultModifiers: [],
    parties: [createOtherParty()],
  };
}

export function loadCampaignDraft(
  storage: StorageEngine<SessionKey>,
  draftId: string,
): CampaignDraft | null {
  const raw = storage.getItem("draft", "localStorage", draftId);
  if (!raw) return null;
  try {
    return withOtherParty(JSON.parse(raw) as CampaignDraft);
  } catch {
    return null;
  }
}

export interface CampaignDraftContextValue {
  draft: CampaignDraft;
  updateDraft: (patch: Partial<CampaignDraft>) => void;
}

export const CampaignDraftContext =
  createContext<CampaignDraftContextValue | null>(null);

export function useCampaignDraft() {
  const ctx = useContext(CampaignDraftContext);
  if (!ctx) {
    throw new Error(
      "useCampaignDraft must be used within a CampaignDraftProvider",
    );
  }
  return ctx;
}
