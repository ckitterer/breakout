import type { Brick } from "./types";
import { isBossLevel } from "./boss";
import {
  getEndlessDifficultyTier,
  isEndlessEliteLevel,
  type EndlessModifier,
} from "./endless";

/** Every third level keeps its elite marker for HUD and progression logic. */
export const ELITE_LEVEL_INTERVAL = 3;

/** Levels from this point use denser late-game formations. */
export const LATE_PHASE_START_LEVEL = 9;

/** Regeneration bricks are introduced only after the early learning levels. */
const REGEN_BRICK_START_LEVEL = 3;

/** Shared colors for brick types whose color communicates their behavior. */
const BRICK_COLORS: Record<Brick["type"], string> = {
  normal: "#38bdf8",
  hard: "#818cf8",
  steel: "#94a3b8",
  explosive: "#fb923c",
  gold: "#facc15",
  regen: "#34d399",
};

/** Palette used for ordinary bricks so each row remains easy to scan. */
const NORMAL_BRICK_PALETTE = ["#38bdf8", "#22d3ee", "#2dd4bf", "#84cc16"];

export type LevelBuildResult = {
  bricks: Brick[];
  eliteLevel: boolean;
  bossLevel: boolean;
};

/** Builds a varied but bounded formation for levels after the campaign boss. */
export function buildEndlessLevel(
  levelNumber: number,
  width: number,
  modifier: EndlessModifier,
  random = Math.random,
): LevelBuildResult {
  const bricks: Brick[] = [];
  const rows = 8;
  const cols = 12;
  const sideOffset = 30;
  const topOffset = 58;
  const gap = 7;
  const brickHeight = 20;
  const brickWidth = (width - sideOffset * 2 - gap * (cols - 1)) / cols;
  const tier = getEndlessDifficultyTier(levelNumber);
  const eliteLevel = isEndlessEliteLevel(levelNumber);

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const protectedRow = row < 2;
      const gapChance = eliteLevel ? 0.04 : 0.1;
      if (!protectedRow && random() < gapChance) continue;

      const roll = random();
      const explosiveChance = 0.07 + tier * 0.008 + (modifier.id === "volatile" ? 0.14 : 0);
      const regenChance = 0.06 + tier * 0.007 + (modifier.id === "regrowth" ? 0.13 : 0);
      const goldChance = 0.05 + (modifier.id === "goldRush" ? 0.13 : 0);
      const steelChance = 0.08 + tier * 0.012 + (modifier.id === "fortified" ? 0.15 : 0);

      let type: Brick["type"] = "hard";
      if (roll < explosiveChance) type = "explosive";
      else if (roll < explosiveChance + regenChance) type = "regen";
      else if (roll < explosiveChance + regenChance + goldChance) type = "gold";
      else if (roll < explosiveChance + regenChance + goldChance + steelChance) type = "steel";
      else if (!eliteLevel && row >= 5 && random() > 0.6) type = "normal";

      const hits = type === "steel" ? 3 : type === "hard" || type === "regen" ? 2 : 1;
      bricks.push(
        createBrick(
          sideOffset + col * (brickWidth + gap),
          topOffset + row * (brickHeight + gap),
          brickWidth,
          brickHeight,
          hits,
          getBrickColor(type, NORMAL_BRICK_PALETTE[row % NORMAL_BRICK_PALETTE.length]),
          type,
        ),
      );
    }
  }

  return { bricks, eliteLevel, bossLevel: false };
}

/**
 * Creates one brick with the metadata required by collision, damage and rendering systems.
 * The timestamp is stored on regeneration bricks and is harmless for all other types.
 */
function createBrick(
  x: number,
  y: number,
  width: number,
  height: number,
  hits: number,
  color: string,
  type: Brick["type"] = hits > 1 ? "hard" : "normal",
): Brick {
  return {
    x,
    y,
    width,
    height,
    hits,
    maxHits: hits,
    color,
    type,
    lastRegenAt: performance.now(),
  };
}

