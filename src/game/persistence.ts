import type { LeaderboardEntry } from "./types";

/** Storage keys are kept in one place so migrations cannot silently diverge. */
export const HIGH_SCORE_STORAGE_KEY = "breakout.highScore";
export const LEADERBOARD_STORAGE_KEY = "breakout.leaderboard";
export const ENDLESS_LEADERBOARD_STORAGE_KEY = "breakout.endlessLeaderboard";
export const LAST_PLAYER_NAME_STORAGE_KEY = "breakout.lastPlayerName";
export const MAX_LEADERBOARD_ENTRIES = 10;

/** The small subset of Web Storage needed by the game and by the tests. */
export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

/** Returns browser storage when available, while keeping imports safe in Node tests. */
function getBrowserStorage(): StorageLike | undefined {
  if (typeof window === "undefined") return undefined;

  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** Reads a positive high score and safely falls back when storage is invalid or unavailable. */
export function loadHighScore(storage: StorageLike | undefined = getBrowserStorage()): number {
  try {
    const raw = storage?.getItem(HIGH_SCORE_STORAGE_KEY);
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
  } catch {
    return 0;
  }
}

/** Persists a high score without making browser storage a hard gameplay dependency. */
export function saveHighScore(score: number, storage: StorageLike | undefined = getBrowserStorage()): void {
  try {
    storage?.setItem(HIGH_SCORE_STORAGE_KEY, String(Math.max(0, Math.round(score))));
  } catch {
    // Storage can be disabled by privacy settings or browser policies.
  }
}

/** Normalizes player names before they are displayed or persisted. */
export function sanitizePlayerName(name: string): string {
  const normalized = name.trim().replace(/\s+/g, " ").slice(0, 16);
  return normalized || "Spieler";
}

/** Converts untrusted stored data into a sorted and bounded leaderboard. */
export function normalizeLeaderboardEntries(value: unknown): LeaderboardEntry[] {
  if (!Array.isArray(value)) return [];

  return value
    .flatMap((entry): LeaderboardEntry[] => {
      if (!entry || typeof entry !== "object") return [];
      const candidate = entry as { name?: unknown; score?: unknown };
      const score = Number(candidate.score);
      if (!Number.isFinite(score) || score <= 0) return [];

      return [
        {
          name: sanitizePlayerName(typeof candidate.name === "string" ? candidate.name : ""),
          score: Math.round(score),
        },
      ];
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

/** Reads the Top 10 board and migrates the old single high score when needed. */
export function loadLeaderboard(
  fallbackHighScore: number,
  storage: StorageLike | undefined = getBrowserStorage(),
): LeaderboardEntry[] {
  try {
    const raw = storage?.getItem(LEADERBOARD_STORAGE_KEY);
    const entries = normalizeLeaderboardEntries(raw ? JSON.parse(raw) : []);
    if (entries.length > 0) return entries;
  } catch {
    // Invalid JSON or unavailable storage uses the fallback below.
  }

  return fallbackHighScore > 0 ? [{ name: "Alt", score: Math.round(fallbackHighScore) }] : [];
}

/** Reads the independent Top 10 board for endless runs. */
export function loadEndlessLeaderboard(storage: StorageLike | undefined = getBrowserStorage()): LeaderboardEntry[] {
  try {
    const raw = storage?.getItem(ENDLESS_LEADERBOARD_STORAGE_KEY);
    return normalizeLeaderboardEntries(raw ? JSON.parse(raw) : []);
  } catch {
    return [];
  }
}

/** Persists a normalized Top 10 board and ignores storage failures. */
export function saveLeaderboard(
  entries: LeaderboardEntry[],
  storage: StorageLike | undefined = getBrowserStorage(),
): void {
  try {
    storage?.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(normalizeLeaderboardEntries(entries)));
  } catch {
    // Storage is an optional convenience and must not stop the game.
  }
}

/** Persists scores from endless runs without mixing them into the campaign board. */
export function saveEndlessLeaderboard(
  entries: LeaderboardEntry[],
  storage: StorageLike | undefined = getBrowserStorage(),
): void {
  try {
    storage?.setItem(ENDLESS_LEADERBOARD_STORAGE_KEY, JSON.stringify(normalizeLeaderboardEntries(entries)));
  } catch {
    // Storage is an optional convenience and must not stop the game.
  }
}

/** Remembers the last entered name for the next qualifying run. */
export function saveLastPlayerName(name: string, storage: StorageLike | undefined = getBrowserStorage()): void {
  try {
    storage?.setItem(LAST_PLAYER_NAME_STORAGE_KEY, sanitizePlayerName(name));
  } catch {
    // Intentionally ignored for restricted storage environments.
  }
}

/** Reads the last player name without allowing malformed storage to break the form. */
export function loadLastPlayerName(storage: StorageLike | undefined = getBrowserStorage()): string {
  try {
    return storage?.getItem(LAST_PLAYER_NAME_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Checks whether a score belongs in the current bounded leaderboard. */
export function qualifiesForLeaderboard(score: number, entries: LeaderboardEntry[]): boolean {
  if (score <= 0) return false;
  if (entries.length < MAX_LEADERBOARD_ENTRIES) return true;

  return score > entries[entries.length - 1].score;
}

/** Returns a sorted leaderboard after adding one normalized entry. */
export function addLeaderboardEntry(
  entries: LeaderboardEntry[],
  name: string,
  score: number,
): LeaderboardEntry[] {
  return normalizeLeaderboardEntries([...entries, { name: sanitizePlayerName(name), score: Math.round(score) }]);
}
