import "./style.css";
import {
  DEFAULT_BALL_RADIUS,
  FIXED_STEP_MS,
  GIANT_BALL_RADIUS,
  LASER_COOLDOWN_MS,
  MAX_FRAME_MS,
  MAX_LEVELS,
  MAX_STEPS_PER_FRAME,
} from "./game/config";
import { ensureAudio, playSound } from "./game/audio";
import { createComboState, expireCombo, registerComboHit, resetCombo } from "./game/combo";
import { getDevelopmentStartLevel, getDevelopmentStartMode } from "./game/devStart";
import {
  BOSS_BALL_DAMAGE,
  BOSS_BALL_HIT_COOLDOWN_MS,
  BOSS_GIANT_BALL_DAMAGE,
  BOSS_LASER_DAMAGE,
  BOSS_RANDOM_DROP_CHANCE,
  BOSS_RANDOM_DROP_COOLDOWN_MS,
  BOSS_ATTACK_WARNING_MS,
  createBoss,
  damageBoss as applyBossDamage,
  damageBossArmor as applyBossArmorDamage,
  getBossAttackIntervalMs,
  getBossAttackLaneCount,
  isBossLevel,
  isBossVulnerable,
  updateBossMovement,
} from "./game/boss";
import { circleIntersectsRect, getPaddleBounceVelocity, reflectBallFromRect } from "./game/collision";
import { createMissionForLevel, getMissionProgressLabel, recordMissionProgress } from "./game/missions";
import { ENDLESS_START_LEVEL, getEndlessSpeedMultiplier, selectEndlessModifier } from "./game/endless";
import { powerUpCatalog } from "./game/powerups";
import {
  getComboResonanceExtension,
  getCoreChargeMultiplier,
  getCryoLaserDamage,
  getShieldComboExtension,
  getSynergyPowerUpDropChance,
  isFullCoreCharge,
  registerThresholdSynergyHit,
} from "./game/synergies";
import { buildEndlessLevel, buildLevel, isLatePhaseLevel } from "./game/levelBuilder";
import {
  addLeaderboardEntry,
  loadEndlessLeaderboard,
  loadHighScore,
  loadLastPlayerName,
  loadLeaderboard,
  MAX_LEADERBOARD_ENTRIES,
  qualifiesForLeaderboard,
  sanitizePlayerName,
  saveHighScore,
  saveEndlessLeaderboard,
  saveLastPlayerName,
  saveLeaderboard,
} from "./game/persistence";
import { renderScene } from "./game/renderer";
import type { ExplosionEffect } from "./game/renderer";
import { applyUpgrade, chooseUpgradeOptions, createRunState, getRunBuildSummary } from "./game/upgrades";
import type {
  Ball,
  BossArmorPlate,
  BossAttackWarning,
  BossProjectile,
  Brick,
  EffectState,
  GameState,
  LeaderboardEntry,
  LaserBolt,
  MissionKind,
  PowerUpType,
  TimedEffectType,
} from "./game/types";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const stageCandidate = canvas.closest(".stage") as HTMLElement | null;
const scoreEl = document.getElementById("score") as HTMLElement;
const livesEl = document.getElementById("lives") as HTMLElement;
const levelEl = document.getElementById("level") as HTMLElement;
const highScoreEl = document.getElementById("highScore") as HTMLElement;
const comboCountEl = document.getElementById("comboCount") as HTMLElement;
const comboMultiplierEl = document.getElementById("comboMultiplier") as HTMLElement;
const bestComboEl = document.getElementById("bestCombo") as HTMLElement;
const comboTimerEl = document.getElementById("comboTimer") as HTMLElement;
const paddleOverlay = document.getElementById("paddleOverlay") as HTMLDivElement;
const missionTitleEl = document.getElementById("missionTitle") as HTMLElement;
const missionDescriptionEl = document.getElementById("missionDescription") as HTMLElement;
const missionRewardEl = document.getElementById("missionReward") as HTMLElement;
const missionProgressEl = document.getElementById("missionProgress") as HTMLElement;
const missionProgressBar = document.getElementById("missionProgressBar") as HTMLDivElement;
const effectsPanel = document.getElementById("effectsPanel") as HTMLDivElement;
const buildSummaryEl = document.getElementById("buildSummary") as HTMLElement;
const leaderboardList = document.getElementById("leaderboardList") as HTMLOListElement;
const leaderboardLabel = document.getElementById("leaderboardLabel") as HTMLElement;
const scorePopLayer = document.getElementById("scorePopLayer") as HTMLDivElement;
const overlay = document.getElementById("overlay") as HTMLDivElement;
const overlayTitle = document.getElementById("overlayTitle") as HTMLHeadingElement;
const overlayText = document.getElementById("overlayText") as HTMLParagraphElement;
const helpButton = document.getElementById("helpButton") as HTMLButtonElement;
const scoreSubmitForm = document.getElementById("scoreSubmitForm") as HTMLFormElement;
const playerNameInput = document.getElementById("playerName") as HTMLInputElement;
const scoreSubmitHint = document.getElementById("scoreSubmitHint") as HTMLParagraphElement;
const upgradeChoices = document.getElementById("upgradeChoices") as HTMLDivElement;
const actionButton = document.getElementById("restartButton") as HTMLButtonElement;
const endlessButton = document.getElementById("endlessButton") as HTMLButtonElement;
const pauseButton = document.getElementById("pauseButton") as HTMLButtonElement;
const mobileFullscreenButton = document.getElementById("mobileFullscreenButton") as HTMLButtonElement;
const mobileFullscreenLabel = document.getElementById("mobileFullscreenLabel") as HTMLSpanElement;
const mobilePauseButton = document.getElementById("mobilePauseButton") as HTMLButtonElement;
const mobileScoreEl = document.getElementById("mobileScore") as HTMLElement;
const mobileLivesEl = document.getElementById("mobileLives") as HTMLElement;
const mobileLevelEl = document.getElementById("mobileLevel") as HTMLElement;
const mobileComboEl = document.getElementById("mobileCombo") as HTMLElement;
const mobileMissionTitleEl = document.getElementById("mobileMissionTitle") as HTMLElement;
const mobileMissionProgressEl = document.getElementById("mobileMissionProgress") as HTMLElement;
const mobileEffectsSummaryEl = document.getElementById("mobileEffectsSummary") as HTMLElement;
const missionPanelCandidate = missionTitleEl.closest(".mission-wrapper") as HTMLElement | null;
const mobileMissionPanelCandidate = mobileMissionTitleEl.closest(".mobile-mission") as HTMLElement | null;

if (
  !(canvas instanceof HTMLCanvasElement) ||
  !(stageCandidate instanceof HTMLElement) ||
  !scoreEl ||
  !livesEl ||
  !levelEl ||
  !highScoreEl ||
  !comboCountEl ||
  !comboMultiplierEl ||
  !bestComboEl ||
  !comboTimerEl ||
  !paddleOverlay ||
  !missionTitleEl ||
  !missionDescriptionEl ||
  !missionRewardEl ||
  !missionProgressEl ||
  !missionProgressBar ||
  !missionPanelCandidate ||
  !mobileMissionPanelCandidate ||
  !effectsPanel ||
  !buildSummaryEl ||
  !leaderboardList ||
  !leaderboardLabel ||
  !scorePopLayer ||
  !overlay ||
  !overlayTitle ||
  !overlayText ||
  !helpButton ||
  !scoreSubmitForm ||
  !playerNameInput ||
  !scoreSubmitHint ||
  !upgradeChoices ||
  !actionButton ||
  !endlessButton ||
  !pauseButton ||
  !mobileFullscreenButton ||
  !mobileFullscreenLabel ||
  !mobilePauseButton ||
  !mobileScoreEl ||
  !mobileLivesEl ||
  !mobileLevelEl ||
  !mobileComboEl ||
  !mobileMissionTitleEl ||
  !mobileMissionProgressEl ||
  !mobileEffectsSummaryEl
) {
  throw new Error("Required game elements are missing");
}

const missionPanel = missionPanelCandidate;
const mobileMissionPanel = mobileMissionPanelCandidate;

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
const REGEN_BRICK_INTERVAL_MS = 6500;
const GOLD_SCORE_MULTIPLIER = 3;
const EXPLOSION_NEIGHBOR_DAMAGE = 1;
const backgroundGradient = ctx.createLinearGradient(0, 0, 0, H);
backgroundGradient.addColorStop(0, "#0b1328");
backgroundGradient.addColorStop(1, "#050814");

