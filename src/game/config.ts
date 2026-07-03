export const STORAGE_KEY = "breakout.highScore";
export const MAX_LEVELS = 8;
export const FIXED_STEP_MS = 1000 / 60;
export const MAX_FRAME_MS = 40;
export const MAX_STEPS_PER_FRAME = 2;
export const DEFAULT_BALL_RADIUS = 8;
export const GIANT_BALL_RADIUS = 12;
export const LASER_COOLDOWN_MS = 180;

// Centralized render colors for the canvas game objects.
export const COLORS = {
  wall: "rgba(148, 163, 184, 0.3)",
  paddle: "#7dd3fc",
  paddleEdge: "#e2e8f0",
  ball: "#f8fafc",
  ballGlow: "rgba(248, 250, 252, 0.25)",
  shield: "#34d399",
  laser: "#f43f5e",
} as const;
