import { DistrictGroupEngine, VoterEnvironment } from "@shared/domain";
import { createLogger } from "@shared/logger/logger";
import type { StorageEngine } from "@shared/logic/application/StorageEngine";
import { CampaignState, HistoryItem } from "@shared/types";
import { singleton } from "tsyringe";
import { v4 as uuidv4 } from "uuid";
import type { ConfigEngine } from "./ConfigEngine";
import { Emitter } from "./Emitter";
import type { IdGenerator } from "./IdGenerator";
import type { Navigation } from "./navigation/Navigation";
import type { SessionKey } from "./SessionKey";
import { DEFAULT_CAMPAIGN_ID, type StateHandler } from "./StateHandler";
import { readTurnHistory, writeTurnHistory } from "./turnHistoryStorage";

export type SavedCampaignSessionInfo = {
  id: string;
  sessionId: string;
  campaignId: string;
  name: string;
  lastSaved?: string;
  type?: "manual" | "auto";
  turn?: number;
  sourceSessionId?: string;
};

type AutoSaveRegistryEntry = {
  campaignId: string;
  sessionId: string;
};

type CurrentSession = {
  sessionId: string;
  state?: CampaignState | null;
  history?: HistoryItem[] | null;
};

export function toStoredCampaignState(state: CampaignState): CampaignState {
  if (!state.pollingOpnions) {
    return state;
  }
  const { selectedPollsterId, polls } = state.pollingOpnions;
  return { ...state, pollingOpnions: { selectedPollsterId, polls } };
}

const MAX_SAVED_SESSIONS = 5;
const MAX_AUTO_SAVES = 5;
const ACTIVE_SESSION_WINDOW_MS = 60 * 60 * 1000;
export const SAVED_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const AUTO_SAVE_SLOT_ID = "auto-save-slot";

const log = createLogger("CampaignStateEngine");

export type ClearTypes = "restart" | "exit";

@singleton()
export class StateEngine extends Emitter<CampaignState> {
  private current: CurrentSession = { sessionId: "" };

  constructor(
    private gameConfigEngine: ConfigEngine,
    private voterEnvironment: VoterEnvironment,
    private districtGroupEngine: DistrictGroupEngine,
    private storage: StorageEngine<SessionKey>,
    private generateId: IdGenerator,
    private navigation: Navigation,
    private stateHandler: StateHandler,
  ) {
    log.debug("CampaignStateEngine initialized");
    super();
    this.getCampaignState = this.getCampaignState.bind(this);
    this.updateCampaignState = this.updateCampaignState.bind(this);
    this.safeStringify = this.safeStringify.bind(this);
    this.saveState = this.saveState.bind(this);
    this.commitTurn = this.commitTurn.bind(this);
    this.init();
    this.getSavedGameSessions();
  }

  init(force = false) {
    if (this.shouldGenerateNewSessionId(force)) {
      const id = this.generateId();
      log.info("New session id generated", { sessionId: id, force });
      this.saveSessionId(id);
    }
  }

  startNewSession() {
    const url = new URL(window.location.href);
    if (url.searchParams.has("sessionId")) {
      url.searchParams.delete("sessionId");
      window.history.replaceState(window.history.state, "", url);
    }
    this.init(true);
    this.stateHandler.set("campaignState", null);
  }

  getHistory(): HistoryItem[] | null {
    const { sessionId } = this.currentSession();
    const history = this.getStoredHistory();
    return history ? this.trimToCommittedTurns(history, sessionId) : null;
  }

