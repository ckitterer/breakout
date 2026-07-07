import "./style.css";
import {
  COLORS,
  DEFAULT_BALL_RADIUS,
  FIXED_STEP_MS,
  GIANT_BALL_RADIUS,
  LASER_COOLDOWN_MS,
  MAX_FRAME_MS,
  MAX_LEVELS,
  MAX_STEPS_PER_FRAME,
  STORAGE_KEY,
} from "./game/config";
import { powerUpCatalog } from "./game/powerups";
import type {
  Ball,
  Brick,
  EffectState,
  GameState,
  LeaderboardEntry,
  LaserBolt,
  PowerUpType,
  TimedEffectType,
} from "./game/types";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const stageCandidate = canvas.closest(".stage") as HTMLElement | null;
const scoreEl = document.getElementById("score") as HTMLElement;
const livesEl = document.getElementById("lives") as HTMLElement;
const levelEl = document.getElementById("level") as HTMLElement;
const highScoreEl = document.getElementById("highScore") as HTMLElement;
const effectsPanel = document.getElementById("effectsPanel") as HTMLDivElement;
const leaderboardList = document.getElementById("leaderboardList") as HTMLOListElement;
const scorePopLayer = document.getElementById("scorePopLayer") as HTMLDivElement;
const overlay = document.getElementById("overlay") as HTMLDivElement;
const overlayTitle = document.getElementById("overlayTitle") as HTMLHeadingElement;
const overlayText = document.getElementById("overlayText") as HTMLParagraphElement;
const scoreSubmitForm = document.getElementById("scoreSubmitForm") as HTMLFormElement;
const playerNameInput = document.getElementById("playerName") as HTMLInputElement;
const scoreSubmitHint = document.getElementById("scoreSubmitHint") as HTMLParagraphElement;
const actionButton = document.getElementById("restartButton") as HTMLButtonElement;
const pauseButton = document.getElementById("pauseButton") as HTMLButtonElement;

if (
  !(canvas instanceof HTMLCanvasElement) ||
  !(stageCandidate instanceof HTMLElement) ||
  !scoreEl ||
  !livesEl ||
  !levelEl ||
  !highScoreEl ||
  !effectsPanel ||
  !leaderboardList ||
  !scorePopLayer ||
  !overlay ||
  !overlayTitle ||
  !overlayText ||
  !scoreSubmitForm ||
  !playerNameInput ||
  !scoreSubmitHint ||
  !actionButton ||
  !pauseButton
) {
  throw new Error("Required game elements are missing");
}

const stage = stageCandidate;

const rawCtx = canvas.getContext("2d");
if (!rawCtx) {
  throw new Error("Canvas context not available");
}

const ctx: CanvasRenderingContext2D = rawCtx;

const W = canvas.width;
const H = canvas.height;
const SHIELD_Y = H - 16;
const MISSED_BRICK_PENALTY = 5;
const MIN_PENALTY_FLIGHT_MS = 1000;
const MAX_FLIGHT_COMBO_MULTIPLIER = 3;
const SCORE_POWER_UP_MULTIPLIER = 1.5;
const LEVEL_LIFE_BONUS = 100;
const LEVEL_CLEAR_BONUS = 50;
const LEADERBOARD_STORAGE_KEY = "breakout.leaderboard";
const LAST_PLAYER_NAME_KEY = "breakout.lastPlayerName";
const MAX_LEADERBOARD_ENTRIES = 10;
const backgroundGradient = ctx.createLinearGradient(0, 0, 0, H);
backgroundGradient.addColorStop(0, "#0b1328");
backgroundGradient.addColorStop(1, "#050814");

const state: GameState = {
  phase: "title",
  score: 0,
  highScore: loadHighScore(),
  lives: 3,
  level: 1,
  bricksRemaining: 0,
  inputMode: "mouse",
  keys: {
    left: false,
    right: false,
  },
  powerUps: [],
  effects: {
    wideUntil: 0,
    slowUntil: 0,
    laserUntil: 0,
    stickyUntil: 0,
    piercingUntil: 0,
    giantUntil: 0,
    scoreUntil: 0,
    slowDropsUntil: 0,
    shieldHits: 0,
    wideActive: false,
    slowActive: false,
    laserActive: false,
    stickyActive: false,
    piercingActive: false,
    giantActive: false,
    scoreActive: false,
    slowDropsActive: false,
    lastLaserShotAt: 0,
  },
  lastTime: 0,
  pointerInsideStage: false,
};

const paddle = {
  baseWidth: 130,
  width: 130,
  height: 16,
  x: (W - 130) / 2,
  y: H - 42,
  speed: 520,
};

const balls: Ball[] = [];
const bricks: Brick[] = [];
const lasers: LaserBolt[] = [];
const leaderboard = loadLeaderboard(state.highScore);
state.highScore = Math.max(state.highScore, leaderboard[0]?.score ?? 0);

let audioContext: AudioContext | null = null;
let frameAccumulator = 0;
let cursorHidden = false;
let lastEffectsPanelSignature = "";
let lastEffectsPanelUpdateAt = -Infinity;
let pendingLeaderboardScore: number | null = null;

/**
 * Reads the saved high score from localStorage.
 * Falls back to 0 when storage is unavailable or the stored value is invalid.
 */
function loadHighScore(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

/**
 * Persists the current high score.
 * Storage failures are ignored so the game still works in restricted environments.
 */
function saveHighScore(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(state.highScore));
  } catch {
    // Intentionally ignored.
  }
}

/** Normalizes user-entered names before they reach the leaderboard. */
function sanitizePlayerName(name: string): string {
  const normalized = name.trim().replace(/\s+/g, " ").slice(0, 16);
  return normalized || "Spieler";
}

/** Converts stored JSON into a sorted, bounded leaderboard. */
function normalizeLeaderboardEntries(value: unknown): LeaderboardEntry[] {
  if (!Array.isArray(value)) return [];

  return value
    .flatMap((entry): LeaderboardEntry[] => {
      if (!entry || typeof entry !== "object") return [];
      const candidate = entry as { name?: unknown; score?: unknown };
      const score = Number(candidate.score);
      if (!Number.isFinite(score) || score <= 0) return [];

      return [
        {
          name: sanitizePlayerName(typeof candidate.name === "string" ? candidate.name : ""),
          score: Math.round(score),
        },
      ];
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

/** Reads the Top 10 board and migrates the old single high score when needed. */
function loadLeaderboard(fallbackHighScore: number): LeaderboardEntry[] {
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_STORAGE_KEY);
    const entries = normalizeLeaderboardEntries(raw ? JSON.parse(raw) : []);
    if (entries.length > 0) return entries;
  } catch {
    // Intentionally ignored.
  }

  return fallbackHighScore > 0 ? [{ name: "Alt", score: Math.round(fallbackHighScore) }] : [];
}

/** Persists the Top 10 board while keeping gameplay available if storage is unavailable. */
function saveLeaderboard(): void {
  try {
    window.localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(leaderboard));
  } catch {
    // Intentionally ignored.
  }
}

