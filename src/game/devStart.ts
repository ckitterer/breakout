import { MAX_LEVELS } from "./config";
import { ENDLESS_START_LEVEL } from "./endless";
import type { GameMode } from "./types";

/** Reads a start level only in development so production runs always begin at level one. */
export function getDevelopmentStartLevel(
  search: string,
  isDevelopment: boolean,
  mode: GameMode = "campaign",
): number {
  if (!isDevelopment) return 1;

  const requestedLevel = Number(new URLSearchParams(search).get("level"));
  if (mode === "endless") {
    return Number.isInteger(requestedLevel) && requestedLevel >= ENDLESS_START_LEVEL
      ? requestedLevel
      : ENDLESS_START_LEVEL;
  }
  return Number.isInteger(requestedLevel) && requestedLevel >= 1 && requestedLevel <= MAX_LEVELS
    ? requestedLevel
    : 1;
}

/** Enables direct endless-mode smoke tests without exposing the shortcut in production. */
export function getDevelopmentStartMode(search: string, isDevelopment: boolean): GameMode {
  return isDevelopment && new URLSearchParams(search).get("mode") === "endless" ? "endless" : "campaign";
}
