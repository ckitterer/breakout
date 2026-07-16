import type { RunState, UpgradeCategory, UpgradeDefinition } from "./types";

// Run upgrades are persistent modifiers for the current run, unlike temporary power-up drops.
export const upgradeCatalog: UpgradeDefinition[] = [
  {
    id: "steady-hands",
    title: "Ruhige Hand",
    description: "Paddle ist dauerhaft 8% breiter.",
    rarity: "common",
    categories: ["paddle"],
    maxStacks: 3,
  },
  {
    id: "mission-payout",
    title: "Auftragsbonus",
    description: "Missionen geben dauerhaft 35% mehr Punkte.",
    rarity: "common",
    categories: ["mission"],
    maxStacks: 3,
  },
  {
    id: "combo-core",
    title: "Combo-Kern",
    description: "Aktive Combos geben dauerhaft +0.15 Score-Multiplikator.",
    rarity: "rare",
    categories: ["combo"],
    maxStacks: 3,
  },
  {
    id: "lucky-breaks",
    title: "Gluecksserie",
    description: "Power-Up-Drops erscheinen 8% haeufiger.",
    rarity: "rare",
    categories: ["powerup"],
    maxStacks: 3,
  },
  {
    id: "shield-start",
    title: "Sicherheitsnetz",
    description: "Jedes Level startet mit +1 Shield-Ladung.",
    rarity: "rare",
    categories: ["defense"],
    maxStacks: 3,
  },
  {
    id: "laser-tuning",
    title: "Laser-Tuning",
    description: "Laser laden 15% schneller nach.",
    rarity: "epic",
    categories: ["laser"],
    maxStacks: 3,
  },
  {
    id: "clean-finish",
    title: "Sauberer Abschluss",
    description: "Levelabschluss-Boni sind dauerhaft 25% staerker.",
    rarity: "common",
    categories: ["mission"],
    maxStacks: 3,
  },
  {
    id: "blast-radius",
    title: "Groesserer Knall",
    description: "Explosionsbloecke treffen einen groesseren Bereich.",
    rarity: "rare",
    categories: ["explosion"],
    maxStacks: 3,
  },
  {
    id: "gold-fever",
    title: "Goldfieber",
    description: "Goldbloecke geben dauerhaft 50% mehr Punkte.",
    rarity: "epic",
    categories: ["gold"],
    maxStacks: 3,
  },
  {
    id: "laser-overcharge",
    title: "Ueberladung",
    description: "Jeder fuenfte Lasertreffer erzeugt eine kleine Explosion.",
    rarity: "epic",
    categories: ["laser", "explosion"],
    maxStacks: 1,
    synergy: true,
    requiresAllUpgradeIds: ["laser-tuning", "blast-radius"],
    requirementLabel: "Laser-Tuning + Groesserer Knall",
  },
  {
    id: "combo-resonance",
    title: "Resonanz",
    description: "Mit mindestens zwei Baellen laeuft das Combo-Fenster 40% langsamer ab.",
    rarity: "epic",
    categories: ["combo", "powerup"],
    maxStacks: 1,
    synergy: true,
    requiresAllUpgradeIds: ["combo-core"],
    requirementLabel: "Combo-Kern + Multi-Ball",
  },
  {
    id: "golden-harvest",
    title: "Goldene Ernte",
    description: "Zerstoerte Goldbloecke lassen garantiert ein Power-Up fallen.",
    rarity: "epic",
    categories: ["gold", "powerup"],
    maxStacks: 1,
    synergy: true,
    requiresAllUpgradeIds: ["gold-fever"],
    requirementLabel: "Goldfieber + Power-Ups",
  },
  {
    id: "hollow-point",
    title: "Hohlspitze",
    description: "Jeder vierte Piercing-Treffer erzeugt eine kleine Explosion.",
    rarity: "epic",
    categories: ["explosion", "powerup"],
    maxStacks: 1,
    synergy: true,
    requiresAllUpgradeIds: ["blast-radius"],
    requirementLabel: "Groesserer Knall + Piercing",
  },
  {
    id: "aegis-rhythm",
    title: "Aegis-Rhythmus",
    description: "Ein Schildblock verlaengert eine aktive Combo um 1,5 Sekunden.",
    rarity: "epic",
    categories: ["defense", "combo"],
    maxStacks: 1,
    synergy: true,
    requiresAllUpgradeIds: ["shield-start", "combo-core"],
    requirementLabel: "Sicherheitsnetz + Combo-Kern",
  },
  {
    id: "cryo-laser",
    title: "Kryo-Laser",
    description: "Laser verursachen waehrend Slow 50% mehr Schaden.",
    rarity: "epic",
    categories: ["laser", "powerup"],
    maxStacks: 1,
    synergy: true,
    requiresAllUpgradeIds: ["laser-tuning"],
    requirementLabel: "Laser-Tuning + Slow",
  },
  {
    id: "core-charge",
    title: "Kernladung",
    description: "Sticky und Giant laden den naechsten Treffer bis auf dreifachen Schaden auf.",
    rarity: "epic",
    categories: ["paddle", "powerup"],
    maxStacks: 1,
    synergy: true,
    requiresAllUpgradeIds: ["steady-hands"],
    requirementLabel: "Ruhige Hand + Sticky + Giant Ball",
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
      laserExplosionEveryHits: 0,
      multiBallComboTimeMultiplier: 1,
      goldGuaranteedPowerUp: false,
      piercingExplosionEveryHits: 0,
      shieldComboExtensionMs: 0,
      slowLaserDamageMultiplier: 1,
      stickyGiantMaxDamageMultiplier: 1,
    },
    pendingUpgradeOptions: [],
    laserHitsSinceExplosion: 0,
  };
}

