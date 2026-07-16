import { describe, expect, it } from "vitest";
import { soundPresets } from "./audio";

describe("audio presets", () => {
  it("defines a short preset for every gameplay sound", () => {
    const kinds = Object.keys(soundPresets);

    expect(kinds).toHaveLength(9);
    for (const [frequency, duration, , gain] of Object.values(soundPresets)) {
      expect(frequency).toBeGreaterThan(0);
      expect(duration).toBeGreaterThan(0);
      expect(gain).toBeGreaterThan(0);
    }
  });
});
