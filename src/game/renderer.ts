import { COLORS } from "./config";
import { powerUpCatalog } from "./powerups";
import type {
  Ball,
  BossAttackWarning,
  BossProjectile,
  BossState,
  Brick,
  InputMode,
  LaserBolt,
  PowerUpDrop,
} from "./types";

export type ExplosionParticle = {
  angle: number;
  speed: number;
  size: number;
  rotation: number;
  spin: number;
  color: string;
};

export type ExplosionEffect = {
  x: number;
  y: number;
  maxRadius: number;
  startedAt: number;
  duration: number;
  particles: ExplosionParticle[];
};

export type RenderPaddle = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type RendererOptions = {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  shieldY: number;
  backgroundGradient: CanvasGradient;
  bricks: Brick[];
  balls: Ball[];
  lasers: LaserBolt[];
  powerUps: PowerUpDrop[];
  paddle: RenderPaddle;
  alpha: number;
  phase: string;
  inputMode: InputMode;
  pointerInsideStage: boolean;
  activePointerType: string;
  shieldHits: number;
  boss: BossState | null;
  bossAttackWarnings: BossAttackWarning[];
  bossProjectiles: BossProjectile[];
  explosions: ExplosionEffect[];
  now: number;
};

/** Keeps a value inside an interval for stable visual calculations. */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Interpolates between two physics states to keep motion visually smooth. */
function lerp(start: number, end: number, alpha: number): number {
  return start + (end - start) * alpha;
}

/** Draws a rounded rectangle path used by paddles and power-up capsules. */
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/** Returns a deterministic pseudo-random value so brick cracks do not flicker between frames. */
function getBrickVisualSeed(brick: Brick, offset = 0): number {
  const raw = Math.sin((brick.x + 17) * 12.9898 + (brick.y + 31) * 78.233 + offset * 37.719) * 43758.5453;
  return raw - Math.floor(raw);
}

