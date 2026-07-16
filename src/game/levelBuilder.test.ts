import { describe, expect, it } from "vitest";
import { buildLevel, isLatePhaseLevel } from "./levelBuilder";

const FIELD_WIDTH = 900;

describe("level builder", () => {
  it("creates a playable normal level inside the field", () => {
    const result = buildLevel(1, FIELD_WIDTH);

    expect(result.eliteLevel).toBe(false);
    expect(result.bricks.length).toBeGreaterThan(0);
    expect(result.bricks.every((brick) => brick.x >= 0 && brick.x + brick.width <= FIELD_WIDTH)).toBe(true);
  });

  it("marks every third level as elite and builds special bricks", () => {
    const result = buildLevel(3, FIELD_WIDTH);
    const types = new Set(result.bricks.map((brick) => brick.type));

    expect(result.eliteLevel).toBe(true);
    expect(types.has("explosive")).toBe(true);
    expect(types.has("gold")).toBe(true);
    expect(types.has("steel")).toBe(true);
  });

  it("uses the late-phase builder from level nine onward", () => {
    const result = buildLevel(9, FIELD_WIDTH);
    const types = new Set(result.bricks.map((brick) => brick.type));

    expect(isLatePhaseLevel(8)).toBe(false);
    expect(isLatePhaseLevel(9)).toBe(true);
    expect(result.bricks.length).toBeGreaterThan(50);
    expect(types.has("explosive")).toBe(true);
    expect(types.has("gold")).toBe(true);
  });

  it("reserves level twelve for the boss instead of a brick formation", () => {
    const result = buildLevel(12, FIELD_WIDTH);

    expect(result.bossLevel).toBe(true);
    expect(result.eliteLevel).toBe(false);
    expect(result.bricks).toEqual([]);
  });
});
