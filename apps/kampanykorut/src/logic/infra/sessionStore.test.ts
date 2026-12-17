import { StorageEngine } from "@shared/logic/application/StorageEngine";
import type { CampaignState, HistoryItem } from "@shared/types";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SavedCampaignSessionInfo } from "../application/StateEngine";
import { db } from "./db";
import { SessionStore } from "./sessionStore";

const state = (turn: number) =>
  ({ activeCampaignId: "c", turn, isEnded: false }) as CampaignState;
const item = (questionId: string) =>
  ({ questionId, answerId: "a" }) as HistoryItem;
const save = (id: string) =>
  ({
    id,
    sessionId: `snap-${id}`,
    campaignId: "c",
    name: id,
  }) as SavedCampaignSessionInfo;

function newStore() {
  return new SessionStore(new StorageEngine("kampanykorut"));
}

describe("SessionStore", () => {
  afterEach(async () => {
    await db.delete();
    await db.open();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("loads what an earlier page wrote", async () => {
    const before = newStore();
    before.commitTurn("s1", item("q1"), state(1));
    before.commitTurn("s1", item("q2"), state(2));
    before.touch("s1", 123);
    before.setSaves([save("b"), save("a")]);
    await before.flush();

    const after = newStore();
    await after.ready();

    expect(after.getState("s1")?.turn).toBe(2);
    expect(after.getHistory("s1")).toEqual([item("q1"), item("q2")]);
    expect(after.getUpdatedAt("s1")).toBe(123);
    expect(after.getSaves()?.map((s) => s.id)).toEqual(["b", "a"]);
  });

  it("keeps writes made before loading finished", async () => {
    const before = newStore();
    before.setState("s1", state(1));
    before.setState("s2", state(1));
    before.setSaves([save("old")]);
    await before.flush();

    const after = newStore();
    after.setState("s1", state(5));
    after.clearSession("s2");
    after.setSaves([save("new")]);
    await after.ready();

    expect(after.getState("s1")?.turn).toBe(5);
    expect(after.getState("s2")).toBeNull();
    expect(after.getSaves()?.map((s) => s.id)).toEqual(["new"]);
  });

  it("replaces a copied session's history instead of appending to it", async () => {
    const store = newStore();
    store.putSession("s1", state(3), [item("q1"), item("q2"), item("q3")]);
    store.putSession("s1", state(1), [item("x")]);
    await store.flush();

    const after = newStore();
    await after.ready();

    expect(after.getHistory("s1")).toEqual([item("x")]);
    expect(after.getState("s1")?.turn).toBe(1);
  });
});

describe("SessionStore legacy localStorage migration", () => {
  const key = (name: string) => `kampanykorut_${name}`;
  const compactHistory = JSON.stringify({
    version: 1,
    turns: [
      {
        questionId: "q1",
        answerId: "a",
        results: { twoRound: { vacantSeats: 0, districts: [0] } },
      },
    ],
    districts: [[{ oevk: 1 }]],
  });

  afterEach(async () => {
    await db.delete();
    await db.open();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("moves saved games into IndexedDB and removes the old keys", async () => {
    localStorage.setItem(key("campaignState-s1"), JSON.stringify(state(2)));
    localStorage.setItem(
      key("turnHistory-s1"),
      JSON.stringify([item("q1"), item("q2")]),
    );
    localStorage.setItem(
      key("autoSaveTimestamp-s1"),
      "2026-11-01T10:00:00.000Z",
    );
    localStorage.setItem(key("turnHistory-s2"), compactHistory);
    localStorage.setItem(
      key("savedSessions"),
      JSON.stringify([save("b"), save("a")]),
    );
    localStorage.setItem(key("settings"), "{}");

    const store = newStore();
    await store.ready();

    expect(store.getState("s1")?.turn).toBe(2);
    expect(store.getHistory("s1")).toEqual([item("q1"), item("q2")]);
    expect(store.getUpdatedAt("s1")).toBe(
      new Date("2026-11-01T10:00:00.000Z").getTime(),
    );
    expect(store.getHistory("s2")).toEqual([
      {
        questionId: "q1",
        answerId: "a",
        results: { twoRound: { vacantSeats: 0, districts: [{ oevk: 1 }] } },
      },
    ]);
    expect(store.getSaves()?.map((s) => s.id)).toEqual(["b", "a"]);
    expect(Object.keys(localStorage)).toEqual([key("settings")]);

    const reloaded = newStore();
    await reloaded.ready();
    expect(reloaded.getHistory("s1")).toEqual([item("q1"), item("q2")]);
    expect(reloaded.getSaves()?.map((s) => s.id)).toEqual(["b", "a"]);
  });

  it("keeps a session that is already in IndexedDB", async () => {
    const before = newStore();
    before.setState("s1", state(7));
    await before.flush();
    localStorage.setItem(key("campaignState-s1"), JSON.stringify(state(2)));

    const store = newStore();
    await store.ready();

    expect(store.getState("s1")?.turn).toBe(7);
    expect(localStorage.getItem(key("campaignState-s1"))).toBeNull();
  });

  it("drops an unreadable session without blocking the others", async () => {
    localStorage.setItem(key("campaignState-broken"), "{not json");
    localStorage.setItem(key("campaignState-s1"), JSON.stringify(state(1)));

    const store = newStore();
    await store.ready();

    expect(store.getState("broken")).toBeNull();
    expect(store.getState("s1")?.turn).toBe(1);
    expect(localStorage.length).toBe(0);
  });

  it("keeps the old keys when IndexedDB cannot store them", async () => {
    localStorage.setItem(key("campaignState-s1"), JSON.stringify(state(1)));
    const store = newStore();
    const transaction = db.transaction.bind(db);
    vi.spyOn(db, "transaction").mockImplementation(((
      mode: string,
      ...rest: unknown[]
    ) =>
      mode === "r"
        ? (transaction as (...a: unknown[]) => unknown)(mode, ...rest)
        : Promise.reject(new Error("blocked"))) as never);
    await store.ready();

    expect(store.getState("s1")?.turn).toBe(1);
    expect(localStorage.getItem(key("campaignState-s1"))).not.toBeNull();
  });

  it("skips migration and keeps legacy keys when hydration fails", async () => {
    localStorage.setItem(key("campaignState-s1"), JSON.stringify(state(1)));
    vi.spyOn(db, "transaction").mockImplementation((() =>
      Promise.reject(new Error("blocked"))) as never);

    const store = newStore();
    await store.ready();

    expect(store.getState("s1")).toBeNull();
    expect(localStorage.getItem(key("campaignState-s1"))).not.toBeNull();
  });
});