const state: GameState = {
  phase: "title",
  mode: "campaign",
  score: 0,
  highScore: loadHighScore(),
  lives: 3,
  level: 1,
  eliteLevel: false,
  bricksRemaining: 0,
  totalBricksInLevel: 0,
  boss: null,
  endlessModifier: null,
  inputMode: "mouse",
  keys: {
    left: false,
    right: false,
  },
  powerUps: [],
  combo: createComboState(),
  mission: createMissionForLevel(1),
  run: createRunState(),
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
const bossAttackWarnings: BossAttackWarning[] = [];
const bossProjectiles: BossProjectile[] = [];
const explosionEffects: ExplosionEffect[] = [];
let campaignHighScore = state.highScore;
let campaignLeaderboard = loadLeaderboard(campaignHighScore);
let endlessLeaderboard = loadEndlessLeaderboard();
let leaderboard = campaignLeaderboard;
state.highScore = Math.max(campaignHighScore, campaignLeaderboard[0]?.score ?? 0);

let frameAccumulator = 0;
let cursorHidden = false;
let lastEffectsPanelSignature = "";
let lastBuildSummary = "";
let lastEffectsPanelUpdateAt = -Infinity;
let lastComboSignature = "";
let lastMissionSignature = "";
let missionFeedbackTimer: number | undefined;
type OverlayMode = "normal" | "tutorial" | "help";
let overlayMode: OverlayMode = "normal";
let overlayReturnPhase: GameState["phase"] | null = null;
let helpOverlaySnapshot: {
  mode: OverlayMode;
  returnPhase: GameState["phase"] | null;
  title: string;
  text: string;
  buttonText: string;
  actionClass: string;
  upgradeClass: string;
  leaderboardClass: string;
  endlessClass: string;
} | null = null;

const INSTRUCTION_STORAGE_PREFIX = "breakout-instruction-seen:";

/** Reads a first-time instruction flag without making private browsing mode fail. */
function hasSeenInstruction(id: string): boolean {
  try {
    return window.localStorage.getItem(`${INSTRUCTION_STORAGE_PREFIX}${id}`) === "1";
  } catch {
    return false;
  }
}

/** Stores a first-time instruction flag when browser storage is available. */
function markInstructionSeen(id: string): void {
  try {
    window.localStorage.setItem(`${INSTRUCTION_STORAGE_PREFIX}${id}`, "1");
  } catch {
    // The hint still works for the current session when storage is unavailable.
  }
}
let pendingLeaderboardScore: number | null = null;
let canvasBounds = canvas.getBoundingClientRect();
let canvasScaleX = canvas.width / Math.max(canvasBounds.width, 1);
let canvasScaleY = canvas.height / Math.max(canvasBounds.height, 1);
let canvasOffsetX = 0;
let canvasOffsetY = 0;
let activePointerType = "mouse";

function renderLeaderboard(): void {
  leaderboardLabel.textContent = state.mode === "endless" ? "Endlos Top 10" : "Kampagne Top 10";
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
    if (entry) {
      name.title = entry.name;
      name.dataset.fullName = entry.name;
      name.tabIndex = 0;
      name.setAttribute("aria-label", entry.name);
    }
    score.textContent = entry ? String(entry.score) : "-";

    item.append(rank, name, score);
    leaderboardList.append(item);
  }
}

/** Clamps a numeric value into the given range. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Refreshes cached canvas metrics so pointer input does not force layout on every move. */
function refreshCanvasMetrics(): void {
  canvasBounds = canvas.getBoundingClientRect();
  canvasScaleX = canvas.width / Math.max(canvasBounds.width, 1);
  canvasScaleY = canvas.height / Math.max(canvasBounds.height, 1);
  const stageBounds = stage.getBoundingClientRect();
  canvasOffsetX = canvasBounds.left - stageBounds.left;
  canvasOffsetY = canvasBounds.top - stageBounds.top;
  syncPaddleOverlay();
}