/** Chooses rare brick behavior while keeping early levels approachable. */
function chooseBrickType(levelNumber: number, row: number, hits: number): Brick["type"] {
  const explosiveChance = Math.min(0.04 + levelNumber * 0.018, 0.14);
  const goldChance = Math.min(0.03 + levelNumber * 0.01, 0.09);
  const regenChance = row < 3 ? Math.min(levelNumber >= REGEN_BRICK_START_LEVEL ? 0.03 + levelNumber * 0.01 : 0, 0.11) : 0;
  const steelChance = row < 2 ? Math.min(Math.max(0, levelNumber - 4) * 0.028, 0.18) : 0;

  if (levelNumber >= 2 && row > 0 && Math.random() < explosiveChance) return "explosive";
  if (levelNumber >= 2 && Math.random() < goldChance) return "gold";
  if (regenChance > 0 && Math.random() < regenChance) return "regen";
  if (steelChance > 0 && Math.random() < steelChance) return "steel";
  return hits > 1 ? "hard" : "normal";
}

/** Uses behavior colors for special bricks and the row palette for normal bricks. */
function getBrickColor(type: Brick["type"], fallbackColor: string): string {
  return type === "normal" ? fallbackColor : BRICK_COLORS[type];
}

/** Indicates whether a level belongs to the late-game formation phase. */
export function isLatePhaseLevel(levelNumber: number): boolean {
  return levelNumber >= LATE_PHASE_START_LEVEL;
}

/** Fills an empty generated pattern with a guaranteed playable brick grid. */
function buildFallbackLevel(
  bricks: Brick[],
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
      bricks.push(
        createBrick(
          sideOffset + col * (brickWidth + gap),
          topOffset + row * (brickHeight + gap),
          brickWidth,
          brickHeight,
          1,
          getBrickColor("normal", palette[row % palette.length]),
        ),
      );
    }
  }
}

/** Builds the recurring elite "Sprengkammer" layout around clustered special bricks. */
function buildEliteLevel(bricks: Brick[], levelNumber: number, width: number): void {
  const rows = 7;
  const cols = 11;
  const topOffset = 66;
  const sideOffset = 34;
  const gap = 8;
  const brickHeight = 22;
  const brickWidth = (width - sideOffset * 2 - gap * (cols - 1)) / cols;
  const palette = NORMAL_BRICK_PALETTE;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const center = Math.floor(cols / 2);
      const nearCenter = Math.abs(col - center) <= 1;
      const chamberGap = row > 1 && row < 5 && Math.abs(col - center) === 3;
      if (chamberGap) continue;

      let type: Brick["type"] = "normal";
      if ((row === 2 || row === 4) && (nearCenter || col === 1 || col === cols - 2)) {
        type = "explosive";
      } else if ((row === 1 || row === 5) && (col === center - 2 || col === center + 2)) {
        type = "gold";
      } else if (row === 0 && (col === center || Math.abs(col - center) === 2)) {
        type = "steel";
      } else if (row <= 1 && col % 3 === levelNumber % 3) {
        type = "regen";
      } else if (row >= 4 && Math.random() < 0.45) {
        type = "hard";
      }

      const hits = type === "steel" ? 3 : type === "gold" || type === "explosive" ? 1 : type === "hard" || type === "regen" ? 2 : 1;
      bricks.push(
        createBrick(
          sideOffset + col * (brickWidth + gap),
          topOffset + row * (brickHeight + gap),
          brickWidth,
          brickHeight,
          hits,
          getBrickColor(type, palette[row % palette.length]),
          type,
        ),
      );
    }
  }
}

