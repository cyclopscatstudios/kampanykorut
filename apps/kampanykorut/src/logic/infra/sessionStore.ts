import { createLogger } from "@shared/logger";
import type { StorageEngine } from "@shared/logic/application/StorageEngine";
import type { CampaignState, HistoryItem } from "@shared/types";
import type { SavedCampaignSessionInfo } from "../application/StateEngine";
import { readTurnHistory } from "../application/turnHistoryStorage";
import { db, type SessionRow, type TurnRow } from "./db";

const log = createLogger("SessionStore");

type Session = Omit<SessionRow, "sessionId">;

export class SessionStore {
  private sessions = new Map<string, Session>();
  private turns = new Map<string, HistoryItem[]>();
  private saves: SavedCampaignSessionInfo[] | null = null;
  private dirtySessions = new Set<string>();
  private savesDirty = false;
  private hydration?: Promise<void>;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private storage: StorageEngine) {}

  ready() {
    this.hydration ??= this.hydrate();
    return this.hydration;
  }

  async flush() {
    await this.queue;
  }

  getState(sessionId: string) {
    return this.sessions.get(sessionId)?.state ?? null;
  }

  getHistory(sessionId: string) {
    return this.turns.get(sessionId) ?? null;
  }

  getUpdatedAt(sessionId: string) {
    return this.sessions.get(sessionId)?.updatedAt;
  }

  getSaves() {
    return this.saves;
  }

  sessionIds() {
    return [...new Set([...this.sessions.keys(), ...this.turns.keys()])];
  }

  setState(sessionId: string, state: CampaignState | null) {
    const row = this.updateSession(sessionId, { state: state ?? undefined });
    return this.persist(`campaignState-${sessionId}`, () =>
      db.sessions.put(row),
    );
  }

  touch(sessionId: string, at = Date.now()) {
    const row = this.updateSession(sessionId, { updatedAt: at });
    return this.persist(`autoSaveTimestamp-${sessionId}`, () =>
      db.sessions.put(row),
    );
  }

  commitTurn(
    sessionId: string,
    item: HistoryItem,
    state: CampaignState,
    base: HistoryItem[] = this.getHistory(sessionId) ?? [],
  ) {
    const history = [...base, item];
    this.turns.set(sessionId, history);
    const row = this.updateSession(sessionId, {
      state,
      updatedAt: Date.now(),
    });
    // Rewrite the whole history so earlier turns whose write failed, or turns
    // abandoned beyond the committed prefix, cannot leave gaps or stale rows.
    return this.persist(`campaignState-${sessionId}`, () =>
      db.transaction("rw", db.sessions, db.turns, async () => {
        await replaceTurns(sessionId, history);
        await db.sessions.put(row);
      }),
    );
  }

  appendTurn(sessionId: string, item: HistoryItem) {
    const history = [...(this.getHistory(sessionId) ?? []), item];
    this.turns.set(sessionId, history);
    this.dirtySessions.add(sessionId);
    const turnRow = toTurnRow(sessionId, item, history.length - 1);
    return this.persist(`turnHistory-${sessionId}`, () =>
      db.turns.put(turnRow),
    );
  }

  putSession(
    sessionId: string,
    state: CampaignState | null,
    history: HistoryItem[] | null,
    updatedAt?: number,
  ) {
    const row = this.updateSession(sessionId, {
      state: state ?? undefined,
      ...(updatedAt === undefined ? {} : { updatedAt }),
    });
    this.setTurns(sessionId, history);
    return this.persist(`campaignState-${sessionId}`, () =>
      db.transaction("rw", db.sessions, db.turns, async () => {
        await db.sessions.put(row);
        await replaceTurns(sessionId, history);
      }),
    );
  }

  setHistory(sessionId: string, history: HistoryItem[] | null) {
    this.setTurns(sessionId, history);
    return this.persist(`turnHistory-${sessionId}`, () =>
      db.transaction("rw", db.turns, () => replaceTurns(sessionId, history)),
    );
  }

  clearSession(sessionId: string) {
    this.sessions.delete(sessionId);
    this.turns.delete(sessionId);
    this.dirtySessions.add(sessionId);
    return this.persist(`campaignState-${sessionId}`, () =>
      db.transaction("rw", db.sessions, db.turns, async () => {
        await db.sessions.delete(sessionId);
        await db.turns.where("sessionId").equals(sessionId).delete();
      }),
    );
  }

  setSaves(saves: SavedCampaignSessionInfo[]) {
    this.saves = saves;
    this.savesDirty = true;
    const rows = saves.map((save, position) => ({
      id: save.id,
      position,
      save,
    }));
    return this.persist("savedSessions", () =>
      db.transaction("rw", db.saves, async () => {
        await db.saves.clear();
        await db.saves.bulkPut(rows);
      }),
    );
  }

  private updateSession(sessionId: string, patch: Session): SessionRow {
    const session = { ...this.sessions.get(sessionId), ...patch };
    this.sessions.set(sessionId, session);
    this.dirtySessions.add(sessionId);
    return { sessionId, ...session };
  }

  private setTurns(sessionId: string, history: HistoryItem[] | null) {
    if (history) {
      this.turns.set(sessionId, history);
    } else {
      this.turns.delete(sessionId);
    }
    this.dirtySessions.add(sessionId);
  }

  private persist(key: string, write: () => Promise<unknown>) {
    const done = this.queue.then(write).then(
      () => true,
      (error) => {
        const reason = isQuotaError(error) ? "quota" : "unknown";
        log.error(`failed to write "${key}" to IndexedDB`, { reason, error });
        this.storage.reportWriteError(
          reason,
          this.storage.getPrefixedKey(key),
          error,
        );
        return false;
      },
    );
    this.queue = done;
    return done;
  }

  private async hydrate() {
    let loaded = false;
    try {
      const [sessions, turns, saves] = await db.transaction(
        "r",
        db.sessions,
        db.turns,
        db.saves,
        () =>
          Promise.all([
            db.sessions.toArray(),
            db.turns.toArray(),
            db.saves.toArray(),
          ]),
      );
      for (const { sessionId, ...session } of sessions) {
        if (!this.dirtySessions.has(sessionId)) {
          this.sessions.set(sessionId, session);
        }
      }
      const loadedTurns = new Map<string, HistoryItem[]>();
      for (const { sessionId, index, ...item } of turns) {
        if (!this.dirtySessions.has(sessionId)) {
          const history = loadedTurns.get(sessionId) ?? [];
          history[index] = item;
          loadedTurns.set(sessionId, history);
        }
      }
      loadedTurns.forEach((history, sessionId) =>
        this.turns.set(sessionId, history),
      );
      if (!this.savesDirty && saves.length > 0) {
        this.saves = saves
          .sort((a, b) => a.position - b.position)
          .map((row) => row.save);
      }
      loaded = true;
    } catch (error) {
      log.error("failed to load saved sessions from IndexedDB", { error });
    }
    if (loaded) {
      await this.migrateLegacyStorage();
    } else {
      // Without knowing what IndexedDB holds, migrating could overwrite newer
      // data with legacy data, so the legacy keys are kept untouched.
      log.warn("skipping legacy migration because hydration failed");
    }
  }

  private async migrateLegacyStorage() {
    const prefix = this.storage.getPrefixedKey("");
    const legacy = new Map<string, Partial<Record<LegacyKind, string>>>();
    const migrated: string[] = [];
    const writes: Promise<unknown>[] = [];

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? "";
      const match = LEGACY_KEY.exec(key.slice(prefix.length));
      if (key.startsWith(prefix) && match) {
        const [, kind, sessionId] = match as unknown as [
          string,
          LegacyKind,
          string,
        ];
        legacy.set(sessionId, { ...legacy.get(sessionId), [kind]: key });
      }
    }

    legacy.forEach((keys, sessionId) => {
      const all = Object.values(keys);
      if (this.sessions.has(sessionId) || this.turns.has(sessionId)) {
        migrated.push(...all);
        return;
      }
      try {
        const read = (kind: LegacyKind) =>
          keys[kind] ? localStorage.getItem(keys[kind]) : null;
        const state = read("campaignState");
        const history = read("turnHistory");
        const timestamp = read("autoSaveTimestamp");
        const savedAt = timestamp ? new Date(timestamp).getTime() : NaN;
        writes.push(
          this.putSession(
            sessionId,
            state ? JSON.parse(state) : null,
            history ? readTurnHistory(history) : null,
            Number.isFinite(savedAt) ? savedAt : undefined,
          ).then((ok) => ok && migrated.push(...all)),
        );
      } catch (error) {
        log.warn("dropping unreadable legacy session", { sessionId, error });
        migrated.push(...all);
      }
    });

    const savesKey = this.storage.getPrefixedKey("savedSessions");
    const savedSessions = localStorage.getItem(savesKey);
    if (savedSessions !== null) {
      try {
        const parsed: unknown = JSON.parse(savedSessions);
        if (this.saves === null && Array.isArray(parsed)) {
          writes.push(
            this.setSaves(parsed).then((ok) => ok && migrated.push(savesKey)),
          );
        } else {
          migrated.push(savesKey);
        }
      } catch (error) {
        log.warn("dropping unreadable legacy saved sessions", { error });
        migrated.push(savesKey);
      }
    }

    await Promise.all(writes);
    migrated.forEach((key) => localStorage.removeItem(key));
    if (migrated.length > 0) {
      log.info("Moved saved games from localStorage to IndexedDB", {
        keys: migrated.length,
      });
    }
  }
}

type LegacyKind = "campaignState" | "turnHistory" | "autoSaveTimestamp";

const LEGACY_KEY = /^(campaignState|turnHistory|autoSaveTimestamp)-(.+)$/;

function toTurnRow(
  sessionId: string,
  item: HistoryItem,
  index: number,
): TurnRow {
  return { ...item, sessionId, index };
}

async function replaceTurns(sessionId: string, history: HistoryItem[] | null) {
  await db.turns.where("sessionId").equals(sessionId).delete();
  if (history) {
    await db.turns.bulkPut(
      history.map((item, index) => toTurnRow(sessionId, item, index)),
    );
  }
}

function isQuotaError(error: unknown) {
  const names = [
    (error as { name?: string })?.name,
    (error as { inner?: { name?: string } })?.inner?.name,
  ];
  return names.includes("QuotaExceededError");
}
