import { describe, expect, it } from "vitest";
import { applyUpgrade, chooseUpgradeOptions, createRunState } from "./upgrades";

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
});