/** Shows a compositor-friendly paddle overlay so mouse control feels more direct than canvas-only rendering. */
function syncPaddleOverlay(): void {
  const shouldShow =
    state.phase === "playing" &&
    state.inputMode === "mouse" &&
    activePointerType === "mouse" &&
    state.pointerInsideStage;
  paddleOverlay.classList.toggle("visible", shouldShow);
  if (!shouldShow) return;

  const renderX = canvasOffsetX + paddle.x / canvasScaleX;
  const renderY = canvasOffsetY + paddle.y / canvasScaleY;
  const renderWidth = paddle.width / canvasScaleX;
  const renderHeight = paddle.height / canvasScaleY;

  paddleOverlay.style.width = `${renderWidth}px`;
  paddleOverlay.style.height = `${renderHeight}px`;
  paddleOverlay.style.transform = `translate3d(${renderX}px, ${renderY}px, 0)`;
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
    bossHitCooldownUntil: 0,
    piercingHitsSinceExplosion: 0,
    chargeStartedAt: 0,
    chargeDamageMultiplier: 1,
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

/** Returns how far the current level has progressed based on destroyed bricks. */
function getLevelClearRatio(): number {
  if (state.boss) {
    return clamp(1 - state.boss.hp / state.boss.maxHp, 0, 1);
  }
  if (state.totalBricksInLevel <= 0) return 0;
  return clamp(1 - state.bricksRemaining / state.totalBricksInLevel, 0, 1);
}

/** Returns the additional in-level speed factor from progress and rally length. */
function getInLevelBallSpeedFactor(ball?: Ball): number {
  const levelProgressBonus = state.eliteLevel
    ? 1 + getLevelClearRatio() * 0.3
    : 1 + getLevelClearRatio() * 0.22;
  const rallyBonus = ball ? 1 + Math.min(ball.bricksHitSincePaddle, 10) * 0.018 : 1;
  return levelProgressBonus * rallyBonus;
}

/** Returns the currently active score multiplier. */
function getScoreMultiplier(): number {
  return (state.effects.scoreActive ? SCORE_POWER_UP_MULTIPLIER : 1) * getActiveComboMultiplier();
}

/** Returns the visible combo multiplier including run upgrades. */
function getActiveComboMultiplier(): number {
  const upgradeBonus = state.combo.count >= 2 ? state.run.modifiers.comboScoreBonus : 0;
  return state.combo.multiplier + upgradeBonus;
}

/** Rewards repeated brick hits during one ball flight without letting scores explode. */
function getFlightComboMultiplier(bricksHitSincePaddle: number): number {
  return Math.min(1 + bricksHitSincePaddle * 0.5, MAX_FLIGHT_COMBO_MULTIPLIER);
}

/** Returns the currently active drop speed factor for falling power-ups. */
function getDropSpeedFactor(): number {
  return state.effects.slowDropsActive ? 0.6 : 1;
}

/** Returns the target speed for a ball under current level and effect conditions. */
function getTargetBallSpeed(ball?: Ball): number {
  return getBaseBallSpeed() * getBallSpeedFactor() * getInLevelBallSpeedFactor(ball);
}

/** Updates and persists the high score only when a new record is reached. */
function setHighScore(score: number): void {
  if (score > state.highScore) {
    state.highScore = score;
    if (state.mode === "campaign") {
      campaignHighScore = state.highScore;
      saveHighScore(campaignHighScore);
    }
  }
}

/** Synchronizes the numeric HUD values. */
function syncHud(): void {
  const levelLabel = state.mode === "endless"
    ? `${state.level} Endlos${state.eliteLevel ? " Elite" : ""}`
    : isBossLevel(state.level)
    ? `${state.level} Boss`
    : isLatePhaseLevel(state.level)
    ? `${state.level} Finale`
    : state.eliteLevel
      ? `${state.level} Elite`
      : String(state.level);
  scoreEl.textContent = String(state.score);
  livesEl.textContent = String(state.lives);
  levelEl.textContent = levelLabel;
  highScoreEl.textContent = String(state.highScore);
  pauseButton.textContent = state.phase === "paused" ? "Weiter" : "Pause";
  pauseButton.disabled = !(state.phase === "playing" || state.phase === "paused");
  mobileScoreEl.textContent = String(state.score);
  mobileLivesEl.textContent = String(state.lives);
  mobileLevelEl.textContent = levelLabel;
  mobilePauseButton.textContent = state.phase === "paused" ? "Weiter" : "Pause";
  mobilePauseButton.disabled = pauseButton.disabled;
  syncComboHud(performance.now());
  syncMissionHud();
  syncBuildHud();
  syncStageCursor();
}

/** Updates the compact overview of the current run's strongest upgrade directions. */
function syncBuildHud(): void {
  const build = getRunBuildSummary(state.run);
  const summary = state.endlessModifier ? `${build} · ${state.endlessModifier.label}` : build;
  if (summary === lastBuildSummary) return;
  buildSummaryEl.textContent = summary;
  lastBuildSummary = summary;
}

/** Updates the visible combo state without touching the DOM when nothing changed. */
function syncComboHud(now: number): void {
  const remainingMs = Math.max(0, state.combo.expiresAt - now);
  const timerLabel = state.combo.count > 0 ? `${(remainingMs / 1000).toFixed(1)} s` : "bereit";
  const activeMultiplier = getActiveComboMultiplier();
  const signature = `${state.combo.count}|${state.combo.best}|${activeMultiplier.toFixed(1)}|${timerLabel}`;
  if (signature === lastComboSignature) return;

  comboCountEl.textContent = String(state.combo.count);
  comboMultiplierEl.textContent = `x${activeMultiplier.toFixed(1)}`;
  mobileComboEl.textContent = `x${activeMultiplier.toFixed(1)}`;
  bestComboEl.textContent = String(state.combo.best);
  comboTimerEl.textContent = timerLabel;
  comboCountEl.closest(".combo-card")?.classList.toggle("combo-card--active", state.combo.count >= 2);
  bestComboEl.closest(".combo-card")?.classList.toggle("combo-card--active", state.combo.count >= 5);
  lastComboSignature = signature;
}

/** Registers a brick hit for the run combo and shows a small reward cue at stronger thresholds. */
function registerCombo(now: number, x: number, y: number): number {
  state.combo = registerComboHit(state.combo, now);
  syncComboHud(now);
  advanceMission("combo", state.combo.count, x, y, now);

  if (state.combo.count >= 3 && state.combo.count % 3 === 0) {
    spawnFloatingScoreText(x, y - 16, 0, now, `${state.combo.count} Combo`);
  }

  return state.combo.multiplier;
}

/** Clears the active combo but keeps the best-combo record for the current run. */
function breakCombo(): void {
  if (state.combo.count === 0) return;
  state.combo = resetCombo(state.combo);
  syncComboHud(performance.now());
}

/** Refreshes the level mission panel only when the visible mission state has changed. */
function syncMissionHud(): void {
  const progressLabel = getMissionProgressLabel(state.mission);
  const progressRatio = Math.min(1, state.mission.progress / state.mission.definition.target);
  const signature = [
    state.mission.definition.id,
    state.mission.completed,
    state.mission.rewarded,
    progressLabel,
  ].join("|");
  if (signature === lastMissionSignature) return;

  missionTitleEl.textContent = state.mission.completed ? "Mission geschafft" : state.mission.definition.title;
  missionDescriptionEl.textContent = state.mission.definition.description;
  const missionReward = Math.round(state.mission.definition.rewardScore * state.run.modifiers.missionRewardMultiplier);
  missionRewardEl.textContent = state.mission.rewarded ? "erledigt" : `+${missionReward}`;
  missionProgressEl.textContent = progressLabel;
  mobileMissionTitleEl.textContent = state.mission.completed ? "Geschafft" : state.mission.definition.title;
  mobileMissionProgressEl.textContent = progressLabel;
  missionProgressBar.style.width = `${progressRatio * 100}%`;
  missionProgressBar.classList.toggle("mission-progress-bar--complete", state.mission.completed);
  lastMissionSignature = signature;
}

/** Briefly highlights both mission panels so a completed objective is visible immediately. */
function flashMissionCompletion(): void {
  if (missionFeedbackTimer !== undefined) {
    window.clearTimeout(missionFeedbackTimer);
  }

  for (const panel of [missionPanel, mobileMissionPanel]) {
    panel.classList.remove("mission-panel--complete");
    void panel.offsetWidth;
    panel.classList.add("mission-panel--complete");
  }

  missionFeedbackTimer = window.setTimeout(() => {
    missionPanel.classList.remove("mission-panel--complete");
    mobileMissionPanel.classList.remove("mission-panel--complete");
    missionFeedbackTimer = undefined;
  }, 760);
}

/** Records mission progress and pays the reward once the current objective is complete. */
function advanceMission(kind: MissionKind, value = 1, x = W / 2, y = H / 2, now = performance.now()): void {
  const completedNow = recordMissionProgress(state.mission, kind, value);
  if (!completedNow) {
    syncMissionHud();
    return;
  }

  if (!state.mission.rewarded) {
    const completedMissionId = state.mission.definition.id;
    const reward = Math.round(state.mission.definition.rewardScore * state.run.modifiers.missionRewardMultiplier);
    state.score += reward;
    state.mission.rewarded = true;
    setHighScore(state.score);
    spawnFloatingScoreText(x, y, reward, now, "Mission +".concat(String(reward)));
    spawnFloatingScoreText(x, y - 24, 0, now, "Mission geschafft");
    flashMissionCompletion();
    playSound("mission");
    state.mission = createMissionForLevel(state.level, [completedMissionId]);
    lastMissionSignature = "";
  }

  syncMissionHud();
  syncHud();
}

/**
 * Shows the system cursor only when the player needs to click visible UI inside the stage.
 * During active play the paddle replaces the mouse cursor, so the browser cursor stays hidden.
 */
function syncStageCursor(): void {
  const hideCursor = state.phase === "playing" && state.pointerInsideStage && state.inputMode === "mouse";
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

  const visibleTypes = new Set<string>();

  for (const effect of timedEffects) {
    const remainingMs = effect.until - now;
    if (remainingMs <= 0) continue;

    const config = powerUpCatalog[effect.type];
    visibleTypes.add(effect.type);

    let chip = effectsPanel.querySelector<HTMLElement>(`.effect-chip[data-effect-type="${effect.type}"]`);
    if (!chip) {
      chip = createEffectChip(effect.type, config.label, config.name, config.color);
      effectsPanel.append(chip);
    }

    const time = chip.querySelector<HTMLElement>(".effect-value");
    if (!time) continue;
    time.textContent = formatRemainingMs(remainingMs);
  }

  if (state.effects.shieldHits > 0) {
    visibleTypes.add("shield");

    let chip = effectsPanel.querySelector<HTMLElement>('.effect-chip[data-effect-type="shield"]');
    if (!chip) {
      chip = createEffectChip("shield", powerUpCatalog.shield.label, powerUpCatalog.shield.name, powerUpCatalog.shield.color);
      effectsPanel.append(chip);
    }

    const value = chip.querySelector<HTMLElement>(".effect-value");
    if (value) {
    value.textContent = `${state.effects.shieldHits} Treffer`;
    }
  }

  for (const chip of effectsPanel.querySelectorAll<HTMLElement>(".effect-chip")) {
    const type = chip.dataset.effectType;
    if (!type || !visibleTypes.has(type)) {
      chip.remove();
    }
  }

  const mobileEffectLabels = Array.from(effectsPanel.querySelectorAll<HTMLElement>(".effect-chip")).map((chip) => {
    const badge = chip.querySelector<HTMLElement>(".effect-badge")?.textContent ?? "";
    const value = chip.querySelector<HTMLElement>(".effect-value")?.textContent ?? "";
    return `${badge} ${value}`.trim();
  });
  mobileEffectsSummaryEl.textContent = mobileEffectLabels.length > 0 ? mobileEffectLabels.join(" · ") : "Keine aktiv";

  lastEffectsPanelSignature = signature;
  lastEffectsPanelUpdateAt = now;
}

/** Pauses the game for a one-time explanation of a newly introduced mechanic. */
function showContextInstruction(id: string, title: string, text: string): void {
  if (hasSeenInstruction(id)) return;

  markInstructionSeen(id);
  overlayMode = "tutorial";
  overlayReturnPhase = state.phase;
  state.phase = "paused";
  hideLeaderboardSubmit();
  hideUpgradeChoices();
  endlessButton.classList.add("hidden");
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  actionButton.textContent = "Verstanden";
  actionButton.classList.remove("hidden");
  overlay.classList.remove("hidden");
  syncStageCursor();
  syncHud();
}

/** Opens the always-available short rule reference without marking tutorial progress. */
function showHelp(): void {
  if (overlayMode === "help") return;

  helpOverlaySnapshot = {
    mode: overlayMode,
    returnPhase: overlayReturnPhase,
    title: overlayTitle.textContent ?? "",
    text: overlayText.textContent ?? "",
    buttonText: actionButton.textContent ?? "",
    actionClass: actionButton.className,
    upgradeClass: upgradeChoices.className,
    leaderboardClass: scoreSubmitForm.className,
    endlessClass: endlessButton.className,
  };
  overlayMode = "help";
  overlayReturnPhase = state.phase;
  state.phase = "paused";
  scoreSubmitForm.classList.add("hidden");
  upgradeChoices.classList.add("hidden");
  endlessButton.classList.add("hidden");
  overlayTitle.textContent = "Spielhilfe";
  overlayText.textContent =
    "Steuerung\nMaus oder Touch bewegt das Paddle. Klicke auf das Paddle, um den Ball zu starten.\n\n" +
    "Power-Ups\nSammle eine Kapsel ein. Aktive Effekte und ihre Restzeit stehen rechts im HUD. Beim Laser schießt du per Mausklick.\n\n" +
    "Boss: Der Kern\nZerstöre zuerst beide Seitenpanzer. Erst dann wird der Kern verwundbar.";
  actionButton.textContent = "Zurück zum Spiel";
  actionButton.classList.remove("hidden");
  overlay.classList.remove("hidden");
  syncStageCursor();
}

/** Creates a stable power-up HUD chip so countdown updates do not restart CSS animations. */
function createEffectChip(type: string, label: string, name: string, color: string): HTMLElement {
  const chip = document.createElement("div");
  const badge = document.createElement("span");
  const meta = document.createElement("div");
  const title = document.createElement("strong");
  const value = document.createElement("span");

  chip.className = "effect-chip";
  chip.dataset.effectType = type;
  chip.style.setProperty("--effect-color", color);
  badge.className = "effect-badge";
  badge.textContent = label;
  meta.className = "effect-meta";
  title.textContent = name;
  value.className = "effect-value";

  meta.append(title, value);
  chip.append(badge, meta);
  return chip;
}

/** Populates and reveals the overlay used for non-play states. */
function setOverlay(title: string, text: string, buttonText: string): void {
  overlayMode = "normal";
  overlayReturnPhase = null;
  hideLeaderboardSubmit();
  hideUpgradeChoices();
  endlessButton.classList.add("hidden");
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  actionButton.textContent = buttonText;
  actionButton.classList.remove("hidden");
  overlay.classList.remove("hidden");
}

/** Hides the overlay so the canvas becomes fully playable. */
function hideOverlay(): void {
  hideLeaderboardSubmit();
  hideUpgradeChoices();
  endlessButton.classList.add("hidden");
  overlay.classList.add("hidden");
  overlayMode = "normal";
  overlayReturnPhase = null;
}

/** Hides and resets the optional leaderboard name form. */
function hideLeaderboardSubmit(): void {
  pendingLeaderboardScore = null;
  scoreSubmitForm.classList.add("hidden");
  scoreSubmitHint.textContent = "";
}

/** Shows the name form when the finished run belongs in the Top 10. */
function showLeaderboardSubmitIfQualified(): void {
  if (!qualifiesForLeaderboard(state.score, leaderboard)) return;

  pendingLeaderboardScore = state.score;
  scoreSubmitForm.classList.remove("hidden");
  playerNameInput.value = loadLastPlayerName();
  scoreSubmitHint.textContent = `Score ${state.score} kommt ins Board.`;
  requestAnimationFrame(() => {
    playerNameInput.focus();
    playerNameInput.select();
  });
}

/** Clears the between-level upgrade card area. */
function hideUpgradeChoices(): void {
  state.run.pendingUpgradeOptions = [];
  upgradeChoices.replaceChildren();
  upgradeChoices.classList.add("hidden");
  actionButton.classList.remove("hidden");
}

/** Shows three run upgrades and waits for the player to pick one before the next level starts. */
function showUpgradeChoices(): void {
  state.phase = "upgrade";
  state.run.pendingUpgradeOptions = chooseUpgradeOptions(
    state.level,
    state.run.selectedUpgradeIds,
    state.eliteLevel ? 4 : 3,
  );
  if (state.run.pendingUpgradeOptions.length === 0) {
    state.phase = "levelComplete";
    setOverlay("Build vollendet", "Alle verfuegbaren Upgrades sind aktiv. Der Endloslauf geht weiter.", "Weiter");
    return;
  }
  overlayTitle.textContent = "Upgrade waehlen";
  overlayText.textContent = state.eliteLevel
    ? "Elite-Level geschafft. Waehle eine staerkere Auswahl fuer den weiteren Run."
    : state.mission.completed
      ? "Mission geschafft. Waehle einen Bonus fuer den weiteren Run."
      : "Level geschafft. Waehle einen Bonus fuer den weiteren Run.";
  actionButton.classList.add("hidden");
  upgradeChoices.replaceChildren();
  upgradeChoices.classList.remove("hidden");

  for (const upgrade of state.run.pendingUpgradeOptions) {
    const card = document.createElement("button");
    const rarity = document.createElement("span");
    const title = document.createElement("strong");
    const requirement = document.createElement("span");
    const description = document.createElement("span");

    card.type = "button";
    card.className = `upgrade-card upgrade-card--${upgrade.rarity}${upgrade.synergy ? " upgrade-card--synergy" : ""}`;
    card.dataset.upgradeId = upgrade.id;
    rarity.className = "upgrade-rarity";
    rarity.textContent = upgrade.synergy ? `Synergie · ${upgrade.rarity}` : upgrade.rarity;
    title.textContent = upgrade.title;
    requirement.className = "upgrade-requirement";
    requirement.textContent = upgrade.requirementLabel ? `Aktiv durch: ${upgrade.requirementLabel}` : "";
    description.className = "upgrade-description";
    description.textContent = upgrade.description;

    card.append(rarity, title);
    if (upgrade.requirementLabel) {
      card.append(requirement);
    }
    card.append(description);
    upgradeChoices.append(card);
  }

  overlay.classList.remove("hidden");
  syncHud();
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
  paddle.width = paddle.baseWidth * state.run.modifiers.paddleWidthMultiplier * (wideActive ? 1.45 : 1);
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
    const targetSpeed = getBaseBallSpeed() * targetSpeedFactor * getInLevelBallSpeedFactor(ball);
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
  syncCoreCharge(now);
}

/** Starts or cancels Core Charge on balls currently held by Sticky Paddle. */
function syncCoreCharge(now: number): void {
  const canCharge =
    state.run.modifiers.stickyGiantMaxDamageMultiplier > 1 &&
    state.effects.stickyActive &&
    state.effects.giantActive;

  for (const ball of balls) {
    if (!ball.attached) continue;
    if (canCharge && ball.chargeStartedAt <= 0) {
      ball.chargeStartedAt = now;
    } else if (!canCharge) {
      ball.chargeStartedAt = 0;
      ball.chargeDamageMultiplier = 1;
    }
  }
}

/** Returns the current base ball speed for the active level. */
function getBaseBallSpeed(): number {
  const campaignSpeed = clamp(300 + (state.level - 1) * 16, 300, 480);
  return state.mode === "endless" ? campaignSpeed * getEndlessSpeedMultiplier(state.level) : campaignSpeed;
}

/**
 * Launches a specific ball from the paddle.
 * Spread is used when multiple attached balls are launched at once.
 */
function launchBall(ball: Ball, direction = 1, spreadRadians = 0): void {
  const speed = getTargetBallSpeed(ball);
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
  const now = performance.now();

  for (let index = 0; index < attachedBalls.length; index += 1) {
    const ball = attachedBalls[index];
    const spread = (index - centerIndex) * 0.18;
    if (ball.chargeStartedAt > 0) {
      const chargeMs = now - ball.chargeStartedAt;
      ball.chargeDamageMultiplier = getCoreChargeMultiplier(
        chargeMs,
        state.run.modifiers.stickyGiantMaxDamageMultiplier,
      );
      if (ball.chargeDamageMultiplier > 1.05) {
        spawnFloatingScoreText(
          ball.x,
          ball.y - 18,
          0,
          now,
          `Kernladung x${ball.chargeDamageMultiplier.toFixed(1)}`,
        );
      }
    }
    ball.chargeStartedAt = 0;
    launchBall(ball, launchDirection, spread);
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
  paddle.width = paddle.baseWidth * state.run.modifiers.paddleWidthMultiplier;
  paddle.x = (W - paddle.width) / 2;
  clampPaddle();
}

/** Builds and installs the current level while keeping the game state in the orchestrator. */
function loadLevelBricks(levelNumber: number): void {
  state.endlessModifier = state.mode === "endless" ? selectEndlessModifier() : null;
  const result = state.endlessModifier
    ? buildEndlessLevel(levelNumber, W, state.endlessModifier)
    : buildLevel(levelNumber, W);
  bricks.length = 0;
  bricks.push(...result.bricks);
  state.eliteLevel = result.eliteLevel;
  state.boss = result.bossLevel ? createBoss(W, performance.now()) : null;
  state.bricksRemaining = bricks.length;
  state.totalBricksInLevel = bricks.length;
}

/** Resets transient round state while preserving run-level progress such as score and level. */
function resetRoundState(): void {
  resetPowerUps();
  bossAttackWarnings.length = 0;
  bossProjectiles.length = 0;
  explosionEffects.length = 0;
  if (state.boss) {
    state.boss.nextAttackAt = performance.now() + 1800;
  }
  state.effects.shieldHits = state.run.modifiers.startingShieldHits;
  paddle.x = (W - paddle.width) / 2;
  clampPaddle();
  resetBallsOnPaddle();
}

/** Starts a fresh run from level 1. */
function startNewGame(): void {
  state.phase = "playing";
  state.mode = getDevelopmentStartMode(window.location.search, import.meta.env.DEV);
  state.endlessModifier = null;
  leaderboard = state.mode === "endless" ? endlessLeaderboard : campaignLeaderboard;
  state.highScore =
    state.mode === "endless"
      ? endlessLeaderboard[0]?.score ?? 0
      : Math.max(campaignHighScore, campaignLeaderboard[0]?.score ?? 0);
  state.score = 0;
  state.lives = 3;
  state.level = getDevelopmentStartLevel(window.location.search, import.meta.env.DEV, state.mode);
  state.combo = createComboState();
  state.run = createRunState();
  state.mission = createMissionForLevel(state.level);
  lastMissionSignature = "";
  setHighScore(state.score);
  loadLevelBricks(state.level);
  resetRoundState();
  hideOverlay();
  syncHud();
  renderLeaderboard();
  if (isBossLevel(state.level)) {
    showContextInstruction(
      "boss-armor",
      "Bossmechanik: Der Kern",
      "Der Kern ist zunächst geschützt. Zerstöre zuerst beide Seitenpanzer. Erst danach kannst du den eigentlichen Boss angreifen.",
    );
  }
}

/** Starts a specific level within the current run. */
function startLevel(levelNumber: number): void {
  state.phase = "playing";
  state.level = levelNumber;
  breakCombo();
  state.mission = createMissionForLevel(state.level);
  lastMissionSignature = "";
  loadLevelBricks(state.level);
  resetRoundState();
  hideOverlay();
  if (state.mode === "endless" && state.endlessModifier) {
    const prefix = state.eliteLevel ? "Endlos-Elite" : "Endlos";
    spawnFloatingScoreText(W / 2, 58, 0, performance.now(), `${prefix}: ${state.endlessModifier.label}`);
  } else if (isBossLevel(levelNumber)) {
    spawnFloatingScoreText(W / 2, 58, 0, performance.now(), "Boss: Der Kern");
  } else if (isLatePhaseLevel(levelNumber)) {
    spawnFloatingScoreText(W / 2, 58, 0, performance.now(), "Finalphase");
  } else if (state.eliteLevel) {
    spawnFloatingScoreText(W / 2, 58, 0, performance.now(), "Elite: Sprengkammer");
  }
  syncHud();
  if (isBossLevel(levelNumber)) {
    showContextInstruction(
      "boss-armor",
      "Bossmechanik: Der Kern",
      "Der Kern ist zunächst geschützt. Zerstöre zuerst beide Seitenpanzer. Erst danach kannst du den eigentlichen Boss angreifen.",
    );
  }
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
  showUpgradeChoices();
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

/** Lets the player bank the campaign result or carry the complete build into endless mode. */
function showCampaignComplete(): void {
  state.phase = "campaignComplete";
  setOverlay(
    "Der Kern ist besiegt",
    "Beende den Run fuer die Kampagnen-Bestenliste oder spiele mit Leben, Punkten und Upgrades endlos weiter.",
    "Run beenden",
  );
  endlessButton.classList.remove("hidden");
  syncHud();
  playSound("level");
}

/** Shows the final game-over overlay. */
function showGameOver(): void {
  state.phase = "gameover";
  setOverlay(
    state.mode === "endless" ? "Endloslauf beendet" : "Game Over",
    state.mode === "endless"
      ? `Du hast Level ${state.level} erreicht. Trage deinen Endlos-Score ein oder starte eine neue Kampagne.`
      : "Du hast keine Leben mehr. Starte eine neue Runde, wenn du willst.",
    "Neu starten",
  );
  showLeaderboardSubmitIfQualified();
  syncHud();
  playSound("lose");
}

/** Resolves the next action from the currently visible overlay state. */
function proceedFromOverlay(): void {
  if (overlayMode === "tutorial") {
    const returnPhase = overlayReturnPhase;
    overlayMode = "normal";
    overlayReturnPhase = null;
    overlay.classList.add("hidden");
    state.phase = returnPhase === "playing" ? "playing" : returnPhase ?? "playing";
    syncStageCursor();
    syncHud();
    return;
  }

  if (overlayMode === "help") {
    const returnPhase = overlayReturnPhase;
    const snapshot = helpOverlaySnapshot;
    helpOverlaySnapshot = null;
    overlayMode = snapshot?.mode ?? "normal";
    overlayReturnPhase = snapshot?.returnPhase ?? null;
    state.phase = returnPhase ?? "playing";
    if (snapshot) {
      overlayTitle.textContent = snapshot.title;
      overlayText.textContent = snapshot.text;
      actionButton.textContent = snapshot.buttonText;
      actionButton.className = snapshot.actionClass;
      upgradeChoices.className = snapshot.upgradeClass;
      scoreSubmitForm.className = snapshot.leaderboardClass;
      endlessButton.className = snapshot.endlessClass;
    }
    overlay.classList.toggle("hidden", state.phase === "playing");
    syncStageCursor();
    syncHud();
    return;
  }

  if (state.phase === "title" || state.phase === "gameover" || state.phase === "win") {
    startNewGame();
    return;
  }

  if (state.phase === "campaignComplete") {
    showWinScreen();
    return;
  }

  if (state.phase === "levelComplete") {
    if (state.mode === "campaign" && state.level >= MAX_LEVELS) {
      showCampaignComplete();
    } else {
      startLevel(state.level + 1);
    }
    return;
  }

  if (state.phase === "upgrade") {
    return;
  }

  if (state.phase === "paused") {
    resumeGame();
  }
}

/** Finds alive bricks close enough to be affected by an explosion brick. */
function getExplosionNeighbors(source: Brick): Brick[] {
  const radius = Math.max(source.width, source.height) * 1.65 * state.run.modifiers.explosionRadiusMultiplier;
  const centerX = source.x + source.width / 2;
  const centerY = source.y + source.height / 2;

  return bricks.filter((brick) => {
    if (brick === source || brick.hits <= 0) return false;
    const brickCenterX = brick.x + brick.width / 2;
    const brickCenterY = brick.y + brick.height / 2;
    return Math.hypot(brickCenterX - centerX, brickCenterY - centerY) <= radius;
  });
}

/**
 * Applies score, damage and power-up spawn logic for a brick hit.
 * Chain damage skips combo registration so explosion bricks cannot inflate combo counts unfairly.
 */
function damageBrick(
  brick: Brick,
  now: number,
  hitX: number,
  hitY: number,
  flightMultiplier = 1,
  isChainDamage = false,
  damageAmount = 1,
): number {
  if (brick.hits <= 0) return 0;

  brick.hits -= damageAmount;
  playSound(brick.hits > 0 ? "hard" : "brick");

  const comboMultiplier = isChainDamage ? state.combo.multiplier : registerCombo(now, hitX, hitY);
  const multiplier = getScoreMultiplier() * flightMultiplier;
  let points = 0;
  if (brick.hits <= 0) {
    state.bricksRemaining -= 1;
    const typeMultiplier =
      brick.type === "gold" ? GOLD_SCORE_MULTIPLIER + state.run.modifiers.goldScoreMultiplierBonus : 1;
    points = Math.round(brick.maxHits * 10 * multiplier * typeMultiplier);
    state.score += points;
    maybeSpawnPowerUp(brick);
    advanceMission("bricks", 1, hitX, hitY, now);

    if (brick.type === "gold") {
      advanceMission("goldBricks", 1, hitX, hitY, now);
    }

    if (brick.type === "explosive" || brick.type === "gold" || brick.type === "regen" || brick.type === "steel") {
      advanceMission("specialBricks", 1, hitX, hitY, now);
    }

    if (brick.type === "explosive" && !isChainDamage) {
      points += triggerExplosionBrick(brick, now);
    }
  } else {
    points = Math.round(5 * multiplier);
    state.score += points;
    if (brick.type === "regen") {
      brick.lastRegenAt = now;
    }
  }

  setHighScore(state.score);
  if (!isChainDamage) {
    spawnFloatingScoreText(hitX, hitY, points, now);
  }
  syncHud();
  syncEffectsPanel(now);

  if (!state.boss && state.bricksRemaining <= 0) {
    handleLevelClear();
  }

  return points;
}

/** Applies a scored hit to the level 12 boss and finishes the run on defeat. */
function damageBossTarget(
  amount: number,
  now: number,
  hitX: number,
  hitY: number,
  flightMultiplier = 1,
  registerHit = true,
): void {
  const boss = state.boss;
  if (!boss || boss.defeated) return;

  if (!isBossVulnerable(boss)) {
    spawnFloatingScoreText(hitX, hitY, 0, now, "Panzerung aktiv");
    playSound("hard");
    return;
  }

  const previousHp = boss.hp;
  const previousPhase = boss.phase;
  const defeatedNow = applyBossDamage(boss, amount);
  const appliedDamage = previousHp - boss.hp;
  if (registerHit) {
    registerCombo(now, hitX, hitY);
  }
  const points = Math.round(appliedDamage * 25 * getScoreMultiplier() * flightMultiplier);
  state.score += points;
  setHighScore(state.score);
  spawnFloatingScoreText(hitX, hitY, points, now);
  playSound(defeatedNow ? "level" : "hard");

  if (
    registerHit &&
    !defeatedNow &&
    now - boss.lastRandomDropAt >= BOSS_RANDOM_DROP_COOLDOWN_MS &&
    spawnPowerUpAt(boss.x + boss.width / 2, boss.y + boss.height, BOSS_RANDOM_DROP_CHANCE)
  ) {
    boss.lastRandomDropAt = now;
    spawnFloatingScoreText(boss.x + boss.width / 2, boss.y + boss.height, 0, now, "Power-Up");
  }

  if (!defeatedNow && boss.phase !== previousPhase) {
    boss.nextAttackAt = now + 1200;
    spawnPowerUpAt(boss.x + boss.width / 2, boss.y + boss.height);
    spawnFloatingScoreText(boss.x + boss.width / 2, boss.y, 0, now, `Phase ${boss.phase}`);
    playSound("power");
    if (boss.phase === 3) {
      spawnBossGuardBricks(now);
    }
  }

  syncHud();

  if (defeatedNow) {
    bossAttackWarnings.length = 0;
    bossProjectiles.length = 0;
    state.phase = "bossDefeated";
    breakCombo();
    spawnFloatingScoreText(boss.x + boss.width / 2, boss.y + boss.height / 2, 0, now, "Kern zerstoert");
    spawnBossDefeatExplosions(boss.x + boss.width / 2, boss.y + boss.height / 2, now);
    syncHud();
    window.setTimeout(() => {
      if (state.phase === "bossDefeated") {
        handleLevelClear();
      }
    }, 850);
  }
}

/** Damages one orbiting armor plate and rewards breaking it with a power-up. */
function damageBossArmorTarget(
  plate: BossArmorPlate,
  amount: number,
  now: number,
  hitX: number,
  hitY: number,
  flightMultiplier = 1,
  registerHit = true,
): void {
  const boss = state.boss;
  if (!boss || plate.destroyed) return;

  const previousHp = plate.hp;
  const destroyedNow = applyBossArmorDamage(plate, amount);
  const appliedDamage = previousHp - plate.hp;
  if (registerHit) {
    registerCombo(now, hitX, hitY);
  }
  const points = Math.round(appliedDamage * 18 * getScoreMultiplier() * flightMultiplier);
  state.score += points;
  setHighScore(state.score);
  spawnFloatingScoreText(hitX, hitY, points, now);
  playSound(destroyedNow ? "power" : "hard");

  if (destroyedNow) {
    spawnPowerUpAt(plate.x + plate.width / 2, plate.y + plate.height / 2);
    spawnFloatingScoreText(hitX, hitY - 18, 0, now, "Panzerplatte zerstoert");
    if (isBossVulnerable(boss)) {
      spawnFloatingScoreText(boss.x + boss.width / 2, boss.y, 0, now, "Kern verwundbar");
    }
  }

  syncHud();
}

/** Resolves one ball contact with the boss and limits piercing-ball repeat damage. */
function collideBallWithBoss(ball: Ball, now: number): boolean {
  const boss = state.boss;
  if (!boss || boss.defeated) return false;

  for (const plate of boss.armor) {
    if (plate.destroyed || !circleIntersectsRect(ball.x, ball.y, ball.radius, plate)) continue;
    if (now < ball.bossHitCooldownUntil) return true;

    if (!state.effects.piercingActive) {
      reflectBallFromRect(ball, plate);
    }

    ball.bossHitCooldownUntil = now + BOSS_BALL_HIT_COOLDOWN_MS;
    const armorDamage =
      (ball.radius >= GIANT_BALL_RADIUS ? BOSS_GIANT_BALL_DAMAGE : BOSS_BALL_DAMAGE) *
      ball.chargeDamageMultiplier;
    damageBossArmorTarget(
      plate,
      armorDamage,
      now,
      ball.x,
      ball.y,
      getFlightComboMultiplier(ball.bricksHitSincePaddle),
    );
    consumeCoreCharge(ball, ball.x, ball.y, now);
    ball.bricksHitSincePaddle += 1;
    return true;
  }

  if (!circleIntersectsRect(ball.x, ball.y, ball.radius, boss)) return false;
  if (now < ball.bossHitCooldownUntil) return true;

  if (!state.effects.piercingActive) {
    reflectBallFromRect(ball, boss);
  }

  ball.bossHitCooldownUntil = now + BOSS_BALL_HIT_COOLDOWN_MS;
  const damage =
    (ball.radius >= GIANT_BALL_RADIUS ? BOSS_GIANT_BALL_DAMAGE : BOSS_BALL_DAMAGE) *
    ball.chargeDamageMultiplier;
  damageBossTarget(damage, now, ball.x, ball.y, getFlightComboMultiplier(ball.bricksHitSincePaddle));
  consumeCoreCharge(ball, ball.x, ball.y, now);
  ball.bricksHitSincePaddle += 1;
  return true;
}

/** Adds a short guard row when the boss enters its final phase. */
function spawnBossGuardBricks(now: number): void {
  if (!state.boss || bricks.some((brick) => brick.hits > 0)) return;

  const count = 5;
  const width = 82;
  const height = 20;
  const gap = 12;
  const startX = (W - (count * width + (count - 1) * gap)) / 2;
  const guards: Brick[] = Array.from({ length: count }, (_, index) => {
    const explosive = index === 1 || index === 3;
    return {
      x: startX + index * (width + gap),
      y: 190,
      width,
      height,
      hits: explosive ? 1 : 2,
      maxHits: explosive ? 1 : 2,
      color: explosive ? "#fb923c" : "#818cf8",
      type: explosive ? "explosive" : "hard",
      lastRegenAt: now,
    };
  });

  bricks.push(...guards);
  state.bricksRemaining += guards.length;
  state.totalBricksInLevel += guards.length;
}

/** Builds a larger staggered explosion sequence for the defeated core. */
function spawnBossDefeatExplosions(centerX: number, centerY: number, now: number): void {
  const offsets = [
    { x: -62, y: 8 },
    { x: 0, y: -8 },
    { x: 62, y: 10 },
  ];

  offsets.forEach((offset, effectIndex) => {
    const maxRadius = 86;
    const particles = Array.from({ length: 30 }, (_, index) => {
      const normalized = (Math.sin((index + 3) * 43.17 + effectIndex * 19.4) * 43758.5453) % 1;
      const seed = normalized < 0 ? normalized + 1 : normalized;
      return {
        angle: (index / 30) * Math.PI * 2 + seed * 0.2,
        speed: maxRadius * (0.58 + seed * 0.48),
        size: 3 + seed * 4,
        rotation: seed * Math.PI,
        spin: (seed - 0.5) * 4,
        color: index % 4 === 0 ? "#fff7ed" : index % 3 === 0 ? "#facc15" : "#fb7185",
      };
    });

    explosionEffects.push({
      x: centerX + offset.x,
      y: centerY + offset.y,
      maxRadius,
      startedAt: now + effectIndex * 110,
      duration: 720,
      particles,
    });
  });
}

/** Counts laser hits and releases the Overcharge synergy on every configured threshold. */
function registerLaserSynergyHit(x: number, y: number, now: number): void {
  const threshold = state.run.modifiers.laserExplosionEveryHits;
  const result = registerThresholdSynergyHit(state.run.laserHitsSinceExplosion, threshold);
  state.run.laserHitsSinceExplosion = result.nextHits;
  if (!result.triggersExplosion) return;
  triggerSynergyExplosion(x, y, now, "Ueberladung");
}

/** Counts Piercing brick hits per ball and releases the Hollow Point synergy on every fourth hit. */
function registerPiercingSynergyHit(ball: Ball, x: number, y: number, now: number): void {
  if (!state.effects.piercingActive) return;
  const threshold = state.run.modifiers.piercingExplosionEveryHits;
  const result = registerThresholdSynergyHit(ball.piercingHitsSinceExplosion, threshold);
  ball.piercingHitsSinceExplosion = result.nextHits;
  if (result.triggersExplosion) {
    triggerSynergyExplosion(x, y, now, "Hohlspitze");
  }
}

/** Consumes a stored Core Charge and emits a visual pressure wave at full power. */
function consumeCoreCharge(ball: Ball, x: number, y: number, now: number): void {
  const multiplier = ball.chargeDamageMultiplier;
  ball.chargeDamageMultiplier = 1;
  if (!isFullCoreCharge(multiplier, state.run.modifiers.stickyGiantMaxDamageMultiplier)) return;

  const maxRadius = 92;
  const particles = Array.from({ length: 24 }, (_, index) => ({
    angle: (index / 24) * Math.PI * 2,
    speed: maxRadius * (0.72 + (index % 4) * 0.06),
    size: index % 3 === 0 ? 4 : 2.5,
    rotation: (index / 24) * Math.PI,
    spin: index % 2 === 0 ? 2 : -2,
    color: index % 3 === 0 ? "#fff7ed" : index % 2 === 0 ? "#fde68a" : "#f59e0b",
  }));

  explosionEffects.push({ x, y, maxRadius, startedAt: now, duration: 500, particles });
  spawnFloatingScoreText(x, y - 20, 0, now, "Volle Kernladung");
  playSound("power");
}

/** Creates a compact laser explosion and damages nearby targets once without adding extra combo hits. */
function triggerSynergyExplosion(x: number, y: number, now: number, label: string): void {
  const maxRadius = 72 * state.run.modifiers.explosionRadiusMultiplier;
  const particles = Array.from({ length: 18 }, (_, index) => {
    const seed = (Math.sin((index + 5) * 31.73 + x * 0.017 + y * 0.023) * 43758.5453) % 1;
    const normalized = seed < 0 ? seed + 1 : seed;
    return {
      angle: (index / 18) * Math.PI * 2 + normalized * 0.24,
      speed: maxRadius * (0.52 + normalized * 0.42),
      size: 2 + normalized * 3,
      rotation: normalized * Math.PI,
      spin: (normalized - 0.5) * 3,
      color: index % 3 === 0 ? "#f8fafc" : index % 2 === 0 ? "#c084fc" : "#67e8f9",
    };
  });

  explosionEffects.push({ x, y, maxRadius, startedAt: now, duration: 420, particles });
  playSound("laser");
  spawnFloatingScoreText(x, y - 18, 0, now, label);

  for (const brick of bricks) {
    if (brick.hits <= 0) continue;
    const centerX = brick.x + brick.width / 2;
    const centerY = brick.y + brick.height / 2;
    if (Math.hypot(centerX - x, centerY - y) > maxRadius) continue;
    damageBrick(brick, now, centerX, centerY, 1, true);
  }

  const boss = state.boss;
  if (!boss || boss.defeated) return;
  for (const plate of boss.armor) {
    if (plate.destroyed) continue;
    const centerX = plate.x + plate.width / 2;
    const centerY = plate.y + plate.height / 2;
    if (Math.hypot(centerX - x, centerY - y) <= maxRadius) {
      damageBossArmorTarget(plate, 1, now, centerX, centerY, 1, false);
    }
  }

  const bossCenterX = boss.x + boss.width / 2;
  const bossCenterY = boss.y + boss.height / 2;
  if (isBossVulnerable(boss) && Math.hypot(bossCenterX - x, bossCenterY - y) <= maxRadius) {
    damageBossTarget(1, now, bossCenterX, bossCenterY, 1, false);
  }
}

/** Damages nearby bricks once when an explosive brick is destroyed. */
function triggerExplosionBrick(source: Brick, now: number): number {
  playSound("laser");
  const centerX = source.x + source.width / 2;
  const centerY = source.y + source.height / 2;
  const maxRadius = Math.max(source.width, source.height) * 1.65 * state.run.modifiers.explosionRadiusMultiplier;
  const particles = Array.from({ length: 22 }, (_, index) => {
    const seed = Math.sin((source.x + 11) * 12.9898 + (source.y + 17) * 78.233 + index * 43.17) * 43758.5453;
    const normalized = seed - Math.floor(seed);
    const sizeSeed = Math.sin((source.x + 29) * 4.123 + (source.y + 7) * 9.731 + index * 12.41) * 43758.5453;
    const normalizedSize = sizeSeed - Math.floor(sizeSeed);

    return {
      angle: (index / 22) * Math.PI * 2 + (normalized - 0.5) * 0.24,
      speed: maxRadius * (0.52 + normalized * 0.5),
      size: 2 + normalizedSize * 4,
      rotation: normalized * Math.PI,
      spin: (normalized - 0.5) * 3,
      color: index % 4 === 0 ? "#fff7ed" : index % 3 === 0 ? "#facc15" : "#fb923c",
    };
  });

  explosionEffects.push({
    x: centerX,
    y: centerY,
    maxRadius,
    startedAt: now,
    duration: 460,
    particles,
  });

  let explosionPoints = 0;
  for (const neighbor of getExplosionNeighbors(source)) {
    explosionPoints += damageBrick(
      neighbor,
      now,
      neighbor.x + neighbor.width / 2,
      neighbor.y + neighbor.height / 2,
      EXPLOSION_NEIGHBOR_DAMAGE,
      true,
    );
  }

  return explosionPoints;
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

    damageBrick(
      brick,
      now,
      hitX,
      hitY,
      getFlightComboMultiplier(ball.bricksHitSincePaddle),
      false,
      ball.chargeDamageMultiplier,
    );
    consumeCoreCharge(ball, hitX, hitY, now);
    registerPiercingSynergyHit(ball, hitX, hitY, now);
    ball.bricksHitSincePaddle += 1;

    if (!state.effects.piercingActive) {
      break;
    }
  }
}

/** Randomly spawns a power-up from a destroyed brick. */
function maybeSpawnPowerUp(brick: Brick): void {
  const ordinaryChance = Math.min(0.75, 0.3 + state.run.modifiers.powerUpDropChanceBonus);
  const dropChance = getSynergyPowerUpDropChance(
    brick.type,
    ordinaryChance,
    state.run.modifiers.goldGuaranteedPowerUp,
  );
  spawnPowerUpAt(brick.x + brick.width / 2, brick.y + brick.height / 2, dropChance);
}

/** Spawns a weighted random power-up at an arena position when the chance succeeds. */
function spawnPowerUpAt(x: number, y: number, dropChance = 1): boolean {
  if (Math.random() > dropChance) return false;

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
    x,
    y,
    size: 22,
    vy: 180 + Math.min(state.level, 25) * 12,
    type: chosen,
  });
  return true;
}

