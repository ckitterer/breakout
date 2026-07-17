import { describe, expect, it } from "vitest";
import {
  getComboResonanceExtension,
  getCoreChargeMultiplier,
  getCryoLaserDamage,
  getShieldComboExtension,
  getSynergyPowerUpDropChance,
  isFullCoreCharge,
  registerThresholdSynergyHit,
} from "./synergies";

describe("upgrade synergies", () => {
  it("triggers Overcharge on every fifth laser hit", () => {
    expect(registerThresholdSynergyHit(3, 5)).toEqual({ nextHits: 4, triggersExplosion: false });
    expect(registerThresholdSynergyHit(4, 5)).toEqual({ nextHits: 0, triggersExplosion: true });
  });

  it("slows an active combo only while multiple balls are active", () => {
    expect(getComboResonanceExtension(1000 / 60, 3, 1, 1.67)).toBe(0);
    expect(getComboResonanceExtension(1000 / 60, 3, 2, 1.67)).toBeGreaterThan(0);
  });

  it("guarantees only gold drops when Golden Harvest is active", () => {
    expect(getSynergyPowerUpDropChance("gold", 0.3, true)).toBe(1);
    expect(getSynergyPowerUpDropChance("normal", 0.3, true)).toBe(0.3);
    expect(getSynergyPowerUpDropChance("gold", 0.3, false)).toBe(0.3);
  });

  it("extends only an active combo after an Aegis block", () => {
    expect(getShieldComboExtension(3, 1500)).toBe(1500);
    expect(getShieldComboExtension(0, 1500)).toBe(0);
  });

  it("boosts laser damage only while Slow is active", () => {
    expect(getCryoLaserDamage(1, true, 1.5)).toBe(1.5);
    expect(getCryoLaserDamage(1, false, 1.5)).toBe(1);
  });

  it("scales Core Charge up to its configured maximum", () => {
    expect(getCoreChargeMultiplier(0, 3)).toBe(1);
    expect(getCoreChargeMultiplier(1000, 3)).toBe(2);
    expect(getCoreChargeMultiplier(2500, 3)).toBe(3);
  });

  it("does not mistake the inactive 1x default for a full Core Charge", () => {
    expect(isFullCoreCharge(1, 1)).toBe(false);
    expect(isFullCoreCharge(1, 3)).toBe(false);
    expect(isFullCoreCharge(2, 3)).toBe(false);
    expect(isFullCoreCharge(3, 3)).toBe(true);
  });
});
