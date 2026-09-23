import { describe, expect, it } from "vitest";
import {
  addLeaderboardEntry,
  loadEndlessLeaderboard,
  loadHighScore,
  loadLastPlayerName,
  loadLeaderboard,
  normalizeLeaderboardEntries,
  qualifiesForLeaderboard,
  saveHighScore,
  saveEndlessLeaderboard,
  saveLastPlayerName,
  saveLeaderboard,
  type StorageLike,
} from "./persistence";

function createStorage(): StorageLike {
  const values = new Map<string, string>();

  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

describe("persistence", () => {
  it("normalizes names, scores and ordering", () => {
    const entries = normalizeLeaderboardEntries([
      { name: "  Ada   Lovelace ", score: 120.6 },
      { name: "Ungültig", score: -4 },
      { name: "Grace", score: 300 },
      null,
    ]);

    expect(entries).toEqual([
      { name: "Grace", score: 300 },
      { name: "Ada Lovelace", score: 121 },
    ]);
  });

  it("round-trips high score and last player name through storage", () => {
    const storage = createStorage();

    saveHighScore(123.8, storage);
    saveLastPlayerName("  Christoph   Kitterer ", storage);

    expect(loadHighScore(storage)).toBe(124);
    expect(loadLastPlayerName(storage)).toBe("Christoph Kitter");
  });

  it("loads a stored leaderboard and falls back to the legacy high score", () => {
    const storage = createStorage();
    const entries = [{ name: "Ada", score: 500 }];
    saveLeaderboard(entries, storage);

    expect(loadLeaderboard(100, storage)).toEqual(entries);
    expect(loadLeaderboard(100, createStorage())).toEqual([{ name: "Alt", score: 100 }]);
  });

  it("only qualifies scores that enter the Top 10", () => {
    const entries = Array.from({ length: 10 }, (_, index) => ({ name: `P${index}`, score: 100 - index }));

    expect(qualifiesForLeaderboard(92, entries)).toBe(true);
    expect(qualifiesForLeaderboard(91, entries)).toBe(false);
    expect(qualifiesForLeaderboard(0, entries)).toBe(false);
  });

  it("adds entries without mutating the previous board", () => {
    const entries = [{ name: "Alt", score: 100 }];
    const next = addLeaderboardEntry(entries, " Neuer Spieler ", 200.4);

    expect(entries).toEqual([{ name: "Alt", score: 100 }]);
    expect(next[0]).toEqual({ name: "Neuer Spieler", score: 200 });
  });

  it("keeps the endless leaderboard in separate storage", () => {
    const storage = createStorage();
    saveLeaderboard([{ name: "Kampagne", score: 500 }], storage);
    saveEndlessLeaderboard([{ name: "Endlos", score: 900 }], storage);

    expect(loadLeaderboard(0, storage)[0].name).toBe("Kampagne");
    expect(loadEndlessLeaderboard(storage)).toEqual([{ name: "Endlos", score: 900 }]);
  });
});
