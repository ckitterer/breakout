import type { RunState, UpgradeDefinition } from "./types";

// Run upgrades are persistent modifiers for the current run, unlike temporary power-up drops.
export const upgradeCatalog: UpgradeDefinition[] = [
  {
    id: "steady-hands",
    title: "Ruhige Hand",
    description: "Paddle ist dauerhaft 8% breiter.",
    rarity: "common",
  },
  {
    id: "mission-payout",
    title: "Auftragsbonus",
    description: "Missionen geben dauerhaft 35% mehr Punkte.",
    rarity: "common",
  },
  {
    id: "combo-core",
    title: "Combo-Kern",
    description: "Aktive Combos geben dauerhaft +0.15 Score-Multiplikator.",
    rarity: "rare",
  },
  {
    id: "lucky-breaks",
    title: "Gluecksserie",
    description: "Power-Up-Drops erscheinen 8% haeufiger.",
    rarity: "rare",
  },
  {
    id: "shield-start",
    title: "Sicherheitsnetz",
    description: "Jedes Level startet mit +1 Shield-Ladung.",
    rarity: "rare",
  },
  {
    id: "laser-tuning",
    title: "Laser-Tuning",
    description: "Laser laden 15% schneller nach.",
    rarity: "epic",
  },
  {
    id: "clean-finish",
    title: "Sauberer Abschluss",
    description: "Levelabschluss-Boni sind dauerhaft 25% staerker.",
    rarity: "common",
  },
  {
    id: "blast-radius",
    title: "Groesserer Knall",
    description: "Explosionsbloecke treffen einen groesseren Bereich.",
    rarity: "rare",
  },
  {
    id: "gold-fever",
    title: "Goldfieber",
    description: "Goldbloecke geben dauerhaft 50% mehr Punkte.",
    rarity: "epic",
  },
];

export function createRunState(): RunState {
  return {
    selectedUpgradeIds: [],
    modifiers: {
      paddleWidthMultiplier: 1,
      missionRewardMultiplier: 1,
      comboScoreBonus: 0,
      powerUpDropChanceBonus: 0,
      startingShieldHits: 0,
      laserCooldownMultiplier: 1,
      levelClearBonusMultiplier: 1,
      goldScoreMultiplierBonus: 0,
      explosionRadiusMultiplier: 1,
    },
    pendingUpgradeOptions: [],
  };
}

/** Picks a small non-duplicate upgrade set, with rarer upgrades appearing less often. */
export function chooseUpgradeOptions(level: number, selectedIds: string[], count = 3): UpgradeDefinition[] {
  const weighted = upgradeCatalog.flatMap((upgrade) => {
    const takenCount = selectedIds.filter((id) => id === upgrade.id).length;
    const rarityWeight = upgrade.rarity === "common" ? 4 : upgrade.rarity === "rare" ? 3 : 2;
    const stackPenalty = Math.max(1, rarityWeight - takenCount);
    return Array.from({ length: stackPenalty }, () => upgrade);
  });

  const options: UpgradeDefinition[] = [];
  let guard = 0;
  while (options.length < count && guard < 100) {
    guard += 1;
    const candidate = weighted[Math.floor(Math.random() * weighted.length + level) % weighted.length];
    if (!candidate || options.some((option) => option.id === candidate.id)) continue;
    options.push(candidate);
  }

  return options.length > 0 ? options : upgradeCatalog.slice(0, count);
}

/** Converts a chosen upgrade into concrete run modifiers used by gameplay systems. */
export function applyUpgrade(run: RunState, upgradeId: string): RunState {
  const next: RunState = {
    selectedUpgradeIds: [...run.selectedUpgradeIds, upgradeId],
    modifiers: { ...run.modifiers },
    pendingUpgradeOptions: [],
  };

  if (upgradeId === "steady-hands") {
    next.modifiers.paddleWidthMultiplier += 0.08;
  } else if (upgradeId === "mission-payout") {
    next.modifiers.missionRewardMultiplier += 0.35;
  } else if (upgradeId === "combo-core") {
    next.modifiers.comboScoreBonus += 0.15;
  } else if (upgradeId === "lucky-breaks") {
    next.modifiers.powerUpDropChanceBonus += 0.08;
  } else if (upgradeId === "shield-start") {
    next.modifiers.startingShieldHits += 1;
  } else if (upgradeId === "laser-tuning") {
    next.modifiers.laserCooldownMultiplier *= 0.85;
  } else if (upgradeId === "clean-finish") {
    next.modifiers.levelClearBonusMultiplier += 0.25;
  } else if (upgradeId === "blast-radius") {
    next.modifiers.explosionRadiusMultiplier += 0.3;
  } else if (upgradeId === "gold-fever") {
    next.modifiers.goldScoreMultiplierBonus += 0.5;
  }

  return next;
}
