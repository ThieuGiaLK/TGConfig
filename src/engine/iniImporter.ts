import {
  BeaconDataset,
  BeaconProject,
  LootEntry,
  LootItemSet,
} from '../types/beacon';
import { QUALITY_TIERS } from './defaults';

export interface ImportSummary {
  matchedOptions: number;
  importedOverrides: number;
  unmatchedLines: number;
  breakdown: Record<string, number>;
}

/**
 * Split a comma-separated Unreal tuple body respecting nested (...) and "...".
 */
function splitTopLevel(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inQuote = false;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '"' && body[i - 1] !== '\\') {
      inQuote = !inQuote;
    } else if (!inQuote) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        parts.push(body.slice(start, i).trim());
        start = i + 1;
      }
    }
  }
  const tail = body.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

/**
 * Parse "(Key1=Val1,Key2=(...),...)" into a key->rawValue map (lowercased keys).
 */
function parseTuple(raw: string): Record<string, string> {
  const s = raw.trim();
  const inner = s.startsWith('(') && s.endsWith(')') ? s.slice(1, -1) : s;
  const out: Record<string, string> = {};
  for (const part of splitTopLevel(inner)) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim().toLowerCase();
    const v = part.slice(eq + 1).trim();
    out[k] = v;
  }
  return out;
}

function unquote(v?: string): string {
  if (!v) return '';
  const s = v.trim();
  if (s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1);
  return s;
}

function parseList(raw?: string): string[] {
  if (!raw) return [];
  const s = raw.trim();
  const inner = s.startsWith('(') && s.endsWith(')') ? s.slice(1, -1) : s;
  return splitTopLevel(inner);
}

function numToQualityTier(n: number): string {
  let best = QUALITY_TIERS[0];
  let bestDiff = Math.abs(n - best.value);
  for (const t of QUALITY_TIERS) {
    const d = Math.abs(n - t.value);
    if (d < bestDiff) {
      bestDiff = d;
      best = t;
    }
  }
  return best.id;
}

function bump(breakdown: Record<string, number>, category: string) {
  breakdown[category] = (breakdown[category] || 0) + 1;
}