/** Builds the denser and more hostile formation used by levels 9 to 12. */
function buildLatePhaseLevel(bricks: Brick[], levelNumber: number, width: number): void {
  const rows = 8;
  const cols = 12;
  const topOffset = 60;
  const sideOffset = 30;
  const gap = 7;
  const brickHeight = 20;
  const brickWidth = (width - sideOffset * 2 - gap * (cols - 1)) / cols;
  const palette = NORMAL_BRICK_PALETTE;
  const variant = levelNumber - LATE_PHASE_START_LEVEL;
  const center = Math.floor(cols / 2);

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      let present = true;

      if (variant === 0) {
        present = !(row >= 2 && row <= 5 && Math.abs(col - center) <= (row % 2 === 0 ? 1 : 0));
      } else if (variant === 1) {
        present = !(row % 2 === 1 && (col === 2 || col === cols - 3 || col === center));
      } else if (variant === 2) {
        const innerGap = row >= 2 && row <= 5 && col >= 3 && col <= cols - 4;
        present = !innerGap || row === 3 || row === 4 || col === center - 1 || col === center + 1;
      } else {
        const diagonalGap = (row + col) % 5 === 0 || (row + (cols - col - 1)) % 5 === 0;
        present = !diagonalGap || row < 2;
      }

      if (!present) continue;

      let type: Brick["type"] = "normal";
      if (row <= 1 && (col === center || Math.abs(col - center) === 2 || (variant >= 2 && Math.abs(col - center) === 4))) {
        type = "steel";
      } else if ((row === 2 || row === 5) && (col === 1 || col === cols - 2 || Math.abs(col - center) <= 1)) {
        type = "explosive";
      } else if ((row === 1 || row === 6) && (col === 3 || col === cols - 4 || col === center)) {
        type = "gold";
      } else if (row <= 2 && (col + levelNumber) % 4 === 0) {
        type = "regen";
      } else if (row >= 3 || Math.random() < 0.7) {
        type = "hard";
      }

      const hits = type === "steel" ? 3 : type === "hard" || type === "regen" ? 2 : 1;
      bricks.push(
        createBrick(
          sideOffset + col * (brickWidth + gap),
          topOffset + row * (brickHeight + gap),
          brickWidth,
          brickHeight,
          hits,
          getBrickColor(type, palette[row % palette.length]),
          type,
        ),
      );
    }
  }
}

/**
 * Builds the complete formation for a level without mutating the global game state.
 * Keeping this function pure at the application boundary makes level generation easy to test.
 */
export function buildLevel(levelNumber: number, width: number): LevelBuildResult {
  const bricks: Brick[] = [];
  const eliteLevel = levelNumber > 0 && levelNumber % ELITE_LEVEL_INTERVAL === 0;

  if (isBossLevel(levelNumber)) {
    return { bricks, eliteLevel: false, bossLevel: true };
  }

  if (isLatePhaseLevel(levelNumber)) {
    buildLatePhaseLevel(bricks, levelNumber, width);
    return { bricks, eliteLevel, bossLevel: false };
  }

  if (eliteLevel) {
    buildEliteLevel(bricks, levelNumber, width);
    return { bricks, eliteLevel, bossLevel: false };
  }

  const rows = 5 + Math.min(4, Math.floor((levelNumber - 1) / 2));
  const cols = 10 + Math.min(2, Math.floor(levelNumber / 3));
  const topOffset = 74;
  const sideOffset = 36;
  const gap = Math.max(7, 10 - Math.floor(levelNumber / 4));
  const brickHeight = 20;
  const brickWidth = (width - sideOffset * 2 - gap * (cols - 1)) / cols;
  const palette = NORMAL_BRICK_PALETTE;
  const patternIndex = (levelNumber - 1) % 3;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      let present = true;

      if (patternIndex === 0) {
        present = !((row + col + levelNumber) % Math.max(3, 5 - Math.floor(levelNumber / 4)) === 0 && row > 0);
      } else if (patternIndex === 1) {
        present = !(row % 2 === 1 && col % Math.max(2, 3 - Math.floor(levelNumber / 5)) === 1);
      } else {
        const center = Math.floor(cols / 2);
        const tunnelWidth = levelNumber >= 6 ? 1 : row % 3 === 0 ? 2 : 1;
        present = row < 2 || Math.abs(col - center) > tunnelWidth;
      }

      if (!present) continue;

      const hardChance = Math.min(0.14 + levelNumber * 0.07, 0.58);
      const hits = Math.random() < hardChance && row < rows - 1 ? 2 : 1;
      const type = chooseBrickType(levelNumber, row, hits);
      const brickHits = type === "steel" ? 3 : type === "gold" ? 1 : hits;
      const brickColor = getBrickColor(type, palette[row % palette.length]);

      bricks.push(
        createBrick(
          sideOffset + col * (brickWidth + gap),
          topOffset + row * (brickHeight + gap),
          brickWidth,
          brickHeight,
          brickHits,
          brickColor,
          type,
        ),
      );
    }
  }

  if (bricks.length === 0) {
    buildFallbackLevel(bricks, rows, cols, sideOffset, topOffset, gap, brickWidth, brickHeight, palette);
  }

  return { bricks, eliteLevel, bossLevel: false };
}