  getSavedGameSessions() {
    const savedSessions = this.storage.getItem("savedSessions", "localStorage");
    if (!savedSessions) {
      return [];
    }
    const parsed = JSON.parse(savedSessions) as SavedCampaignSessionInfo[];
    let needsRewrite = false;
    const now = Date.now();
    const migrated = parsed.map((s) => {
      if (s.id && s.type && s.lastSaved) {
        return s;
      }
      needsRewrite = true;
      return {
        ...s,
        id: s.id || uuidv4(),
        type: s.type ?? "manual",
        lastSaved: s.lastSaved ?? new Date(now).toISOString(),
      } as SavedCampaignSessionInfo;
    });
    const expired = migrated.filter((s) => this.isExpired(s, now));
    const active = migrated.filter((s) => !this.isExpired(s, now));
    if (expired.length > 0) {
      needsRewrite = true;
      expired.forEach((s) => this.clearSessionStorage(s.sessionId));
      log.info("Expired saved sessions removed", {
        ids: expired.map((s) => s.id),
      });
    }
    if (needsRewrite) {
      this.storage.setItem(
        "savedSessions",
        JSON.stringify(active),
        "localStorage",
      );
    }
    return active;
  }

  deleteSavedSession(session: SavedCampaignSessionInfo) {
    if (session.type === "auto") {
      this.unregisterAutoSaveSession(session.sessionId);
      if (session.sessionId !== this.getSessionId()) {
        this.clearSessionStorage(session.sessionId);
      }
      log.info("Auto-save deleted", { sessionId: session.sessionId });
      return;
    }
    const remaining = this.getSavedGameSessions().filter(
      (s) => s.id !== session.id,
    );
    this.storage.setItem(
      "savedSessions",
      JSON.stringify(remaining),
      "localStorage",
    );
    if (!remaining.some((s) => s.sessionId === session.sessionId)) {
      this.clearSessionStorage(session.sessionId);
    }
    log.info("Saved session deleted", {
      id: session.id,
      sessionId: session.sessionId,
    });
  }

  getAutoSaveSessions(): SavedCampaignSessionInfo[] {
    return this.getAutoSaveRegistry()
      .map(({ campaignId, sessionId }): SavedCampaignSessionInfo | null => {
        const state = this.getCampaignStateById(sessionId);
        if (!state) {
          return null;
        }
        const lastSaved =
          this.storage.getItem(
            "autoSaveTimestamp",
            "localStorage",
            sessionId,
          ) ?? undefined;
        return {
          id: `${AUTO_SAVE_SLOT_ID}-${sessionId}`,
          sessionId,
          campaignId,
          name: "auto-save",
          lastSaved,
          type: "auto",
          turn: state.turn,
        };
      })
      .filter((session): session is SavedCampaignSessionInfo => !!session)
      .reverse();
  }

  getSessionSlots() {
    const usedSlots = this.getSavedGameSessions();
    return {
      usedSlots,
      availableSlots: MAX_SAVED_SESSIONS - usedSlots.length,
    };
  }

  getCampaignState(): CampaignState | null {
    const session = this.currentSession();
    if (session.state === undefined) {
      session.state = this.getCampaignStateById(session.sessionId);
    }
    return session.state;
  }

  getTurnHistory() {
    return this.getHistory();
  }

  private trimToCommittedTurns(history: HistoryItem[], sessionId: string) {
    const turn = this.getCampaignState()?.turn;
    if (turn === undefined || history.length <= turn) {
      return history;
    }
    log.warn("Turn history is ahead of the campaign state, trimming it", {
      sessionId,
      historyLength: history.length,
      turn,
    });
    return history.slice(0, turn);
  }

  getSessionId() {
    const urlSessionId = this.chechUrlParams().sessionId;
    const sessionId =
      urlSessionId || this.storage.getItem("currentSessionId", "localStorage");
    if (sessionId) {
      const saveSessionId = this.stateHandler.get("sessionId");
      if (saveSessionId !== sessionId) {
        this.stateHandler.set("sessionId", sessionId);
      }
      return sessionId;
    }
    const id = this.generateId();
    log.info("No session id found, generated new one", {
      sessionId: id,
      path: window.location.pathname,
    });
    this.stateHandler.set("sessionId", id);
    this.storage.setItem("currentSessionId", id, "localStorage");
    return id;
  }

