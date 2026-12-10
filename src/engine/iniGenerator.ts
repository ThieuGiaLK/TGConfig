import { BeaconDataset, BeaconProject, EngramDef } from '../types/beacon';
import { QUALITY_TIERS } from './defaults';

export interface GeneratedOutput {
  files: { filename: string; content: string; language: 'ini' | 'xml' | 'text' }[];
  commandLine: string;
}

function qualityToNum(tier: string): number {
  const found = QUALITY_TIERS.find((q) => q.id === tier);
  return found ? found.value : 0;
}

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '1.0';
  return Number.isInteger(n) ? `${n}.0` : String(Number(n.toFixed(6)));
}

function addSectionLine(sections: Map<string, string[]>, header: string, line: string) {
  const h = header || 'ServerSettings';
  if (!sections.has(h)) sections.set(h, []);
  sections.get(h)!.push(line);
}

function renderIniSections(sections: Map<string, string[]>, customRaw: string): string {
  const blocks: string[] = [];
  for (const [header, lines] of sections.entries()) {
    if (lines.length === 0) continue;
    blocks.push(`[${header}]\n${lines.join('\n')}`);
  }
  const trimmedCustom = customRaw.trim();
  if (trimmedCustom) {
    blocks.push(`; --- Custom Config ---\n${trimmedCustom}`);
  }
  return blocks.join('\n\n') + (blocks.length ? '\n' : '');
}

export function generateServerConfig(project: BeaconProject, dataset: BeaconDataset | null): GeneratedOutput {
  if (project.gameId === 'Palworld') {
    return generatePalworldConfig(project, dataset);
  }
  if (project.gameId === '7DaysToDie') {
    return generate7DTDConfig(project, dataset);
  }
  return generateArkConfig(project, dataset);
}