/** Keeps locked synergies and fully stacked upgrades out of the choice pool. */
export function isUpgradeEligible(upgrade: UpgradeDefinition, selectedIds: string[]): boolean {
  const takenCount = selectedIds.filter((id) => id === upgrade.id).length;
  if (takenCount >= upgrade.maxStacks) return false;
  return (upgrade.requiresAllUpgradeIds ?? []).every((id) => selectedIds.includes(id));
}

/** Picks a small non-duplicate upgrade set, with rarer upgrades appearing less often. */
export function chooseUpgradeOptions(level: number, selectedIds: string[], count = 3): UpgradeDefinition[] {
  const eligible = upgradeCatalog.filter((upgrade) => isUpgradeEligible(upgrade, selectedIds));
  const weighted = eligible.flatMap((upgrade) => {
    const takenCount = selectedIds.filter((id) => id === upgrade.id).length;
    const rarityWeight = upgrade.synergy ? 5 : upgrade.rarity === "common" ? 4 : upgrade.rarity === "rare" ? 3 : 2;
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

  return options.length > 0 ? options : eligible.slice(0, count);
}

/** Converts a chosen upgrade into concrete run modifiers used by gameplay systems. */
export function applyUpgrade(run: RunState, upgradeId: string): RunState {
  const definition = upgradeCatalog.find((upgrade) => upgrade.id === upgradeId);
  if (!definition || !isUpgradeEligible(definition, run.selectedUpgradeIds)) return run;

  const next: RunState = {
    selectedUpgradeIds: [...run.selectedUpgradeIds, upgradeId],
    modifiers: { ...run.modifiers },
    pendingUpgradeOptions: [],
    laserHitsSinceExplosion: run.laserHitsSinceExplosion,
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
  } else if (upgradeId === "laser-overcharge") {
    next.modifiers.laserExplosionEveryHits = 5;
  } else if (upgradeId === "combo-resonance") {
    next.modifiers.multiBallComboTimeMultiplier = 1.67;
  } else if (upgradeId === "golden-harvest") {
    next.modifiers.goldGuaranteedPowerUp = true;
  } else if (upgradeId === "hollow-point") {
    next.modifiers.piercingExplosionEveryHits = 4;
  } else if (upgradeId === "aegis-rhythm") {
    next.modifiers.shieldComboExtensionMs = 1500;
  } else if (upgradeId === "cryo-laser") {
    next.modifiers.slowLaserDamageMultiplier = 1.5;
  } else if (upgradeId === "core-charge") {
    next.modifiers.stickyGiantMaxDamageMultiplier = 3;
  }

  return next;
}

const BUILD_CATEGORY_LABELS: Partial<Record<UpgradeCategory, string>> = {
  laser: "Laser",
  explosion: "Explosion",
  combo: "Combo",
  powerup: "Power-Up",
  gold: "Gold",
  defense: "Defense",
  paddle: "Paddle",
};

/** Summarizes the strongest selected upgrade directions for the HUD. */
export function getRunBuildSummary(run: RunState): string {
  const categoryCounts = new Map<UpgradeCategory, number>();
  for (const id of run.selectedUpgradeIds) {
    const definition = upgradeCatalog.find((upgrade) => upgrade.id === id);
    for (const category of definition?.categories ?? []) {
      if (!BUILD_CATEGORY_LABELS[category]) continue;
      categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1);
    }
  }

  const strongest = [...categoryCounts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 3)
    .map(([category, count]) => `${BUILD_CATEGORY_LABELS[category]} ${count}`);

  return strongest.length > 0 ? strongest.join(" · ") : "Noch keine Upgrades";
}