/** Advances to the next level or finishes the run when the final level is cleared. */
function handleLevelClear(): void {
  const bonus = Math.round(
    (state.lives * LEVEL_LIFE_BONUS + state.level * LEVEL_CLEAR_BONUS) *
      state.run.modifiers.levelClearBonusMultiplier,
  );
  state.score += bonus;
  setHighScore(state.score);
  spawnFloatingScoreText(W / 2, H / 2, bonus, performance.now());
  breakCombo();
  syncHud();

  if (state.mode === "campaign" && state.level >= MAX_LEVELS) {
    showCampaignComplete();
    return;
  }

  showLevelComplete();
}

/** Lets damaged regeneration bricks recover one hit if the player leaves them alone. */
function updateRegenerationBricks(now: number): void {
  for (const brick of bricks) {
    if (brick.type !== "regen" || brick.hits <= 0 || brick.hits >= brick.maxHits) continue;
    if (now - brick.lastRegenAt < REGEN_BRICK_INTERVAL_MS) continue;

    brick.hits += 1;
    brick.lastRegenAt = now;
    spawnFloatingScoreText(brick.x + brick.width / 2, brick.y, 0, now, "Regen");
  }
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
function attachBallToPaddle(ball: Ball, now: number): void {
  ball.attached = true;
  ball.bricksHitSincePaddle = 0;
  ball.chargeDamageMultiplier = 1;
  ball.chargeStartedAt =
    state.run.modifiers.stickyGiantMaxDamageMultiplier > 1 && state.effects.giantActive ? now : 0;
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
        attachBallToPaddle(ball, now);
      } else {
        const speed = getTargetBallSpeed(ball);
        const bounce = getPaddleBounceVelocity(ball.x, paddle, speed);
        ball.vx = bounce.vx;
        ball.vy = bounce.vy;
        ball.y = paddle.y - ball.radius - 1;
      }

      playSound("paddle");
    }

    if (ball.y - ball.radius > H) {
      if (state.effects.shieldHits > 0) {
        state.effects.shieldHits -= 1;
        ball.y = SHIELD_Y - ball.radius - 1;
        ball.vy = -Math.abs(ball.vy || getTargetBallSpeed(ball));
        applyAegisRhythm(ball.x, SHIELD_Y - 18, now);
        syncEffectsPanel(now);
        playSound("paddle");
      } else {
        balls.splice(index, 1);
        continue;
      }
    }

    if (!collideBallWithBoss(ball, now)) {
      collideBallWithBricks(ball, now);
    }
  }

  if (balls.length === 0) {
    state.lives -= 1;
    breakCombo();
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
  if (now - state.effects.lastLaserShotAt < LASER_COOLDOWN_MS * state.run.modifiers.laserCooldownMultiplier) return;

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
    const laserDamage = getCryoLaserDamage(1, state.effects.slowActive, state.run.modifiers.slowLaserDamageMultiplier);
    const bossLaserDamage = getCryoLaserDamage(
      BOSS_LASER_DAMAGE,
      state.effects.slowActive,
      state.run.modifiers.slowLaserDamageMultiplier,
    );
    laser.y += laser.vy * dt;

    if (laser.y < 0) {
      lasers.splice(index, 1);
      continue;
    }

    const boss = state.boss;
    const armorPlate = boss?.armor.find(
      (plate) =>
        !plate.destroyed &&
        laser.x >= plate.x &&
        laser.x <= plate.x + plate.width &&
        laser.y >= plate.y &&
        laser.y <= plate.y + plate.height,
    );
    if (armorPlate) {
      damageBossArmorTarget(armorPlate, bossLaserDamage, now, laser.x, laser.y);
      registerLaserSynergyHit(laser.x, laser.y, now);
      lasers.splice(index, 1);
      continue;
    }

    if (
      boss &&
      !boss.defeated &&
      laser.x >= boss.x &&
      laser.x <= boss.x + boss.width &&
      laser.y >= boss.y &&
      laser.y <= boss.y + boss.height
    ) {
      damageBossTarget(bossLaserDamage, now, laser.x, laser.y);
      registerLaserSynergyHit(laser.x, laser.y, now);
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

      damageBrick(brick, now, laser.x, laser.y, 1, false, laserDamage);
      registerLaserSynergyHit(laser.x, laser.y, now);
      lasers.splice(index, 1);
      break;
    }
  }
}