  loadState(session: SavedCampaignSessionInfo | null): boolean {
    if (!session) {
      log.error("no session was provided");
      return false;
    }
    const { campaignId, sessionId } = session;
    const sessionContext = {
      saveId: session.id,
      campaignId,
      sessionId,
      type: session.type,
      lastSaved: session.lastSaved,
    };
    log.info("Loading saved session", sessionContext);
    if (!campaignId || !sessionId) {
      log.error("id was not found", sessionContext);
      return false;
    }
    const history =
      this.storage.getItem("turnHistory", "localStorage", sessionId) ?? "[]";
    let state: CampaignState | null;
    try {
      state = this.getCampaignStateById(sessionId);
    } catch (error) {
      log.error("failed to parse saved campaign state", {
        error,
        ...sessionContext,
      });
      return false;
    }
    if (!state) {
      log.error("campaign state was not found", sessionContext);
      return false;
    }

    const isManualSave = session.type !== "auto";
    const targetSessionId = isManualSave
      ? (session.sourceSessionId ?? this.generateId())
      : sessionId;
    if (isManualSave) {
      const previousState = this.storage.getItem(
        "campaignState",
        "localStorage",
        targetSessionId,
      );
      const previousHistory = this.storage.getItem(
        "turnHistory",
        "localStorage",
        targetSessionId,
      );
      const copied =
        this.storage.setItem(
          `campaignState-${targetSessionId}`,
          this.safeStringify(state) ?? "null",
          "localStorage",
        ) &&
        this.storage.setItem(
          `turnHistory-${targetSessionId}`,
          history,
          "localStorage",
        );
      if (!copied) {
        log.error("failed to copy saved session, aborting load", {
          ...sessionContext,
          targetSessionId,
        });
        this.restoreItem(`campaignState-${targetSessionId}`, previousState);
        this.restoreItem(`turnHistory-${targetSessionId}`, previousHistory);
        return false;
      }
      this.forgetSession(targetSessionId);
      this.touchAutoSaveTimestamp(targetSessionId);
      if ((state.turn ?? 0) > 0) {
        this.registerAutoSaveSession(campaignId, targetSessionId);
      }
    }

    this.saveSessionId(targetSessionId);
    this.stateHandler.set("campaignState", state);

    const route = `/game/${campaignId}?sessionId=${targetSessionId}`;
    const isGameRoute = this.navigation.isUrlParamMatch("/game/");
    log.info("Saved session loaded", {
      ...sessionContext,
      targetSessionId,
      turn: state.turn,
      isEnded: state.isEnded,
      reload: isGameRoute,
    });
    if (!isGameRoute) {
      this.navigation.go(route);
      return true;
    }
    window.history.replaceState({}, "", route);
    window.location.reload();
    return true;
  }

  saveState<T>(sessionKey: SessionKey, session: T) {
    const value = this.safeStringify(session);
    if (!value) {
      log.error("no value was provided");
      return null;
    }
    if (sessionKey === "campaignState") {
      this.updateCampaignState(session as CampaignState);
    }
    if (sessionKey === "turnHistory") {
      this.updateTurnHistory(session as HistoryItem);
    }
  }

  commitTurn(historyItem: HistoryItem, state: CampaignState) {
    this.updateTurnHistory(historyItem);
    this.updateCampaignState(state);
  }

