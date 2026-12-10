export type GameId = 'ArkSA' | 'Ark' | 'Palworld' | '7DaysToDie';

export interface ConfigOptionDef {
  id: string;
  label: string;
  file: string;
  header?: string | null;
  struct?: string | null;
  key: string;
  type: 'Boolean' | 'Numeric' | 'Text' | 'Array' | 'Structure' | string;
  default: string;
  desc: string;
  group: string;
  constraints?: Record<string, unknown> | null;
}

export interface EngramDef {
  id: string;
  label: string;
  cls: string;
  entry?: string | null;
  lvl?: number | null;
  pts?: number | null;
  stack: number;
  gfi?: string | null;
  pack?: string | null;
  isOfficial?: boolean;
  recipe?: { id: string; qty: number; exact: boolean }[] | null;
}

export interface CreatureDef {
  id: string;
  label: string;
  cls: string;
  tag?: string | null;
  inc?: number | null;
  mat?: number | null;
  minMate?: number | null;
  maxMate?: number | null;
  pack?: string | null;
  isOfficial?: boolean;
}

export interface LootEntryItem {
  engramId: string;
  weight: number;
}

export interface LootEntry {
  id: string;
  minQty: number;
  maxQty: number;
  minQual: string;
  maxQual: string;
  bpChance: number;
  weight: number;
  items: LootEntryItem[];
}

export interface LootItemSet {
  id: string;
  label: string;
  minEntries: number;
  maxEntries: number;
  weight: number;
  preventDuplicates: boolean;
  entries: LootEntry[];
}

export interface LootDropDef {
  id: string;
  label: string;
  cls: string;
  color: string;
  uiColor: string;
  minSets: number;
  maxSets: number;
  preventDuplicates: boolean;
  multMin: number;
  multMax: number;
  pack?: string | null;
  isOfficial?: boolean;
  tags: string[];
  itemSets: LootItemSet[];
}

export interface SpawnPointSetEntry {
  creatureId: string;
  weight: number;
  override?: number | null;
}

export interface SpawnPointSet {
  id: string;
  label: string;
  weight: number;
  entries: SpawnPointSetEntry[];
}

export interface SpawnPointDef {
  id: string;
  label: string;
  cls: string;
  pack?: string | null;
  isOfficial?: boolean;
  sets: SpawnPointSet[];
}

export interface MapDef {
  id: string;
  label: string;
  arkId: string;
  worldName?: string | null;
  diffScale: number;
  official: boolean;
}

export interface BeaconTemplateDef {
  id: string;
  label: string;
  contents: unknown;
}

export interface ContentPackMeta {
  id: string;
  name: string;
  official: boolean;
  consoleSafe: boolean;
  marketplace?: string;
  marketplaceId?: string;
  hasData?: boolean;
  creaturesCount?: number;
  engramsCount?: number;
  lootDropsCount?: number;
  spawnPointsCount?: number;
}

export interface ModPackData {
  id: string;
  name: string;
  gameId: GameId;
  marketplace?: string;
  marketplaceId?: string;
  creatures: CreatureDef[];
  engrams: EngramDef[];
  lootDrops?: LootDropDef[];
  spawnPoints?: SpawnPointDef[];
}

export interface CustomModPack {
  id: string;
  name: string;
  modId: string;
  enabled: boolean;
  creatures: CreatureDef[];
  engrams: EngramDef[];
}

export interface BeaconDataset {
  gameId: GameId;
  configOptions: ConfigOptionDef[];
  creatures?: CreatureDef[];
  engrams?: EngramDef[];
  lootDrops?: LootDropDef[];
  spawnPoints?: SpawnPointDef[];
  maps?: MapDef[];
  traits?: { id: string; label: string; desc: string; max: number }[];
  events?: { id: string; code: string; label: string }[];
  colors?: { id: string; label: string; code: string }[];
  templates?: BeaconTemplateDef[];
  contentPacks?: ContentPackMeta[];
}

// --- User Project Configuration State ---

export interface LootDropProjectOverride {
  lootDropId: string;
  cls: string;
  label: string;
  color: string;
  mode: 'replace' | 'append';
  minSets: number;
  maxSets: number;
  preventDuplicates: boolean;
  multMin: number;
  multMax: number;
  itemSets: LootItemSet[];
}

export interface SpawnPointOverride {
  id: string;
  spawnPointCls: string;
  spawnPointLabel: string;
  mode: 'add' | 'replace' | 'subtract';
  entries: {
    creatureCls: string;
    creatureLabel: string;
    weight: number;
    maxPercentage: number;
  }[];
}

export interface SpawnWeightOverride {
  dinoNameTag: string;
  label: string;
  spawnWeightMultiplier: number;
  overrideSpawnLimitPercentage: boolean;
  spawnLimitPercentage: number;
  replaceWithCls?: string;
}

export interface EngramOverride {
  entryString: string;
  label: string;
  hidden: boolean;
  autoUnlock: boolean;
  removePreReq: boolean;
  levelRequirement?: number;
  pointsCost?: number;
}