/** Creates a floating score label near the latest impact point. */
function spawnFloatingScoreText(x: number, y: number, points: number, now: number, label?: string): void {
  if (points === 0 && !label) return;

  const canvasRect = canvas.getBoundingClientRect();
  const pop = document.createElement("span");
  pop.className = "score-pop";
  const signedPoints = points > 0 ? `+${points.toLocaleString("de-DE")}` : points.toLocaleString("de-DE");
  pop.textContent = label ?? signedPoints;
  pop.ariaLabel = pop.textContent;
  if (points < 0) {
    pop.classList.add("score-pop--penalty");
  }
  if (label === "Mission geschafft") {
    pop.classList.add("score-pop--mission");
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

/** Moves the boss, telegraphs attacks and resolves falling energy projectiles. */
function updateBossBattle(now: number): void {
  const boss = state.boss;
  if (!boss || boss.defeated) return;

  const dt = FIXED_STEP_MS / 1000;
  const slowFactor = state.effects.slowActive ? 0.62 : 1;
  updateBossMovement(boss, dt, W, now, slowFactor);

  const laneCount = getBossAttackLaneCount(boss);
  if (laneCount > 0 && now >= boss.nextAttackAt && bossAttackWarnings.length === 0) {
    const firstX = 70 + Math.random() * (W - 140);
    bossAttackWarnings.push({ x: firstX, width: 56, firesAt: now + BOSS_ATTACK_WARNING_MS });
    boss.nextAttackAt = now + getBossAttackIntervalMs(boss);
    playSound("laser");
  }

  for (let index = bossAttackWarnings.length - 1; index >= 0; index -= 1) {
    const warning = bossAttackWarnings[index];
    if (now < warning.firesAt) continue;

    bossProjectiles.push({
      x: warning.x,
      y: boss.y + boss.height + 8,
      radius: boss.phase === 3 ? 16 : 14,
      vy: boss.phase === 3 ? 370 : 300,
    });
    bossAttackWarnings.splice(index, 1);
  }

  for (let index = bossProjectiles.length - 1; index >= 0; index -= 1) {
    const projectile = bossProjectiles[index];
    projectile.y += projectile.vy * dt * slowFactor;

    if (circleIntersectsRect(projectile.x, projectile.y, projectile.radius, paddle)) {
      bossProjectiles.splice(index, 1);
      if (state.effects.shieldHits > 0) {
        state.effects.shieldHits -= 1;
        spawnFloatingScoreText(projectile.x, paddle.y, 0, now, "Shield blockt Angriff");
        applyAegisRhythm(projectile.x, paddle.y - 20, now);
        syncEffectsPanel(now);
        playSound("paddle");
      } else {
        state.lives -= 1;
        breakCombo();
        spawnFloatingScoreText(projectile.x, paddle.y, 0, now, "Boss-Treffer");
        playSound("lose");
        syncHud();
        if (state.lives <= 0) {
          showGameOver();
          return;
        }
      }
      continue;
    }

    if (projectile.y - projectile.radius > H) {
      bossProjectiles.splice(index, 1);
    }
  }
}

/** Extends an active combo slightly each simulation step while Resonance and Multi-Ball are active. */
function updateComboResonance(): void {
  const multiplier = state.run.modifiers.multiBallComboTimeMultiplier;
  state.combo.expiresAt += getComboResonanceExtension(FIXED_STEP_MS, state.combo.count, balls.length, multiplier);
}

/** Extends an active combo when Aegis Rhythm turns a shield charge into offensive momentum. */
function applyAegisRhythm(x: number, y: number, now: number): void {
  const extension = getShieldComboExtension(state.combo.count, state.run.modifiers.shieldComboExtensionMs);
  if (extension <= 0) return;

  state.combo.expiresAt += extension;
  spawnFloatingScoreText(x, y, 0, now, "Combo gerettet");
  syncComboHud(now);
}

/** Adds two more active balls around the first currently available ball. */
function spawnMultiBall(now: number): void {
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
    clone.piercingHitsSinceExplosion = 0;
    clone.chargeStartedAt =
      source.attached &&
      state.run.modifiers.stickyGiantMaxDamageMultiplier > 1 &&
      state.effects.stickyActive &&
      state.effects.giantActive
        ? now
        : 0;
    clone.chargeDamageMultiplier = 1;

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
    spawnMultiBall(now);
  } else if (type === "shield") {
    state.effects.shieldHits = Math.min(3, state.effects.shieldHits + 1);
  }

  advanceMission("powerups", 1, paddle.x + paddle.width / 2, paddle.y, now);
  syncTimedEffects(now);
  syncHud();
  syncEffectsPanel(now);
  playSound("power");
  if (type === "laser") {
    showContextInstruction(
      "laser-control",
      "Laser aktiviert",
      "Du hast das Laser-Power-Up aufgesammelt. Klicke jetzt ins Spielfeld, um zwei Laserstrahlen abzufeuern.",
    );
  }
}

/** Executes one fixed simulation step. */
function updateGame(now: number): void {
  syncTimedEffects(now);
  updateComboResonance();
  state.combo = expireCombo(state.combo, now);
  updatePaddle();
  updateBossBattle(now);
  if (state.phase !== "playing") return;
  updateBalls(now);
  updateLasers(now);
  updatePowerUps(now);
  updateRegenerationBricks(now);
  syncComboHud(now);
}

/**
 * Main game loop.
 * Physics runs in fixed steps, while rendering interpolates between steps for smooth motion.
 */
function loop(now?: number): void {
  const currentTime = typeof now === "number" ? now : performance.now();
  for (let index = explosionEffects.length - 1; index >= 0; index -= 1) {
    if (currentTime - explosionEffects[index].startedAt >= explosionEffects[index].duration) {
      explosionEffects.splice(index, 1);
    }
  }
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
    syncComboHud(currentTime);
    for (const ball of balls) {
      if (ball.attached) {
        placeBallOnPaddle(ball);
      }
    }
  }

  syncEffectsPanel(currentTime);
  syncPaddleOverlay();
  const alpha = frameAccumulator / FIXED_STEP_MS;
  renderScene({
    ctx,
    width: W,
    height: H,
    shieldY: SHIELD_Y,
    backgroundGradient,
    bricks,
    balls,
    lasers,
    powerUps: state.powerUps,
    paddle,
    alpha,
    phase: state.phase,
    inputMode: state.inputMode,
    pointerInsideStage: state.pointerInsideStage,
    activePointerType,
    shieldHits: state.effects.shieldHits,
    boss: state.boss,
    bossAttackWarnings,
    bossProjectiles,
    explosions: explosionEffects,
    now: currentTime,
  });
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
  const x = (clientX - canvasBounds.left) * canvasScaleX;
  paddle.x = clamp(x - paddle.width / 2, 18, W - paddle.width - 18);

  for (const ball of balls) {
    if (ball.attached) {
      placeBallOnPaddle(ball);
    }
  }

  syncPaddleOverlay();
}

