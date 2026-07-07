export type GamePhase = "title" | "playing" | "paused" | "levelComplete" | "gameover" | "win";

export type InputMode = "mouse" | "keyboard";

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

export type Brick = {
  x: number;
  y: number;
  width: number;
  height: number;
  hits: number;
  maxHits: number;
  color: string;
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
  score: number;
  highScore: number;
  lives: number;
  level: number;
  bricksRemaining: number;
  inputMode: InputMode;
  keys: {
    left: boolean;
    right: boolean;
  };
  powerUps: PowerUpDrop[];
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
