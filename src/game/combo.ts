import type { ComboState } from "./types";

export const COMBO_WINDOW_MS = 2200;
export const COMBO_MAX_MULTIPLIER = 3;

export function createComboState(): ComboState {
  return {
    count: 0,
    best: 0,
    multiplier: 1,
    expiresAt: 0,
    lastHitAt: 0,
  };
}

export function getComboMultiplier(comboCount: number): number {
  if (comboCount < 2) return 1;
  return Math.min(1 + (comboCount - 1) * 0.1, COMBO_MAX_MULTIPLIER);
}

export function registerComboHit(combo: ComboState, now: number): ComboState {
  const stillActive = combo.expiresAt > now;
  const count = stillActive ? combo.count + 1 : 1;

  return {
    count,
    best: Math.max(combo.best, count),
    multiplier: getComboMultiplier(count),
    expiresAt: now + COMBO_WINDOW_MS,
    lastHitAt: now,
  };
}

export function expireCombo(combo: ComboState, now: number): ComboState {
  if (combo.count === 0 || combo.expiresAt > now) return combo;

  return {
    ...combo,
    count: 0,
    multiplier: 1,
    expiresAt: 0,
  };
}

export function resetCombo(combo: ComboState): ComboState {
  return {
    ...combo,
    count: 0,
    multiplier: 1,
    expiresAt: 0,
    lastHitAt: 0,
  };
}
