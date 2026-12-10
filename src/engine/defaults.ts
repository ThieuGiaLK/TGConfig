import { BeaconProject, GameId, StatArray } from '../types/beacon';

export const STAT_NAMES = [
  'Health',
  'Stamina',
  'Torpidity',
  'Oxygen',
  'Food',
  'Water',
  'Temperature',
  'Weight',
  'Melee Damage',
  'Movement Speed',
  'Fortitude',
  'Crafting Skill',
] as const;

export const QUALITY_TIERS: { id: string; label: string; value: number; color: string }[] = [
  { id: 'Tier0', label: 'Primitive', value: 0, color: '#9ca3af' },
  { id: 'Tier1', label: 'Ramshackle', value: 1.25, color: '#22c55e' },
  { id: 'Tier2', label: 'Apprentice', value: 2.5, color: '#3b82f6' },
  { id: 'Tier3', label: 'Journeyman', value: 4.5, color: '#a855f7' },
  { id: 'Tier4', label: 'Mastercraft', value: 7.0, color: '#eab308' },
  { id: 'Tier5', label: 'Ascendant', value: 10.0, color: '#06b6d4' },
];

export const GAME_META: Record<
  GameId,
  { name: string; shortName: string; badge: string; accent: string; dataFile: string; primaryOutput: string }
> = {
  ArkSA: {
    name: 'ARK: Survival Ascended',
    shortName: 'ARK: SA',
    badge: 'ASA',
    accent: '#8b5cf6',
    dataFile: './data/arksa.json',
    primaryOutput: 'Game.ini & GameUserSettings.ini',
  },
  Ark: {
    name: 'ARK: Survival Evolved',
    shortName: 'ARK: SE',
    badge: 'ASE',
    accent: '#06b6d4',
    dataFile: './data/ark.json',
    primaryOutput: 'Game.ini & GameUserSettings.ini',
  },
  Palworld: {
    name: 'Palworld',
    shortName: 'Palworld',
    badge: 'PAL',
    accent: '#f59e0b',
    dataFile: './data/palworld.json',
    primaryOutput: 'PalWorldSettings.ini',
  },
  '7DaysToDie': {
    name: '7 Days to Die',
    shortName: '7DTD',
    badge: '7DTD',
    accent: '#ef4444',
    dataFile: './data/7dtd.json',
    primaryOutput: 'serverconfig.xml',
  },
};

export function createOnesStat(): StatArray {
  return [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
}

export function createDefaultProject(gameId: GameId, name?: string): BeaconProject {
  const id = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const defaultTitle =
    name ||
    (gameId === 'ArkSA'
      ? 'My ARK: Survival Ascended Server'
      : gameId === 'Ark'
      ? 'My ARK: Survival Evolved Server'
      : gameId === 'Palworld'
      ? 'My Palworld Server'
      : 'My 7 Days to Die Server');

  return {
    id,
    name: defaultTitle,
    gameId,
    description: '',
    consoleSafe: false,
    selectedMaps: gameId === 'ArkSA' || gameId === 'Ark' ? ['TheIsland'] : [],
    enabledModIds: [],
    customMods: [],
    updatedAt: Date.now(),
    generalSettings: {},
    lootDrops: [],
    spawnPoints: [],
    spawnWeights: [],
    engrams: [],
    engramAutoUnlockAll: false,
    craftingCosts: [],
    harvestGlobalMultiplier: 1,
    harvestRates: [],
    stackGlobalMultiplier: 1,
    stackSizes: [],
    breeding: {
      enabled: false,
      matingIntervalMultiplier: 1,
      matingSpeedMultiplier: 1,
      eggHatchSpeedMultiplier: 1,
      babyMatureSpeedMultiplier: 1,
      babyFoodConsumptionSpeedMultiplier: 1,
      babyCuddleIntervalMultiplier: 1,
      babyCuddleGracePeriodMultiplier: 1,
      babyCuddleLoseImprintQualitySpeedMultiplier: 1,
      babyImprintingStatScaleMultiplier: 1,
      babyImprintAmountMultiplier: 1,
      layEggIntervalMultiplier: 1,
      allowAnyoneBabyImprintCuddle: false,
    },
    dayCycle: {
      enabled: false,
      dayCycleSpeedScale: 1,
      dayTimeSpeedScale: 1,
      nightTimeSpeedScale: 1,
    },
    difficulty: {
      enabled: false,
      difficultyOffset: 1,
      overrideOfficialDifficulty: 5,
      supplyCrateLootQualityMultiplier: 1,
      fishingLootQualityMultiplier: 1,
    },
    experience: {
      enabled: false,
      xpMultiplier: 1,
      killXpMultiplier: 1,
      harvestXpMultiplier: 1,
      craftXpMultiplier: 1,
      genericXpMultiplier: 1,
      specialXpMultiplier: 1,
      maxPlayerXp: 0,
      maxDinoXp: 0,
      playerLevels: [],
      dinoLevels: [],
    },
    statMultipliers: {
      enabled: false,
      player: createOnesStat(),
      dinoWild: createOnesStat(),
      dinoTamed: createOnesStat(),
      dinoTamedAdd: createOnesStat(),
      dinoTamedAffinity: createOnesStat(),
    },
    statLimits: {
      enabled: false,
      armorClamp: 0,
      weaponDamageClamp: 0,
      durabilityClamp: 0,
      hypothermicClamp: 0,
      hyperthermicClamp: 0,
    },
    dinoAdjustments: [],
    globalSpoilMultiplier: 1,
    spoilTimers: [],
    accounts: {
      admins: [],
      whitelist: [],
      banned: [],
    },
    customGameUserSettings: '',
    customGameIni: '',
    customOtherConfig: '',
  };
}

export const STORAGE_KEY = 'beacon_web_projects_v2';

export function loadSavedProjects(): BeaconProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProjects(projects: BeaconProject[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // ignore storage quota errors
  }
}
