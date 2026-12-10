import { BeaconDataset, ConfigOptionDef, CustomModPack, GameId, ModPackData } from '../types/beacon';
import { GAME_META } from './defaults';

const cache = new Map<GameId, BeaconDataset>();
const modCache = new Map<string, ModPackData>();

const EXTRA_7DTD_OPTIONS: ConfigOptionDef[] = [
  { id: 'sdtd-name', label: 'Server Name', file: 'serverconfig.xml', key: 'ServerName', type: 'Text', default: 'My Game Host', desc: 'Whatever you want the name of the server to be.', group: 'Server Identity' },
  { id: 'sdtd-desc', label: 'Server Description', file: 'serverconfig.xml', key: 'ServerDescription', type: 'Text', default: 'A 7 Days to Die server', desc: 'Whatever you want the server description to be.', group: 'Server Identity' },
  { id: 'sdtd-pass', label: 'Server Password', file: 'serverconfig.xml', key: 'ServerPassword', type: 'Text', default: '', desc: 'Password to gain entry to the server.', group: 'Server Identity' },
  { id: 'sdtd-port', label: 'Server Port', file: 'serverconfig.xml', key: 'ServerPort', type: 'Numeric', default: '26900', desc: 'Port you want the server to listen on.', group: 'Network' },
  { id: 'sdtd-maxp', label: 'Max Player Count', file: 'serverconfig.xml', key: 'ServerMaxPlayerCount', type: 'Numeric', default: '8', desc: 'Maximum concurrent players.', group: 'Network' },
  { id: 'sdtd-world', label: 'Game World', file: 'serverconfig.xml', key: 'GameWorld', type: 'Text', default: 'Navezgane', desc: 'RWG, Navezgane, or Pregen map name.', group: 'World' },
  { id: 'sdtd-seed', label: 'World Gen Seed', file: 'serverconfig.xml', key: 'WorldGenSeed', type: 'Text', default: 'MySeed', desc: 'Seed for random world generation.', group: 'World' },
  { id: 'sdtd-size', label: 'World Gen Size', file: 'serverconfig.xml', key: 'WorldGenSize', type: 'Numeric', default: '6144', desc: 'Width and height of generated world (2048-10240).', group: 'World' },
  { id: 'sdtd-diff', label: 'Game Difficulty', file: 'serverconfig.xml', key: 'GameDifficulty', type: 'Numeric', default: '1', desc: '0 - 5, 0=easiest, 5=hardest.', group: 'Gameplay' },
  { id: 'sdtd-daylen', label: 'Day Night Length (min)', file: 'serverconfig.xml', key: 'DayNightLength', type: 'Numeric', default: '60', desc: 'Real time minutes per in-game day.', group: 'Gameplay' },
  { id: 'sdtd-daylight', label: 'Day Light Length (hrs)', file: 'serverconfig.xml', key: 'DayLightLength', type: 'Numeric', default: '18', desc: 'In-game hours the sun shines per day.', group: 'Gameplay' },
  { id: 'sdtd-xp', label: 'XP Multiplier (%)', file: 'serverconfig.xml', key: 'XPMultiplier', type: 'Numeric', default: '100', desc: 'XP gain multiplier percentage.', group: 'Gameplay' },
  { id: 'sdtd-loot', label: 'Loot Abundance (%)', file: 'serverconfig.xml', key: 'LootAbundance', type: 'Numeric', default: '100', desc: 'Percentage of loot spawned.', group: 'Loot & Zombies' },
  { id: 'sdtd-lootresp', label: 'Loot Respawn Days', file: 'serverconfig.xml', key: 'LootRespawnDays', type: 'Numeric', default: '7', desc: 'Days before loot respawns (-1 disables).', group: 'Loot & Zombies' },
  { id: 'sdtd-bmfreq', label: 'Blood Moon Frequency', file: 'serverconfig.xml', key: 'BloodMoonFrequency', type: 'Numeric', default: '7', desc: 'How often blood moons occur in days.', group: 'Loot & Zombies' },
  { id: 'sdtd-bmenemy', label: 'Blood Moon Enemy Count', file: 'serverconfig.xml', key: 'BloodMoonEnemyCount', type: 'Numeric', default: '8', desc: 'Zombies alive per player during blood moon.', group: 'Loot & Zombies' },
  { id: 'sdtd-maxz', label: 'Max Spawned Zombies', file: 'serverconfig.xml', key: 'MaxSpawnedZombies', type: 'Numeric', default: '64', desc: 'Maximum concurrent zombies world-wide.', group: 'Loot & Zombies' },
  { id: 'sdtd-dropdeath', label: 'Drop On Death', file: 'serverconfig.xml', key: 'DropOnDeath', type: 'Numeric', default: '1', desc: '0=nothing, 1=everything, 2=toolbelt, 3=backpack, 4=delete all.', group: 'Gameplay' },
  { id: 'sdtd-eac', label: 'EAC Enabled', file: 'serverconfig.xml', key: 'EACEnabled', type: 'Boolean', default: 'true', desc: 'Enables EasyAntiCheat.', group: 'Security' },
  { id: 'sdtd-telnet', label: 'Telnet Enabled', file: 'serverconfig.xml', key: 'TelnetEnabled', type: 'Boolean', default: 'true', desc: 'Enable/Disable telnet interface.', group: 'Security' },
];

