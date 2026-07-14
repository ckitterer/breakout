import type { Ball } from "./types";

export type CollisionRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** Keeps a number inside the supplied interval for stable collision calculations. */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Checks whether a circle overlaps an axis-aligned rectangle.
 * The nearest point on the rectangle is enough to determine the squared distance.
 */
export function circleIntersectsRect(cx: number, cy: number, radius: number, rect: CollisionRect): boolean {
  const nearestX = clamp(cx, rect.x, rect.x + rect.width);
  const nearestY = clamp(cy, rect.y, rect.y + rect.height);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

/**
 * Reflects a ball away from an overlapping rectangle and moves it outside the collider.
 * The optional preference is used by walls when the collision axis is already known.
 */
export function reflectBallFromRect(
  ball: Ball,
  rect: CollisionRect,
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

/**
 * Calculates the paddle response from the horizontal hit position.
 * A center hit travels almost vertically; an edge hit creates a stronger angle.
 */
export function getPaddleBounceVelocity(
  ballX: number,
  paddle: CollisionRect,
  targetSpeed: number,
): { vx: number; vy: number } {
  const hitPoint = (ballX - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
  const angle = clamp(hitPoint, -1, 1) * 1.15;

  return {
    vx: Math.sin(angle) * targetSpeed,
    vy: -Math.cos(angle) * targetSpeed,
  };
}