export interface CraftingCostOverride {
  itemCls: string;
  itemLabel: string;
  ingredients: {
    resourceCls: string;
    resourceLabel: string;
    quantity: number;
    exact: boolean;
  }[];
}

export interface HarvestRateOverride {
  itemCls: string;
  itemLabel: string;
  multiplier: number;
}

export interface StackSizeOverride {
  itemCls: string;
  itemLabel: string;
  maxQuantity: number;
  ignoreMultiplier: boolean;
}

export interface DinoAdjustmentOverride {
  creatureCls: string;
  creatureLabel: string;
  wildDamage: number;
  wildResistance: number;
  tamedDamage: number;
  tamedResistance: number;
  preventTame: boolean;
}

export interface SpoilTimerOverride {
  itemCls: string;
  itemLabel: string;
  multiplier: number;
}

export interface BreedingConfig {
  enabled: boolean;
  matingIntervalMultiplier: number;
  matingSpeedMultiplier: number;
  eggHatchSpeedMultiplier: number;
  babyMatureSpeedMultiplier: number;
  babyFoodConsumptionSpeedMultiplier: number;
  babyCuddleIntervalMultiplier: number;
  babyCuddleGracePeriodMultiplier: number;
  babyCuddleLoseImprintQualitySpeedMultiplier: number;
  babyImprintingStatScaleMultiplier: number;
  babyImprintAmountMultiplier: number;
  layEggIntervalMultiplier: number;
  allowAnyoneBabyImprintCuddle: boolean;
}

export interface DayCycleConfig {
  enabled: boolean;
  dayCycleSpeedScale: number;
  dayTimeSpeedScale: number;
  nightTimeSpeedScale: number;
}

export interface DifficultyConfig {
  enabled: boolean;
  difficultyOffset: number;
  overrideOfficialDifficulty: number;
  supplyCrateLootQualityMultiplier: number;
  fishingLootQualityMultiplier: number;
}

export interface ExperienceConfig {
  enabled: boolean;
  xpMultiplier: number;
  killXpMultiplier: number;
  harvestXpMultiplier: number;
  craftXpMultiplier: number;
  genericXpMultiplier: number;
  specialXpMultiplier: number;
  maxPlayerXp: number;
  maxDinoXp: number;
  playerLevels: { xp: number; engramPoints: number }[];
  dinoLevels: { xp: number }[];
}

export type StatArray = [
  number, number, number, number, number, number,
  number, number, number, number, number, number
];

export interface StatMultipliersConfig {
  enabled: boolean;
  player: StatArray;
  dinoWild: StatArray;
  dinoTamed: StatArray;
  dinoTamedAdd: StatArray;
  dinoTamedAffinity: StatArray;
}

export interface StatLimitsConfig {
  enabled: boolean;
  armorClamp: number;
  weaponDamageClamp: number;
  durabilityClamp: number;
  hypothermicClamp: number;
  hyperthermicClamp: number;
}

export interface AccountsConfig {
  admins: string[];
  whitelist: string[];
  banned: string[];
}

export interface BeaconProject {
  id: string;
  name: string;
  gameId: GameId;
  description: string;
  consoleSafe: boolean;
  selectedMaps: string[];
  enabledModIds?: string[];
  customMods?: CustomModPack[];
  updatedAt: number;
  // General settings keyed by `${file}::${header || ''}::${key}`
  generalSettings: Record<string, string>;
  // ARK / ARK SA specific editors
  lootDrops: LootDropProjectOverride[];
  spawnPoints: SpawnPointOverride[];
  spawnWeights: SpawnWeightOverride[];
  engrams: EngramOverride[];
  engramAutoUnlockAll: boolean;
  craftingCosts: CraftingCostOverride[];
  harvestGlobalMultiplier: number;
  harvestRates: HarvestRateOverride[];
  stackGlobalMultiplier: number;
  stackSizes: StackSizeOverride[];
  breeding: BreedingConfig;
  dayCycle: DayCycleConfig;
  difficulty: DifficultyConfig;
  experience: ExperienceConfig;
  statMultipliers: StatMultipliersConfig;
  statLimits: StatLimitsConfig;
  dinoAdjustments: DinoAdjustmentOverride[];
  globalSpoilMultiplier: number;
  spoilTimers: SpoilTimerOverride[];
  accounts: AccountsConfig;
  customGameUserSettings: string;
  customGameIni: string;
  customOtherConfig: string;
}

export type EditorSectionId =
  | 'project'
  | 'mods'
  | 'dino-wiki'
  | 'item-wiki'
  | 'general'
  | 'loot'
  | 'spawns'
  | 'engrams'
  | 'crafting'
  | 'harvest'
  | 'stacks'
  | 'breeding'
  | 'daycycle'
  | 'difficulty'
  | 'experience'
  | 'stats'
  | 'statlimits'
  | 'dinoadjust'
  | 'spoil'
  | 'accounts'
  | 'custom'
  | 'export';