export async function loadGameDataset(gameId: GameId): Promise<BeaconDataset> {
  const existing = cache.get(gameId);
  if (existing) return existing;

  const res = await fetch(GAME_META[gameId].dataFile);
  if (!res.ok) {
    throw new Error(`Failed to load Beacon dataset for ${gameId} (${res.status})`);
  }
  const data: BeaconDataset = await res.json();

  if (gameId === '7DaysToDie') {
    const existingKeys = new Set(data.configOptions.map((c) => c.key));
    for (const opt of EXTRA_7DTD_OPTIONS) {
      if (!existingKeys.has(opt.key)) {
        data.configOptions.push(opt);
      }
    }
    data.configOptions.sort((a, b) => (a.group || '').localeCompare(b.group || '') || a.label.localeCompare(b.label));
  }

  cache.set(gameId, data);
  return data;
}

export async function loadModPack(gameId: GameId, modId: string): Promise<ModPackData | null> {
  const key = `${gameId}::${modId}`;
  const cached = modCache.get(key);
  if (cached) return cached;
  try {
    const res = await fetch(`./data/mods/${gameId}/${modId}.json`);
    if (!res.ok) return null;
    const data: ModPackData = await res.json();
    modCache.set(key, data);
    return data;
  } catch {
    return null;
  }
}

export function mergeDatasetWithMods(
  base: BeaconDataset,
  loadedMods: ModPackData[],
  customMods: CustomModPack[]
): BeaconDataset {
  const creatures = [...(base.creatures || [])];
  const engrams = [...(base.engrams || [])];
  const lootDrops = [...(base.lootDrops || [])];
  const spawnPoints = [...(base.spawnPoints || [])];

  const seenCr = new Set(creatures.map((c) => c.id));
  const seenEn = new Set(engrams.map((e) => e.id));
  const seenLd = new Set(lootDrops.map((l) => l.id));
  const seenSp = new Set(spawnPoints.map((s) => s.id));

  for (const mod of loadedMods) {
    for (const c of mod.creatures || []) {
      if (!seenCr.has(c.id)) {
        seenCr.add(c.id);
        creatures.push({ ...c, pack: mod.name, isOfficial: false });
      }
    }
    for (const e of mod.engrams || []) {
      if (!seenEn.has(e.id)) {
        seenEn.add(e.id);
        engrams.push({ ...e, pack: mod.name, isOfficial: false });
      }
    }
    for (const l of mod.lootDrops || []) {
      if (!seenLd.has(l.id)) {
        seenLd.add(l.id);
        lootDrops.push({ ...l, pack: mod.name, isOfficial: false });
      }
    }
    for (const s of mod.spawnPoints || []) {
      if (!seenSp.has(s.id)) {
        seenSp.add(s.id);
        spawnPoints.push({ ...s, pack: mod.name, isOfficial: false });
      }
    }
  }

  for (const cm of customMods) {
    if (!cm.enabled) continue;
    for (const c of cm.creatures || []) {
      if (!seenCr.has(c.id)) {
        seenCr.add(c.id);
        creatures.push({ ...c, pack: cm.name, isOfficial: false });
      }
    }
    for (const e of cm.engrams || []) {
      if (!seenEn.has(e.id)) {
        seenEn.add(e.id);
        engrams.push({ ...e, pack: cm.name, isOfficial: false });
      }
    }
  }

  creatures.sort((a, b) => a.label.localeCompare(b.label));
  engrams.sort((a, b) => a.label.localeCompare(b.label));
  lootDrops.sort((a, b) => a.label.localeCompare(b.label));
  spawnPoints.sort((a, b) => a.label.localeCompare(b.label));

  return {
    ...base,
    creatures,
    engrams,
    lootDrops,
    spawnPoints,
  };
}