/** Remembers the last entered player name locally for the next qualifying run. */
function saveLastPlayerName(name: string): void {
  try {
    window.localStorage.setItem(LAST_PLAYER_NAME_KEY, name);
  } catch {
    // Intentionally ignored.
  }
}

function loadLastPlayerName(): string {
  try {
    return window.localStorage.getItem(LAST_PLAYER_NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function qualifiesForLeaderboard(score: number): boolean {
  if (score <= 0) return false;
  if (leaderboard.length < MAX_LEADERBOARD_ENTRIES) return true;

  return score > leaderboard[leaderboard.length - 1].score;
}

function addLeaderboardEntry(name: string, score: number): void {
  leaderboard.push({ name: sanitizePlayerName(name), score: Math.round(score) });
  leaderboard.sort((left, right) => right.score - left.score);
  leaderboard.splice(MAX_LEADERBOARD_ENTRIES);
  setHighScore(leaderboard[0]?.score ?? state.highScore);
  saveLeaderboard();
  renderLeaderboard();
  syncHud();
}

function renderLeaderboard(): void {
  leaderboardList.replaceChildren();

  for (let index = 0; index < MAX_LEADERBOARD_ENTRIES; index += 1) {
    const entry = leaderboard[index];
    const item = document.createElement("li");
    item.className = "leaderboard-entry";

    const rank = document.createElement("span");
    const name = document.createElement("strong");
    const score = document.createElement("span");

    rank.textContent = String(index + 1).padStart(2, "0");
    name.textContent = entry?.name ?? "-";
    score.textContent = entry ? String(entry.score) : "-";

    item.append(rank, name, score);
    leaderboardList.append(item);
  }
}

/**
 * Lazily creates the Web Audio context used for synthesized sound effects.
 */
function ensureAudio(): AudioContext | null {
  if (audioContext) return audioContext;

  const AudioCtor =
    window.AudioContext ||
    (window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;

  audioContext = new AudioCtor();
  return audioContext;
}

/**
 * Plays a tiny generated tone so we can keep the game self-contained without external sound files.
 */
function playTone(frequency: number, duration = 0.08, type: OscillatorType = "sine", gain = 0.06): void {
  const context = ensureAudio();
  if (!context) return;

  if (context.state === "suspended") {
    context.resume().catch(() => {});
  }

  const oscillator = context.createOscillator();
  const amplifier = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  amplifier.gain.value = 0.0001;
  oscillator.connect(amplifier);
  amplifier.connect(context.destination);

  const now = context.currentTime;
  amplifier.gain.exponentialRampToValueAtTime(gain, now + 0.01);
  amplifier.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

/**
 * Maps game events to short sound presets.
 */
function playSound(kind: "brick" | "hard" | "paddle" | "power" | "lose" | "level" | "start" | "laser"): void {
  const sounds: Record<typeof kind, [number, number, OscillatorType, number]> = {
    brick: [520, 0.05, "square", 0.05],
    hard: [310, 0.06, "triangle", 0.05],
    paddle: [240, 0.05, "sine", 0.05],
    power: [760, 0.09, "sine", 0.06],
    lose: [120, 0.18, "sawtooth", 0.05],
    level: [880, 0.14, "triangle", 0.06],
    start: [640, 0.08, "sine", 0.05],
    laser: [980, 0.04, "square", 0.04],
  };

  const sound = sounds[kind];
  playTone(sound[0], sound[1], sound[2], sound[3]);
}

/** Clamps a numeric value into the given range. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Linear interpolation used to smooth render positions between fixed physics updates. */
function lerp(start: number, end: number, alpha: number): number {
  return start + (end - start) * alpha;
}

/** Builds a fresh attached ball object. */
function createBall(attachOffsetX = 0): Ball {
  return {
    x: W / 2,
    y: H - 60,
    prevX: W / 2,
    prevY: H - 60,
    vx: 0,
    vy: 0,
    radius: DEFAULT_BALL_RADIUS,
    attached: true,
    attachOffsetX,
    bricksHitSincePaddle: 0,
    launchedAt: 0,
  };
}

/** Reads whether a timed effect is still active at the given timestamp. */
function isEffectActive(until: number, now: number): boolean {
  return until > now;
}

/** Returns the currently active ball speed factor. */
function getBallSpeedFactor(): number {
  return state.effects.slowActive ? 0.8 : 1;
}

/** Returns the currently active score multiplier. */
function getScoreMultiplier(): number {
  return state.effects.scoreActive ? SCORE_POWER_UP_MULTIPLIER : 1;
}

/** Rewards repeated brick hits during one ball flight without letting scores explode. */
function getFlightComboMultiplier(bricksHitSincePaddle: number): number {
  return Math.min(1 + bricksHitSincePaddle * 0.5, MAX_FLIGHT_COMBO_MULTIPLIER);
}

/** Returns the currently active drop speed factor for falling power-ups. */
function getDropSpeedFactor(): number {
  return state.effects.slowDropsActive ? 0.6 : 1;
}

/** Updates and persists the high score only when a new record is reached. */
function setHighScore(score: number): void {
  if (score > state.highScore) {
    state.highScore = score;
    saveHighScore();
  }
}

/** Synchronizes the numeric HUD values. */
function syncHud(): void {
  scoreEl.textContent = String(state.score);
  livesEl.textContent = String(state.lives);
  levelEl.textContent = String(state.level);
  highScoreEl.textContent = String(state.highScore);
  pauseButton.textContent = state.phase === "paused" ? "Weiter" : "Pause";
  pauseButton.disabled = !(state.phase === "playing" || state.phase === "paused");
  syncStageCursor();
}

/**
 * Shows the system cursor only when the player needs to click visible UI inside the stage.
 * During active play the paddle replaces the mouse cursor, so the browser cursor stays hidden.
 */
function syncStageCursor(): void {
  const hideCursor = state.phase === "playing" && state.pointerInsideStage;
  if (hideCursor === cursorHidden) return;

  stage.classList.toggle("hide-cursor", hideCursor);
  document.documentElement.classList.toggle("game-cursor-hidden", hideCursor);
  document.body.classList.toggle("game-cursor-hidden", hideCursor);
  cursorHidden = hideCursor;
}

/** Converts remaining milliseconds into a compact user-facing timer label. */
function formatRemainingMs(remainingMs: number): string {
  return `${Math.max(0, remainingMs / 1000).toFixed(1)} s`;
}

/** Creates a compact signature so the effects HUD only re-renders when visible content actually changes. */
function getEffectsPanelSignature(now: number): string {
  const timedEffects: Array<{ type: TimedEffectType; until: number }> = [
    { type: "wide", until: state.effects.wideUntil },
    { type: "slow", until: state.effects.slowUntil },
    { type: "laser", until: state.effects.laserUntil },
    { type: "sticky", until: state.effects.stickyUntil },
    { type: "piercing", until: state.effects.piercingUntil },
    { type: "giant", until: state.effects.giantUntil },
    { type: "score", until: state.effects.scoreUntil },
    { type: "slowDrops", until: state.effects.slowDropsUntil },
  ];

  const visibleTimed = timedEffects
    .map(({ type, until }) => {
      const remainingTenths = Math.max(0, Math.ceil((until - now) / 100));
      return remainingTenths > 0 ? `${type}:${remainingTenths}` : "";
    })
    .filter(Boolean);

  return [...visibleTimed, `shield:${state.effects.shieldHits}`].join("|");
}

/**
 * Renders the currently active power-ups under the main HUD.
 * Timed effects show a countdown, while stateful effects such as the shield show charges.
 */
function syncEffectsPanel(now: number): void {
  const signature = getEffectsPanelSignature(now);
  if (signature === lastEffectsPanelSignature && now - lastEffectsPanelUpdateAt < 100) {
    return;
  }

  const timedEffects: Array<{ type: TimedEffectType; until: number }> = [
    { type: "wide", until: state.effects.wideUntil },
    { type: "slow", until: state.effects.slowUntil },
    { type: "laser", until: state.effects.laserUntil },
    { type: "sticky", until: state.effects.stickyUntil },
    { type: "piercing", until: state.effects.piercingUntil },
    { type: "giant", until: state.effects.giantUntil },
    { type: "score", until: state.effects.scoreUntil },
    { type: "slowDrops", until: state.effects.slowDropsUntil },
  ];

  effectsPanel.replaceChildren();

  for (const effect of timedEffects) {
    const remainingMs = effect.until - now;
    if (remainingMs <= 0) continue;

    const config = powerUpCatalog[effect.type];
    const chip = document.createElement("div");
    const title = document.createElement("strong");
    const time = document.createElement("span");

    chip.className = "effect-chip";
    chip.style.borderColor = `${config.color}55`;
    chip.style.boxShadow = `0 10px 24px ${config.color}22`;
    title.textContent = config.name;
    title.style.color = config.color;
    time.textContent = formatRemainingMs(remainingMs);

    chip.append(title, time);
    effectsPanel.append(chip);
  }

  if (state.effects.shieldHits > 0) {
    const chip = document.createElement("div");
    const title = document.createElement("strong");
    const value = document.createElement("span");

    chip.className = "effect-chip";
    chip.style.borderColor = `${powerUpCatalog.shield.color}55`;
    chip.style.boxShadow = `0 10px 24px ${powerUpCatalog.shield.color}22`;
    title.textContent = powerUpCatalog.shield.name;
    title.style.color = powerUpCatalog.shield.color;
    value.textContent = `${state.effects.shieldHits} Treffer`;

    chip.append(title, value);
    effectsPanel.append(chip);
  }

  lastEffectsPanelSignature = signature;
  lastEffectsPanelUpdateAt = now;
}

/** Populates and reveals the overlay used for non-play states. */
function setOverlay(title: string, text: string, buttonText: string): void {
  hideLeaderboardSubmit();
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  actionButton.textContent = buttonText;
  overlay.classList.remove("hidden");
}

/** Hides the overlay so the canvas becomes fully playable. */
function hideOverlay(): void {
  hideLeaderboardSubmit();
  overlay.classList.add("hidden");
}

/** Hides and resets the optional leaderboard name form. */
function hideLeaderboardSubmit(): void {
  pendingLeaderboardScore = null;
  scoreSubmitForm.classList.add("hidden");
  scoreSubmitHint.textContent = "";
}

/** Shows the name form when the finished run belongs in the Top 10. */
function showLeaderboardSubmitIfQualified(): void {
  if (!qualifiesForLeaderboard(state.score)) return;

  pendingLeaderboardScore = state.score;
  scoreSubmitForm.classList.remove("hidden");
  playerNameInput.value = loadLastPlayerName();
  scoreSubmitHint.textContent = `Score ${state.score} kommt ins Board.`;
  requestAnimationFrame(() => {
    playerNameInput.focus();
    playerNameInput.select();
  });
}

/** Keeps the paddle inside the visible arena bounds. */
function clampPaddle(): void {
  paddle.x = clamp(paddle.x, 18, W - paddle.width - 18);
}

/**
 * Moves a timed effect further into the future.
 * Re-collecting a timed power-up extends the remaining duration instead of replacing it.
 */
function extendTimedEffect(currentUntil: number, durationMs: number, now: number): number {
  return currentUntil > now ? currentUntil + durationMs : now + durationMs;
}

/** Applies or removes the temporary wide-paddle effect. */
function syncPaddleWidth(now: number): void {
  const wideActive = isEffectActive(state.effects.wideUntil, now);
  if (wideActive === state.effects.wideActive) return;

  const previousWidth = paddle.width;
  state.effects.wideActive = wideActive;
  paddle.width = paddle.baseWidth * (wideActive ? 1.45 : 1);
  paddle.x += (previousWidth - paddle.width) / 2;
  clampPaddle();
}

/** Applies or removes the slow-ball effect by rescaling active ball velocities. */
function syncBallSpeed(now: number): void {
  const slowActive = isEffectActive(state.effects.slowUntil, now);
  if (slowActive === state.effects.slowActive) return;

  state.effects.slowActive = slowActive;
  const targetSpeedFactor = getBallSpeedFactor();
  for (const ball of balls) {
    if (ball.attached) continue;
    const currentSpeed = Math.hypot(ball.vx, ball.vy);
    if (currentSpeed === 0) continue;
    const targetSpeed = getBaseBallSpeed() * targetSpeedFactor;
    const scale = targetSpeed / currentSpeed;
    ball.vx *= scale;
    ball.vy *= scale;
  }
}

/** Applies or removes the larger-ball effect for all balls. */
function syncBallRadius(now: number): void {
  const giantActive = isEffectActive(state.effects.giantUntil, now);
  if (giantActive === state.effects.giantActive) return;

  state.effects.giantActive = giantActive;
  for (const ball of balls) {
    ball.radius = giantActive ? GIANT_BALL_RADIUS : DEFAULT_BALL_RADIUS;
  }
}

/** Re-evaluates all time-based effects for the current frame. */
function syncTimedEffects(now: number): void {
  syncPaddleWidth(now);
  syncBallSpeed(now);
  syncBallRadius(now);
  state.effects.laserActive = isEffectActive(state.effects.laserUntil, now);
  state.effects.stickyActive = isEffectActive(state.effects.stickyUntil, now);
  state.effects.piercingActive = isEffectActive(state.effects.piercingUntil, now);
  state.effects.scoreActive = isEffectActive(state.effects.scoreUntil, now);
  state.effects.slowDropsActive = isEffectActive(state.effects.slowDropsUntil, now);
}

/** Returns the current base ball speed for the active level. */
function getBaseBallSpeed(): number {
  return clamp(250 + (state.level - 1) * 10, 250, 380);
}

/**
 * Launches a specific ball from the paddle.
 * Spread is used when multiple attached balls are launched at once.
 */
function launchBall(ball: Ball, direction = 1, spreadRadians = 0): void {
  const speed = getBaseBallSpeed() * getBallSpeedFactor();
  const minAngle = Math.PI / 6;
  const maxAngle = Math.PI / 4;
  const angle = (minAngle + Math.random() * (maxAngle - minAngle)) * direction + spreadRadians;
  ball.vx = Math.sin(angle) * speed;
  ball.vy = -Math.cos(angle) * speed;
  ball.attached = false;
  ball.bricksHitSincePaddle = 0;
  ball.launchedAt = performance.now();
}

/** Snaps an attached ball onto the paddle and clears its motion. */
function placeBallOnPaddle(ball: Ball): void {
  ball.x = paddle.x + paddle.width / 2 + ball.attachOffsetX;
  ball.y = paddle.y - ball.radius - 2;
  ball.prevX = ball.x;
  ball.prevY = ball.y;
  ball.vx = 0;
  ball.vy = 0;
}

/** Replaces the current ball set with a single attached ball on the paddle. */
function resetBallsOnPaddle(): void {
  balls.length = 0;
  const ball = createBall(0);
  placeBallOnPaddle(ball);
  balls.push(ball);
}

/** Launches every ball currently attached to the paddle. */
function launchAttachedBalls(): void {
  const attachedBalls = balls.filter((ball) => ball.attached);
  if (attachedBalls.length === 0) return;

  const launchDirection = Math.random() < 0.5 ? -1 : 1;
  const centerIndex = (attachedBalls.length - 1) / 2;

  for (let index = 0; index < attachedBalls.length; index += 1) {
    const spread = (index - centerIndex) * 0.18;
    launchBall(attachedBalls[index], launchDirection, spread);
  }

  playSound("start");
}

/** Clears temporary gameplay state between rounds or after a lost life. */
function resetPowerUps(): void {
  state.powerUps.length = 0;
  lasers.length = 0;
  state.effects.wideUntil = 0;
  state.effects.slowUntil = 0;
  state.effects.laserUntil = 0;
  state.effects.stickyUntil = 0;
  state.effects.piercingUntil = 0;
  state.effects.giantUntil = 0;
  state.effects.scoreUntil = 0;
  state.effects.slowDropsUntil = 0;
  state.effects.shieldHits = 0;
  state.effects.wideActive = false;
  state.effects.slowActive = false;
  state.effects.laserActive = false;
  state.effects.stickyActive = false;
  state.effects.piercingActive = false;
  state.effects.giantActive = false;
  state.effects.scoreActive = false;
  state.effects.slowDropsActive = false;
  state.effects.lastLaserShotAt = 0;
  paddle.width = paddle.baseWidth;
  paddle.x = (W - paddle.width) / 2;
  clampPaddle();
}

/** Fallback brick grid used if a generated pattern would otherwise be empty. */
function buildFallbackLevel(
  rows: number,
  cols: number,
  sideOffset: number,
  topOffset: number,
  gap: number,
  brickWidth: number,
  brickHeight: number,
  palette: string[],
): void {
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      bricks.push({
        x: sideOffset + col * (brickWidth + gap),
        y: topOffset + row * (brickHeight + gap),
        width: brickWidth,
        height: brickHeight,
        hits: 1,
        maxHits: 1,
        color: palette[row % palette.length],
      });
    }
  }
}

/** Generates the brick layout for the current level. */
function buildLevel(levelNumber: number): void {
  bricks.length = 0;

  const rows = 5 + Math.min(2, Math.floor((levelNumber - 1) / 2));
  const cols = 10 + (levelNumber % 2);
  const topOffset = 74;
  const sideOffset = 36;
  const gap = 10;
  const brickHeight = 22;
  const brickWidth = (W - sideOffset * 2 - gap * (cols - 1)) / cols;
  const palette = ["#fb7185", "#f97316", "#f59e0b", "#84cc16", "#22c55e", "#38bdf8"];
  const patternIndex = (levelNumber - 1) % 3;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      let present = true;

      if (patternIndex === 0) {
        present = !((row + col + levelNumber) % 5 === 0 && row > 0);
      } else if (patternIndex === 1) {
        present = !(row % 2 === 1 && col % 3 === 1);
      } else {
        const center = Math.floor(cols / 2);
        present = row < 2 || Math.abs(col - center) > (row % 3 === 0 ? 2 : 1);
      }

      if (!present) continue;

      const hardChance = Math.min(0.12 + levelNumber * 0.06, 0.42);
      const hits = Math.random() < hardChance && row < rows - 1 ? 2 : 1;

      bricks.push({
        x: sideOffset + col * (brickWidth + gap),
        y: topOffset + row * (brickHeight + gap),
        width: brickWidth,
        height: brickHeight,
        hits,
        maxHits: hits,
        color: palette[row % palette.length],
      });
    }
  }

  if (bricks.length === 0) {
    buildFallbackLevel(rows, cols, sideOffset, topOffset, gap, brickWidth, brickHeight, palette);
  }

  state.bricksRemaining = bricks.length;
}

/** Resets transient round state while preserving run-level progress such as score and level. */
function resetRoundState(): void {
  resetPowerUps();
  paddle.x = (W - paddle.width) / 2;
  clampPaddle();
  resetBallsOnPaddle();
}

/** Starts a fresh run from level 1. */
function startNewGame(): void {
  state.phase = "playing";
  state.score = 0;
  state.lives = 3;
  state.level = 1;
  setHighScore(state.score);
  buildLevel(state.level);
  resetRoundState();
  hideOverlay();
  syncHud();
}

/** Starts a specific level within the current run. */
function startLevel(levelNumber: number): void {
  state.phase = "playing";
  state.level = levelNumber;
  buildLevel(state.level);
  resetRoundState();
  hideOverlay();
  syncHud();
}

/** Pauses gameplay and reveals the pause overlay. */
function pauseGame(): void {
  if (state.phase !== "playing") return;
  state.phase = "paused";
  setOverlay("Pausiert", "Druecke P, Esc oder den Button, um weiterzuspielen.", "Weiter");
  syncHud();
}

/** Resumes gameplay from the pause overlay. */
function resumeGame(): void {
  if (state.phase !== "paused") return;
  state.phase = "playing";
  hideOverlay();
  syncHud();
}

/** Shows the title overlay before the run begins. */
function showTitleScreen(): void {
  state.phase = "title";
  setOverlay(
    "Breakout",
    "Bereite das Spiel vor und starte den Ball erst mit einem Mausklick auf das angeheftete Paddle im Spielfeld.",
    "Spiel bereit machen",
  );
  syncHud();
}

/** Shows the between-level overlay. */
function showLevelComplete(): void {
  state.phase = "levelComplete";
  setOverlay(
    "Level geschafft",
    "Das naechste Level ist bereit. Der Ball startet wieder erst per Mausklick auf dem Paddle.",
    "Naechstes Level",
  );
  syncHud();
  playSound("level");
}

/** Shows the final win overlay. */
function showWinScreen(): void {
  state.phase = "win";
  setOverlay(
    "Gewonnen",
    "Du hast alle Level abgeschlossen. Starte eine neue Runde, wenn du weiterspielen willst.",
    "Nochmal spielen",
  );
  showLeaderboardSubmitIfQualified();
  syncHud();
  playSound("level");
}

/** Shows the final game-over overlay. */
function showGameOver(): void {
  state.phase = "gameover";
  setOverlay("Game Over", "Du hast keine Leben mehr. Starte eine neue Runde, wenn du willst.", "Neu starten");
  showLeaderboardSubmitIfQualified();
  syncHud();
  playSound("lose");
}

/** Resolves the next action from the currently visible overlay state. */
function proceedFromOverlay(): void {
  if (state.phase === "title" || state.phase === "gameover" || state.phase === "win") {
    startNewGame();
    return;
  }

  if (state.phase === "levelComplete") {
    if (state.level >= MAX_LEVELS) {
      showWinScreen();
    } else {
      startLevel(state.level + 1);
    }
    return;
  }

  if (state.phase === "paused") {
    resumeGame();
  }
}

/** Paints the arena background, border and optional shield line. */
function drawBackground(): void {
  ctx.fillStyle = backgroundGradient;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = COLORS.wall;
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, W - 24, H - 24);

  if (state.effects.shieldHits > 0) {
    ctx.fillStyle = `${COLORS.shield}AA`;
    ctx.fillRect(18, SHIELD_Y, W - 36, 6);
  }
}

