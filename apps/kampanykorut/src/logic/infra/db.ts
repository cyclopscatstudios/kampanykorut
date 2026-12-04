import type { CampaignState, HistoryItem } from "@shared/types";
import Dexie, { type EntityTable, type Table } from "dexie";
import type { SavedCampaignSessionInfo } from "../application/StateEngine";

export type SessionRow = {
  sessionId: string;
  campaignId: string;
  state: CampaignState;
  turn: number;
  updatedAt: number;
};

export type TurnRow = HistoryItem & { sessionId: string };

export type SaveRow = SavedCampaignSessionInfo;

export const db = new Dexie("kampanykorut") as Dexie & {
  sessions: EntityTable<SessionRow, "sessionId">;
  turns: Table<TurnRow, [string, number]>;
  saves: EntityTable<SaveRow, "id">;
};

db.version(1).stores({
  sessions: "sessionId, updatedAt",
  turns: "[sessionId+turn], sessionId",
  saves: "id, sessionId",
});
