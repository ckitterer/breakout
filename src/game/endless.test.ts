import { describe, expect, it } from "vitest";
import {
  ENDLESS_START_LEVEL,
  getEndlessDifficultyTier,
  getEndlessSpeedMultiplier,
  isEndlessEliteLevel,
  selectEndlessModifier,
} from "./endless";

describe("endless mode rules", () => {
  it("caps difficulty and speed scaling", () => {
    expect(getEndlessDifficultyTier(ENDLESS_START_LEVEL)).toBe(0);
    expect(getEndlessDifficultyTier(100)).toBe(8);
    expect(getEndlessSpeedMultiplier(ENDLESS_START_LEVEL)).toBe(1);
    expect(getEndlessSpeedMultiplier(100)).toBeCloseTo(1.12);
  });

  it("marks every fifth endless level as elite", () => {
    expect(isEndlessEliteLevel(16)).toBe(false);
    expect(isEndlessEliteLevel(17)).toBe(true);
    expect(isEndlessEliteLevel(22)).toBe(true);
  });

  it("selects modifiers from the random roll", () => {
    expect(selectEndlessModifier(() => 0).id).toBe("volatile");
    expect(selectEndlessModifier(() => 0.99).id).toBe("fortified");
  });
});
