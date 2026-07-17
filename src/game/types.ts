export type GamePhase =
  | "title"
  | "playing"
  | "paused"
  | "levelComplete"
  | "upgrade"
  | "bossDefeated"
  | "campaignComplete"
  | "gameover"
  | "win";

export type InputMode = "mouse" | "keyboard";
export type GameMode = "campaign" | "endless";

export type PowerUpType =
  | "wide"
  | "slow"
  | "life"
  | "multi"
  | "laser"
  | "shield"
  | "sticky"
  | "piercing"
  | "giant"
  | "score"
  | "slowDrops";

export type TimedEffectType =
  | "wide"
  | "slow"
  | "laser"
  | "sticky"
  | "piercing"
  | "giant"
  | "score"
  | "slowDrops";

export type BrickType = "normal" | "hard" | "steel" | "explosive" | "gold" | "regen";

export type Brick = {
  x: number;
  y: number;
  width: number;
  height: number;
  hits: number;
  maxHits: number;
  color: string;
  type: BrickType;
  lastRegenAt: number;
};

export type PowerUpDrop = {
  x: number;
  y: number;
  size: number;
  vy: number;
  type: PowerUpType;
};

export type Ball = {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  attached: boolean;
  attachOffsetX: number;
  bricksHitSincePaddle: number;
  launchedAt: number;
  bossHitCooldownUntil: number;
  piercingHitsSinceExplosion: number;
  chargeStartedAt: number;
  chargeDamageMultiplier: number;
};

export type BossPhase = 1 | 2 | 3;

export type BossArmorPlate = {
  id: "left" | "right";
  side: -1 | 1;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
};

export type BossAttackWarning = {
  x: number;
  width: number;
  firesAt: number;
};

export type BossProjectile = {
  x: number;
  y: number;
  radius: number;
  vy: number;
};

export type BossState = {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  phase: BossPhase;
  defeated: boolean;
  vx: number;
  armor: BossArmorPlate[];
  nextAttackAt: number;
  lastRandomDropAt: number;
};

export type LaserBolt = {
  x: number;
  y: number;
  vy: number;
};

export type LeaderboardEntry = {
  name: string;
  score: number;
};

export type ComboState = {
  count: number;
  best: number;
  multiplier: number;
  expiresAt: number;
  lastHitAt: number;
};

export type MissionKind = "bricks" | "combo" | "powerups" | "specialBricks" | "goldBricks";

export type MissionDefinition = {
  id: string;
  title: string;
  description: string;
  kind: MissionKind;
  target: number;
  rewardScore: number;
};

export type MissionState = {
  definition: MissionDefinition;
  progress: number;
  completed: boolean;
  rewarded: boolean;
};

export type UpgradeRarity = "common" | "rare" | "epic";

export type UpgradeCategory =
  | "paddle"
  | "mission"
  | "combo"
  | "powerup"
  | "defense"
  | "laser"
  | "explosion"
  | "gold";

export type UpgradeDefinition = {
  id: string;
  title: string;
  description: string;
  rarity: UpgradeRarity;
  categories: UpgradeCategory[];
  maxStacks: number;
  synergy?: boolean;
  requiresAllUpgradeIds?: string[];
  requirementLabel?: string;
};

export type RunModifierState = {
  paddleWidthMultiplier: number;
  missionRewardMultiplier: number;
  comboScoreBonus: number;
  powerUpDropChanceBonus: number;
  startingShieldHits: number;
  laserCooldownMultiplier: number;
  levelClearBonusMultiplier: number;
  goldScoreMultiplierBonus: number;
  explosionRadiusMultiplier: number;
  laserExplosionEveryHits: number;
  multiBallComboTimeMultiplier: number;
  goldGuaranteedPowerUp: boolean;
  piercingExplosionEveryHits: number;
  shieldComboExtensionMs: number;
  slowLaserDamageMultiplier: number;
  stickyGiantMaxDamageMultiplier: number;
};

export type RunState = {
  selectedUpgradeIds: string[];
  modifiers: RunModifierState;
  pendingUpgradeOptions: UpgradeDefinition[];
  laserHitsSinceExplosion: number;
};

export type EffectState = {
  wideUntil: number;
  slowUntil: number;
  laserUntil: number;
  stickyUntil: number;
  piercingUntil: number;
  giantUntil: number;
  scoreUntil: number;
  slowDropsUntil: number;
  shieldHits: number;
  wideActive: boolean;
  slowActive: boolean;
  laserActive: boolean;
  stickyActive: boolean;
  piercingActive: boolean;
  giantActive: boolean;
  scoreActive: boolean;
  slowDropsActive: boolean;
  lastLaserShotAt: number;
};

export type GameState = {
  phase: GamePhase;
  mode: GameMode;
  score: number;
  highScore: number;
  lives: number;
  level: number;
  eliteLevel: boolean;
  bricksRemaining: number;
  totalBricksInLevel: number;
  boss: BossState | null;
  endlessModifier: import("./endless").EndlessModifier | null;
  inputMode: InputMode;
  keys: {
    left: boolean;
    right: boolean;
  };
  powerUps: PowerUpDrop[];
  combo: ComboState;
  mission: MissionState;
  run: RunState;
  effects: EffectState;
  lastTime: number;
  pointerInsideStage: boolean;
};

export type PowerUpConfig = {
  label: string;
  color: string;
  name: string;
  timed: boolean;
  durationMs?: number;
};
