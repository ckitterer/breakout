import type { PowerUpConfig, PowerUpType } from "./types";

// Catalog for all collectible power-ups, including newly added ones.
export const powerUpCatalog: Record<PowerUpType, PowerUpConfig> = {
  wide: { label: "W", color: "#7dd3fc", name: "Paddle breiter", timed: true, durationMs: 12000 },
  slow: { label: "S", color: "#a78bfa", name: "Ball langsamer", timed: true, durationMs: 10000 },
  life: { label: "+1", color: "#34d399", name: "Extra Leben", timed: false },
  multi: { label: "MB", color: "#f59e0b", name: "Multi-Ball", timed: false },
  laser: { label: "L", color: "#fb7185", name: "Laser-Paddle", timed: true, durationMs: 12000 },
  shield: { label: "SH", color: "#10b981", name: "Shield", timed: false },
  sticky: { label: "ST", color: "#22d3ee", name: "Sticky Paddle", timed: true, durationMs: 12000 },
  piercing: { label: "P", color: "#f97316", name: "Piercing Ball", timed: true, durationMs: 10000 },
  giant: { label: "GB", color: "#fde047", name: "Groesserer Ball", timed: true, durationMs: 12000 },
  score: { label: "1.5", color: "#c084fc", name: "Score Multiplikator", timed: true, durationMs: 14000 },
  slowDrops: { label: "SD", color: "#93c5fd", name: "Langsame Drops", timed: true, durationMs: 12000 },
};
