import { MAX_LEVELS } from "./config";

/** Reads a start level only in development so production runs always begin at level one. */
export function getDevelopmentStartLevel(search: string, isDevelopment: boolean): number {
  if (!isDevelopment) return 1;

  const requestedLevel = Number(new URLSearchParams(search).get("level"));
  return Number.isInteger(requestedLevel) && requestedLevel >= 1 && requestedLevel <= MAX_LEVELS ? requestedLevel : 1;
}