/** Handles pointer presses for direct paddle control, launching balls and firing lasers. */
function handlePointerDown(event: PointerEvent): void {
  ensureAudio();
  activePointerType = event.pointerType;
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
  activePointerType = event.pointerType;
  state.pointerInsideStage = true;
  syncStageCursor();
  setPaddleFromClientX(event.clientX);
}

/** Bridges pointerrawupdate's loose Event typing to the normal pointer handler. */
function handlePointerRawUpdate(event: Event): void {
  if (event instanceof PointerEvent) {
    activePointerType = event.pointerType;
    state.pointerInsideStage = true;
    syncStageCursor();
    setPaddleFromClientX(event.clientX);
  }
}

/** Mirrors mouse motion into the same strict paddle-control path. */
function handleMouseMove(event: MouseEvent): void {
  if (!state.pointerInsideStage) return;
  setPaddleFromClientX(event.clientX);
}

/** Marks whether the system pointer is currently over the playable stage. */
function handleStagePointerEnter(): void {
  refreshCanvasMetrics();
  state.pointerInsideStage = true;
  syncStageCursor();
}

/** Restores the system cursor once the pointer leaves the stage bounds. */
function handleStagePointerLeave(): void {
  state.pointerInsideStage = false;
  syncStageCursor();
  syncPaddleOverlay();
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

/** Continues the completed campaign as an endless run without resetting progress. */
function handleEndlessClick(): void {
  if (state.phase !== "campaignComplete") return;

  ensureAudio();
  state.mode = "endless";
  leaderboard = endlessLeaderboard;
  state.highScore = Math.max(state.score, endlessLeaderboard[0]?.score ?? 0);
  renderLeaderboard();
  startLevel(ENDLESS_START_LEVEL);
}

/** Applies the selected between-level upgrade and starts the next level. */
function handleUpgradeChoiceClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("[data-upgrade-id]") : null;
  if (!target || state.phase !== "upgrade") return;

  const upgradeId = target.dataset.upgradeId;
  if (!upgradeId) return;

  ensureAudio();
  state.run = applyUpgrade(state.run, upgradeId);
  playSound("power");
  startLevel(state.level + 1);
}