  saveToSlot(sessionName?: string, existingId?: string) {
    const sessionId = this.getSessionId();
    const storedState = this.getCampaignState();
    const currentState = storedState ?? this.stateHandler.get("campaignState");
    const campaignId = currentState?.activeCampaignId;
    if (!campaignId || campaignId === DEFAULT_CAMPAIGN_ID) {
      log.error("no campaign id found, skipping slot save", {
        sessionId,
        campaignId,
        hasStoredState: Boolean(storedState),
      });
      return;
    }

    const existingSlots = this.getSavedGameSessions();
    const existingSlot = existingId
      ? existingSlots.find((s) => s.id === existingId)
      : undefined;
    if (!existingSlot && existingSlots.length >= MAX_SAVED_SESSIONS) {
      log.error(
        `cannot save: max ${MAX_SAVED_SESSIONS} saved sessions reached`,
      );
      return;
    }
    const snapshotSessionId = existingSlot?.sessionId ?? uuidv4();

    const historyRaw = this.storage.getItem(
      "turnHistory",
      "localStorage",
      sessionId,
    );
    const snapshotSaved =
      this.storage.setItem(
        `campaignState-${snapshotSessionId}`,
        this.safeStringify(
          currentState ? toStoredCampaignState(currentState) : currentState,
        ) ?? "null",
        "localStorage",
      ) &&
      (!historyRaw ||
        this.storage.setItem(
          `turnHistory-${snapshotSessionId}`,
          historyRaw,
          "localStorage",
        ));
    if (!snapshotSaved) {
      log.error("failed to save session snapshot, slot was not saved", {
        sessionId,
        snapshotSessionId,
        campaignId,
        overwrite: Boolean(existingSlot),
      });
      if (!existingSlot) {
        this.storage.clearItem(`campaignState-${snapshotSessionId}`);
        this.storage.clearItem(`turnHistory-${snapshotSessionId}`);
      }
      return;
    }

    const sessionDate = this.getNormalizedDateString();
    const name = sessionName ?? `save-${campaignId}-${sessionDate}`;
    this.saveSessionInfo({
      id: existingId ?? uuidv4(),
      sessionId: snapshotSessionId,
      sourceSessionId: sessionId,
      campaignId,
      name,
      lastSaved: new Date().toISOString(),
      type: "manual",
    });
    log.info("Game saved to slot", {
      sessionId,
      snapshotSessionId,
      campaignId,
      turn: currentState?.turn,
      overwrite: Boolean(existingSlot),
    });
  }

  cleanupUnsavedStates() {
    const states = this.getSessionKeyWithPrefix("kampanykorut_campaignState-");
    const histories = this.getSessionKeyWithPrefix("kampanykorut_turnHistory-");
    const timestamps = this.getSessionKeyWithPrefix(
      "kampanykorut_autoSaveTimestamp-",
    );
    const savedStates = this.getSavedGameSessions();
    const registry = this.getAutoSaveRegistry();
    const retained = registry.slice(-MAX_AUTO_SAVES);
    if (
      retained.length !== registry.length &&
      !this.setAutoSaveRegistry(retained)
    ) {
      return;
    }

    const savedSessionIds = new Set([
      ...savedStates.map((s) => s.sessionId),
      ...retained.map((s) => s.sessionId),
      this.getSessionId(),
    ]);

    const sessionIds = new Set(
      [...states, ...histories, ...timestamps].map((key) =>
        key.slice(key.indexOf("-") + 1),
      ),
    );
    for (const sessionId of sessionIds) {
      if (
        !savedSessionIds.has(sessionId) &&
        !this.isRecentlyActive(sessionId)
      ) {
        this.clearSessionStorage(sessionId);
      }
    }

    for (const sessionId of savedSessionIds) {
      const history = this.storage.getItem(
        "turnHistory",
        "localStorage",
        sessionId,
      );
      if (history?.startsWith("[")) {
        try {
          const compact = writeTurnHistory(readTurnHistory(history));
          if (
            compact.length < history.length &&
            this.storage.getItem("turnHistory", "localStorage", sessionId) ===
              history
          ) {
            this.storage.setItem(
              `turnHistory-${sessionId}`,
              compact,
              "localStorage",
            );
          }
        } catch (error) {
          log.warn("Failed to compact legacy turn history", {
            sessionId,
            error,
          });
        }
      }
    }
  }

  clearGameState(type: ClearTypes) {
    const state = this.getCampaignState();
    const sessionId = this.getSessionId();
    log.info("Clearing game state", {
      type,
      campaignId: state?.activeCampaignId,
      sessionId,
      turn: state?.turn,
    });
    this.saveState("campaignState", null);
    this.unregisterAutoSaveSession(sessionId);
    this.gameConfigEngine.configure(null);
    this.voterEnvironment.configure(null);
    this.districtGroupEngine.configure([]);

    if (type === "restart") {
      this.startNewSession();
      this.saveState("campaignState", {
        activeCampaignId: state?.activeCampaignId,
        playerSide: state?.playerSide,
      } as CampaignState);
      window.location.assign(
        `/game/${state?.activeCampaignId}?sessionId=${this.getSessionId()}`,
      );
    }
  }

