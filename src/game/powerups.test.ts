import { describe, expect, it } from "vitest";
import { powerUpCatalog } from "./powerups";

describe("power-up catalog", () => {
  it("defines a positive duration for every timed power-up", () => {
    for (const config of Object.values(powerUpCatalog)) {
      if (config.timed) {
        expect(config.durationMs).toBeGreaterThan(0);
      }
    }
  });

  it("keeps immediate power-ups free of a timer", () => {
    expect(powerUpCatalog.life.timed).toBe(false);
    expect(powerUpCatalog.life.durationMs).toBeUndefined();
    expect(powerUpCatalog.multi.timed).toBe(false);
    expect(powerUpCatalog.shield.timed).toBe(false);
  });
});