function generatePalworldConfig(project: BeaconProject, dataset: BeaconDataset | null): GeneratedOutput {
  const opts = dataset?.configOptions || [];
  const pairs: string[] = [];

  for (const opt of opts) {
    const keyId = `${opt.file}::${opt.header || ''}::${opt.key}`;
    const rawVal = project.generalSettings[keyId] !== undefined ? project.generalSettings[keyId] : opt.default;
    let formatted = rawVal;
    if (opt.type === 'Boolean') {
      formatted = rawVal.toLowerCase() === 'true' ? 'True' : 'False';
    } else if (opt.type === 'Text') {
      const escaped = rawVal.replace(/"/g, '\\"');
      formatted = `"${escaped}"`;
    } else if (opt.type === 'Numeric') {
      formatted = rawVal === '' ? opt.default || '0' : rawVal;
    }
    pairs.push(`${opt.key}=${formatted}`);
  }

  let content = `[/Script/Pal.PalGameWorldSettings]\nOptionSettings=(${pairs.join(',')})\n`;
  if (project.customOtherConfig.trim()) {
    content += `\n; --- Custom Config ---\n${project.customOtherConfig.trim()}\n`;
  }

  return {
    files: [{ filename: 'PalWorldSettings.ini', content, language: 'ini' }],
    commandLine: '',
  };
}

function generate7DTDConfig(project: BeaconProject, dataset: BeaconDataset | null): GeneratedOutput {
  const opts = dataset?.configOptions || [];
  const lines: string[] = ['<?xml version="1.0"?>', '<ServerSettings>'];

  for (const opt of opts) {
    const keyId = `${opt.file}::${opt.header || ''}::${opt.key}`;
    const rawVal = project.generalSettings[keyId] !== undefined ? project.generalSettings[keyId] : opt.default;
    const escaped = rawVal
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    lines.push(`  <property name="${opt.key}" value="${escaped}"/>`);
  }

  if (project.customOtherConfig.trim()) {
    lines.push('  <!-- Custom Config -->');
    for (const l of project.customOtherConfig.trim().split('\n')) {
      lines.push(`  ${l}`);
    }
  }

  lines.push('</ServerSettings>\n');

  return {
    files: [{ filename: 'serverconfig.xml', content: lines.join('\n'), language: 'xml' }],
    commandLine: '',
  };
}

function generateArkConfig(project: BeaconProject, dataset: BeaconDataset | null): GeneratedOutput {
  const gus = new Map<string, string[]>();
  const game = new Map<string, string[]>();
  const cmdFlags: string[] = [];

  const engramMap = new Map<string, EngramDef>();
  for (const e of dataset?.engrams || []) {
    engramMap.set(e.id, e);
  }

  // 1. General Settings (only emit modified values, or non-empty overrides)
  for (const opt of dataset?.configOptions || []) {
    const keyId = `${opt.file}::${opt.header || ''}::${opt.key}`;
    const val = project.generalSettings[keyId];
    if (val === undefined || val === opt.default) continue;

    if (opt.file === 'GameUserSettings.ini') {
      addSectionLine(gus, opt.header || 'ServerSettings', `${opt.key}=${val}`);
    } else if (opt.file === 'Game.ini') {
      addSectionLine(game, opt.header || '/Script/ShooterGame.ShooterGameMode', `${opt.key}=${val}`);
    } else if (opt.file === 'CommandLineOption') {
      if (val.trim()) cmdFlags.push(`?${opt.key}=${val.trim()}`);
    } else if (opt.file === 'CommandLineFlag') {
      if (val.toLowerCase() === 'true') cmdFlags.push(`-${opt.key}`);
    }
  }

  const SGM = '/Script/ShooterGame.ShooterGameMode';

  // 2. Difficulty & Levels
  if (project.difficulty.enabled) {
    addSectionLine(gus, 'ServerSettings', `DifficultyOffset=${fmtNum(project.difficulty.difficultyOffset)}`);
    addSectionLine(
      gus,
      'ServerSettings',
      `OverrideOfficialDifficulty=${fmtNum(project.difficulty.overrideOfficialDifficulty)}`
    );
    if (project.difficulty.supplyCrateLootQualityMultiplier !== 1) {
      addSectionLine(
        game,
        SGM,
        `SupplyCrateLootQualityMultiplier=${fmtNum(project.difficulty.supplyCrateLootQualityMultiplier)}`
      );
    }
    if (project.difficulty.fishingLootQualityMultiplier !== 1) {
      addSectionLine(
        game,
        SGM,
        `FishingLootQualityMultiplier=${fmtNum(project.difficulty.fishingLootQualityMultiplier)}`
      );
    }
  }

  // 3. Day & Night Cycle
  if (project.dayCycle.enabled) {
    addSectionLine(gus, 'ServerSettings', `DayCycleSpeedScale=${fmtNum(project.dayCycle.dayCycleSpeedScale)}`);
    addSectionLine(gus, 'ServerSettings', `DayTimeSpeedScale=${fmtNum(project.dayCycle.dayTimeSpeedScale)}`);
    addSectionLine(gus, 'ServerSettings', `NightTimeSpeedScale=${fmtNum(project.dayCycle.nightTimeSpeedScale)}`);
  }

  // 4. Breeding Multipliers
  if (project.breeding.enabled) {
    const b = project.breeding;
    addSectionLine(game, SGM, `MatingIntervalMultiplier=${fmtNum(b.matingIntervalMultiplier)}`);
    addSectionLine(game, SGM, `MatingSpeedMultiplier=${fmtNum(b.matingSpeedMultiplier)}`);
    addSectionLine(game, SGM, `EggHatchSpeedMultiplier=${fmtNum(b.eggHatchSpeedMultiplier)}`);
    addSectionLine(game, SGM, `BabyMatureSpeedMultiplier=${fmtNum(b.babyMatureSpeedMultiplier)}`);
    addSectionLine(game, SGM, `BabyFoodConsumptionSpeedMultiplier=${fmtNum(b.babyFoodConsumptionSpeedMultiplier)}`);
    addSectionLine(game, SGM, `BabyCuddleIntervalMultiplier=${fmtNum(b.babyCuddleIntervalMultiplier)}`);
    addSectionLine(game, SGM, `BabyCuddleGracePeriodMultiplier=${fmtNum(b.babyCuddleGracePeriodMultiplier)}`);
    addSectionLine(
      game,
      SGM,
      `BabyCuddleLoseImprintQualitySpeedMultiplier=${fmtNum(b.babyCuddleLoseImprintQualitySpeedMultiplier)}`
    );
    addSectionLine(game, SGM, `BabyImprintingStatScaleMultiplier=${fmtNum(b.babyImprintingStatScaleMultiplier)}`);
    addSectionLine(game, SGM, `BabyImprintAmountMultiplier=${fmtNum(b.babyImprintAmountMultiplier)}`);
    addSectionLine(game, SGM, `LayEggIntervalMultiplier=${fmtNum(b.layEggIntervalMultiplier)}`);
    if (b.allowAnyoneBabyImprintCuddle) {
      addSectionLine(gus, 'ServerSettings', `AllowAnyoneBabyImprintCuddle=True`);
    }
  }

  // 5. Harvest Rates
  if (project.harvestGlobalMultiplier !== 1) {
    addSectionLine(gus, 'ServerSettings', `HarvestAmountMultiplier=${fmtNum(project.harvestGlobalMultiplier)}`);
  }
  for (const hr of project.harvestRates) {
    addSectionLine(
      game,
      SGM,
      `HarvestResourceItemAmountClassMultipliers=(ClassName="${hr.itemCls}",Multiplier=${fmtNum(hr.multiplier)})`
    );
  }

  // 6. Stack Sizes
  if (project.stackGlobalMultiplier !== 1) {
    addSectionLine(gus, 'ServerSettings', `ItemStackSizeMultiplier=${fmtNum(project.stackGlobalMultiplier)}`);
  }
  for (const st of project.stackSizes) {
    addSectionLine(
      game,
      SGM,
      `ConfigOverrideItemMaxQuantity=(ItemClassString="${st.itemCls}",Quantity=(MaxItemQuantity=${Math.max(
        1,
        Math.round(st.maxQuantity)
      )},bIgnoreMultiplier=${st.ignoreMultiplier ? 'true' : 'false'}))`
    );
  }

  // 7. Spoil Timers
  if (project.globalSpoilMultiplier !== 1) {
    addSectionLine(game, SGM, `GlobalSpoilingTimeMultiplier=${fmtNum(project.globalSpoilMultiplier)}`);
  }
  for (const sp of project.spoilTimers) {
    addSectionLine(
      game,
      SGM,
      `ConfigOverrideItemSpoilDuration=(ItemClassString="${sp.itemCls}",SpoilDurationMultiplier=${fmtNum(
        sp.multiplier
      )})`
    );
  }

  // 8. Crafting Costs
  for (const cc of project.craftingCosts) {
    const reqs = cc.ingredients
      .map(
        (ing) =>
          `(ResourceItemTypeString="${ing.resourceCls}",BaseResourceRequirement=${fmtNum(
            ing.quantity
          )},bCraftingRequireExactResourceType=${ing.exact ? 'true' : 'false'})`
      )
      .join(',');
    addSectionLine(
      game,
      SGM,
      `ConfigOverrideItemCraftingCosts=(ItemClassString="${cc.itemCls}",BaseCraftingResourceRequirements=(${reqs}))`
    );
  }

  // 9. Engram Control
  if (project.engramAutoUnlockAll) {
    addSectionLine(game, SGM, `bAutoUnlockAllEngrams=true`);
  }
  for (const en of project.engrams) {
    if (en.autoUnlock) {
      addSectionLine(game, SGM, `EngramEntryAutoUnlocks=(EngramClassName="${en.entryString}",LevelToAutoUnlock=${en.levelRequirement ?? 1})`);
    } else {
      const parts = [
        `EngramClassName="${en.entryString}"`,
        `EngramHidden=${en.hidden ? 'true' : 'false'}`,
        `RemoveEngramPreReq=${en.removePreReq ? 'true' : 'false'}`,
      ];
      if (en.pointsCost !== undefined) parts.push(`EngramPointsCost=${en.pointsCost}`);
      if (en.levelRequirement !== undefined) parts.push(`EngramLevelRequirement=${en.levelRequirement}`);
      addSectionLine(game, SGM, `OverrideNamedEngramEntries=(${parts.join(',')})`);
    }
  }

  // 10. Experience & Levels
  if (project.experience.enabled) {
    const ex = project.experience;
    if (ex.xpMultiplier !== 1) addSectionLine(gus, 'ServerSettings', `XPMultiplier=${fmtNum(ex.xpMultiplier)}`);
    if (ex.killXpMultiplier !== 1) addSectionLine(game, SGM, `KillXPMultiplier=${fmtNum(ex.killXpMultiplier)}`);
    if (ex.harvestXpMultiplier !== 1) addSectionLine(game, SGM, `HarvestXPMultiplier=${fmtNum(ex.harvestXpMultiplier)}`);
    if (ex.craftXpMultiplier !== 1) addSectionLine(game, SGM, `CraftXPMultiplier=${fmtNum(ex.craftXpMultiplier)}`);
    if (ex.genericXpMultiplier !== 1) addSectionLine(game, SGM, `GenericXPMultiplier=${fmtNum(ex.genericXpMultiplier)}`);
    if (ex.specialXpMultiplier !== 1) addSectionLine(game, SGM, `SpecialXPMultiplier=${fmtNum(ex.specialXpMultiplier)}`);
    if (ex.maxPlayerXp > 0) addSectionLine(game, SGM, `OverrideMaxExperiencePointsPlayer=${Math.round(ex.maxPlayerXp)}`);
    if (ex.maxDinoXp > 0) addSectionLine(game, SGM, `OverrideMaxExperiencePointsDino=${Math.round(ex.maxDinoXp)}`);
    if (ex.playerLevels.length > 0) {
      const pts = ex.playerLevels
        .map((lvl, idx) => `ExperiencePointsForLevel[${idx}]=${Math.round(lvl.xp)}`)
        .join(',');
      addSectionLine(game, SGM, `LevelExperienceRampOverrides=(${pts})`);
      for (const lvl of ex.playerLevels) {
        addSectionLine(game, SGM, `OverridePlayerLevelEngramPoints=${Math.round(lvl.engramPoints)}`);
      }
    }
    if (ex.dinoLevels.length > 0) {
      const pts = ex.dinoLevels
        .map((lvl, idx) => `ExperiencePointsForLevel[${idx}]=${Math.round(lvl.xp)}`)
        .join(',');
      addSectionLine(game, SGM, `LevelExperienceRampOverrides=(${pts})`);
    }
  }

  // 11. Stat Multipliers
  if (project.statMultipliers.enabled) {
    const sm = project.statMultipliers;
    const emitArr = (prefix: string, arr: number[]) => {
      arr.forEach((v, idx) => {
        if (v !== 1) {
          addSectionLine(game, SGM, `${prefix}[${idx}]=${fmtNum(v)}`);
        }
      });
    };
    emitArr('PerLevelStatsMultiplier_Player', sm.player);
    emitArr('PerLevelStatsMultiplier_DinoWild', sm.dinoWild);
    emitArr('PerLevelStatsMultiplier_DinoTamed', sm.dinoTamed);
    emitArr('PerLevelStatsMultiplier_DinoTamed_Add', sm.dinoTamedAdd);
    emitArr('PerLevelStatsMultiplier_DinoTamed_Affinity', sm.dinoTamedAffinity);
  }

  // 12. Stat Limits
  if (project.statLimits.enabled) {
    const sl = project.statLimits;
    if (sl.armorClamp > 0) addSectionLine(game, SGM, `ItemStatClamps[1]=${Math.round(sl.armorClamp * 100)}`);
    if (sl.durabilityClamp > 0) addSectionLine(game, SGM, `ItemStatClamps[2]=${Math.round(sl.durabilityClamp * 100)}`);
    if (sl.weaponDamageClamp > 0) addSectionLine(game, SGM, `ItemStatClamps[3]=${Math.round(sl.weaponDamageClamp * 100)}`);
    if (sl.hypothermicClamp > 0) addSectionLine(game, SGM, `ItemStatClamps[6]=${Math.round(sl.hypothermicClamp * 100)}`);
    if (sl.hyperthermicClamp > 0) addSectionLine(game, SGM, `ItemStatClamps[7]=${Math.round(sl.hyperthermicClamp * 100)}`);
  }

  // 13. Dino Adjustments
  for (const da of project.dinoAdjustments) {
    if (da.wildDamage !== 1) {
      addSectionLine(game, SGM, `DinoClassDamageMultipliers=(ClassName="${da.creatureCls}",Multiplier=${fmtNum(da.wildDamage)})`);
    }
    if (da.wildResistance !== 1) {
      addSectionLine(game, SGM, `DinoClassResistanceMultipliers=(ClassName="${da.creatureCls}",Multiplier=${fmtNum(da.wildResistance)})`);
    }
    if (da.tamedDamage !== 1) {
      addSectionLine(game, SGM, `TamedDinoClassDamageMultipliers=(ClassName="${da.creatureCls}",Multiplier=${fmtNum(da.tamedDamage)})`);
    }
    if (da.tamedResistance !== 1) {
      addSectionLine(game, SGM, `TamedDinoClassResistanceMultipliers=(ClassName="${da.creatureCls}",Multiplier=${fmtNum(da.tamedResistance)})`);
    }
    if (da.preventTame) {
      addSectionLine(game, SGM, `PreventDinoTameClassNames="${da.creatureCls}"`);
    }
  }

  // 14. Creature Spawns
  for (const sp of project.spawnPoints) {
    if (sp.entries.length === 0) continue;
    const keyName =
      sp.mode === 'add'
        ? 'ConfigAddNPCSpawnEntriesContainer'
        : sp.mode === 'subtract'
        ? 'ConfigSubtractNPCSpawnEntriesContainer'
        : 'ConfigOverrideNPCSpawnEntriesContainer';

    const npcEntries = sp.entries
      .map(
        (e) =>
          `(AnEntryName="${e.creatureLabel.replace(/"/g, '')}",EntryWeight=${fmtNum(e.weight)},NPCsToSpawnStrings=("${
            e.creatureCls
          }"))`
      )
      .join(',');

    const limits = sp.entries
      .map(
        (e) =>
          `(NPCClassString="${e.creatureCls}",MaxPercentageOfDesiredNumToAllow=${fmtNum(e.maxPercentage)})`
      )
      .join(',');

    addSectionLine(
      game,
      SGM,
      `${keyName}=(NPCSpawnEntriesContainerClassString="${sp.spawnPointCls}",NPCSpawnEntries=(${npcEntries}),NPCSpawnLimits=(${limits}))`
    );
  }

  for (const sw of project.spawnWeights) {
    if (sw.replaceWithCls !== undefined) {
      addSectionLine(
        game,
        SGM,
        `NPCReplacements=(FromClassName="${sw.dinoNameTag}",ToClassName="${sw.replaceWithCls}")`
      );
    } else {
      addSectionLine(
        game,
        SGM,
        `DinoSpawnWeightMultipliers=(DinoNameTag="${sw.dinoNameTag}",SpawnWeightMultiplier=${fmtNum(
          sw.spawnWeightMultiplier
        )},OverrideSpawnLimitPercentage=${sw.overrideSpawnLimitPercentage ? 'true' : 'false'},SpawnLimitPercentage=${fmtNum(
          sw.spawnLimitPercentage
        )})`
      );
    }
  }

  // 15. Loot Drops (Beacon's signature ConfigOverrideSupplyCrateItems!)
  for (const ld of project.lootDrops) {
    const setsStr = ld.itemSets
      .map((set) => {
        const entriesStr = set.entries
          .map((en) => {
            const clsList = en.items
              .map((it) => {
                const eng = engramMap.get(it.engramId);
                return eng ? `"${eng.cls}"` : `"${it.engramId}"`;
              })
              .join(',');
            const weightList = en.items.map((it) => fmtNum(it.weight)).join(',');
            return `(EntryWeight=${fmtNum(en.weight)},ItemClassStrings=(${clsList}),ItemsWeights=(${weightList}),MinQuantity=${fmtNum(
              en.minQty
            )},MaxQuantity=${fmtNum(en.maxQty)},MinQuality=${fmtNum(
              qualityToNum(en.minQual)
            )},MaxQuality=${fmtNum(qualityToNum(en.maxQual))},bForceBlueprint=false,ChanceToBeBlueprintOverride=${fmtNum(
              en.bpChance
            )})`;
          })
          .join(',');

        return `(SetName="${set.label.replace(/"/g, '')}",MinNumItems=${set.minEntries},MaxNumItems=${
          set.maxEntries
        },NumItemsPower=1.0,SetWeight=${fmtNum(set.weight)},bItemsRandomWithoutReplacement=${
          set.preventDuplicates ? 'true' : 'false'
        },ItemEntries=(${entriesStr}))`;
      })
      .join(',');

    addSectionLine(
      game,
      SGM,
      `ConfigOverrideSupplyCrateItems=(SupplyCrateClassString="${ld.cls}",MinItemSets=${ld.minSets},MaxItemSets=${
        ld.maxSets
      },NumItemSetsPower=1.0,bSetsRandomWithoutReplacement=${ld.preventDuplicates ? 'true' : 'false'},bAppendItemSets=${
        ld.mode === 'append' ? 'true' : 'false'
      },ItemSets=(${setsStr}))`
    );
  }

  const files: GeneratedOutput['files'] = [
    { filename: 'Game.ini', content: renderIniSections(game, project.customGameIni), language: 'ini' },
    {
      filename: 'GameUserSettings.ini',
      content: renderIniSections(gus, project.customGameUserSettings),
      language: 'ini',
    },
  ];

  if (project.accounts.admins.length > 0) {
    files.push({
      filename: 'AllowedCheaterAccountIDs.txt',
      content: project.accounts.admins.join('\n') + '\n',
      language: 'text',
    });
  }
  if (project.accounts.whitelist.length > 0) {
    files.push({
      filename: 'PlayersExclusiveJoinList.txt',
      content: project.accounts.whitelist.join('\n') + '\n',
      language: 'text',
    });
  }
  if (project.accounts.banned.length > 0) {
    files.push({
      filename: 'BanList.txt',
      content: project.accounts.banned.join('\n') + '\n',
      language: 'text',
    });
  }

  return {
    files,
    commandLine: cmdFlags.join(' '),
  };
}
