import { describe, expect, it } from "vitest";
import {
  applyUpgrade,
  chooseUpgradeOptions,
  createRunState,
  getRunBuildSummary,
  isUpgradeEligible,
  upgradeCatalog,
} from "./upgrades";

describe("run upgrades", () => {
  it("applies a modifier without mutating the previous run state", () => {
    const run = createRunState();
    const upgraded = applyUpgrade(run, "steady-hands");

    expect(run.modifiers.paddleWidthMultiplier).toBe(1);
    expect(upgraded.modifiers.paddleWidthMultiplier).toBe(1.08);
    expect(upgraded.selectedUpgradeIds).toEqual(["steady-hands"]);
  });

  it("stacks repeatable upgrade effects", () => {
    const run = createRunState();
    const twice = applyUpgrade(applyUpgrade(run, "combo-core"), "combo-core");

    expect(twice.modifiers.comboScoreBonus).toBeCloseTo(0.3);
    expect(twice.selectedUpgradeIds).toEqual(["combo-core", "combo-core"]);
  });

  it("returns unique upgrade options from the catalog", () => {
    const options = chooseUpgradeOptions(3, [], 3);
    const ids = options.map((option) => option.id);

    expect(options).toHaveLength(3);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps synergies locked until their required upgrades were selected", () => {
    const overcharge = upgradeCatalog.find((upgrade) => upgrade.id === "laser-overcharge");
    expect(overcharge).toBeDefined();
    if (!overcharge) return;

    expect(isUpgradeEligible(overcharge, [])).toBe(false);
    expect(isUpgradeEligible(overcharge, ["laser-tuning"])).toBe(false);
    expect(isUpgradeEligible(overcharge, ["laser-tuning", "blast-radius"])).toBe(true);
  });

  it("applies the three synergy modifiers", () => {
    let run = createRunState();
    run = applyUpgrade(run, "laser-tuning");
    run = applyUpgrade(run, "blast-radius");
    run = applyUpgrade(run, "laser-overcharge");
    run = applyUpgrade(run, "combo-core");
    run = applyUpgrade(run, "combo-resonance");
    run = applyUpgrade(run, "gold-fever");
    run = applyUpgrade(run, "golden-harvest");

    expect(run.modifiers.laserExplosionEveryHits).toBe(5);
    expect(run.modifiers.multiBallComboTimeMultiplier).toBeCloseTo(1.67);
    expect(run.modifiers.goldGuaranteedPowerUp).toBe(true);
  });

  it("applies the four advanced synergy modifiers", () => {
    let run = createRunState();
    run = applyUpgrade(run, "blast-radius");
    run = applyUpgrade(run, "hollow-point");
    run = applyUpgrade(run, "shield-start");
    run = applyUpgrade(run, "combo-core");
    run = applyUpgrade(run, "aegis-rhythm");
    run = applyUpgrade(run, "laser-tuning");
    run = applyUpgrade(run, "cryo-laser");
    run = applyUpgrade(run, "steady-hands");
    run = applyUpgrade(run, "core-charge");

    expect(run.modifiers.piercingExplosionEveryHits).toBe(4);
    expect(run.modifiers.shieldComboExtensionMs).toBe(1500);
    expect(run.modifiers.slowLaserDamageMultiplier).toBe(1.5);
    expect(run.modifiers.stickyGiantMaxDamageMultiplier).toBe(3);
  });

  it("removes a one-time synergy after it was selected", () => {
    const selected = ["laser-tuning", "blast-radius", "laser-overcharge"];
    const options = chooseUpgradeOptions(8, selected, 20);

    expect(options.some((upgrade) => upgrade.id === "laser-overcharge")).toBe(false);
  });

  it("summarizes the strongest build categories", () => {
    let run = createRunState();
    run = applyUpgrade(run, "laser-tuning");
    run = applyUpgrade(run, "blast-radius");
    run = applyUpgrade(run, "laser-overcharge");

    expect(getRunBuildSummary(run)).toContain("Explosion 2");
    expect(getRunBuildSummary(run)).toContain("Laser 2");
  });
});
