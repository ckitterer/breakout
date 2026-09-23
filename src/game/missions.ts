import type { MissionDefinition, MissionKind, MissionState } from "./types";

// Mission definitions are intentionally data-only so later JSON/mod loading can replace this pool.
const missionPool: MissionDefinition[] = [
  {
    id: "combo-5",
    title: "Heisser Lauf",
    description: "Erreiche eine 5er-Combo.",
    kind: "combo",
    target: 5,
    rewardScore: 150,
  },
  {
    id: "bricks-18",
    title: "Abrissarbeit",
    description: "Zerstoere 18 Bricks in diesem Level.",
    kind: "bricks",
    target: 18,
    rewardScore: 180,
  },
  {
    id: "powerups-2",
    title: "Sammler",
    description: "Sammle 2 Power-Ups ein.",
    kind: "powerups",
    target: 2,
    rewardScore: 160,
  },
  {
    id: "combo-8",
    title: "Kettenreaktion",
    description: "Erreiche eine 8er-Combo.",
    kind: "combo",
    target: 8,
    rewardScore: 260,
  },
  {
    id: "bricks-28",
    title: "Feldraeumung",
    description: "Zerstoere 28 Bricks in diesem Level.",
    kind: "bricks",
    target: 28,
    rewardScore: 280,
  },
  {
    id: "powerups-3",
    title: "Power-Jagd",
    description: "Sammle 3 Power-Ups ein.",
    kind: "powerups",
    target: 3,
    rewardScore: 240,
  },
  {
    id: "special-4",
    title: "Spezialauftrag",
    description: "Zerstoere 4 Spezialbloecke.",
    kind: "specialBricks",
    target: 4,
    rewardScore: 320,
  },
  {
    id: "gold-2",
    title: "Goldrausch",
    description: "Zerstoere 2 Goldbloecke.",
    kind: "goldBricks",
    target: 2,
    rewardScore: 300,
  },
];

/**
 * Creates a fresh mission and skips definitions that are currently excluded.
 * Exclusions let a completed mission be replaced immediately without repeating it.
 */
export function createMissionForLevel(level: number, excludedIds: string[] = []): MissionState {
  const startIndex = (level - 1) % missionPool.length;
  let definition = missionPool[startIndex];

  for (let offset = 0; offset < missionPool.length; offset += 1) {
    const candidate = missionPool[(startIndex + offset) % missionPool.length];
    if (!excludedIds.includes(candidate.id)) {
      definition = candidate;
      break;
    }
  }

  return {
    definition,
    progress: 0,
    completed: false,
    rewarded: false,
  };
}

export function getMissionProgressLabel(mission: MissionState): string {
  return `${Math.min(mission.progress, mission.definition.target)} / ${mission.definition.target}`;
}

export function recordMissionProgress(mission: MissionState, kind: MissionKind, value = 1): boolean {
  if (mission.completed || mission.definition.kind !== kind) return false;

  if (kind === "combo") {
    mission.progress = Math.max(mission.progress, value);
  } else {
    mission.progress += value;
  }

  mission.completed = mission.progress >= mission.definition.target;
  return mission.completed;
}
