import { db } from "@logic/infra/db";
import { SessionStore } from "@logic/infra/sessionStore";
import { DistrictGroupEngine, VoterEnvironment } from "@shared/domain";
import { StorageEngine } from "@shared/logic/application/StorageEngine";
import { container } from "tsyringe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConfigEngine } from "./ConfigEngine";
import { Navigation } from "./navigation/Navigation";
import { type SavedCampaignSessionInfo, StateEngine } from "./StateEngine";
import { StateHandler } from "./StateHandler";
import { readTurnHistory } from "./turnHistoryStorage";

const FIXED_SESSION_ID = "fixed-test-session-id";
const FIXED_GENERATED_ID = "generated-uuid";
const RECENT_SAVE = new Date().toISOString();
const DAY_MS = 24 * 60 * 60 * 1000;

function makeMemoryLocalStorage() {
  const map = new Map<string, string>();
  return {
    getItem: vi.fn((key: string) => map.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      map.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      map.delete(key);
    }),
    clear: vi.fn(() => map.clear()),
    key: vi.fn((index: number) => Array.from(map.keys())[index] ?? null),
    get length() {
      return map.size;
    },
    _map: map,
  };
}

let mem: ReturnType<typeof makeMemoryLocalStorage>;
let storage: StorageEngine;
let store: SessionStore;

function parseKey(key: string) {
  const name = key.slice("kampanykorut_".length);
  const dash = name.indexOf("-");
  return dash === -1
    ? { kind: name, id: "" }
    : { kind: name.slice(0, dash), id: name.slice(dash + 1) };
}

function seed(key: string, value: string) {
  const { kind, id } = parseKey(key);
  if (kind === "campaignState") {
    store.setState(id, JSON.parse(value));
  } else if (kind === "turnHistory") {
    store.setHistory(id, readTurnHistory(value));
  } else if (kind === "autoSaveTimestamp") {
    store.touch(id, new Date(value).getTime());
  } else if (kind === "savedSessions") {
    store.setSaves(JSON.parse(value));
  } else {
    mem._map.set(key, value);
  }
}

function readStored(key: string): string | undefined {
  const { kind, id } = parseKey(key);
  if (kind === "campaignState") {
    const state = store.getState(id);
    return state ? JSON.stringify(state) : undefined;
  }
  if (kind === "turnHistory") {
    const history = store.getHistory(id);
    return history ? JSON.stringify(history) : undefined;
  }
  if (kind === "autoSaveTimestamp") {
    const updatedAt = store.getUpdatedAt(id);
    return updatedAt === undefined
      ? undefined
      : new Date(updatedAt).toISOString();
  }
  if (kind === "savedSessions") {
    const saves = store.getSaves();
    return saves ? JSON.stringify(saves) : undefined;
  }
  return mem._map.get(key);
}

function has(key: string) {
  return readStored(key) !== undefined;
}

function makeEngine(
  navigation: Navigation = new Navigation(),
  generateId: () => string = () => FIXED_GENERATED_ID,
) {
  const stateHandler = new StateHandler();
  const configEngine = new ConfigEngine(storage, stateHandler);
  const voterEnv = { configure: vi.fn() } as unknown as VoterEnvironment;
  const districtGroupEngine = {
    configure: vi.fn(),
  } as unknown as DistrictGroupEngine;

  const engine = new StateEngine(
    configEngine,
    voterEnv,
    districtGroupEngine,
    storage,
    generateId,
    navigation,
    stateHandler,
    store,
  );
  (engine as unknown as { sessionId: string }).sessionId = FIXED_SESSION_ID;
  return { engine, configEngine, navigation, stateHandler };
}