/** Draws stable cracks and chipped corners on damaged multi-hit bricks. */
function drawBrickDamage(ctx: CanvasRenderingContext2D, brick: Brick, damageRatio: number): void {
  if (brick.maxHits <= 1 || damageRatio <= 0) return;

  const crackCount = Math.max(1, Math.ceil(damageRatio * 4));
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.5 + damageRatio * 1.1;
  ctx.strokeStyle = `rgba(7, 12, 24, ${0.62 + damageRatio * 0.26})`;

  for (let index = 0; index < crackCount; index += 1) {
    const startX = brick.x + brick.width * (0.18 + getBrickVisualSeed(brick, index) * 0.64);
    const startY = brick.y + brick.height * (0.22 + getBrickVisualSeed(brick, index + 10) * 0.5);
    const length = brick.width * (0.16 + damageRatio * 0.22);
    const angle = -0.9 + getBrickVisualSeed(brick, index + 20) * 1.8;

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(startX + Math.cos(angle) * length, startY + Math.sin(angle) * length);
    ctx.lineTo(
      startX + Math.cos(angle + 0.85) * length * 0.48,
      startY + Math.sin(angle + 0.85) * length * 0.48,
    );
    ctx.stroke();
  }

  const chipSize = 3 + damageRatio * 5;
  ctx.fillStyle = `rgba(5, 12, 26, ${0.36 + damageRatio * 0.28})`;
  ctx.beginPath();
  ctx.moveTo(brick.x, brick.y);
  ctx.lineTo(brick.x + chipSize, brick.y);
  ctx.lineTo(brick.x, brick.y + chipSize * 0.8);
  ctx.closePath();
  ctx.fill();

  if (damageRatio > 0.45) {
    ctx.beginPath();
    ctx.moveTo(brick.x + brick.width, brick.y + brick.height);
    ctx.lineTo(brick.x + brick.width - chipSize * 1.1, brick.y + brick.height);
    ctx.lineTo(brick.x + brick.width, brick.y + brick.height - chipSize);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/** Draws the TNT badge and blast mark used by explosive bricks. */
function drawExplosiveBrickMark(ctx: CanvasRenderingContext2D, brick: Brick): void {
  const badgeWidth = Math.min(28, brick.width * 0.42);
  const badgeHeight = 13;
  const badgeX = brick.x + 5;
  const badgeY = brick.y + (brick.height - badgeHeight) / 2;

  ctx.fillStyle = "rgba(5, 12, 26, 0.78)";
  roundRect(ctx, badgeX, badgeY, badgeWidth, badgeHeight, 4);
  ctx.fill();

  ctx.fillStyle = "#fff7ed";
  ctx.font = "900 8px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("TNT", badgeX + badgeWidth / 2, badgeY + badgeHeight / 2 + 0.5);

  const centerX = brick.x + brick.width - 16;
  const centerY = brick.y + brick.height / 2;
  const spikes = 8;

  ctx.beginPath();
  for (let index = 0; index < spikes * 2; index += 1) {
    const angle = -Math.PI / 2 + (index * Math.PI) / spikes;
    const radius = index % 2 === 0 ? 7 : 3.5;
    const x = centerX + Math.cos(angle) * radius;
    const y = centerY + Math.sin(angle) * radius;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "rgba(255, 247, 237, 0.92)";
  ctx.fill();

  ctx.fillStyle = "rgba(5, 12, 26, 0.82)";
  ctx.beginPath();
  ctx.arc(centerX, centerY, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

/** Draws all currently alive bricks and their type-specific visual markers. */
function drawBricks(ctx: CanvasRenderingContext2D, bricks: Brick[]): void {
  for (const brick of bricks) {
    if (brick.hits <= 0) continue;

    const damageRatio = 1 - brick.hits / brick.maxHits;
    ctx.fillStyle = brick.color;
    ctx.fillRect(brick.x, brick.y, brick.width, brick.height);

    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(brick.x + 3, brick.y + 3, brick.width - 6, 3);

    if (brick.type === "explosive") {
      drawExplosiveBrickMark(ctx, brick);
    } else if (brick.type === "steel") {
      ctx.strokeStyle = "rgba(226, 232, 240, 0.8)";
      ctx.lineWidth = 2;
      ctx.strokeRect(brick.x + 2, brick.y + 2, brick.width - 4, brick.height - 4);
      ctx.fillStyle = "rgba(226, 232, 240, 0.28)";
      ctx.fillRect(brick.x + brick.width * 0.18, brick.y + brick.height / 2 - 1.5, brick.width * 0.64, 3);
    } else if (brick.type === "gold") {
      ctx.fillStyle = "rgba(8, 16, 29, 0.65)";
      ctx.fillRect(brick.x + brick.width * 0.18, brick.y + brick.height / 2 - 2, brick.width * 0.64, 4);
    } else if (brick.type === "regen") {
      ctx.strokeStyle = "rgba(236, 253, 245, 0.88)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(brick.x + brick.width / 2, brick.y + brick.height / 2, 5, 0, Math.PI * 1.7);
      ctx.stroke();
    }

    drawBrickDamage(ctx, brick, damageRatio);
  }
}

/** Draws the level 12 core and its health bar. */
function drawBoss(ctx: CanvasRenderingContext2D, boss: BossState | null, now: number): void {
  if (!boss) return;

  const healthRatio = boss.maxHp > 0 ? boss.hp / boss.maxHp : 0;
  const pulse = 0.72 + Math.sin(now * 0.008) * 0.18;
  const phaseColor = boss.phase === 3 ? "#fb7185" : boss.phase === 2 ? "#fbbf24" : "#67e8f9";
  const armorActive = boss.armor.some((plate) => !plate.destroyed);

  ctx.save();
  ctx.fillStyle = "rgba(3, 7, 19, 0.88)";
  roundRect(ctx, 270, 28, 360, 24, 12);
  ctx.fill();
  ctx.fillStyle = phaseColor;
  roundRect(ctx, 274, 32, 352 * healthRatio, 16, 8);
  ctx.fill();
  ctx.strokeStyle = `${phaseColor}AA`;
  ctx.lineWidth = 2;
  roundRect(ctx, 270, 28, 360, 24, 12);
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.font = "900 11px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const bossStatus = armorActive ? " · PANZERUNG" : ` · ${Math.ceil(boss.hp)} / ${boss.maxHp}`;
  ctx.fillText(`${boss.name}${bossStatus}`, 450, 40);

  ctx.font = "900 10px ui-sans-serif, system-ui, sans-serif";
  ctx.fillStyle = armorActive ? "#e9d5ff" : "#bef264";
  ctx.fillText(
    armorActive ? "ZIEL: BEIDE SEITENPANZER ZERSTÖREN" : "KERN VERWUNDBAR – JETZT ANGREIFEN",
    450,
    64,
  );

  ctx.shadowColor = phaseColor;
  ctx.shadowBlur = 22 * pulse;
  ctx.fillStyle = "rgba(8, 18, 38, 0.96)";
  roundRect(ctx, boss.x, boss.y, boss.width, boss.height, 24);
  ctx.fill();
  ctx.strokeStyle = phaseColor;
  ctx.lineWidth = 4;
  roundRect(ctx, boss.x, boss.y, boss.width, boss.height, 24);
  ctx.stroke();

  const coreX = boss.x + boss.width / 2;
  const coreY = boss.y + boss.height / 2;
  ctx.fillStyle = phaseColor;
  ctx.globalAlpha = armorActive ? pulse * 0.45 : pulse;
  ctx.beginPath();
  ctx.arc(coreX, coreY, 24 + boss.phase * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(coreX - 6, coreY - 7, 7, 0, Math.PI * 2);
  ctx.fill();

  for (const plate of boss.armor) {
    if (plate.destroyed) continue;
    const plateHealth = plate.maxHp > 0 ? plate.hp / plate.maxHp : 0;
    ctx.shadowColor = "#c084fc";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "rgba(51, 65, 85, 0.96)";
    roundRect(ctx, plate.x, plate.y, plate.width, plate.height, 10);
    ctx.fill();
    ctx.strokeStyle = "#c084fc";
    ctx.lineWidth = 3;
    roundRect(ctx, plate.x, plate.y, plate.width, plate.height, 10);
    ctx.stroke();
    ctx.fillStyle = "rgba(192, 132, 252, 0.32)";
    ctx.fillRect(plate.x + 7, plate.y + 8, (plate.width - 14) * plateHealth, 7);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "900 10px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(String(Math.ceil(plate.hp)), plate.x + plate.width / 2, plate.y + plate.height / 2 + 8);
  }

  ctx.restore();
}

/** Draws fair warning lanes before boss energy projectiles are released. */
function drawBossAttackWarnings(
  ctx: CanvasRenderingContext2D,
  warnings: BossAttackWarning[],
  boss: BossState | null,
  height: number,
  now: number,
): void {
  if (!boss) return;

  for (const warning of warnings) {
    const remaining = Math.max(0, warning.firesAt - now);
    const pulse = 0.18 + (1 - Math.min(1, remaining / 700)) * 0.34;
    ctx.save();
    ctx.fillStyle = `rgba(251, 113, 133, ${pulse})`;
    ctx.fillRect(warning.x - warning.width / 2, boss.y + boss.height, warning.width, height - boss.y - boss.height - 22);
    ctx.strokeStyle = "rgba(254, 202, 202, 0.88)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.strokeRect(
      warning.x - warning.width / 2,
      boss.y + boss.height,
      warning.width,
      height - boss.y - boss.height - 22,
    );
    ctx.restore();
  }
}

/** Draws the energy spheres fired through warned lanes. */
function drawBossProjectiles(ctx: CanvasRenderingContext2D, projectiles: BossProjectile[]): void {
  for (const projectile of projectiles) {
    ctx.save();
    ctx.shadowColor = "#fb7185";
    ctx.shadowBlur = 22;
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, projectile.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff7ed";
    ctx.beginPath();
    ctx.arc(projectile.x - 4, projectile.y - 5, projectile.radius * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Draws the arena background, border and optional shield line. */
function drawBackground(ctx: CanvasRenderingContext2D, options: RendererOptions): void {
  ctx.fillStyle = options.backgroundGradient;
  ctx.fillRect(-8, -8, options.width + 16, options.height + 16);

  ctx.strokeStyle = COLORS.wall;
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, options.width - 24, options.height - 24);

  if (options.shieldHits > 0) {
    ctx.fillStyle = `${COLORS.shield}AA`;
    ctx.fillRect(18, options.shieldY, options.width - 36, 6);
  }
}

/** Draws the paddle unless the DOM overlay is currently representing the mouse paddle. */
function drawPaddle(ctx: CanvasRenderingContext2D, options: RendererOptions): void {
  if (
    options.phase === "playing" &&
    options.inputMode === "mouse" &&
    options.activePointerType === "mouse" &&
    options.pointerInsideStage
  ) {
    return;
  }

  ctx.fillStyle = COLORS.paddle;
  roundRect(ctx, options.paddle.x, options.paddle.y, options.paddle.width, options.paddle.height, 8);
  ctx.fill();

  ctx.fillStyle = COLORS.paddleEdge;
  ctx.fillRect(options.paddle.x + 4, options.paddle.y + 3, options.paddle.width - 8, 2);
}

/** Draws all active laser bolts emitted by the laser paddle power-up. */
function drawLasers(ctx: CanvasRenderingContext2D, lasers: LaserBolt[]): void {
  for (const laser of lasers) {
    ctx.fillStyle = COLORS.laser;
    ctx.fillRect(laser.x - 2, laser.y - 14, 4, 14);
  }
}

/** Draws every ball and the growing Core Charge ring on attached balls. */
function drawBalls(ctx: CanvasRenderingContext2D, balls: Ball[], alpha: number, now: number): void {
  for (const ball of balls) {
    const renderX = ball.attached ? ball.x : lerp(ball.prevX, ball.x, alpha);
    const renderY = ball.attached ? ball.y : lerp(ball.prevY, ball.y, alpha);

    if (ball.attached && ball.chargeStartedAt > 0) {
      const chargeProgress = clamp((now - ball.chargeStartedAt) / 2000, 0, 1);
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = chargeProgress >= 1 ? "#fff7ed" : "#fbbf24";
      ctx.globalAlpha = 0.45 + chargeProgress * 0.5;
      ctx.lineWidth = 2 + chargeProgress * 3;
      ctx.shadowColor = "#f59e0b";
      ctx.shadowBlur = 8 + chargeProgress * 14;
      ctx.arc(renderX, renderY, ball.radius + 5 + chargeProgress * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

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

/** Draws all currently falling power-up capsules and their short labels. */
function drawPowerUps(ctx: CanvasRenderingContext2D, powerUps: PowerUpDrop[]): void {
  ctx.font = "700 11px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (const drop of powerUps) {
    const config = powerUpCatalog[drop.type];
    ctx.fillStyle = config.color;
    roundRect(ctx, drop.x - drop.size / 2, drop.y - drop.size / 2, drop.size, drop.size, 10);
    ctx.fill();

    ctx.fillStyle = "#08101d";
    ctx.fillText(config.label, drop.x, drop.y + 0.5);
  }
}

/** Draws a short-lived explosion with a pressure ring, flash and debris. */
function drawExplosions(ctx: CanvasRenderingContext2D, effects: ExplosionEffect[], now: number): void {
  for (const effect of effects) {
    const progress = clamp((now - effect.startedAt) / effect.duration, 0, 1);
    if (progress >= 1) continue;

    const ringProgress = clamp(progress / 0.78, 0, 1);
    const ringRadius = effect.maxRadius * (0.18 + ringProgress * 0.82);
    const ringOpacity = (1 - ringProgress) * 0.82;
    const flashProgress = clamp(progress / 0.28, 0, 1);
    const flashOpacity = (1 - flashProgress) * 0.78;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    ctx.globalAlpha = flashOpacity;
    ctx.fillStyle = "#fff7ed";
    ctx.shadowColor = "#fb923c";
    ctx.shadowBlur = 28;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, 12 + flashProgress * 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = ringOpacity;
    ctx.strokeStyle = "#fb923c";
    ctx.lineWidth = 5 - ringProgress * 2;
    ctx.shadowColor = "#f97316";
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = (1 - progress) * 0.92;
    for (const particle of effect.particles) {
      const distance = particle.speed * easeOutCubic(progress);
      const x = effect.x + Math.cos(particle.angle) * distance;
      const y = effect.y + Math.sin(particle.angle) * distance + progress * progress * 18;
      const particleOpacity = 1 - progress;

      ctx.save();
      ctx.globalAlpha = particleOpacity;
      ctx.translate(x, y);
      ctx.rotate(particle.rotation + particle.spin * progress);
      ctx.fillStyle = particle.color;
      ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 0.62);
      ctx.restore();
    }

    ctx.restore();
  }
}

/** Uses a smooth curve for the expanding pressure wave and debris. */
function easeOutCubic(value: number): number {
  return 1 - Math.pow(1 - value, 3);
}

/** Renders the complete scene in the same order as the original canvas renderer. */
export function renderScene(options: RendererOptions): void {
  const { ctx } = options;
  const strongestExplosion = options.explosions.reduce(
    (strongest, effect) => Math.max(strongest, 1 - (options.now - effect.startedAt) / effect.duration),
    0,
  );
  const shake = Math.max(0, Math.min(1, strongestExplosion)) * 2.5;
  const shakeX = shake ? Math.sin(options.now * 0.12) * shake : 0;
  const shakeY = shake ? Math.cos(options.now * 0.15) * shake * 0.65 : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawBackground(ctx, options);
  drawBossAttackWarnings(ctx, options.bossAttackWarnings, options.boss, options.height, options.now);
  drawBricks(ctx, options.bricks);
  drawBoss(ctx, options.boss, options.now);
  drawBossProjectiles(ctx, options.bossProjectiles);
  drawExplosions(ctx, options.explosions, options.now);
  drawPowerUps(ctx, options.powerUps);
  drawLasers(ctx, options.lasers);
  drawPaddle(ctx, options);
  drawBalls(ctx, options.balls, options.alpha, options.now);
  ctx.restore();
}
