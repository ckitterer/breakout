import { describe, expect, it } from "vitest";
import {
  BOSS_ARMOR_HP,
  BOSS_MAX_HP,
  createBoss,
  damageBoss,
  damageBossArmor,
  getBossAttackLaneCount,
  getBossPhase,
  isBossLevel,
  isBossVulnerable,
  updateBossMovement,
} from "./boss";

describe("level 12 boss", () => {
  it("creates a centered, living boss", () => {
    const boss = createBoss(900);

    expect(boss.x + boss.width / 2).toBe(450);
    expect(boss.hp).toBe(BOSS_MAX_HP);
    expect(boss.phase).toBe(1);
    expect(boss.defeated).toBe(false);
    expect(boss.armor).toHaveLength(2);
    expect(isBossVulnerable(boss)).toBe(false);
  });

  it("changes phase at 60 and 30 percent health", () => {
    expect(getBossPhase(25, 40)).toBe(1);
    expect(getBossPhase(24, 40)).toBe(2);
    expect(getBossPhase(12, 40)).toBe(3);
  });

  it("clamps damage and reports defeat only once", () => {
    const boss = createBoss(900);

    expect(damageBoss(boss, BOSS_MAX_HP + 10)).toBe(true);
    expect(boss.hp).toBe(0);
    expect(boss.defeated).toBe(true);
    expect(damageBoss(boss, 1)).toBe(false);
  });

  it("reserves only level 12 for the boss", () => {
    expect(isBossLevel(11)).toBe(false);
    expect(isBossLevel(12)).toBe(true);
  });

  it("becomes vulnerable after both armor plates are destroyed", () => {
    const boss = createBoss(900);

    expect(damageBossArmor(boss.armor[0], BOSS_ARMOR_HP)).toBe(true);
    expect(isBossVulnerable(boss)).toBe(false);
    expect(damageBossArmor(boss.armor[1], BOSS_ARMOR_HP)).toBe(true);
    expect(isBossVulnerable(boss)).toBe(true);
  });

  it("moves faster by phase and stays inside the arena", () => {
    const boss = createBoss(900);
    const startX = boss.x;

    updateBossMovement(boss, 0.5, 900, 500);
    expect(boss.x).toBeGreaterThan(startX);

    boss.phase = 3;
    boss.x = 599;
    boss.vx = 160;
    updateBossMovement(boss, 0.5, 900, 1000);
    expect(boss.x).toBe(600);
    expect(boss.vx).toBeLessThan(0);
    expect(getBossAttackLaneCount(boss)).toBe(1);
  });
});
