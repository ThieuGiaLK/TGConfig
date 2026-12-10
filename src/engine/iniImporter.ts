import { BeaconDataset, BeaconProject } from '../types/beacon';

export interface ImportSummary {
  matchedOptions: number;
  importedOverrides: number;
  unmatchedLines: number;
}

export function importIniIntoProject(
  project: BeaconProject,
  dataset: BeaconDataset | null,
  filename: string,
  content: string
): { updated: BeaconProject; summary: ImportSummary } {
  const next: BeaconProject = structuredClone(project);
  const summary: ImportSummary = { matchedOptions: 0, importedOverrides: 0, unmatchedLines: 0 };

  // Handle Palworld OptionSettings=(...)
  if (project.gameId === 'Palworld') {
    const match = content.match(/OptionSettings=\(([\s\S]*?)\)/);
    if (match) {
      const inner = match[1];
      const regex = /([A-Za-z0-9_]+)=("(?:[^"\\]|\\.)*"|[^,]+)/g;
      let m: RegExpExecArray | null;
      const optByKey = new Map((dataset?.configOptions || []).map((o) => [o.key.toLowerCase(), o]));
      while ((m = regex.exec(inner)) !== null) {
        const k = m[1];
        let v = m[2].trim();
        if (v.startsWith('"') && v.endsWith('"')) {
          v = v.slice(1, -1).replace(/\\"/g, '"');
        }
        const def = optByKey.get(k.toLowerCase());
        if (def) {
          next.generalSettings[`${def.file}::${def.header || ''}::${def.key}`] = v;
          summary.matchedOptions++;
        } else {
          summary.unmatchedLines++;
        }
      }
    }
    return { updated: next, summary };
  }

  // Handle 7DTD XML
  if (project.gameId === '7DaysToDie') {
    const regex = /<property\s+name="([^"]+)"\s+value="([^"]*)"/gi;
    const optByKey = new Map((dataset?.configOptions || []).map((o) => [o.key.toLowerCase(), o]));
    let m: RegExpExecArray | null;
    while ((m = regex.exec(content)) !== null) {
      const def = optByKey.get(m[1].toLowerCase());
      if (def) {
        next.generalSettings[`${def.file}::${def.header || ''}::${def.key}`] = m[2];
        summary.matchedOptions++;
      } else {
        summary.unmatchedLines++;
      }
    }
    return { updated: next, summary };
  }

  // Handle ARK / ARK:SA Game.ini & GameUserSettings.ini
  const optMap = new Map(
    (dataset?.configOptions || []).map((o) => [`${o.file.toLowerCase()}::${o.key.toLowerCase()}`, o])
  );
  const targetFile = filename.toLowerCase().includes('gameusersettings') ? 'GameUserSettings.ini' : 'Game.ini';
  const unmatched: string[] = [];

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith(';') || line.startsWith('#') || (line.startsWith('[') && line.endsWith(']'))) {
      continue;
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();

    // Check special structured editors first
    if (key === 'DifficultyOffset') {
      next.difficulty.enabled = true;
      next.difficulty.difficultyOffset = parseFloat(val) || 1;
      summary.importedOverrides++;
      continue;
    }
    if (key === 'OverrideOfficialDifficulty') {
      next.difficulty.enabled = true;
      next.difficulty.overrideOfficialDifficulty = parseFloat(val) || 5;
      summary.importedOverrides++;
      continue;
    }
    if (key === 'DayCycleSpeedScale') {
      next.dayCycle.enabled = true;
      next.dayCycle.dayCycleSpeedScale = parseFloat(val) || 1;
      summary.importedOverrides++;
      continue;
    }
    if (key === 'DayTimeSpeedScale') {
      next.dayCycle.enabled = true;
      next.dayCycle.dayTimeSpeedScale = parseFloat(val) || 1;
      summary.importedOverrides++;
      continue;
    }
    if (key === 'NightTimeSpeedScale') {
      next.dayCycle.enabled = true;
      next.dayCycle.nightTimeSpeedScale = parseFloat(val) || 1;
      summary.importedOverrides++;
      continue;
    }
    if (key === 'HarvestAmountMultiplier') {
      next.harvestGlobalMultiplier = parseFloat(val) || 1;
      summary.importedOverrides++;
      continue;
    }
    if (key === 'ItemStackSizeMultiplier') {
      next.stackGlobalMultiplier = parseFloat(val) || 1;
      summary.importedOverrides++;
      continue;
    }
    if (key === 'GlobalSpoilingTimeMultiplier') {
      next.globalSpoilMultiplier = parseFloat(val) || 1;
      summary.importedOverrides++;
      continue;
    }
    if (key === 'EggHatchSpeedMultiplier') {
      next.breeding.enabled = true;
      next.breeding.eggHatchSpeedMultiplier = parseFloat(val) || 1;
      summary.importedOverrides++;
      continue;
    }
    if (key === 'BabyMatureSpeedMultiplier') {
      next.breeding.enabled = true;
      next.breeding.babyMatureSpeedMultiplier = parseFloat(val) || 1;
      summary.importedOverrides++;
      continue;
    }
    if (key === 'MatingIntervalMultiplier') {
      next.breeding.enabled = true;
      next.breeding.matingIntervalMultiplier = parseFloat(val) || 1;
      summary.importedOverrides++;
      continue;
    }
    if (key === 'BabyCuddleIntervalMultiplier') {
      next.breeding.enabled = true;
      next.breeding.babyCuddleIntervalMultiplier = parseFloat(val) || 1;
      summary.importedOverrides++;
      continue;
    }

    // Match general config options
    const def =
      optMap.get(`${targetFile.toLowerCase()}::${key.toLowerCase()}`) ||
      optMap.get(`gameusersettings.ini::${key.toLowerCase()}`) ||
      optMap.get(`game.ini::${key.toLowerCase()}`);

    if (def) {
      next.generalSettings[`${def.file}::${def.header || ''}::${def.key}`] = val;
      summary.matchedOptions++;
    } else {
      unmatched.push(line);
      summary.unmatchedLines++;
    }
  }

  if (unmatched.length > 0) {
    if (targetFile === 'GameUserSettings.ini') {
      next.customGameUserSettings = [next.customGameUserSettings.trim(), ...unmatched].filter(Boolean).join('\n');
    } else {
      next.customGameIni = [next.customGameIni.trim(), ...unmatched].filter(Boolean).join('\n');
    }
  }

  return { updated: next, summary };
}