export function importIniIntoProject(
  project: BeaconProject,
  dataset: BeaconDataset | null,
  filename: string,
  content: string
): { updated: BeaconProject; summary: ImportSummary } {
  const next: BeaconProject = structuredClone(project);
  const summary: ImportSummary = {
    matchedOptions: 0,
    importedOverrides: 0,
    unmatchedLines: 0,
    breakdown: {},
  };

  const engrams = dataset?.engrams || [];
  const creatures = dataset?.creatures || [];
  const lootDrops = dataset?.lootDrops || [];
  const spawnPoints = dataset?.spawnPoints || [];

  const engramByCls = new Map(engrams.map((e) => [e.cls.toLowerCase(), e]));
  const engramByEntry = new Map(
    engrams.filter((e) => e.entry).map((e) => [e.entry!.toLowerCase(), e])
  );
  const creatureByCls = new Map(creatures.map((c) => [c.cls.toLowerCase(), c]));
  const creatureByTag = new Map(
    creatures.filter((c) => c.tag).map((c) => [c.tag!.toLowerCase(), c])
  );
  const dropByCls = new Map(lootDrops.map((d) => [d.cls.toLowerCase(), d]));
  const spawnByCls = new Map(spawnPoints.map((s) => [s.cls.toLowerCase(), s]));

  const optMap = new Map(
    (dataset?.configOptions || []).map((o) => [`${o.file.toLowerCase()}::${o.key.toLowerCase()}`, o])
  );

  // Track current INI section header so we auto-route lines even if user didn't pick filename
  let currentFile: 'GameUserSettings.ini' | 'Game.ini' =
    filename.toLowerCase().includes('gameusersettings')
      ? 'GameUserSettings.ini'
      : filename.toLowerCase().includes('game.ini')
      ? 'Game.ini'
      : 'GameUserSettings.ini';

  const unmatchedGus: string[] = [];
  const unmatchedGame: string[] = [];

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith(';') || line.startsWith('#')) continue;

    if (line.startsWith('[') && line.endsWith(']')) {
      const hdr = line.slice(1, -1).trim().toLowerCase();
      if (hdr.includes('shootergamemode') || hdr.includes('game.ini')) {
        currentFile = 'Game.ini';
      } else if (
        hdr.includes('serversettings') ||
        hdr.includes('sessionsettings') ||
        hdr.includes('gamesession') ||
        hdr.includes('messageoftheday')
      ) {
        currentFile = 'GameUserSettings.ini';
      }
      continue;
    }

    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const keyLow = key.toLowerCase();
    const val = line.slice(eqIdx + 1).trim();

    // --- 1. DIFFICULTY ---
    if (keyLow === 'difficultyoffset') {
      next.difficulty.enabled = true;
      next.difficulty.difficultyOffset = parseFloat(val) || 1;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Difficulty & Levels');
      continue;
    }
    if (keyLow === 'overrideofficialdifficulty') {
      next.difficulty.enabled = true;
      next.difficulty.overrideOfficialDifficulty = parseFloat(val) || 5;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Difficulty & Levels');
      continue;
    }
    if (keyLow === 'supplycratelootqualitymultiplier') {
      next.difficulty.enabled = true;
      next.difficulty.supplyCrateLootQualityMultiplier = parseFloat(val) || 1;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Difficulty & Levels');
      continue;
    }
    if (keyLow === 'fishinglootqualitymultiplier') {
      next.difficulty.enabled = true;
      next.difficulty.fishingLootQualityMultiplier = parseFloat(val) || 1;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Difficulty & Levels');
      continue;
    }

    // --- 2. DAY & NIGHT CYCLE ---
    if (keyLow === 'daycyclespeedscale') {
      next.dayCycle.enabled = true;
      next.dayCycle.dayCycleSpeedScale = parseFloat(val) || 1;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Day & Night Cycle');
      continue;
    }
    if (keyLow === 'daytimespeedscale') {
      next.dayCycle.enabled = true;
      next.dayCycle.dayTimeSpeedScale = parseFloat(val) || 1;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Day & Night Cycle');
      continue;
    }
    if (keyLow === 'nighttimespeedscale') {
      next.dayCycle.enabled = true;
      next.dayCycle.nightTimeSpeedScale = parseFloat(val) || 1;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Day & Night Cycle');
      continue;
    }

    // --- 3. BREEDING ---
    const breedingNumKeys: Record<string, keyof typeof next.breeding> = {
      matingintervalmultiplier: 'matingIntervalMultiplier',
      matingspeedmultiplier: 'matingSpeedMultiplier',
      egghatchspeedmultiplier: 'eggHatchSpeedMultiplier',
      babymaturespeedmultiplier: 'babyMatureSpeedMultiplier',
      babyfoodconsumptionspeedmultiplier: 'babyFoodConsumptionSpeedMultiplier',
      babycuddleintervalmultiplier: 'babyCuddleIntervalMultiplier',
      babycuddlegraceperiodmultiplier: 'babyCuddleGracePeriodMultiplier',
      babycuddleloseimprintqualityspeedmultiplier: 'babyCuddleLoseImprintQualitySpeedMultiplier',
      babyimprintingstatscalemultiplier: 'babyImprintingStatScaleMultiplier',
      babyimprintamountmultiplier: 'babyImprintAmountMultiplier',
      layeggintervalmultiplier: 'layEggIntervalMultiplier',
    };
    if (breedingNumKeys[keyLow]) {
      next.breeding.enabled = true;
      (next.breeding[breedingNumKeys[keyLow]] as number) = parseFloat(val) || 1;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Breeding');
      continue;
    }
    if (keyLow === 'allowanyonebabyimprintcuddle') {
      next.breeding.enabled = true;
      next.breeding.allowAnyoneBabyImprintCuddle = val.toLowerCase() === 'true';
      summary.importedOverrides++;
      bump(summary.breakdown, 'Breeding');
      continue;
    }

    // --- 4. HARVEST RATES ---
    if (keyLow === 'harvestamountmultiplier') {
      next.harvestGlobalMultiplier = parseFloat(val) || 1;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Harvest Rates');
      continue;
    }
    if (keyLow === 'harvestresourceitemamountclassmultipliers') {
      const t = parseTuple(val);
      const cls = unquote(t['classname']);
      const mult = parseFloat(t['multiplier'] || '1') || 1;
      if (cls) {
        const eng = engramByCls.get(cls.toLowerCase());
        const idx = next.harvestRates.findIndex((h) => h.itemCls.toLowerCase() === cls.toLowerCase());
        const item = { itemCls: eng?.cls || cls, itemLabel: eng?.label || cls, multiplier: mult };
        if (idx >= 0) next.harvestRates[idx] = item;
        else next.harvestRates.push(item);
        summary.importedOverrides++;
        bump(summary.breakdown, 'Harvest Rates');
        continue;
      }
    }

    // --- 5. STACK SIZES ---
    if (keyLow === 'itemstacksizemultiplier') {
      next.stackGlobalMultiplier = parseFloat(val) || 1;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Stack Sizes');
      continue;
    }
    if (keyLow === 'configoverrideitemmaxquantity') {
      const t = parseTuple(val);
      const cls = unquote(t['itemclassstring']);
      const qTuple = parseTuple(t['quantity'] || '');
      const maxQty = parseInt(qTuple['maxitemquantity'] || '100', 10) || 100;
      const ignoreMult = (qTuple['bignoremultiplier'] || '').toLowerCase() === 'true';
      if (cls) {
        const eng = engramByCls.get(cls.toLowerCase());
        const idx = next.stackSizes.findIndex((s) => s.itemCls.toLowerCase() === cls.toLowerCase());
        const item = {
          itemCls: eng?.cls || cls,
          itemLabel: eng?.label || cls,
          maxQuantity: maxQty,
          ignoreMultiplier: ignoreMult,
        };
        if (idx >= 0) next.stackSizes[idx] = item;
        else next.stackSizes.push(item);
        summary.importedOverrides++;
        bump(summary.breakdown, 'Stack Sizes');
        continue;
      }
    }

    // --- 6. SPOIL TIMERS ---
    if (keyLow === 'globalspoilingtimemultiplier') {
      next.globalSpoilMultiplier = parseFloat(val) || 1;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Spoil Timers');
      continue;
    }
    if (keyLow === 'configoverrideitemspoilduration') {
      const t = parseTuple(val);
      const cls = unquote(t['itemclassstring']);
      const mult = parseFloat(t['spoildurationmultiplier'] || '1') || 1;
      if (cls) {
        const eng = engramByCls.get(cls.toLowerCase());
        const idx = next.spoilTimers.findIndex((s) => s.itemCls.toLowerCase() === cls.toLowerCase());
        const item = { itemCls: eng?.cls || cls, itemLabel: eng?.label || cls, multiplier: mult };
        if (idx >= 0) next.spoilTimers[idx] = item;
        else next.spoilTimers.push(item);
        summary.importedOverrides++;
        bump(summary.breakdown, 'Spoil Timers');
        continue;
      }
    }

    // --- 7. CRAFTING COSTS ---
    if (keyLow === 'configoverrideitemcraftingcosts') {
      const t = parseTuple(val);
      const cls = unquote(t['itemclassstring']);
      const reqList = parseList(t['basecraftingresourcerequirements']);
      if (cls) {
        const eng = engramByCls.get(cls.toLowerCase());
        const ingredients = reqList
          .map((rawReq) => {
            const rt = parseTuple(rawReq);
            const rCls = unquote(rt['resourceitemtypestring']);
            if (!rCls) return null;
            const rEng = engramByCls.get(rCls.toLowerCase());
            return {
              resourceCls: rEng?.cls || rCls,
              resourceLabel: rEng?.label || rCls,
              quantity: parseFloat(rt['baseresourcerequirement'] || '1') || 1,
              exact: (rt['bcraftingrequireexactresourcetype'] || '').toLowerCase() === 'true',
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);
        const idx = next.craftingCosts.findIndex((c) => c.itemCls.toLowerCase() === cls.toLowerCase());
        const entry = { itemCls: eng?.cls || cls, itemLabel: eng?.label || cls, ingredients };
        if (idx >= 0) next.craftingCosts[idx] = entry;
        else next.craftingCosts.push(entry);
        summary.importedOverrides++;
        bump(summary.breakdown, 'Crafting Costs');
        continue;
      }
    }

    // --- 8. ENGRAM CONTROL ---
    if (keyLow === 'bautounlockallengrams') {
      next.engramAutoUnlockAll = val.toLowerCase() === 'true';
      summary.importedOverrides++;
      bump(summary.breakdown, 'Engram Control');
      continue;
    }
    if (keyLow === 'overridenamedengramentries') {
      const t = parseTuple(val);
      const entryStr = unquote(t['engramclassname']);
      if (entryStr) {
        const eng = engramByEntry.get(entryStr.toLowerCase());
        const idx = next.engrams.findIndex((e) => e.entryString.toLowerCase() === entryStr.toLowerCase());
        const item = {
          entryString: eng?.entry || entryStr,
          label: eng?.label || entryStr,
          hidden: (t['engramhidden'] || '').toLowerCase() === 'true',
          autoUnlock: false,
          removePreReq: (t['removeengramprereq'] || '').toLowerCase() === 'true',
          levelRequirement: t['engramlevelrequirement'] ? parseInt(t['engramlevelrequirement'], 10) : eng?.lvl ?? undefined,
          pointsCost: t['engrampointscost'] ? parseInt(t['engrampointscost'], 10) : eng?.pts ?? undefined,
        };
        if (idx >= 0) next.engrams[idx] = item;
        else next.engrams.push(item);
        summary.importedOverrides++;
        bump(summary.breakdown, 'Engram Control');
        continue;
      }
    }
    if (keyLow === 'engramentryautounlocks') {
      const t = parseTuple(val);
      const entryStr = unquote(t['engramclassname']);
      if (entryStr) {
        const eng = engramByEntry.get(entryStr.toLowerCase());
        const idx = next.engrams.findIndex((e) => e.entryString.toLowerCase() === entryStr.toLowerCase());
        const item = {
          entryString: eng?.entry || entryStr,
          label: eng?.label || entryStr,
          hidden: false,
          autoUnlock: true,
          removePreReq: false,
          levelRequirement: parseInt(t['leveltoautounlock'] || '1', 10) || 1,
          pointsCost: eng?.pts ?? undefined,
        };
        if (idx >= 0) next.engrams[idx] = item;
        else next.engrams.push(item);
        summary.importedOverrides++;
        bump(summary.breakdown, 'Engram Control');
        continue;
      }
    }

    // --- 9. EXPERIENCE & LEVELS ---
    const xpNumKeys: Record<string, keyof typeof next.experience> = {
      xpmultiplier: 'xpMultiplier',
      killxpmultiplier: 'killXpMultiplier',
      harvestxpmultiplier: 'harvestXpMultiplier',
      craftxpmultiplier: 'craftXpMultiplier',
      genericxpmultiplier: 'genericXpMultiplier',
      specialxpmultiplier: 'specialXpMultiplier',
      overridemaxexperiencepointsplayer: 'maxPlayerXp',
      overridemaxexperiencepointsdino: 'maxDinoXp',
    };
    if (xpNumKeys[keyLow]) {
      next.experience.enabled = true;
      (next.experience[xpNumKeys[keyLow]] as number) = parseFloat(val) || 1;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Experience & Levels');
      continue;
    }

    // --- 10. STAT MULTIPLIERS ---
    const statMatch = key.match(
      /^PerLevelStatsMultiplier_(Player|DinoWild|DinoTamed|DinoTamed_Add|DinoTamed_Affinity)\[(\d+)\]$/i
    );
    if (statMatch) {
      const catRaw = statMatch[1].toLowerCase();
      const idx = parseInt(statMatch[2], 10);
      if (idx >= 0 && idx < 12) {
        next.statMultipliers.enabled = true;
        const v = parseFloat(val) || 1;
        if (catRaw === 'player') next.statMultipliers.player[idx] = v;
        else if (catRaw === 'dinowild') next.statMultipliers.dinoWild[idx] = v;
        else if (catRaw === 'dinotamed') next.statMultipliers.dinoTamed[idx] = v;
        else if (catRaw === 'dinotamed_add') next.statMultipliers.dinoTamedAdd[idx] = v;
        else if (catRaw === 'dinotamed_affinity') next.statMultipliers.dinoTamedAffinity[idx] = v;
        summary.importedOverrides++;
        bump(summary.breakdown, 'Stat Multipliers');
        continue;
      }
    }

    // --- 11. STAT LIMITS ---
    const clampMatch = key.match(/^ItemStatClamps\[(\d+)\]$/i);
    if (clampMatch) {
      const idx = parseInt(clampMatch[1], 10);
      const v = (parseFloat(val) || 0) / 100;
      next.statLimits.enabled = true;
      if (idx === 1) next.statLimits.armorClamp = v;
      else if (idx === 2) next.statLimits.durabilityClamp = v;
      else if (idx === 3) next.statLimits.weaponDamageClamp = v;
      else if (idx === 6) next.statLimits.hypothermicClamp = v;
      else if (idx === 7) next.statLimits.hyperthermicClamp = v;
      summary.importedOverrides++;
      bump(summary.breakdown, 'Stat Limits');
      continue;
    }

    // --- 12. DINO ADJUSTMENTS ---
    if (
      keyLow === 'dinoclassdamagemultipliers' ||
      keyLow === 'dinoclassresistancemultipliers' ||
      keyLow === 'tameddinoclassdamagemultipliers' ||
      keyLow === 'tameddinoclassresistancemultipliers'
    ) {
      const t = parseTuple(val);
      const cls = unquote(t['classname']);
      const mult = parseFloat(t['multiplier'] || '1') || 1;
      if (cls) {
        const cr = creatureByCls.get(cls.toLowerCase());
        let existing = next.dinoAdjustments.find((d) => d.creatureCls.toLowerCase() === cls.toLowerCase());
        if (!existing) {
          existing = {
            creatureCls: cr?.cls || cls,
            creatureLabel: cr?.label || cls,
            wildDamage: 1,
            wildResistance: 1,
            tamedDamage: 1,
            tamedResistance: 1,
            preventTame: false,
          };
          next.dinoAdjustments.push(existing);
        }
        if (keyLow === 'dinoclassdamagemultipliers') existing.wildDamage = mult;
        else if (keyLow === 'dinoclassresistancemultipliers') existing.wildResistance = mult;
        else if (keyLow === 'tameddinoclassdamagemultipliers') existing.tamedDamage = mult;
        else if (keyLow === 'tameddinoclassresistancemultipliers') existing.tamedResistance = mult;
        summary.importedOverrides++;
        bump(summary.breakdown, 'Dino Adjustments');
        continue;
      }
    }
    if (keyLow === 'preventdinotameclassnames') {
      const cls = unquote(val);
      if (cls) {
        const cr = creatureByCls.get(cls.toLowerCase());
        let existing = next.dinoAdjustments.find((d) => d.creatureCls.toLowerCase() === cls.toLowerCase());
        if (!existing) {
          existing = {
            creatureCls: cr?.cls || cls,
            creatureLabel: cr?.label || cls,
            wildDamage: 1,
            wildResistance: 1,
            tamedDamage: 1,
            tamedResistance: 1,
            preventTame: true,
          };
          next.dinoAdjustments.push(existing);
        } else {
          existing.preventTame = true;
        }
        summary.importedOverrides++;
        bump(summary.breakdown, 'Dino Adjustments');
        continue;
      }
    }

    // --- 13. CREATURE SPAWNS ---
    if (
      keyLow === 'configaddnpcspawnentriescontainer' ||
      keyLow === 'configoverridenpcspawnentriescontainer' ||
      keyLow === 'configsubtractnpcspawnentriescontainer'
    ) {
      const t = parseTuple(val);
      const spCls = unquote(t['npcspawnentriescontainerclassstring']);
      if (spCls) {
        const mode: 'add' | 'replace' | 'subtract' =
          keyLow === 'configaddnpcspawnentriescontainer'
            ? 'add'
            : keyLow === 'configsubtractnpcspawnentriescontainer'
            ? 'subtract'
            : 'replace';
        const spDef = spawnByCls.get(spCls.toLowerCase());
        const npcEntries = parseList(t['npcspawnentries']);
        const npcLimits = parseList(t['npcspawnlimits']);
        const limitByCls = new Map<string, number>();
        for (const lim of npcLimits) {
          const lt = parseTuple(lim);
          const c = unquote(lt['npcclassstring']);
          if (c) limitByCls.set(c.toLowerCase(), parseFloat(lt['maxpercentageofdesirednumtoallow'] || '0.05') || 0.05);
        }
        const entries = npcEntries
          .map((rawE) => {
            const et = parseTuple(rawE);
            const strs = parseList(et['npcstospawnstrings']).map(unquote).filter(Boolean);
            const cCls = strs[0];
            if (!cCls) return null;
            const cr = creatureByCls.get(cCls.toLowerCase());
            return {
              creatureCls: cr?.cls || cCls,
              creatureLabel: cr?.label || unquote(et['anentryname']) || cCls,
              weight: parseFloat(et['entryweight'] || '0.1') || 0.1,
              maxPercentage: limitByCls.get(cCls.toLowerCase()) ?? 0.05,
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);

        next.spawnPoints.push({
          id: `imp_sp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          spawnPointCls: spDef?.cls || spCls,
          spawnPointLabel: spDef?.label || spCls,
          mode,
          entries,
        });
        summary.importedOverrides++;
        bump(summary.breakdown, 'Creature Spawns');
        continue;
      }
    }
    if (keyLow === 'dinospawnweightmultipliers') {
      const t = parseTuple(val);
      const tag = unquote(t['dinonametag']);
      if (tag) {
        const cr = creatureByTag.get(tag.toLowerCase());
        const idx = next.spawnWeights.findIndex((w) => w.dinoNameTag.toLowerCase() === tag.toLowerCase());
        const item = {
          dinoNameTag: tag,
          label: cr?.label || tag,
          spawnWeightMultiplier: parseFloat(t['spawnweightmultiplier'] || '1') || 1,
          overrideSpawnLimitPercentage: (t['overridespawnlimitpercentage'] || '').toLowerCase() === 'true',
          spawnLimitPercentage: parseFloat(t['spawnlimitpercentage'] || '0.1') || 0.1,
        };
        if (idx >= 0) next.spawnWeights[idx] = item;
        else next.spawnWeights.push(item);
        summary.importedOverrides++;
        bump(summary.breakdown, 'Creature Spawns');
        continue;
      }
    }

    // --- 14. LOOT DROPS (ConfigOverrideSupplyCrateItems) ---
    if (keyLow === 'configoverridesupplycrateitems') {
      const t = parseTuple(val);
      const crateCls = unquote(t['supplycrateclassstring']);
      if (crateCls) {
        const knownDrop = dropByCls.get(crateCls.toLowerCase());
        const rawSets = parseList(t['itemsets']);
        const itemSets: LootItemSet[] = rawSets.map((rawS, sIdx) => {
          const st = parseTuple(rawS);
          const rawEntries = parseList(st['itementries']);
          const entries: LootEntry[] = rawEntries.map((rawEn, eIdx) => {
            const et = parseTuple(rawEn);
            const clsStrings = parseList(et['itemclassstrings']).map(unquote).filter(Boolean);
            const weights = parseList(et['itemsweights']).map((w) => parseFloat(w) || 1);
            const items = clsStrings.map((c, ci) => {
              const eng = engramByCls.get(c.toLowerCase());
              return { engramId: eng ? eng.id : c, weight: weights[ci] ?? 1 };
            });
            return {
              id: `imp_ent_${Date.now()}_${sIdx}_${eIdx}_${Math.random().toString(36).slice(2, 5)}`,
              minQty: parseFloat(et['minquantity'] || '1') || 1,
              maxQty: parseFloat(et['maxquantity'] || '1') || 1,
              minQual: numToQualityTier(parseFloat(et['minquality'] || '0') || 0),
              maxQual: numToQualityTier(parseFloat(et['maxquality'] || '0') || 0),
              bpChance: parseFloat(et['chancetobeblueprintoverride'] || '0') || 0,
              weight: parseFloat(et['entryweight'] || '1') || 1,
              items,
            };
          });
          return {
            id: `imp_set_${Date.now()}_${sIdx}_${Math.random().toString(36).slice(2, 5)}`,
            label: unquote(st['setname']) || `Item Set ${sIdx + 1}`,
            minEntries: parseInt(st['minnumitems'] || '1', 10) || 1,
            maxEntries: parseInt(st['maxnumitems'] || '1', 10) || 1,
            weight: parseFloat(st['setweight'] || '1') || 1,
            preventDuplicates: (st['bitemsrandomwithoutreplacement'] || 'true').toLowerCase() === 'true',
            entries,
          };
        });

        const dropId = knownDrop?.id || `imp_drop_${crateCls}`;
        const override = {
          lootDropId: dropId,
          cls: knownDrop?.cls || crateCls,
          label: knownDrop?.label || crateCls,
          color: knownDrop?.color || 'Orange',
          mode: ((t['bappenditemsets'] || '').toLowerCase() === 'true' ? 'append' : 'replace') as 'append' | 'replace',
          minSets: parseInt(t['minitemsets'] || '1', 10) || 1,
          maxSets: parseInt(t['maxitemsets'] || '1', 10) || 1,
          preventDuplicates: (t['bsetsrandomwithoutreplacement'] || 'true').toLowerCase() === 'true',
          multMin: 1,
          multMax: 1,
          itemSets,
        };
        const idx = next.lootDrops.findIndex((d) => d.cls.toLowerCase() === crateCls.toLowerCase());
        if (idx >= 0) next.lootDrops[idx] = override;
        else next.lootDrops.push(override);
        summary.importedOverrides++;
        bump(summary.breakdown, 'Loot Drops');
        continue;
      }
    }

    // --- 15. GENERAL SETTINGS ---
    const def =
      optMap.get(`${currentFile.toLowerCase()}::${keyLow}`) ||
      optMap.get(`gameusersettings.ini::${keyLow}`) ||
      optMap.get(`game.ini::${keyLow}`);

    if (def) {
      next.generalSettings[`${def.file}::${def.header || ''}::${def.key}`] = val;
      summary.matchedOptions++;
      bump(summary.breakdown, 'General Settings');
    } else {
      if (currentFile === 'GameUserSettings.ini') unmatchedGus.push(line);
      else unmatchedGame.push(line);
      summary.unmatchedLines++;
    }
  }

  if (unmatchedGus.length > 0) {
    next.customGameUserSettings = [next.customGameUserSettings.trim(), ...unmatchedGus]
      .filter(Boolean)
      .join('\n');
    bump(summary.breakdown, 'Custom Config (GUS)');
  }
  if (unmatchedGame.length > 0) {
    next.customGameIni = [next.customGameIni.trim(), ...unmatchedGame].filter(Boolean).join('\n');
    bump(summary.breakdown, 'Custom Config (Game.ini)');
  }

  return { updated: next, summary };
}