describe("StateEngine", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await Promise.all([
      db.sessions.clear(),
      db.turns.clear(),
      db.saves.clear(),
    ]);
    mem = makeMemoryLocalStorage();
    global.localStorage = mem;
    storage = new StorageEngine("kampanykorut");
    store = new SessionStore(storage);
    window.history.pushState({}, "", "/game/x?sessionId=" + FIXED_SESSION_ID);
    seed("kampanykorut_currentSessionId", FIXED_SESSION_ID);
  });

  describe("getCampaignState", () => {
    it("returns null on construction with no stored state", () => {
      const engine = container.resolve(StateEngine);
      expect(engine.getCampaignState()).toEqual(null);
    });
  });

  describe("getHistory", () => {
    it("returns null when no history is stored", () => {
      const { engine } = makeEngine();
      expect(engine.getHistory()).toBeNull();
    });

    it("returns parsed history when present", () => {
      const { engine } = makeEngine();
      const items = [{ questionId: "q1", answerId: "a1" }];
      seed(
        `kampanykorut_turnHistory-${FIXED_SESSION_ID}`,
        JSON.stringify(items),
      );

      expect(engine.getHistory()).toEqual(items);
    });

    it("drops history entries that are ahead of the committed campaign state", () => {
      const { engine } = makeEngine();
      const items = [
        { questionId: "q1", answerId: "a1" },
        { questionId: "q2", answerId: "a2" },
        { questionId: "q3", answerId: "a3" },
      ];
      seed(
        `kampanykorut_turnHistory-${FIXED_SESSION_ID}`,
        JSON.stringify(items),
      );
      seed(
        `kampanykorut_campaignState-${FIXED_SESSION_ID}`,
        JSON.stringify({ activeCampaignId: "c", turn: 2, isEnded: false }),
      );

      expect(engine.getHistory()).toEqual(items.slice(0, 2));
      expect(engine.getTurnHistory()).toEqual(items.slice(0, 2));
    });

    it("keeps history that matches the committed campaign state", () => {
      const { engine } = makeEngine();
      const items = [{ questionId: "q1", answerId: "a1" }];
      seed(
        `kampanykorut_turnHistory-${FIXED_SESSION_ID}`,
        JSON.stringify(items),
      );
      seed(
        `kampanykorut_campaignState-${FIXED_SESSION_ID}`,
        JSON.stringify({ activeCampaignId: "c", turn: 1, isEnded: false }),
      );

      expect(engine.getHistory()).toEqual(items);
    });
  });

  describe("campaign state extensions", () => {
    const extended = {
      activeCampaignId: "budapest_2024",
      turn: 27,
      isEnded: false,
      campaignConfigVersion: "1.0.0",
      candidates: {
        szentkiralyi: {
          status: "inactive",
          inactiveReason: "withdrawal",
          endorsedCandidateId: "vitezy",
          changedAtTurn: 26,
        },
      },
      campaignEvents: {
        triggeredEventIds: ["szentkiralyi_withdrawal"],
        pendingAnnouncementIds: [],
      },
    };

    it("survives a manual save and load unchanged", () => {
      window.history.pushState({}, "", "/load-game");
      const navigation = new Navigation();
      vi.spyOn(navigation, "go").mockImplementation(() => {});
      const { engine } = makeEngine(navigation);
      window.history.pushState({}, "", "/game/x?sessionId=" + FIXED_SESSION_ID);
      seed(
        `kampanykorut_campaignState-${FIXED_SESSION_ID}`,
        JSON.stringify(extended),
      );

      engine.saveToSlot("withdrawal");
      const [slot] = engine.getSavedGameSessions();
      window.history.pushState({}, "", "/load-game");
      expect(engine.loadState(slot)).toBe(true);

      const loaded = JSON.parse(
        readStored(`kampanykorut_campaignState-${FIXED_SESSION_ID}`) ?? "null",
      );
      expect(loaded).toEqual(extended);
    });
  });

  describe("getSavedGameSessions", () => {
    it("returns empty array when nothing is stored", () => {
      const { engine } = makeEngine();
      expect(engine.getSavedGameSessions()).toEqual([]);
    });

    it("backfills missing id on legacy sessions", () => {
      const { engine } = makeEngine(new Navigation(), () => "new-id");
      const legacy = [
        {
          sessionId: "s1",
          campaignId: "c1",
          name: "old save",
        } as SavedCampaignSessionInfo,
      ];
      seed("kampanykorut_savedSessions", JSON.stringify(legacy));

      const result = engine.getSavedGameSessions();

      expect(result[0].id).toBeDefined();
      expect(result[0].id).not.toBe("");
      expect(result[0].sessionId).toBe("s1");
    });

    it("persists migrated sessions back to storage", () => {
      const { engine } = makeEngine();
      const legacy = [
        {
          sessionId: "s1",
          campaignId: "c1",
          name: "old save",
        } as SavedCampaignSessionInfo,
      ];
      seed("kampanykorut_savedSessions", JSON.stringify(legacy));

      engine.getSavedGameSessions();

      const written = JSON.parse(
        readStored("kampanykorut_savedSessions") ?? "[]",
      );
      expect(written[0].id).toBeDefined();
    });

    it("does not rewrite storage when no migration is needed", () => {
      const { engine } = makeEngine();
      const sessions = [
        {
          id: "abc",
          sessionId: "s1",
          campaignId: "c1",
          name: "save",
          type: "manual",
          lastSaved: RECENT_SAVE,
        },
      ];
      seed("kampanykorut_savedSessions", JSON.stringify(sessions));
      mem.setItem.mockClear();

      engine.getSavedGameSessions();

      expect(mem.setItem).not.toHaveBeenCalled();
    });
  });

  describe("saved session expiry", () => {
    function seedManualSave(id: string, lastSaved?: string) {
      const sessions = JSON.parse(
        readStored("kampanykorut_savedSessions") ?? "[]",
      );
      sessions.push({
        id,
        sessionId: `snap-${id}`,
        campaignId: "c1",
        name: id,
        type: "manual",
        lastSaved,
      });
      seed("kampanykorut_savedSessions", JSON.stringify(sessions));
      seed(`kampanykorut_campaignState-snap-${id}`, "{}");
      seed(`kampanykorut_turnHistory-snap-${id}`, "[]");
    }

    it("removes saves older than 30 days together with their state and history", () => {
      const { engine } = makeEngine();
      seedManualSave("old", new Date(Date.now() - 31 * DAY_MS).toISOString());
      seedManualSave("fresh", new Date(Date.now() - 29 * DAY_MS).toISOString());

      const result = engine.getSavedGameSessions();

      expect(result.map((s) => s.id)).toEqual(["fresh"]);
      expect(readStored("kampanykorut_campaignState-snap-old")).toBeUndefined();
      expect(readStored("kampanykorut_turnHistory-snap-old")).toBeUndefined();
      expect(readStored("kampanykorut_campaignState-snap-fresh")).toBe("{}");
      expect(
        JSON.parse(readStored("kampanykorut_savedSessions") ?? "[]"),
      ).toHaveLength(1);
    });

    it("starts the 30 days for legacy saves without a timestamp", () => {
      const { engine } = makeEngine();
      seedManualSave("legacy");

      const [result] = engine.getSavedGameSessions();

      expect(result.id).toBe("legacy");
      expect(result.lastSaved).toBeDefined();
    });

    it("cleans up expired saves when stale states are cleaned up", () => {
      seedManualSave("old", new Date(Date.now() - 40 * DAY_MS).toISOString());

      makeEngine().engine.cleanupUnsavedStates();

      expect(
        JSON.parse(readStored("kampanykorut_savedSessions") ?? "[]"),
      ).toEqual([]);
      expect(readStored("kampanykorut_turnHistory-snap-old")).toBeUndefined();
    });
  });

  describe("deleteSavedSession", () => {
    it("removes a manual save with its snapshot state and history", () => {
      const { engine } = makeEngine();
      const save: SavedCampaignSessionInfo = {
        id: "slot-1",
        sessionId: "snap-1",
        sourceSessionId: FIXED_SESSION_ID,
        campaignId: "c1",
        name: "save",
        type: "manual",
        lastSaved: RECENT_SAVE,
      };
      seed("kampanykorut_savedSessions", JSON.stringify([save]));
      seed("kampanykorut_campaignState-snap-1", "{}");
      seed("kampanykorut_turnHistory-snap-1", "[]");
      seed(`kampanykorut_campaignState-${FIXED_SESSION_ID}`, "{}");

      engine.deleteSavedSession(save);

      expect(engine.getSavedGameSessions()).toEqual([]);
      expect(readStored("kampanykorut_campaignState-snap-1")).toBeUndefined();
      expect(readStored("kampanykorut_turnHistory-snap-1")).toBeUndefined();
      expect(readStored(`kampanykorut_campaignState-${FIXED_SESSION_ID}`)).toBe(
        "{}",
      );
    });

    it("removes an auto-save of another game with its storage", () => {
      const { engine } = makeEngine();
      seed(
        "kampanykorut_autoSaveRegistry",
        JSON.stringify([{ campaignId: "c1", sessionId: "other" }]),
      );
      seed(
        "kampanykorut_campaignState-other",
        JSON.stringify({ activeCampaignId: "c1", turn: 2 }),
      );
      seed("kampanykorut_turnHistory-other", "[]");
      seed("kampanykorut_autoSaveTimestamp-other", RECENT_SAVE);
      const [autoSave] = engine.getAutoSaveSessions();

      engine.deleteSavedSession(autoSave);

      expect(engine.getAutoSaveSessions()).toEqual([]);
      expect(readStored("kampanykorut_campaignState-other")).toBeUndefined();
      expect(readStored("kampanykorut_turnHistory-other")).toBeUndefined();
      expect(
        readStored("kampanykorut_autoSaveTimestamp-other"),
      ).toBeUndefined();
    });

    it("keeps the live game's data when its auto-save is deleted", () => {
      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c1",
        turn: 2,
        isEnded: false,
      });
      const [autoSave] = engine.getAutoSaveSessions();

      engine.deleteSavedSession(autoSave);

      expect(engine.getAutoSaveSessions()).toEqual([]);
      expect(engine.getCampaignState()?.turn).toBe(2);
    });
  });

  describe("getSessionSlots", () => {
    it("computes available slots from used count", () => {
      const { engine } = makeEngine();
      const sessions = Array.from({ length: 2 }, (_, i) => ({
        id: `id-${i}`,
        sessionId: `s-${i}`,
        campaignId: "c1",
        name: `save ${i}`,
      }));
      seed("kampanykorut_savedSessions", JSON.stringify(sessions));

      const { availableSlots, usedSlots } = engine.getSessionSlots();
      expect(usedSlots).toHaveLength(2);
      expect(availableSlots).toBe(3);
    });
  });

  describe("getAutoSaveSessions", () => {
    it("returns an empty list when there is no active campaign", () => {
      const { engine } = makeEngine();
      expect(engine.getAutoSaveSessions()).toEqual([]);
    });

    it("reflects the live session without needing a manual save", () => {
      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 4,
        isEnded: false,
      });

      const [autoSave] = engine.getAutoSaveSessions();

      expect(autoSave?.sessionId).toBe(FIXED_SESSION_ID);
      expect(autoSave?.campaignId).toBe("c-test");
      expect(autoSave?.type).toBe("auto");
      expect(autoSave?.turn).toBe(4);
    });

    it("stays in sync as the live session keeps changing", () => {
      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 0,
        isEnded: false,
      });

      engine.updateCampaignState({ turn: 7 });

      const [autoSave] = engine.getAutoSaveSessions();
      const state = JSON.parse(
        readStored(`kampanykorut_campaignState-${autoSave!.sessionId}`)!,
      );
      expect(state.turn).toBe(7);
    });

    it("does not list a game that has no answered turn yet", () => {
      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 0,
        isEnded: false,
      });

      expect(engine.getAutoSaveSessions()).toEqual([]);
    });

    it("keeps an earlier game of the same campaign when a new game is played", () => {
      const earlierSessionId = "earlier-session-id";
      seed(
        `kampanykorut_campaignState-${earlierSessionId}`,
        JSON.stringify({ activeCampaignId: "c-test", turn: 3, isEnded: false }),
      );
      seed(
        "kampanykorut_autoSaveRegistry",
        JSON.stringify([{ campaignId: "c-test", sessionId: earlierSessionId }]),
      );

      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 1,
        isEnded: false,
      });

      expect(engine.getAutoSaveSessions().map((s) => s.sessionId)).toEqual([
        FIXED_SESSION_ID,
        earlierSessionId,
      ]);
    });

    it("keeps only the most recent auto-saves and removes the storage of pruned ones", () => {
      const olderIds = ["s1", "s2", "s3", "s4", "s5"];
      olderIds.forEach((id) => {
        seed(
          `kampanykorut_campaignState-${id}`,
          JSON.stringify({ activeCampaignId: "c-test", turn: 2 }),
        );
        seed(`kampanykorut_turnHistory-${id}`, "[]");
      });
      seed(
        "kampanykorut_autoSaveRegistry",
        JSON.stringify(
          olderIds.map((sessionId) => ({ campaignId: "c-test", sessionId })),
        ),
      );

      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 1,
        isEnded: false,
      });

      const sessionIds = engine.getAutoSaveSessions().map((s) => s.sessionId);
      expect(sessionIds).toHaveLength(5);
      expect(sessionIds).not.toContain("s1");
      expect(sessionIds[0]).toBe(FIXED_SESSION_ID);
      expect(readStored("kampanykorut_campaignState-s1")).toBeUndefined();
      expect(readStored("kampanykorut_turnHistory-s1")).toBeUndefined();
      expect(readStored("kampanykorut_campaignState-s2")).toBeDefined();
    });

    it("keeps exactly one auto-save slot per session, overwriting on repeated saves", () => {
      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 0,
        isEnded: false,
      });
      engine.updateCampaignState({ turn: 1 });
      engine.updateCampaignState({ turn: 2 });

      const autoSaves = engine
        .getAutoSaveSessions()
        .filter((s) => s.campaignId === "c-test");

      expect(autoSaves).toHaveLength(1);
    });

    it("keeps a separate auto-save available for another campaign, regardless of which session is currently active", () => {
      const otherSessionId = "other-session-id";
      seed(
        `kampanykorut_campaignState-${otherSessionId}`,
        JSON.stringify({
          activeCampaignId: "c-other",
          turn: 9,
          isEnded: false,
        }),
      );
      seed(
        "kampanykorut_autoSaveRegistry",
        JSON.stringify([{ campaignId: "c-other", sessionId: otherSessionId }]),
      );

      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 1,
        isEnded: false,
      });

      const autoSaves = engine.getAutoSaveSessions();

      expect(autoSaves).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            campaignId: "c-other",
            sessionId: otherSessionId,
          }),
          expect.objectContaining({
            campaignId: "c-test",
            sessionId: FIXED_SESSION_ID,
          }),
        ]),
      );
    });
  });

  describe("startNewSession", () => {
    it("switches to a fresh session and keeps the previous game resumable", () => {
      const { engine } = makeEngine(new Navigation(), () => "new-session-id");
      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 2,
        isEnded: false,
      });
      window.history.pushState({}, "", "/new-game/classic");

      engine.startNewSession();

      expect(engine.getSessionId()).toBe("new-session-id");
      expect(engine.getCampaignState()).toBeNull();
      expect(
        readStored(`kampanykorut_campaignState-${FIXED_SESSION_ID}`),
      ).toBeDefined();
      expect(engine.getAutoSaveSessions()).toEqual([
        expect.objectContaining({ sessionId: FIXED_SESSION_ID }),
      ]);
      seed(`kampanykorut_turnHistory-${FIXED_SESSION_ID}`, "[{}]");
      expect(engine.loadState(engine.getAutoSaveSessions()[0])).toBe(true);
    });

    it("ignores a stale sessionId in the URL", () => {
      const { engine } = makeEngine(new Navigation(), () => "new-session-id");
      window.history.pushState({}, "", "/new-game/classic?sessionId=old-id");

      engine.startNewSession();

      expect(engine.getSessionId()).toBe("new-session-id");
    });
  });

  describe("cleanupUnsavedStates", () => {
    it("prunes a legacy registry and drops sessions it no longer references", () => {
      const { engine } = makeEngine();
      const ids = ["old", "s1", "s2", "s3", "s4", FIXED_SESSION_ID];
      seed(
        "kampanykorut_autoSaveRegistry",
        JSON.stringify(
          ids.map((sessionId) => ({ sessionId, campaignId: "c-test" })),
        ),
      );
      seed("kampanykorut_turnHistory-old", "[]");
      seed("kampanykorut_autoSaveTimestamp-old", "2000-01-01");
      seed("kampanykorut_turnHistory-recent-tab", "[]");
      seed("kampanykorut_autoSaveTimestamp-recent-tab", RECENT_SAVE);

      engine.cleanupUnsavedStates();

      expect(has("kampanykorut_turnHistory-old")).toBe(false);
      expect(has("kampanykorut_autoSaveTimestamp-old")).toBe(false);
      expect(has("kampanykorut_turnHistory-recent-tab")).toBe(true);
      expect(
        JSON.parse(readStored("kampanykorut_autoSaveRegistry")!),
      ).toHaveLength(5);
    });

    it("does not delete the live session's storage even without a manual save", () => {
      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 0,
        isEnded: false,
      });

      engine.cleanupUnsavedStates();

      expect(
        readStored(`kampanykorut_campaignState-${FIXED_SESSION_ID}`),
      ).toBeDefined();
    });

    it("removes campaignState/turnHistory not referenced by any manual save or the live session", () => {
      const { engine } = makeEngine();
      seed(
        "kampanykorut_campaignState-orphan-id",
        JSON.stringify({ activeCampaignId: "c1", turn: 0, isEnded: false }),
      );

      engine.cleanupUnsavedStates();

      expect(
        readStored("kampanykorut_campaignState-orphan-id"),
      ).toBeUndefined();
    });

    it("keeps another campaign's auto-save alive even while a different session is active", () => {
      const otherSessionId = "other-session-id";
      seed(
        `kampanykorut_campaignState-${otherSessionId}`,
        JSON.stringify({
          activeCampaignId: "c-other",
          turn: 9,
          isEnded: false,
        }),
      );
      seed(
        "kampanykorut_autoSaveRegistry",
        JSON.stringify([{ campaignId: "c-other", sessionId: otherSessionId }]),
      );

      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 0,
        isEnded: false,
      });

      engine.cleanupUnsavedStates();

      expect(
        readStored(`kampanykorut_campaignState-${otherSessionId}`),
      ).toBeDefined();
    });
  });

  describe("saveToSlot", () => {
    function seedCampaignState(campaignId = "c-test") {
      seed(
        `kampanykorut_campaignState-${FIXED_SESSION_ID}`,
        JSON.stringify({
          activeCampaignId: campaignId,
          turn: 0,
          isEnded: false,
        }),
      );
    }

    it("creates a new session info entry with a fresh id, snapshotting state under its own session id", () => {
      const { engine } = makeEngine();
      seedCampaignState();

      engine.saveToSlot("my-save");

      const sessions = JSON.parse(
        readStored("kampanykorut_savedSessions") ?? "[]",
      ) as SavedCampaignSessionInfo[];
      expect(sessions).toHaveLength(1);
      expect(sessions[0].name).toBe("my-save");
      expect(sessions[0].campaignId).toBe("c-test");
      expect(sessions[0].id).toBeDefined();
      expect(sessions[0].type).toBe("manual");
      // the snapshot must live under its own session id, not the live one,
      // so that continued play never mutates the manual save
      expect(sessions[0].sessionId).not.toBe(FIXED_SESSION_ID);
      const snapshot = JSON.parse(
        readStored(`kampanykorut_campaignState-${sessions[0].sessionId}`) ??
          "null",
      );
      expect(snapshot.activeCampaignId).toBe("c-test");
    });

    it("records the live session as the source of the manual save", () => {
      const { engine } = makeEngine();
      seedCampaignState();

      engine.saveToSlot("my-save");

      const [session] = JSON.parse(
        readStored("kampanykorut_savedSessions") ?? "[]",
      ) as SavedCampaignSessionInfo[];
      expect(session.sourceSessionId).toBe(FIXED_SESSION_ID);
    });

    it("does not mutate the manual snapshot when the live session keeps changing", () => {
      const { engine } = makeEngine();
      seedCampaignState();

      engine.saveToSlot("my-save");
      const sessions = JSON.parse(
        readStored("kampanykorut_savedSessions") ?? "[]",
      ) as SavedCampaignSessionInfo[];
      const snapshotSessionId = sessions[0].sessionId;

      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 99,
        isEnded: false,
      });

      const snapshot = JSON.parse(
        readStored(`kampanykorut_campaignState-${snapshotSessionId}`)!,
      );
      expect(snapshot.turn).not.toBe(99);
    });

    it("falls back to in-memory campaignState when storage is empty", () => {
      const { engine, stateHandler } = makeEngine();
      stateHandler.set("campaignState", {
        activeCampaignId: "c-mem",
        turn: 0,
        isEnded: false,
        isBaseResultsAlreadyApplied: false,
      });

      engine.saveToSlot("from-memory");

      const sessions = JSON.parse(
        readStored("kampanykorut_savedSessions") ?? "[]",
      );
      expect(sessions[0].campaignId).toBe("c-mem");
    });

    it("does nothing when no campaignId can be resolved", () => {
      const { engine } = makeEngine();

      engine.saveToSlot("nope");

      expect(readStored("kampanykorut_savedSessions")).toBeUndefined();
    });

    it("overwrites an existing slot when given its id", () => {
      const { engine } = makeEngine();
      seedCampaignState();
      const existing = [
        {
          id: "slot-1",
          sessionId: "old-session",
          campaignId: "c-old",
          name: "first save",
          lastSaved: RECENT_SAVE,
        },
      ];
      seed("kampanykorut_savedSessions", JSON.stringify(existing));

      engine.saveToSlot("renamed", "slot-1");

      const sessions = JSON.parse(
        readStored("kampanykorut_savedSessions") ?? "[]",
      );
      expect(sessions).toHaveLength(1);
      expect(sessions[0].id).toBe("slot-1");
      expect(sessions[0].name).toBe("renamed");
    });

    it("refuses to add a new slot beyond MAX_SAVED_SESSIONS", () => {
      const { engine } = makeEngine();
      seedCampaignState();
      const full = Array.from({ length: 5 }, (_, i) => ({
        id: `id-${i}`,
        sessionId: `s-${i}`,
        campaignId: "c1",
        name: `save ${i}`,
      }));
      seed("kampanykorut_savedSessions", JSON.stringify(full));

      engine.saveToSlot("one-too-many");

      const sessions = JSON.parse(
        readStored("kampanykorut_savedSessions") ?? "[]",
      );
      expect(sessions).toHaveLength(5);
      expect(
        sessions.map((s: SavedCampaignSessionInfo) => s.name),
      ).not.toContain("one-too-many");
    });

    it("still allows overwriting when at the cap", () => {
      const { engine } = makeEngine();
      seedCampaignState();
      const full = Array.from({ length: 5 }, (_, i) => ({
        id: `id-${i}`,
        sessionId: `s-${i}`,
        campaignId: "c1",
        name: `save ${i}`,
      }));
      seed("kampanykorut_savedSessions", JSON.stringify(full));

      engine.saveToSlot("renamed", "id-2");

      const sessions = JSON.parse(
        readStored("kampanykorut_savedSessions") ?? "[]",
      ) as SavedCampaignSessionInfo[];
      expect(sessions).toHaveLength(5);
      expect(sessions.find((s) => s.id === "id-2")?.name).toBe("renamed");
    });
  });

  describe("commitTurn", () => {
    it("stores the turn's history entry together with the new state", () => {
      const { engine } = makeEngine();
      const item = { questionId: "q1", answerId: "a1", turn: 1 };

      engine.commitTurn(item as never, {
        activeCampaignId: "c-1",
        turn: 1,
        isEnded: false,
        isBaseResultsAlreadyApplied: false,
      });

      expect(
        JSON.parse(readStored(`kampanykorut_turnHistory-${FIXED_SESSION_ID}`)!),
      ).toEqual([item]);
      expect(
        JSON.parse(
          readStored(`kampanykorut_campaignState-${FIXED_SESSION_ID}`)!,
        ).turn,
      ).toBe(1);
      expect(engine.getHistory()).toEqual([item]);
    });
  });

  describe("saveState", () => {
    it("routes campaignState to updateCampaignState", () => {
      const { engine } = makeEngine();

      engine.saveState("campaignState", {
        activeCampaignId: "c-1",
        turn: 0,
        isEnded: false,
      });

      const stored = readStored(
        `kampanykorut_campaignState-${FIXED_SESSION_ID}`,
      );
      expect(stored).toBeDefined();
      expect(JSON.parse(stored!).activeCampaignId).toBe("c-1");
    });

    it("routes questionHistory to updateQuestionHistory (appends)", () => {
      const { engine } = makeEngine();

      engine.saveState("turnHistory", { questionId: "q1", answerId: "a1" });
      engine.saveState("turnHistory", { questionId: "q2", answerId: "a2" });

      const stored = JSON.parse(
        readStored(`kampanykorut_turnHistory-${FIXED_SESSION_ID}`) ?? "[]",
      );
      expect(stored).toHaveLength(2);
      expect(stored[0].questionId).toBe("q1");
      expect(stored[1].questionId).toBe("q2");
    });

    it("does not call saveToSlot anymore", () => {
      const { engine } = makeEngine();

      engine.saveState("campaignState", {
        activeCampaignId: "c-1",
        turn: 0,
        isEnded: false,
      });

      expect(readStored("kampanykorut_savedSessions")).toBeUndefined();
    });
  });

  describe("loadState", () => {
    const validSession: SavedCampaignSessionInfo = {
      id: "slot-1",
      sessionId: "session-abc",
      campaignId: "2022_ogyv_default",
      name: "saved game",
    };

    function seedHistory(sessionId = "session-abc") {
      seed(
        `kampanykorut_turnHistory-${sessionId}`,
        JSON.stringify([{ questionId: "q1", answerId: "a1" }]),
      );
    }

    function seedCampaignStateForSession(
      sessionId = "session-abc",
      campaignId = "2022_ogyv_default",
    ) {
      seed(
        `kampanykorut_campaignState-${sessionId}`,
        JSON.stringify({
          activeCampaignId: campaignId,
          turn: 3,
          isEnded: false,
        }),
      );
    }

    it("returns early when session is null", () => {
      const navigation = new Navigation();
      const goSpy = vi.spyOn(navigation, "go");
      const { engine } = makeEngine(navigation);

      engine.loadState(null);

      expect(goSpy).not.toHaveBeenCalled();
    });

    it("returns early when campaignId or sessionId is missing", () => {
      const navigation = new Navigation();
      const goSpy = vi.spyOn(navigation, "go");
      const { engine } = makeEngine(navigation);

      engine.loadState({ ...validSession, campaignId: "" });

      expect(goSpy).not.toHaveBeenCalled();
    });

    it("returns false when the saved campaign state is missing", () => {
      const navigation = new Navigation();
      const goSpy = vi.spyOn(navigation, "go");
      const { engine } = makeEngine(navigation);
      seedHistory();

      expect(engine.loadState(validSession)).toBe(false);
      expect(goSpy).not.toHaveBeenCalled();
    });

    it("loads a manual save made before the first answered turn", async () => {
      window.history.pushState({}, "", "/load-game");
      const navigation = new Navigation();
      const goSpy = vi.spyOn(navigation, "go").mockImplementation(() => {});
      const { engine } = makeEngine(navigation);
      seed(
        `kampanykorut_campaignState-${validSession.sessionId}`,
        JSON.stringify({ activeCampaignId: validSession.campaignId, turn: 0 }),
      );

      expect(engine.loadState(validSession)).toBe(true);
      await store.flush();
      expect(goSpy).toHaveBeenCalledWith(
        `/game/${validSession.campaignId}?sessionId=${FIXED_GENERATED_ID}`,
      );
      expect(readStored(`kampanykorut_turnHistory-${FIXED_GENERATED_ID}`)).toBe(
        "[]",
      );
    });

    it("navigates to a freshly forked session id for a manual save, leaving the snapshot untouched", async () => {
      window.history.pushState({}, "", "/load-game");
      const navigation = new Navigation();
      const goSpy = vi.spyOn(navigation, "go").mockImplementation(() => {});
      const { engine } = makeEngine(navigation);
      seedHistory();
      seedCampaignStateForSession();

      engine.loadState(validSession);
      await store.flush();

      expect(goSpy).toHaveBeenCalledWith(
        `/game/${validSession.campaignId}?sessionId=${FIXED_GENERATED_ID}`,
      );
      expect(
        readStored(`kampanykorut_campaignState-${validSession.sessionId}`),
      ).toBeDefined();
    });

    it("persists the forked sessionId as currentSessionId for a manual save", () => {
      window.history.pushState({}, "", "/load-game");
      const navigation = new Navigation();
      vi.spyOn(navigation, "go").mockImplementation(() => {});
      const { engine } = makeEngine(navigation);
      seedHistory();
      seedCampaignStateForSession();

      engine.loadState(validSession);

      expect(readStored("kampanykorut_currentSessionId")).toBe(
        FIXED_GENERATED_ID,
      );
      const forkedState = JSON.parse(
        readStored(`kampanykorut_campaignState-${FIXED_GENERATED_ID}`)!,
      );
      expect(forkedState.turn).toBe(3);
    });

    it("loads an auto-save session directly without forking a new session id", () => {
      window.history.pushState({}, "", "/load-game");
      const navigation = new Navigation();
      const goSpy = vi.spyOn(navigation, "go").mockImplementation(() => {});
      const { engine } = makeEngine(navigation);
      seedHistory();
      seedCampaignStateForSession();
      const autoSession: SavedCampaignSessionInfo = {
        ...validSession,
        type: "auto",
      };

      engine.loadState(autoSession);

      expect(goSpy).toHaveBeenCalledWith(
        `/game/${autoSession.campaignId}?sessionId=${autoSession.sessionId}`,
      );
      expect(readStored("kampanykorut_currentSessionId")).toBe(
        autoSession.sessionId,
      );
    });

    it("loading the same manual save twice always restores the original saved turn", () => {
      window.history.pushState({}, "", "/load-game");
      const navigation = new Navigation();
      vi.spyOn(navigation, "go").mockImplementation(() => {});
      const { engine } = makeEngine(navigation);
      seedHistory();
      seedCampaignStateForSession();

      engine.loadState(validSession);
      engine.updateCampaignState({ turn: 50 });

      engine.loadState(validSession);

      const forkedState = JSON.parse(
        readStored(`kampanykorut_campaignState-${FIXED_GENERATED_ID}`)!,
      );
      expect(forkedState.turn).toBe(3);
    });

    describe("with a source session", () => {
      const sourceSessionId = "source-session-id";
      const sessionWithSource: SavedCampaignSessionInfo = {
        ...validSession,
        type: "manual",
        sourceSessionId,
      };

      function seedSourceGame() {
        seed(
          `kampanykorut_campaignState-${sourceSessionId}`,
          JSON.stringify({
            activeCampaignId: validSession.campaignId,
            turn: 7,
            isEnded: false,
          }),
        );
        seed(`kampanykorut_turnHistory-${sourceSessionId}`, "[]");
        seed(
          "kampanykorut_autoSaveRegistry",
          JSON.stringify([
            { campaignId: validSession.campaignId, sessionId: sourceSessionId },
          ]),
        );
      }

      it("loads the save back into its source session instead of forking a new one", async () => {
        window.history.pushState({}, "", "/load-game");
        const navigation = new Navigation();
        const goSpy = vi.spyOn(navigation, "go").mockImplementation(() => {});
        const { engine } = makeEngine(navigation);
        seedHistory();
        seedCampaignStateForSession();
        seedSourceGame();

        expect(engine.loadState(sessionWithSource)).toBe(true);
        await store.flush();

        expect(goSpy).toHaveBeenCalledWith(
          `/game/${validSession.campaignId}?sessionId=${sourceSessionId}`,
        );
        expect(readStored("kampanykorut_currentSessionId")).toBe(
          sourceSessionId,
        );
        const sourceState = JSON.parse(
          readStored(`kampanykorut_campaignState-${sourceSessionId}`)!,
        );
        expect(sourceState.turn).toBe(3);
        expect(
          readStored(`kampanykorut_campaignState-${FIXED_GENERATED_ID}`),
        ).toBeUndefined();
      });

      it("overwrites the source game's auto-save instead of adding another one", () => {
        window.history.pushState({}, "", "/load-game");
        const navigation = new Navigation();
        vi.spyOn(navigation, "go").mockImplementation(() => {});
        const { engine } = makeEngine(navigation);
        seedHistory();
        seedCampaignStateForSession();
        seedSourceGame();

        engine.loadState(sessionWithSource);

        const autoSaves = engine.getAutoSaveSessions();
        expect(autoSaves).toHaveLength(1);
        expect(autoSaves[0]).toEqual(
          expect.objectContaining({ sessionId: sourceSessionId, turn: 3 }),
        );
      });

      it("keeps the manual snapshot untouched", () => {
        window.history.pushState({}, "", "/load-game");
        const navigation = new Navigation();
        vi.spyOn(navigation, "go").mockImplementation(() => {});
        const { engine } = makeEngine(navigation);
        seedHistory();
        seedCampaignStateForSession();
        seedSourceGame();
        const snapshotBefore = readStored(
          `kampanykorut_campaignState-${validSession.sessionId}`,
        );

        engine.loadState(sessionWithSource);
        engine.updateCampaignState({ turn: 50 });

        expect(
          readStored(`kampanykorut_campaignState-${validSession.sessionId}`),
        ).toBe(snapshotBefore);
      });
    });
  });

  describe("poll projection storage", () => {
    const pollingOpnions = {
      candidateListData: [],
      partyListData: [],
      percentages: {} as never,
      selectedPollsterId: "pollster-x",
      polls: { party_a: 1.5 },
    };

    it("stores only the poll inputs and keeps the full projection in memory", () => {
      const { engine, stateHandler } = makeEngine();

      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 1,
        isEnded: false,
        pollingOpnions,
      });

      const stored = JSON.parse(
        readStored(`kampanykorut_campaignState-${FIXED_SESSION_ID}`)!,
      );
      expect(stored.pollingOpnions).toEqual({
        selectedPollsterId: "pollster-x",
        polls: { party_a: 1.5 },
      });
      expect(stateHandler.get("campaignState")?.pollingOpnions).toEqual(
        pollingOpnions,
      );
    });

    it("stores only the poll inputs in a manual save snapshot", () => {
      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-test",
        turn: 1,
        isEnded: false,
        pollingOpnions,
      });

      engine.saveToSlot("my-save");

      const [session] = JSON.parse(
        readStored("kampanykorut_savedSessions")!,
      ) as SavedCampaignSessionInfo[];
      const snapshot = JSON.parse(
        readStored(`kampanykorut_campaignState-${session.sessionId}`)!,
      );
      expect(snapshot.pollingOpnions).toEqual({
        selectedPollsterId: "pollster-x",
        polls: { party_a: 1.5 },
      });
    });
  });

  describe("updateCampaignState", () => {
    it("persists the state to localStorage under the session key", () => {
      const { engine } = makeEngine();

      engine.updateCampaignState({
        activeCampaignId: "c-1",
        turn: 2,
        isEnded: false,
      });

      const stored = readStored(
        `kampanykorut_campaignState-${FIXED_SESSION_ID}`,
      );
      expect(stored).toBeDefined();
      const parsed = JSON.parse(stored!);
      expect(parsed.activeCampaignId).toBe("c-1");
      expect(parsed.turn).toBe(2);
    });

    it("merges partial state on top of existing state", () => {
      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-1",
        turn: 0,
        isEnded: false,
      });

      engine.updateCampaignState({ turn: 5 });

      const stored = JSON.parse(
        readStored(`kampanykorut_campaignState-${FIXED_SESSION_ID}`)!,
      );
      expect(stored.activeCampaignId).toBe("c-1");
      expect(stored.turn).toBe(5);
    });

    it("restores the saved state and history from IndexedDB after a reload", async () => {
      window.history.pushState({}, "", "/game/x?sessionId=reload-session");
      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-1",
        turn: 0,
        isEnded: false,
      });
      const item = { questionId: "q1", answerId: "a1" } as never;
      engine.commitTurn(item, {
        activeCampaignId: "c-1",
        turn: 1,
        isEnded: false,
        isBaseResultsAlreadyApplied: false,
      });
      await store.flush();

      store = new SessionStore(storage);
      await store.ready();
      const reloaded = makeEngine().engine;

      expect(reloaded.getCampaignState()?.turn).toBe(1);
      expect(reloaded.getHistory()).toEqual([item]);
    });

    it("does not rewrite the auto-save registry when the session is already the latest", () => {
      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-1",
        turn: 1,
        isEnded: false,
      });
      mem.setItem.mockClear();

      engine.updateCampaignState({ turn: 2 });

      expect(mem.setItem).not.toHaveBeenCalledWith(
        "kampanykorut_autoSaveRegistry",
        expect.anything(),
      );
    });

    it("clears localStorage and in-memory state when called with null", () => {
      const { engine } = makeEngine();
      engine.updateCampaignState({
        activeCampaignId: "c-1",
        turn: 0,
        isEnded: false,
      });

      engine.updateCampaignState(null);

      expect(
        readStored(`kampanykorut_campaignState-${FIXED_SESSION_ID}`),
      ).toBeUndefined();
      expect(engine.getCampaignState()).toBeNull();
    });
  });

    describe("clearGameState", () => {
        it("strips activeCandidateId from playerSide on restart", async () => {
            const { engine } = makeEngine();
            engine.updateCampaignState({
                activeCampaignId: "c-1",
                playerSide: {
                    partyId: "fidesz",
                    candidateId: "kosa_lajos",
                    activeCandidateId: "orban_viktor",
                },
                gameMode: "strategic",
                turn: 3,
                isEnded: false,
                isBaseResultsAlreadyApplied: true,
            });

            engine.clearGameState("restart");
            await store.flush();

            expect(engine.getCampaignState()).toEqual({
                activeCampaignId: "c-1",
                playerSide: { partyId: "fidesz", candidateId: "kosa_lajos" },
                gameMode: "strategic",
            });
        });
    });

  describe("when IndexedDB writes fail", () => {
    const quota = new DOMException("exceeded the quota", "QuotaExceededError");

    beforeEach(() => {
      vi.spyOn(db.sessions, "put").mockRejectedValue(quota);
      vi.spyOn(db, "transaction").mockRejectedValue(quota as never);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("keeps the game running on the in-memory state and reports the failure", async () => {
      const { engine, stateHandler } = makeEngine();
      const listener = vi.fn();
      storage.onWriteError(listener);

      engine.updateCampaignState({
        activeCampaignId: "c-1",
        turn: 1,
        isEnded: false,
      });
      engine.updateCampaignState({ turn: 2 });
      await store.flush();

      expect(engine.getCampaignState()?.turn).toBe(2);
      expect(stateHandler.get("campaignState")?.turn).toBe(2);
      expect(listener).toHaveBeenCalledWith(
        "quota",
        `kampanykorut_campaignState-${FIXED_SESSION_ID}`,
        quota,
      );
    });

    it("reports a committed turn as not persisted", async () => {
      const { engine } = makeEngine();

      const persisted = engine.commitTurn(
        { questionId: "q1", answerId: "a1" } as never,
        {
          activeCampaignId: "c-1",
          turn: 1,
          isEnded: false,
          isBaseResultsAlreadyApplied: false,
        },
      );

      await expect(persisted).resolves.toBe(false);
      expect(engine.getHistory()).toHaveLength(1);
    });
  });
});
