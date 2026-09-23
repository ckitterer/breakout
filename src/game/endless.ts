export type EndlessModifierId = "volatile" | "regrowth" | "goldRush" | "fortified";

export type EndlessModifier = {
  id: EndlessModifierId;
  label: string;
  description: string;
};

export const ENDLESS_START_LEVEL = 13;
export const ENDLESS_ELITE_INTERVAL = 5;

export const endlessModifiers: EndlessModifier[] = [
  { id: "volatile", label: "Sprengfeld", description: "Mehr Explosionsbloecke" },
  { id: "regrowth", label: "Nachwuchs", description: "Mehr Regenerationsbloecke" },
  { id: "goldRush", label: "Goldrausch", description: "Mehr Goldbloecke" },
  { id: "fortified", label: "Festung", description: "Mehr Stahl- und harte Bloecke" },
];

/** Selects one visible ruleset for an endless level. */
export function selectEndlessModifier(random = Math.random): EndlessModifier {
  const index = Math.min(endlessModifiers.length - 1, Math.floor(random() * endlessModifiers.length));
  return endlessModifiers[index];
}

/** Raises ball speed gently and caps the endless bonus at twelve percent. */
export function getEndlessSpeedMultiplier(levelNumber: number): number {
  const endlessIndex = Math.max(0, levelNumber - ENDLESS_START_LEVEL);
  return 1 + Math.min(0.12, endlessIndex * 0.008);
}

/** Returns a bounded generation tier so high levels never become impossible walls. */
export function getEndlessDifficultyTier(levelNumber: number): number {
  return Math.min(8, Math.max(0, Math.floor((levelNumber - ENDLESS_START_LEVEL) / 2)));
}

export function isEndlessEliteLevel(levelNumber: number): boolean {
  const endlessRunLevel = levelNumber - ENDLESS_START_LEVEL + 1;
  return endlessRunLevel > 0 && endlessRunLevel % ENDLESS_ELITE_INTERVAL === 0;
}