  private getSessionKeyWithPrefix(prefix: string) {
    const keys = [];

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);

      if (!key?.startsWith(prefix)) {
        continue;
      }

      keys.push(key);
    }

    return keys;
  }

  updateCampaignState(state: Partial<CampaignState> | null) {
    if (!state) {
      log.debug("Clearing campaign session");
      const session = this.currentSession();
      session.state = null;
      this.stateHandler.set("campaignState", null);
      this.storage.clearItem(
        `campaignState-${session.sessionId}`,
        "localStorage",
      );
      return;
    }

    const session = this.currentSession();
    const { sessionId } = session;

    const updated = {
      ...(this.getCampaignState() ?? {}),
      ...state,
    } as CampaignState;

    this.stateHandler.set("campaignState", updated);

    session.state = toStoredCampaignState(updated);
    this.storage.setItem(
      `campaignState-${sessionId}`,
      JSON.stringify(session.state),
      "localStorage",
    );
    this.touchAutoSaveTimestamp(sessionId);
    if (updated.activeCampaignId && (updated.turn ?? 0) > 0) {
      this.registerAutoSaveSession(updated.activeCampaignId, sessionId);
    }
    log.debug("Election state saved for sessionId:", sessionId);
  }

  private getCampaignStateById(id: string): CampaignState | null {
    const storedCampaignState = this.storage.getItem(
      "campaignState",
      "localStorage",
      id,
    );
    return storedCampaignState ? JSON.parse(storedCampaignState) : null;
  }

  private currentSession() {
    const sessionId = this.getSessionId();
    if (this.current.sessionId !== sessionId) {
      this.current = { sessionId };
    }
    return this.current;
  }

  private forgetSession(sessionId: string) {
    if (this.current.sessionId === sessionId) {
      this.current = { sessionId: "" };
    }
  }

  private getStoredHistory() {
    const session = this.currentSession();
    if (session.history === undefined) {
      const raw = this.storage.getItem(
        "turnHistory",
        "localStorage",
        session.sessionId,
      );
      session.history = raw ? readTurnHistory(raw) : null;
    }
    return session.history;
  }

  private updateTurnHistory(historyItem: HistoryItem) {
    const session = this.currentSession();
    const { sessionId } = session;
    const newHistory = [...(this.getStoredHistory() ?? []), historyItem];
    session.history = newHistory;
    const value = writeTurnHistory(newHistory);
    this.storage.setItem(`turnHistory-${sessionId}`, value, "localStorage");
    this.touchAutoSaveTimestamp(sessionId);
    log.debug("Question history saved for sessionId:", sessionId);
  }

  private saveSessionId(sessionId: string) {
    this.stateHandler.set("sessionId", sessionId);
    this.storage.setItem("currentSessionId", sessionId, "localStorage");
  }

  private touchAutoSaveTimestamp(sessionId: string) {
    this.storage.setItem(
      `autoSaveTimestamp-${sessionId}`,
      new Date().toISOString(),
      "localStorage",
    );
  }

  private getAutoSaveRegistry(): AutoSaveRegistryEntry[] {
    const raw = this.storage.getItem("autoSaveRegistry", "localStorage");
    if (!raw) {
      return [];
    }
    try {
      const registry = JSON.parse(raw);
      return Array.isArray(registry) ? registry : [];
    } catch {
      return [];
    }
  }

  private setAutoSaveRegistry(registry: AutoSaveRegistryEntry[]) {
    return this.storage.setItem(
      "autoSaveRegistry",
      JSON.stringify(registry),
      "localStorage",
    );
  }

  private registerAutoSaveSession(campaignId: string, sessionId: string) {
    if (!campaignId || campaignId === DEFAULT_CAMPAIGN_ID) {
      return;
    }
    const current = this.getAutoSaveRegistry();
    const latest = current.at(-1);
    if (latest?.sessionId === sessionId && latest.campaignId === campaignId) {
      return;
    }
    const registry = [
      ...current.filter((entry) => entry.sessionId !== sessionId),
      { campaignId, sessionId },
    ];
    const pruned = registry.splice(
      0,
      Math.max(0, registry.length - MAX_AUTO_SAVES),
    );
    if (!this.setAutoSaveRegistry(registry)) {
      return;
    }
    if (pruned.length === 0) {
      return;
    }
    const manualIds = new Set(
      this.getSavedGameSessions().map((entry) => entry.sessionId),
    );
    pruned.forEach((entry) => {
      if (
        !manualIds.has(entry.sessionId) &&
        !this.isRecentlyActive(entry.sessionId)
      ) {
        this.clearSessionStorage(entry.sessionId);
      }
    });
  }

  // A session saved recently may still be open in another tab, so its data
  // must survive being dropped from the auto-save registry.
  private isRecentlyActive(sessionId: string) {
    const timestamp = this.storage.getItem(
      "autoSaveTimestamp",
      "localStorage",
      sessionId,
    );
    const savedAt = timestamp ? new Date(timestamp).getTime() : NaN;
    return (
      !Number.isNaN(savedAt) && Date.now() - savedAt < ACTIVE_SESSION_WINDOW_MS
    );
  }

  private isExpired(session: SavedCampaignSessionInfo, now: number) {
    const savedAt = new Date(session.lastSaved ?? "").getTime();
    return !Number.isNaN(savedAt) && now - savedAt >= SAVED_SESSION_TTL_MS;
  }

  private unregisterAutoSaveSession(sessionId: string) {
    const registry = this.getAutoSaveRegistry().filter(
      (entry) => entry.sessionId !== sessionId,
    );
    this.setAutoSaveRegistry(registry);
  }

  private restoreItem(key: string, value: string | null) {
    if (value === null) {
      this.storage.clearItem(key);
      return;
    }
    this.storage.setItem(key, value, "localStorage");
  }

  private clearSessionStorage(sessionId: string) {
    this.forgetSession(sessionId);
    this.storage.clearItem(`campaignState-${sessionId}`, "localStorage");
    this.storage.clearItem(`turnHistory-${sessionId}`, "localStorage");
    this.storage.clearItem(`autoSaveTimestamp-${sessionId}`, "localStorage");
  }

  private saveSessionInfo(sessionInfo: SavedCampaignSessionInfo) {
    const raw = this.storage.getItem("savedSessions", "localStorage");

    let sessions: SavedCampaignSessionInfo[] = [];

    try {
      sessions = raw ? JSON.parse(raw) : [];
    } catch {
      sessions = [];
    }

    const existingSave = sessions.find((s) => s.id === sessionInfo.id);

    let updated: SavedCampaignSessionInfo[];

    if (existingSave) {
      updated = sessions.map((s) =>
        s.id === sessionInfo.id ? sessionInfo : s,
      );
    } else {
      if (sessions.length >= MAX_SAVED_SESSIONS) {
        log.error(
          `cannot save: max ${MAX_SAVED_SESSIONS} saved sessions reached`,
        );
        return;
      }
      updated = [...sessions, sessionInfo];
    }

    this.storage.setItem(
      "savedSessions",
      JSON.stringify(updated),
      "localStorage",
    );
  }

  private safeStringify(value: unknown) {
    try {
      return JSON.stringify(value);
    } catch (error) {
      log.error("failed to stringify value to storage", error);
    }
  }

  private shouldGenerateNewSessionId(force: boolean) {
    if (force) {
      return true;
    }
    const { sessionId, pathname } = this.chechUrlParams();
    if (pathname.includes("/game") && sessionId) {
      return false;
    }
    return true;
  }

  private chechUrlParams() {
    const { pathname } = window.location;
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("sessionId");
    return { sessionId, pathname };
  }

  private getNormalizedDateString() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
  }
}