/** Draws all currently alive bricks. */
function drawBricks(): void {
  for (const brick of bricks) {
    if (brick.hits <= 0) continue;

    const lifeRatio = brick.hits / brick.maxHits;
    const activeColor = brick.maxHits > 1 && brick.hits === 1 ? "#93c5fd" : brick.color;

    ctx.fillStyle = activeColor;
    ctx.fillRect(brick.x, brick.y, brick.width, brick.height);

    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(brick.x + 3, brick.y + 3, brick.width - 6, 3);

    if (lifeRatio < 1) {
      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ctx.fillRect(brick.x, brick.y + brick.height - 4, brick.width, 4);
    }
  }
}

/** Draws the paddle that visually replaces the hidden mouse cursor. */
function drawPaddle(): void {
  ctx.fillStyle = COLORS.paddle;
  roundRect(paddle.x, paddle.y, paddle.width, paddle.height, 8);
  ctx.fill();

  ctx.fillStyle = COLORS.paddleEdge;
  ctx.fillRect(paddle.x + 4, paddle.y + 3, paddle.width - 8, 2);
}

/** Draws all active laser bolts emitted by the laser paddle power-up. */
function drawLasers(): void {
  for (const laser of lasers) {
    ctx.fillStyle = COLORS.laser;
    ctx.fillRect(laser.x - 2, laser.y - 14, 4, 14);
  }
}

