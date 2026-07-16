import { describe, expect, it } from "vitest";
import { createMissionForLevel, getMissionProgressLabel, recordMissionProgress } from "./missions";

describe("mission rules", () => {
  it("creates deterministic mission definitions by level", () => {
    const first = createMissionForLevel(1);
    const nextCycle = createMissionForLevel(9);

    expect(first.definition.id).toBe("combo-5");
    expect(nextCycle.definition.id).toBe(first.definition.id);
    expect(first.progress).toBe(0);
    expect(first.completed).toBe(false);
  });

  it("uses the highest combo value instead of adding combo progress", () => {
    const mission = createMissionForLevel(1);

    expect(recordMissionProgress(mission, "combo", 3)).toBe(false);
    expect(recordMissionProgress(mission, "combo", 2)).toBe(false);
    expect(mission.progress).toBe(3);
    expect(getMissionProgressLabel(mission)).toBe("3 / 5");
  });

  it("skips a completed mission when selecting a follow-up mission", () => {
    const next = createMissionForLevel(1, ["combo-5"]);

    expect(next.definition.id).toBe("bricks-18");
    expect(next.completed).toBe(false);
    expect(next.progress).toBe(0);
  });

  it("adds ordinary progress and rewards completion only once", () => {
    const mission = createMissionForLevel(2);

    expect(mission.definition.kind).toBe("bricks");
    expect(recordMissionProgress(mission, "bricks", 10)).toBe(false);
    expect(recordMissionProgress(mission, "bricks", mission.definition.target - 10)).toBe(true);
    expect(recordMissionProgress(mission, "bricks", 1)).toBe(false);
    expect(mission.progress).toBe(mission.definition.target);
    expect(mission.completed).toBe(true);
  });

  it("ignores progress for a different mission kind", () => {
    const mission = createMissionForLevel(1);

    expect(recordMissionProgress(mission, "bricks", 5)).toBe(false);
    expect(mission.progress).toBe(0);
  });
});
