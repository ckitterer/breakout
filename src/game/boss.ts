import type { BossArmorPlate, BossPhase, BossState } from "./types";

export const BOSS_LEVEL = 12;
export const BOSS_MAX_HP = 40;
export const BOSS_BALL_DAMAGE = 1;
export const BOSS_GIANT_BALL_DAMAGE = 2;
export const BOSS_LASER_DAMAGE = 0.5;
export const BOSS_BALL_HIT_COOLDOWN_MS = 220;
export const BOSS_ARMOR_HP = 5;
export const BOSS_RANDOM_DROP_CHANCE = 0.25;
export const BOSS_RANDOM_DROP_COOLDOWN_MS = 2000;
export const BOSS_ATTACK_WARNING_MS = 700;

const BOSS_EDGE_MARGIN = 90;
const BOSS_PHASE_SPEEDS: Record<BossPhase, number> = {
  1: 70,
  2: 110,
  3: 160,
};

function createArmorPlate(id: BossArmorPlate["id"], side: BossArmorPlate["side"]): BossArmorPlate {
  return {
    id,
    side,
    x: 0,
    y: 0,
    width: 48,
    height: 54,
    hp: BOSS_ARMOR_HP,
    maxHp: BOSS_ARMOR_HP,
    destroyed: false,
  };
}

/** Keeps orbiting armor collision boxes aligned with the moving core. */
function syncArmorPositions(boss: BossState, now: number): void {
  const centerX = boss.x + boss.width / 2;
  const centerY = boss.y + boss.height / 2;

  for (const plate of boss.armor) {
    const orbitY = Math.sin(now * 0.003 + plate.side * 1.2) * 16;
    plate.x = centerX + plate.side * 125 - plate.width / 2;
    plate.y = centerY - plate.height / 2 + orbitY;
  }
}

/** Creates the static first version of the level 12 boss. */
export function createBoss(arenaWidth: number, now = 0): BossState {
  const width = 210;
  const boss: BossState = {
    name: "Der Kern",
    x: (arenaWidth - width) / 2,
    y: 72,
    width,
    height: 84,
    hp: BOSS_MAX_HP,
    maxHp: BOSS_MAX_HP,
    phase: 1,
    defeated: false,
    vx: BOSS_PHASE_SPEEDS[1],
    armor: [createArmorPlate("left", -1), createArmorPlate("right", 1)],
    nextAttackAt: now + 3200,
    lastRandomDropAt: -Infinity,
  };

  syncArmorPositions(boss, now);
  return boss;
}

/** Converts remaining health into the phase used by later boss behavior. */
export function getBossPhase(hp: number, maxHp: number): BossPhase {
  const ratio = maxHp > 0 ? hp / maxHp : 0;
  if (ratio <= 0.3) return 3;
  if (ratio <= 0.6) return 2;
  return 1;
}

/** Applies damage and returns whether this hit defeated the boss. */
export function damageBoss(boss: BossState, amount: number): boolean {
  if (boss.defeated || amount <= 0) return false;

  boss.hp = Math.max(0, boss.hp - amount);
  boss.phase = getBossPhase(boss.hp, boss.maxHp);
  boss.defeated = boss.hp <= 0;
  return boss.defeated;
}

/** Returns whether the player has removed every armor plate. */
export function isBossVulnerable(boss: BossState): boolean {
  return boss.armor.every((plate) => plate.destroyed);
}

/** Damages one armor plate and reports only the hit that destroys it. */
export function damageBossArmor(plate: BossArmorPlate, amount: number): boolean {
  if (plate.destroyed || amount <= 0) return false;

  plate.hp = Math.max(0, plate.hp - amount);
  plate.destroyed = plate.hp <= 0;
  return plate.destroyed;
}

/** Moves the core between safe horizontal bounds and updates its orbiting plates. */
export function updateBossMovement(
  boss: BossState,
  deltaSeconds: number,
  arenaWidth: number,
  now: number,
  speedFactor = 1,
): void {
  if (boss.defeated) return;

  const speed = BOSS_PHASE_SPEEDS[boss.phase] * speedFactor;
  const direction = Math.sign(boss.vx) || 1;
  boss.vx = direction * speed;
  boss.x += boss.vx * deltaSeconds;

  const minX = BOSS_EDGE_MARGIN;
  const maxX = arenaWidth - BOSS_EDGE_MARGIN - boss.width;
  if (boss.x <= minX) {
    boss.x = minX;
    boss.vx = speed;
  } else if (boss.x >= maxX) {
    boss.x = maxX;
    boss.vx = -speed;
  }

  syncArmorPositions(boss, now);
}

export function getBossAttackLaneCount(boss: BossState): number {
  return boss.phase >= 2 ? 1 : 0;
}

export function getBossAttackIntervalMs(boss: BossState): number {
  return boss.phase === 3 ? 2400 : 3400;
}

export function isBossLevel(levelNumber: number): boolean {
  return levelNumber === BOSS_LEVEL;
}