/** Saves a qualifying run to the local Top 10 board. */
function handleScoreSubmit(event: SubmitEvent): void {
  event.preventDefault();
  if (pendingLeaderboardScore === null) return;

  const name = sanitizePlayerName(playerNameInput.value);
  leaderboard = addLeaderboardEntry(leaderboard, name, pendingLeaderboardScore);
  if (state.mode === "endless") {
    endlessLeaderboard = leaderboard;
    state.highScore = Math.max(state.highScore, leaderboard[0]?.score ?? 0);
    saveEndlessLeaderboard(endlessLeaderboard);
  } else {
    campaignLeaderboard = leaderboard;
    setHighScore(leaderboard[0]?.score ?? state.highScore);
    saveLeaderboard(campaignLeaderboard);
  }
  renderLeaderboard();
  syncHud();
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

type MobileFullscreenDocument = Document & {
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenElement?: Element | null;
};

type MobileFullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

/** Returns the active fullscreen element across standard and older mobile browser APIs. */
function getFullscreenElement(): Element | null {
  const mobileDocument = document as MobileFullscreenDocument;
  return document.fullscreenElement ?? mobileDocument.webkitFullscreenElement ?? null;
}

/** Applies the CSS focus mode, which also acts as a fallback when native fullscreen is unavailable. */
function setMobileFocusMode(active: boolean): void {
  stage.classList.toggle("mobile-focus-mode", active);
  document.documentElement.classList.toggle("mobile-game-focus", active);
  mobileFullscreenButton.setAttribute("aria-pressed", String(active));
  mobileFullscreenButton.setAttribute(
    "aria-label",
    active ? "Vollbildmodus beenden" : "Spielfenster im Vollbild anzeigen",
  );
  mobileFullscreenLabel.textContent = active ? "Beenden" : "Vollbild";
  requestAnimationFrame(refreshCanvasMetrics);
}

/** Best-effort landscape lock; unsupported browsers simply keep the current orientation. */
async function lockMobileLandscape(): Promise<void> {
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (orientation: string) => Promise<void>;
  };

  try {
    await orientation.lock?.("landscape");
  } catch {
    // Orientation locking is optional and commonly unavailable on iPhone.
  }
}

