import { describe, expect, it } from "vitest";
import { circleIntersectsRect, getPaddleBounceVelocity, reflectBallFromRect } from "./collision";
import type { Ball } from "./types";

function createTestBall(overrides: Partial<Ball> = {}): Ball {
  return {
    x: 50,
    y: 50,
    prevX: 50,
    prevY: 50,
    vx: 120,
    vy: 180,
    radius: 8,
    attached: false,
    attachOffsetX: 0,
    bricksHitSincePaddle: 0,
    launchedAt: 0,
    bossHitCooldownUntil: 0,
    piercingHitsSinceExplosion: 0,
    chargeStartedAt: 0,
    chargeDamageMultiplier: 1,
    ...overrides,
  };
}

describe("collision geometry", () => {
  it("detects overlap at edges and rejects separated rectangles", () => {
    const rect = { x: 40, y: 40, width: 20, height: 20 };

    expect(circleIntersectsRect(32, 50, 8, rect)).toBe(true);
    expect(circleIntersectsRect(31.9, 50, 8, rect)).toBe(false);
    expect(circleIntersectsRect(10, 10, 8, rect)).toBe(false);
  });

  it("reflects horizontally and moves the ball outside the collider", () => {
    const ball = createTestBall({ x: 34, y: 50, vx: 120, vy: 40 });
    const rect = { x: 40, y: 40, width: 20, height: 20 };

    reflectBallFromRect(ball, rect, true);

    expect(ball.vx).toBe(-120);
    expect(ball.x).toBeLessThan(rect.x - ball.radius);
  });

  it("reflects vertically when the top or bottom overlap is smallest", () => {
    const ball = createTestBall({ x: 50, y: 32, vx: 40, vy: 180 });
    const rect = { x: 40, y: 40, width: 20, height: 20 };

    reflectBallFromRect(ball, rect);

    expect(ball.vy).toBe(-180);
    expect(ball.y).toBeLessThan(rect.y - ball.radius);
  });

  it("keeps center paddle hits vertical and angles edge hits", () => {
    const paddle = { x: 40, y: 400, width: 100, height: 16 };
    const center = getPaddleBounceVelocity(90, paddle, 300);
    const edge = getPaddleBounceVelocity(140, paddle, 300);

    expect(center.vx).toBeCloseTo(0);
    expect(center.vy).toBeLessThan(0);
    expect(Math.abs(edge.vx)).toBeGreaterThan(Math.abs(center.vx));
    expect(Math.hypot(edge.vx, edge.vy)).toBeCloseTo(300);
  });
});
