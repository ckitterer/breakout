import { describe, expect, it } from "vitest";
import { COMBO_MAX_MULTIPLIER, COMBO_WINDOW_MS, createComboState, expireCombo, registerComboHit } from "./combo";

describe("combo rules", () => {
  it("starts a new combo after the previous window expired", () => {
    const initial = createComboState();
    const firstHit = registerComboHit(initial, 1_000);
    const nextHit = registerComboHit(firstHit, 1_000 + COMBO_WINDOW_MS - 1);
    const restarted = registerComboHit(nextHit, nextHit.expiresAt + 1);

    expect(nextHit.count).toBe(2);
    expect(restarted.count).toBe(1);
    expect(restarted.best).toBe(2);
  });

  it("expires an active combo and resets its multiplier", () => {
    const active = registerComboHit(registerComboHit(createComboState(), 100), 200);

    expect(expireCombo(active, active.expiresAt - 1).count).toBe(2);
    expect(expireCombo(active, active.expiresAt).count).toBe(0);
    expect(expireCombo(active, active.expiresAt).multiplier).toBe(1);
  });

  it("does not exceed the configured multiplier limit", () => {
    let combo = createComboState();

    for (let index = 0; index < 100; index += 1) {
      combo = registerComboHit(combo, index * 100);
    }

    expect(combo.multiplier).toBe(COMBO_MAX_MULTIPLIER);
  });
});
