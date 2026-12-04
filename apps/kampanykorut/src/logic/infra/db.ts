import type { CampaignState, HistoryItem } from "@shared/types";
import Dexie, { type EntityTable, type Table } from "dexie";
import type { SavedCampaignSessionInfo } from "../application/StateEngine";

export type SessionRow = {
  sessionId: string;
  state?: CampaignState;
  updatedAt?: number;
};

export type TurnRow = HistoryItem & { sessionId: string; index: number };

export type SaveRow = {
  id: string;
  position: number;
  save: SavedCampaignSessionInfo;
};

export const db = new Dexie("kampanykorut") as Dexie & {
  sessions: EntityTable<SessionRow, "sessionId">;
  turns: Table<TurnRow, [string, number]>;
  saves: EntityTable<SaveRow, "id">;
};

db.version(1).stores({
  sessions: "sessionId, updatedAt",
  turns: "[sessionId+index], sessionId",
  saves: "id",
});
