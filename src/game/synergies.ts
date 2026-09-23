import type { BrickType } from "./types";

export function registerThresholdSynergyHit(
  currentHits: number,
  threshold: number,
): { nextHits: number; triggersExplosion: boolean } {
  if (threshold <= 0) return { nextHits: currentHits, triggersExplosion: false };
  const nextHits = currentHits + 1;
  return nextHits >= threshold
    ? { nextHits: 0, triggersExplosion: true }
    : { nextHits, triggersExplosion: false };
}

export function getComboResonanceExtension(
  stepMs: number,
  comboCount: number,
  activeBallCount: number,
  timerMultiplier: number,
): number {
  if (comboCount <= 0 || activeBallCount < 2 || timerMultiplier <= 1) return 0;
  return stepMs * (1 - 1 / timerMultiplier);
}

export function getSynergyPowerUpDropChance(
  brickType: BrickType,
  ordinaryChance: number,
  guaranteedGoldPowerUp: boolean,
): number {
  return brickType === "gold" && guaranteedGoldPowerUp ? 1 : ordinaryChance;
}

export function getShieldComboExtension(comboCount: number, configuredExtensionMs: number): number {
  return comboCount > 0 ? Math.max(0, configuredExtensionMs) : 0;
}

export function getCryoLaserDamage(baseDamage: number, slowActive: boolean, damageMultiplier: number): number {
  return slowActive ? baseDamage * Math.max(1, damageMultiplier) : baseDamage;
}

export function getCoreChargeMultiplier(chargeMs: number, maxMultiplier: number, fullChargeMs = 2000): number {
  if (chargeMs <= 0 || maxMultiplier <= 1) return 1;
  const progress = Math.min(1, chargeMs / fullChargeMs);
  return 1 + (maxMultiplier - 1) * progress;
}

/** Distinguishes a real full Core Charge from the inactive 1x default state. */
export function isFullCoreCharge(multiplier: number, maxMultiplier: number, tolerance = 0.05): boolean {
  return maxMultiplier > 1 && multiplier > 1 && multiplier >= maxMultiplier - tolerance;
}