/** Opens the game-focused mobile layout and requests native fullscreen where supported. */
async function enterMobileFocusMode(): Promise<void> {
  setMobileFocusMode(true);
  const fullscreenStage = stage as MobileFullscreenElement;

  try {
    if (stage.requestFullscreen) {
      await stage.requestFullscreen();
    } else {
      await fullscreenStage.webkitRequestFullscreen?.();
    }
  } catch {
    // Keep the fixed-position CSS fallback active when native fullscreen is denied.
  }

  await lockMobileLandscape();
}

/** Leaves native fullscreen and always restores the normal page layout. */
async function exitMobileFocusMode(): Promise<void> {
  const mobileDocument = document as MobileFullscreenDocument;

  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (mobileDocument.webkitFullscreenElement) {
      await mobileDocument.webkitExitFullscreen?.();
    }
  } finally {
    screen.orientation.unlock?.();
    setMobileFocusMode(false);
  }
}

function toggleMobileFocusMode(): void {
  if (stage.classList.contains("mobile-focus-mode")) {
    void exitMobileFocusMode();
  } else {
    void enterMobileFocusMode();
  }
}

/** Keeps browser-native escape gestures in sync with the CSS fallback state. */
function handleFullscreenChange(): void {
  if (!getFullscreenElement() && stage.classList.contains("mobile-focus-mode")) {
    screen.orientation.unlock?.();
    setMobileFocusMode(false);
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
window.addEventListener("resize", refreshCanvasMetrics);
window.addEventListener("scroll", refreshCanvasMetrics, { passive: true });
window.addEventListener("mousemove", handleMouseMove);
canvas.addEventListener("pointerdown", handlePointerDown);
canvas.addEventListener("pointermove", handlePointerMove);
canvas.addEventListener("pointerrawupdate", handlePointerRawUpdate);
stage.addEventListener("pointerenter", handleStagePointerEnter);
stage.addEventListener("pointerleave", handleStagePointerLeave);
canvas.addEventListener("pointerup", handlePointerUp);
canvas.addEventListener("pointerleave", handlePointerUp);
actionButton.addEventListener("click", handleActionClick);
endlessButton.addEventListener("click", handleEndlessClick);
pauseButton.addEventListener("click", togglePauseFromButton);
mobilePauseButton.addEventListener("click", togglePauseFromButton);
mobileFullscreenButton.addEventListener("click", toggleMobileFocusMode);
helpButton.addEventListener("click", showHelp);
document.addEventListener("fullscreenchange", handleFullscreenChange);
document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
scoreSubmitForm.addEventListener("submit", handleScoreSubmit);
upgradeChoices.addEventListener("click", handleUpgradeChoiceClick);

showTitleScreen();
renderLeaderboard();
syncHud();
refreshCanvasMetrics();
resetBallsOnPaddle();
syncEffectsPanel(performance.now());
loop();