/** Draws every ball using interpolation between its previous and current physics position. */
function drawBalls(alpha: number): void {
  for (const ball of balls) {
    const renderX = ball.attached ? ball.x : lerp(ball.prevX, ball.x, alpha);
    const renderY = ball.attached ? ball.y : lerp(ball.prevY, ball.y, alpha);

    ctx.beginPath();
    ctx.fillStyle = COLORS.ball;
    ctx.arc(renderX, renderY, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.closePath();

    ctx.fillStyle = COLORS.ballGlow;
    ctx.beginPath();
    ctx.arc(renderX - 2, renderY - 2, Math.max(2, ball.radius / 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draws all currently falling power-up capsules. */
function drawPowerUps(): void {
  ctx.font = "700 11px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (const drop of state.powerUps) {
    const config = powerUpCatalog[drop.type];

    ctx.fillStyle = config.color;
    roundRect(drop.x - drop.size / 2, drop.y - drop.size / 2, drop.size, drop.size, 10);
    ctx.fill();

    ctx.fillStyle = "#08101d";
    ctx.fillText(config.label, drop.x, drop.y + 0.5);
  }
}

/** Renders the full scene in the correct visual order. */
function drawScene(alpha: number): void {
  drawBackground();
  drawBricks();
  drawPowerUps();
  drawLasers();
  drawPaddle();
  drawBalls(alpha);
}

/** Draws a rounded rectangle path used by the paddle and power-up capsules. */
function roundRect(x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/** Checks circle-vs-rectangle overlap for balls against bricks, walls and paddle. */
function circleIntersectsRect(
  cx: number,
  cy: number,
  radius: number,
  rect: { x: number; y: number; width: number; height: number },
): boolean {
  const nearestX = clamp(cx, rect.x, rect.x + rect.width);
  const nearestY = clamp(cy, rect.y, rect.y + rect.height);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

/**
 * Reflects a ball away from a rectangle it currently overlaps and nudges it outside the rectangle
 * so it cannot get stuck inside the collider.
 */
function reflectBallFromRect(
  ball: Ball,
  rect: { x: number; y: number; width: number; height: number },
  preferHorizontal?: boolean,
): void {
  const overlapLeft = ball.x + ball.radius - rect.x;
  const overlapRight = rect.x + rect.width - (ball.x - ball.radius);
  const overlapTop = ball.y + ball.radius - rect.y;
  const overlapBottom = rect.y + rect.height - (ball.y - ball.radius);

  if (preferHorizontal === true) {
    ball.vx *= -1;
    ball.x = ball.x < rect.x + rect.width / 2 ? rect.x - ball.radius - 0.5 : rect.x + rect.width + ball.radius + 0.5;
    return;
  }

  if (preferHorizontal === false) {
    ball.vy *= -1;
    ball.y = ball.y < rect.y + rect.height / 2 ? rect.y - ball.radius - 0.5 : rect.y + rect.height + ball.radius + 0.5;
    return;
  }

  const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
  if (minOverlap === overlapLeft || minOverlap === overlapRight) {
    ball.vx *= -1;
    ball.x = ball.x < rect.x + rect.width / 2 ? rect.x - ball.radius - 0.5 : rect.x + rect.width + ball.radius + 0.5;
  } else {
    ball.vy *= -1;
    ball.y = ball.y < rect.y + rect.height / 2 ? rect.y - ball.radius - 0.5 : rect.y + rect.height + ball.radius + 0.5;
  }
}

/** Applies score, damage and power-up spawn logic for a brick hit. */
function damageBrick(brick: Brick, now: number, hitX: number, hitY: number, flightMultiplier = 1): void {
  brick.hits -= 1;
  playSound(brick.hits > 0 ? "hard" : "brick");

  const multiplier = getScoreMultiplier() * flightMultiplier;
  let points = 0;
  if (brick.hits <= 0) {
    state.bricksRemaining -= 1;
    points = Math.round(brick.maxHits * 10 * multiplier);
    state.score += points;
    maybeSpawnPowerUp(brick);
  } else {
    points = Math.round(5 * multiplier);
    state.score += points;
  }

  setHighScore(state.score);
  spawnFloatingScoreText(hitX, hitY, points, now);
  syncHud();
  syncEffectsPanel(now);

  if (state.bricksRemaining <= 0) {
    handleLevelClear();
  }
}

/**
 * Handles brick collisions for a single ball in the current physics step.
 * Piercing balls damage bricks without bouncing back.
 */
function collideBallWithBricks(ball: Ball, now: number): void {
  for (const brick of bricks) {
    if (brick.hits <= 0) continue;
    if (!circleIntersectsRect(ball.x, ball.y, ball.radius, brick)) continue;

    const hitX = clamp(ball.x, brick.x, brick.x + brick.width);
    const hitY = clamp(ball.y, brick.y, brick.y + brick.height);

    if (!state.effects.piercingActive) {
      reflectBallFromRect(ball, brick);
    }

    damageBrick(brick, now, hitX, hitY, getFlightComboMultiplier(ball.bricksHitSincePaddle));
    ball.bricksHitSincePaddle += 1;

    if (!state.effects.piercingActive) {
      break;
    }
  }
}

/** Randomly spawns a power-up from a destroyed brick. */
function maybeSpawnPowerUp(brick: Brick): void {
  if (Math.random() > 0.3) return;

  const pool: Array<{ type: PowerUpType; weight: number }> = [
    { type: "wide", weight: 0.18 },
    { type: "slow", weight: 0.16 },
    { type: "life", weight: 0.09 },
    { type: "multi", weight: 0.1 },
    { type: "laser", weight: 0.08 },
    { type: "shield", weight: 0.08 },
    { type: "sticky", weight: 0.08 },
    { type: "piercing", weight: 0.07 },
    { type: "giant", weight: 0.06 },
    { type: "score", weight: 0.05 },
    { type: "slowDrops", weight: 0.05 },
  ];

  const roll = Math.random();
  let total = 0;
  let chosen: PowerUpType = pool[0].type;
  for (const item of pool) {
    total += item.weight;
    if (roll <= total) {
      chosen = item.type;
      break;
    }
  }

  state.powerUps.push({
    x: brick.x + brick.width / 2,
    y: brick.y + brick.height / 2,
    size: 22,
    vy: 180 + state.level * 12,
    type: chosen,
  });
}

/** Advances to the next level or finishes the run when the final level is cleared. */
function handleLevelClear(): void {
  const bonus = state.lives * LEVEL_LIFE_BONUS + state.level * LEVEL_CLEAR_BONUS;
  state.score += bonus;
  setHighScore(state.score);
  spawnFloatingScoreText(W / 2, H / 2, bonus, performance.now());
  syncHud();

  if (state.level >= MAX_LEVELS) {
    showWinScreen();
    return;
  }

  showLevelComplete();
}

/** Updates paddle movement for keyboard mode. Mouse mode sets the paddle directly in pointer events. */
function updatePaddle(): void {
  if (state.inputMode === "mouse") return;

  const dt = FIXED_STEP_MS / 1000;
  if (state.keys.left) {
    paddle.x -= paddle.speed * dt;
  }

  if (state.keys.right) {
    paddle.x += paddle.speed * dt;
  }

  clampPaddle();

  for (const ball of balls) {
    if (ball.attached) {
      placeBallOnPaddle(ball);
    }
  }
}

/** Attaches a ball to the paddle for the sticky effect instead of reflecting it. */
function attachBallToPaddle(ball: Ball): void {
  ball.attached = true;
  ball.bricksHitSincePaddle = 0;
  ball.attachOffsetX = clamp(ball.x - (paddle.x + paddle.width / 2), -paddle.width / 2 + ball.radius, paddle.width / 2 - ball.radius);
  placeBallOnPaddle(ball);
}

/** Resets a ball flight at the paddle and penalizes returns without a brick hit. */
function resolvePaddleReturn(ball: Ball, now: number): void {
  const flightTime = now - ball.launchedAt;
  if (ball.bricksHitSincePaddle === 0 && flightTime >= MIN_PENALTY_FLIGHT_MS) {
    state.score = Math.max(0, state.score - MISSED_BRICK_PENALTY);
    spawnFloatingScoreText(ball.x, paddle.y, -MISSED_BRICK_PENALTY, now);
    syncHud();
  }

  ball.bricksHitSincePaddle = 0;
  ball.launchedAt = now;
}

/** Handles all ball motion and collisions for one fixed physics step. */
function updateBalls(now: number): void {
  const dt = FIXED_STEP_MS / 1000;

  for (let index = balls.length - 1; index >= 0; index -= 1) {
    const ball = balls[index];

    if (ball.attached) {
      placeBallOnPaddle(ball);
      continue;
    }

    ball.prevX = ball.x;
    ball.prevY = ball.y;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (ball.x - ball.radius <= 12) {
      ball.x = 12 + ball.radius;
      ball.vx *= -1;
      playSound("paddle");
    } else if (ball.x + ball.radius >= W - 12) {
      ball.x = W - 12 - ball.radius;
      ball.vx *= -1;
      playSound("paddle");
    }

    if (ball.y - ball.radius <= 12) {
      ball.y = 12 + ball.radius;
      ball.vy *= -1;
      playSound("paddle");
    }

    const hitPaddle = ball.vy > 0 && circleIntersectsRect(ball.x, ball.y, ball.radius, paddle);
    if (hitPaddle) {
      resolvePaddleReturn(ball, now);

      if (state.effects.stickyActive) {
        attachBallToPaddle(ball);
      } else {
        const hitPoint = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
        const angle = clamp(hitPoint, -1, 1) * 1.15;
        const speed = getBaseBallSpeed() * getBallSpeedFactor();
        ball.vx = Math.sin(angle) * speed;
        ball.vy = -Math.cos(angle) * speed;
        ball.y = paddle.y - ball.radius - 1;
      }

      playSound("paddle");
    }

    if (ball.y - ball.radius > H) {
      if (state.effects.shieldHits > 0) {
        state.effects.shieldHits -= 1;
        ball.y = SHIELD_Y - ball.radius - 1;
        ball.vy = -Math.abs(ball.vy || getBaseBallSpeed() * getBallSpeedFactor());
        syncEffectsPanel(now);
        playSound("paddle");
      } else {
        balls.splice(index, 1);
        continue;
      }
    }

    collideBallWithBricks(ball, now);
  }

  if (balls.length === 0) {
    state.lives -= 1;
    syncHud();

    if (state.lives <= 0) {
      showGameOver();
      return;
    }

    resetRoundState();
    playSound("lose");
  }
}

/** Fires two upward laser bolts from the paddle if the cooldown allows it. */
function fireLasers(now: number): void {
  if (!state.effects.laserActive) return;
  if (now - state.effects.lastLaserShotAt < LASER_COOLDOWN_MS) return;

  lasers.push(
    { x: paddle.x + 12, y: paddle.y, vy: -620 },
    { x: paddle.x + paddle.width - 12, y: paddle.y, vy: -620 },
  );
  state.effects.lastLaserShotAt = now;
  playSound("laser");
}

/** Advances laser bolts and applies brick damage when they hit. */
function updateLasers(now: number): void {
  const dt = FIXED_STEP_MS / 1000;

  for (let index = lasers.length - 1; index >= 0; index -= 1) {
    const laser = lasers[index];
    laser.y += laser.vy * dt;

    if (laser.y < 0) {
      lasers.splice(index, 1);
      continue;
    }

    for (const brick of bricks) {
      if (brick.hits <= 0) continue;

      const hit =
        laser.x >= brick.x &&
        laser.x <= brick.x + brick.width &&
        laser.y >= brick.y &&
        laser.y <= brick.y + brick.height;

      if (!hit) continue;

      damageBrick(brick, now, laser.x, laser.y);
      lasers.splice(index, 1);
      break;
    }
  }
}

/** Creates a floating score label near the latest impact point. */
function spawnFloatingScoreText(x: number, y: number, points: number, now: number): void {
  const canvasRect = canvas.getBoundingClientRect();
  const pop = document.createElement("span");
  pop.className = "score-pop";
  const signedPoints = points > 0 ? `+${points}` : String(points);
  pop.textContent = signedPoints;
  if (points < 0) {
    pop.classList.add("score-pop--penalty");
  }
  pop.style.left = `${(clamp(x, 28, W - 28) / W) * canvasRect.width}px`;
  pop.style.top = `${(clamp(y, 28, H - 28) / H) * canvasRect.height}px`;
  pop.dataset.createdAt = String(now);
  pop.addEventListener("animationend", () => pop.remove(), { once: true });
  scorePopLayer.append(pop);
}

/** Advances falling power-ups and resolves pickup or expiry. */
function updatePowerUps(now: number): void {
  const dt = FIXED_STEP_MS / 1000;
  const speedFactor = getDropSpeedFactor();

  for (let index = state.powerUps.length - 1; index >= 0; index -= 1) {
    const drop = state.powerUps[index];
    drop.y += drop.vy * dt * speedFactor;

    const collidesWithPaddle =
      drop.x + drop.size / 2 >= paddle.x &&
      drop.x - drop.size / 2 <= paddle.x + paddle.width &&
      drop.y + drop.size / 2 >= paddle.y &&
      drop.y - drop.size / 2 <= paddle.y + paddle.height;

    if (collidesWithPaddle) {
      applyPowerUp(drop.type, now);
      state.powerUps.splice(index, 1);
      continue;
    }

    if (drop.y - drop.size / 2 > H) {
      state.powerUps.splice(index, 1);
    }
  }
}

/** Adds two more active balls around the first currently available ball. */
function spawnMultiBall(): void {
  const source = balls[0];
  if (!source) return;

  const extraBalls: Ball[] = [];
  for (let index = -1; index <= 1; index += 2) {
    const clone = createBall(index * 22);
    clone.radius = source.radius;
    clone.x = source.x;
    clone.y = source.y;
    clone.prevX = source.prevX;
    clone.prevY = source.prevY;
    clone.attached = source.attached;
    clone.attachOffsetX = source.attachOffsetX + index * 18;
    clone.bricksHitSincePaddle = source.bricksHitSincePaddle;
    clone.launchedAt = source.launchedAt;

    if (!source.attached) {
      const speed = Math.hypot(source.vx, source.vy) || getBaseBallSpeed() * getBallSpeedFactor();
      const angle = Math.atan2(source.vy, source.vx) + index * 0.28;
      clone.vx = Math.cos(angle) * speed;
      clone.vy = Math.sin(angle) * speed;
    } else {
      placeBallOnPaddle(clone);
    }

    extraBalls.push(clone);
  }

  balls.push(...extraBalls);
}

/** Applies the chosen power-up and updates the HUD/effect display accordingly. */
function applyPowerUp(type: PowerUpType, now: number): void {
  const config = powerUpCatalog[type];

  if (config.timed && config.durationMs) {
    if (type === "wide") {
      state.effects.wideUntil = extendTimedEffect(state.effects.wideUntil, config.durationMs, now);
    } else if (type === "slow") {
      state.effects.slowUntil = extendTimedEffect(state.effects.slowUntil, config.durationMs, now);
    } else if (type === "laser") {
      state.effects.laserUntil = extendTimedEffect(state.effects.laserUntil, config.durationMs, now);
    } else if (type === "sticky") {
      state.effects.stickyUntil = extendTimedEffect(state.effects.stickyUntil, config.durationMs, now);
    } else if (type === "piercing") {
      state.effects.piercingUntil = extendTimedEffect(state.effects.piercingUntil, config.durationMs, now);
    } else if (type === "giant") {
      state.effects.giantUntil = extendTimedEffect(state.effects.giantUntil, config.durationMs, now);
    } else if (type === "score") {
      state.effects.scoreUntil = extendTimedEffect(state.effects.scoreUntil, config.durationMs, now);
    } else if (type === "slowDrops") {
      state.effects.slowDropsUntil = extendTimedEffect(state.effects.slowDropsUntil, config.durationMs, now);
    }
  } else if (type === "life") {
    state.lives = Math.min(9, state.lives + 1);
  } else if (type === "multi") {
    spawnMultiBall();
  } else if (type === "shield") {
    state.effects.shieldHits = Math.min(3, state.effects.shieldHits + 1);
  }

  syncTimedEffects(now);
  syncHud();
  syncEffectsPanel(now);
  playSound("power");
}

/** Executes one fixed simulation step. */
function updateGame(now: number): void {
  syncTimedEffects(now);
  updatePaddle();
  updateBalls(now);
  updateLasers(now);
  updatePowerUps(now);
}

/**
 * Main game loop.
 * Physics runs in fixed steps, while rendering interpolates between steps for smooth motion.
 */
function loop(now?: number): void {
  const currentTime = typeof now === "number" ? now : performance.now();
  const previousTime = state.lastTime || currentTime;
  const delta = Math.min(currentTime - previousTime, MAX_FRAME_MS);
  state.lastTime = currentTime;

  if (state.phase === "playing") {
    frameAccumulator += delta;
    let steps = 0;
    while (frameAccumulator >= FIXED_STEP_MS && steps < MAX_STEPS_PER_FRAME) {
      updateGame(currentTime);
      frameAccumulator -= FIXED_STEP_MS;
      steps += 1;
    }
    frameAccumulator = Math.min(frameAccumulator, FIXED_STEP_MS);
  } else {
    frameAccumulator = 0;
    for (const ball of balls) {
      if (ball.attached) {
        placeBallOnPaddle(ball);
      }
    }
  }

  syncEffectsPanel(currentTime);
  const alpha = frameAccumulator / FIXED_STEP_MS;
  drawScene(alpha);
  requestAnimationFrame(loop);
}

/** Handles keyboard press events for paddle movement, pause and overlay actions. */
function handleKeydown(event: KeyboardEvent): void {
  if (event.target === playerNameInput) return;

  const key = event.key.toLowerCase();
  ensureAudio();

  if (key === "arrowleft" || key === "a") {
    state.inputMode = "keyboard";
    state.keys.left = true;
  }

  if (key === "arrowright" || key === "d") {
    state.inputMode = "keyboard";
    state.keys.right = true;
  }

  if (key === "p" || key === "escape") {
    if (state.phase === "playing") {
      pauseGame();
    } else if (state.phase === "paused") {
      resumeGame();
    }
  }

  if ((key === "enter" || key === " ") && state.phase !== "playing") {
    proceedFromOverlay();
  }
}

/** Handles keyboard release events for paddle movement. */
function handleKeyup(event: KeyboardEvent): void {
  const key = event.key.toLowerCase();

  if (key === "arrowleft" || key === "a") {
    state.keys.left = false;
  }

  if (key === "arrowright" || key === "d") {
    state.keys.right = false;
  }
}

/** Converts a browser client X position into canvas space and places the paddle there immediately. */
function setPaddleFromClientX(clientX: number): void {
  state.inputMode = "mouse";
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const x = (clientX - rect.left) * scaleX;
  paddle.x = clamp(x - paddle.width / 2, 18, W - paddle.width - 18);

  for (const ball of balls) {
    if (ball.attached) {
      placeBallOnPaddle(ball);
    }
  }
}

/** Handles pointer presses for direct paddle control, launching balls and firing lasers. */
function handlePointerDown(event: PointerEvent): void {
  ensureAudio();
  state.pointerInsideStage = true;
  syncStageCursor();
  setPaddleFromClientX(event.clientX);

  if (state.phase === "playing") {
    if (balls.some((ball) => ball.attached)) {
      launchAttachedBalls();
    } else {
      fireLasers(performance.now());
    }
  }

  if (event.pointerId !== undefined) {
    canvas.setPointerCapture(event.pointerId);
  }
}

/** Keeps the paddle directly bound to the pointer position. */
function handlePointerMove(event: PointerEvent): void {
  if (!state.pointerInsideStage) {
    state.pointerInsideStage = true;
    syncStageCursor();
  }
  setPaddleFromClientX(event.clientX);
}

/** Marks whether the system pointer is currently over the playable stage. */
function handleStagePointerEnter(): void {
  state.pointerInsideStage = true;
  syncStageCursor();
}

/** Restores the system cursor once the pointer leaves the stage bounds. */
function handleStagePointerLeave(): void {
  state.pointerInsideStage = false;
  syncStageCursor();
}

/** Pointer release needs no extra cleanup because the last paddle position should remain active. */
function handlePointerUp(): void {
  // Intentionally empty.
}

/** Handles overlay button clicks using the same logic as keyboard overlay progression. */
function handleActionClick(): void {
  ensureAudio();
  proceedFromOverlay();
}

/** Saves a qualifying run to the local Top 10 board. */
function handleScoreSubmit(event: SubmitEvent): void {
  event.preventDefault();
  if (pendingLeaderboardScore === null) return;

  const name = sanitizePlayerName(playerNameInput.value);
  addLeaderboardEntry(name, pendingLeaderboardScore);
  saveLastPlayerName(name);
  hideLeaderboardSubmit();
}

/** Toggles the pause state from the HUD button. */
function togglePauseFromButton(): void {
  ensureAudio();
  if (state.phase === "playing") {
    pauseGame();
  } else if (state.phase === "paused") {
    resumeGame();
  }
}

window.addEventListener("keydown", handleKeydown);
window.addEventListener("keyup", handleKeyup);
window.addEventListener("blur", () => {
  if (state.phase === "playing") pauseGame();
});
window.addEventListener("visibilitychange", () => {
  if (document.hidden && state.phase === "playing") pauseGame();
});
canvas.addEventListener("pointerdown", handlePointerDown);
canvas.addEventListener("pointermove", handlePointerMove);
stage.addEventListener("pointerenter", handleStagePointerEnter);
stage.addEventListener("pointerleave", handleStagePointerLeave);
canvas.addEventListener("pointerup", handlePointerUp);
canvas.addEventListener("pointerleave", handlePointerUp);
actionButton.addEventListener("click", handleActionClick);
pauseButton.addEventListener("click", togglePauseFromButton);
scoreSubmitForm.addEventListener("submit", handleScoreSubmit);

showTitleScreen();
renderLeaderboard();
syncHud();
resetBallsOnPaddle();
syncEffectsPanel(performance.now());
loop();
