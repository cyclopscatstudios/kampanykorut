import type { HistoryItem } from "@shared/types";
import { afterEach, describe, expect, it } from "vitest";
import { db } from "./db";

function turn(sessionId: string, n: number) {
  return {
    sessionId,
    index: n,
    questionId: `q${n}`,
    answerId: "a",
  } as HistoryItem & { sessionId: string; index: number };
}

describe("db", () => {
  afterEach(async () => {
    await db.delete();
    await db.open();
  });

  it("stores a session with its turns atomically and reads them back in turn order", async () => {
    await db.transaction("rw", db.sessions, db.turns, async () => {
      await db.turns.bulkPut([turn("s1", 2), turn("s1", 1), turn("s2", 1)]);
      await db.sessions.put({
        sessionId: "s1",
        state: { activeCampaignId: "c", turn: 2 } as never,
        updatedAt: 1,
      });
    });

    const turns = await db.turns
      .where("sessionId")
      .equals("s1")
      .sortBy("index");
    expect(turns.map((t) => t.questionId)).toEqual(["q1", "q2"]);
    expect((await db.sessions.get("s1"))?.state?.turn).toBe(2);
  });

  it("writes nothing when the transaction fails", async () => {
    await expect(
      db.transaction("rw", db.sessions, db.turns, async () => {
        await db.turns.put(turn("s1", 1));
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");

    expect(await db.turns.count()).toBe(0);
  });

  it("overwrites a turn of the same session instead of duplicating it", async () => {
    await db.turns.put(turn("s1", 1));
    await db.turns.put({ ...turn("s1", 1), answerId: "b" });

    const turns = await db.turns.where("sessionId").equals("s1").toArray();
    expect(turns).toHaveLength(1);
    expect(turns[0].answerId).toBe("b");
  });
});
