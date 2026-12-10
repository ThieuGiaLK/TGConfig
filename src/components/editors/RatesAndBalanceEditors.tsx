import React, { useMemo, useState } from 'react';
import { BeaconDataset, BeaconProject, StatArray } from '../../types/beacon';
import { STAT_NAMES } from '../../engine/defaults';
import { Sun, Moon, Heart, Shield, Sparkles, Trash2, Search, Wand2 } from 'lucide-react';
import { SourceBadge, getSourceText, resolveExternalCreature } from '../SourceBadge';

interface Props {
  project: BeaconProject;
  dataset: BeaconDataset | null;
  onChange: (updater: (p: BeaconProject) => BeaconProject) => void;
}

function fmtDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const parts: string[] = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (d === 0 && h === 0) parts.push(`${s}s`);
  return parts.join(' ') || '0s';
}

// 1. BREEDING MULTIPLIERS EDITOR
export const BreedingMultipliersEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const b = project.breeding;
  const breedable = useMemo(
    () => (dataset?.creatures || []).filter((c) => c.mat && c.mat > 0),
    [dataset]
  );
  const [previewId, setPreviewId] = useState<string>(breedable[0]?.id || '');
  const previewCreature = breedable.find((c) => c.id === previewId) || breedable[0] || null;

  const setB = (patch: Partial<BeaconProject['breeding']>) =>
    onChange((p) => ({ ...p, breeding: { ...p.breeding, ...patch } }));

  const cuddleIntervalSec = (8 * 3600) * Math.max(0.001, b.babyCuddleIntervalMultiplier);
  const hatchSec = previewCreature?.inc ? previewCreature.inc / Math.max(0.01, b.eggHatchSpeedMultiplier) : 0;
  const matureSec = previewCreature?.mat ? previewCreature.mat / Math.max(0.01, b.babyMatureSpeedMultiplier) : 0;
  const numImprints = matureSec > 0 ? Math.floor(matureSec / cuddleIntervalSec) : 0;

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Breeding Multipliers</h2>
          <p className="text-sm text-slate-400">Tune mating, egg hatching, maturation, and imprinting with live creature timings.</p>
        </div>
        <label className="beacon-card px-3.5 py-2 flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={b.enabled}
            onChange={(e) => setB({ enabled: e.target.checked })}
            className="accent-violet-500 w-4 h-4"
          />
          <span className="text-xs font-medium text-white">Enable Breeding Overrides</span>
        </label>
      </div>

      {previewCreature && (
        <div className="beacon-card p-4 border-pink-500/30 bg-pink-500/[0.04] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-pink-300">
              <Heart className="w-4 h-4" /> Live Breeding Calculator
            </div>
            <select
              className="beacon-input text-xs w-64"
              value={previewCreature.id}
              onChange={(e) => setPreviewId(e.target.value)}
            >
              {breedable.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} {getSourceText(c.isOfficial, c.pack)}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#12151c] rounded-lg p-3 border border-[#242a38]">
              <div className="text-[11px] text-slate-400">Incubation / Gestation</div>
              <div className="text-base font-bold text-white mt-0.5">{fmtDuration(hatchSec)}</div>
            </div>
            <div className="bg-[#12151c] rounded-lg p-3 border border-[#242a38]">
              <div className="text-[11px] text-slate-400">Total Maturation</div>
              <div className="text-base font-bold text-white mt-0.5">{fmtDuration(matureSec)}</div>
            </div>
            <div className="bg-[#12151c] rounded-lg p-3 border border-[#242a38]">
              <div className="text-[11px] text-slate-400">Cuddle Interval</div>
              <div className="text-base font-bold text-white mt-0.5">{fmtDuration(cuddleIntervalSec)}</div>
            </div>
            <div className="bg-[#12151c] rounded-lg p-3 border border-[#242a38]">
              <div className="text-[11px] text-slate-400">Imprints Needed</div>
              <div className="text-base font-bold text-emerald-400 mt-0.5">
                {numImprints > 0 ? `${numImprints} (${Math.min(100, Math.round(100 / numImprints))}% ea)` : 'Not possible'}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="beacon-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { label: 'Mating Interval Multiplier', key: 'matingIntervalMultiplier', hint: 'Lower = breed more often' },
          { label: 'Mating Speed Multiplier', key: 'matingSpeedMultiplier', hint: 'Higher = faster mating bar' },
          { label: 'Egg Hatch Speed Multiplier', key: 'eggHatchSpeedMultiplier', hint: 'Higher = faster hatching/gestation' },
          { label: 'Baby Mature Speed Multiplier', key: 'babyMatureSpeedMultiplier', hint: 'Higher = faster growth to adult' },
          { label: 'Baby Food Consumption Multiplier', key: 'babyFoodConsumptionSpeedMultiplier', hint: 'Lower = babies eat less' },
          { label: 'Baby Cuddle Interval Multiplier', key: 'babyCuddleIntervalMultiplier', hint: 'Lower = shorter wait between imprints' },
          { label: 'Cuddle Grace Period Multiplier', key: 'babyCuddleGracePeriodMultiplier', hint: 'Higher = longer grace window' },
          { label: 'Imprint Stat Scale Multiplier', key: 'babyImprintingStatScaleMultiplier', hint: 'Higher = stronger imprint bonus' },
          { label: 'Imprint Amount Multiplier', key: 'babyImprintAmountMultiplier', hint: 'Higher = more % per cuddle' },
          { label: 'Lay Egg Interval Multiplier', key: 'layEggIntervalMultiplier', hint: 'Lower = more unfertilized eggs' },
        ].map((f) => (
          <div key={f.key} className="flex items-center justify-between gap-3 bg-[#12151c] p-3 rounded-lg border border-[#242a38]">
            <div>
              <div className="text-xs font-medium text-white">{f.label}</div>
              <div className="text-[11px] text-slate-500">{f.hint}</div>
            </div>
            <input
              type="number"
              step="0.1"
              min={0.001}
              className="beacon-input w-24 text-right font-mono text-xs"
              value={b[f.key as keyof typeof b] as number}
              onChange={(e) => setB({ enabled: true, [f.key]: parseFloat(e.target.value) || 1 })}
            />
          </div>
        ))}
        <label className="sm:col-span-2 flex items-center gap-2.5 p-3 rounded-lg bg-[#12151c] border border-[#242a38] cursor-pointer">
          <input
            type="checkbox"
            checked={b.allowAnyoneBabyImprintCuddle}
            onChange={(e) => setB({ enabled: true, allowAnyoneBabyImprintCuddle: e.target.checked })}
            className="accent-violet-500 w-4 h-4"
          />
          <span className="text-xs text-slate-200">Allow Anyone in Tribe to Imprint / Cuddle Babies</span>
        </label>
      </div>
    </div>
  );
};

// 2. DAY & NIGHT CYCLE EDITOR
export const DayCycleEditor: React.FC<Props> = ({ project, onChange }) => {
  const dc = project.dayCycle;
  const setDc = (patch: Partial<BeaconProject['dayCycle']>) =>
    onChange((p) => ({ ...p, dayCycle: { ...p.dayCycle, ...patch } }));

  // Base ARK day = 28m48s day + 19m12s night = 48m total at 1.0
  const dayMin = 28.8 / Math.max(0.01, dc.dayCycleSpeedScale * dc.dayTimeSpeedScale);
  const nightMin = 19.2 / Math.max(0.01, dc.dayCycleSpeedScale * dc.nightTimeSpeedScale);
  const totalMin = dayMin + nightMin;
  const dayPct = (dayMin / totalMin) * 100;

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Day & Night Cycle</h2>
          <p className="text-sm text-slate-400">Visualize and configure real-world duration of in-game daytime and nighttime.</p>
        </div>
        <label className="beacon-card px-3.5 py-2 flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={dc.enabled}
            onChange={(e) => setDc({ enabled: e.target.checked })}
            className="accent-violet-500 w-4 h-4"
          />
          <span className="text-xs font-medium text-white">Enable Day Cycle Overrides</span>
        </label>
      </div>

      <div className="beacon-card p-5 space-y-4">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="flex items-center gap-1.5 text-amber-300">
            <Sun className="w-4 h-4" /> Day: {dayMin.toFixed(1)} min ({dayPct.toFixed(0)}%)
          </span>
          <span className="text-slate-300">Total Full Day: {totalMin.toFixed(1)} min</span>
          <span className="flex items-center gap-1.5 text-indigo-300">
            <Moon className="w-4 h-4" /> Night: {nightMin.toFixed(1)} min ({(100 - dayPct).toFixed(0)}%)
          </span>
        </div>
        <div className="w-full h-4 rounded-full overflow-hidden flex bg-[#12151c] border border-[#2a3142]">
          <div style={{ width: `${dayPct}%` }} className="bg-gradient-to-r from-amber-500 to-yellow-400 transition-all" />
          <div style={{ width: `${100 - dayPct}%` }} className="bg-gradient-to-r from-indigo-700 to-slate-800 transition-all" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="block text-xs text-slate-400 mb-1">DayCycleSpeedScale</label>
            <input
              type="number"
              step="0.1"
              min={0.01}
              className="beacon-input w-full font-mono"
              value={dc.dayCycleSpeedScale}
              onChange={(e) => setDc({ enabled: true, dayCycleSpeedScale: parseFloat(e.target.value) || 1 })}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">DayTimeSpeedScale</label>
            <input
              type="number"
              step="0.1"
              min={0.01}
              className="beacon-input w-full font-mono"
              value={dc.dayTimeSpeedScale}
              onChange={(e) => setDc({ enabled: true, dayTimeSpeedScale: parseFloat(e.target.value) || 1 })}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">NightTimeSpeedScale</label>
            <input
              type="number"
              step="0.1"
              min={0.01}
              className="beacon-input w-full font-mono"
              value={dc.nightTimeSpeedScale}
              onChange={(e) => setDc({ enabled: true, nightTimeSpeedScale: parseFloat(e.target.value) || 1 })}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// 3. DIFFICULTY & LEVELS EDITOR
export const DifficultyEditor: React.FC<Props> = ({ project, onChange }) => {
  const df = project.difficulty;
  const setDf = (patch: Partial<BeaconProject['difficulty']>) =>
    onChange((p) => ({ ...p, difficulty: { ...p.difficulty, ...patch } }));

  const maxWild = Math.round(df.overrideOfficialDifficulty * 30);
  const maxTek = Math.round(maxWild * 1.2);
  const maxWyvern = Math.round(df.overrideOfficialDifficulty * 38);

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Difficulty & Wild Levels</h2>
          <p className="text-sm text-slate-400">Control maximum wild creature levels and global loot quality scaling.</p>
        </div>
        <label className="beacon-card px-3.5 py-2 flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={df.enabled}
            onChange={(e) => setDf({ enabled: e.target.checked })}
            className="accent-violet-500 w-4 h-4"
          />
          <span className="text-xs font-medium text-white">Enable Difficulty Overrides</span>
        </label>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="beacon-card p-4">
          <div className="text-xs text-slate-400">Max Wild Dino</div>
          <div className="text-2xl font-bold text-violet-400 mt-1">Lv. {maxWild}</div>
        </div>
        <div className="beacon-card p-4">
          <div className="text-xs text-slate-400">Max Tek Dino</div>
          <div className="text-2xl font-bold text-cyan-400 mt-1">Lv. {maxTek}</div>
        </div>
        <div className="beacon-card p-4">
          <div className="text-xs text-slate-400">Max Wyvern / Drake Egg</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">Lv. {maxWyvern}</div>
        </div>
      </div>

      <div className="beacon-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">DifficultyOffset (0.01 - 1.0)</label>
          <input
            type="number"
            step="0.1"
            min={0.01}
            max={1}
            className="beacon-input w-full font-mono"
            value={df.difficultyOffset}
            onChange={(e) => setDf({ enabled: true, difficultyOffset: parseFloat(e.target.value) || 1 })}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">OverrideOfficialDifficulty (5 = Lv 150)</label>
          <input
            type="number"
            step="1"
            min={1}
            className="beacon-input w-full font-mono"
            value={df.overrideOfficialDifficulty}
            onChange={(e) => setDf({ enabled: true, overrideOfficialDifficulty: parseFloat(e.target.value) || 5 })}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Supply Crate Loot Quality Multiplier</label>
          <input
            type="number"
            step="0.25"
            min={0.1}
            className="beacon-input w-full font-mono"
            value={df.supplyCrateLootQualityMultiplier}
            onChange={(e) =>
              setDf({ enabled: true, supplyCrateLootQualityMultiplier: parseFloat(e.target.value) || 1 })
            }
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Fishing Loot Quality Multiplier</label>
          <input
            type="number"
            step="0.25"
            min={0.1}
            className="beacon-input w-full font-mono"
            value={df.fishingLootQualityMultiplier}
            onChange={(e) => setDf({ enabled: true, fishingLootQualityMultiplier: parseFloat(e.target.value) || 1 })}
          />
        </div>
      </div>
    </div>
  );
};

// 4. EXPERIENCE & LEVELS EDITOR
export const ExperienceEditor: React.FC<Props> = ({ project, onChange }) => {
  const ex = project.experience;
  const [wizMaxLvl, setWizMaxLvl] = useState(105);
  const [wizBaseEp, setWizBaseEp] = useState(25);

  const setEx = (patch: Partial<BeaconProject['experience']>) =>
    onChange((p) => ({ ...p, experience: { ...p.experience, ...patch } }));

  const generatePlayerCurve = () => {
    const levels: { xp: number; engramPoints: number }[] = [];
    for (let i = 0; i < wizMaxLvl; i++) {
      const xp = Math.round(10 * Math.pow(i + 1, 2.35));
      levels.push({ xp, engramPoints: wizBaseEp });
    }
    setEx({ enabled: true, playerLevels: levels, maxPlayerXp: levels[levels.length - 1]?.xp + 100 });
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Experience & Levels</h2>
          <p className="text-sm text-slate-400">Configure XP multipliers and custom player/dino level ramps.</p>
        </div>
        <label className="beacon-card px-3.5 py-2 flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={ex.enabled}
            onChange={(e) => setEx({ enabled: e.target.checked })}
            className="accent-violet-500 w-4 h-4"
          />
          <span className="text-xs font-medium text-white">Enable XP Overrides</span>
        </label>
      </div>

      <div className="beacon-card p-5 grid grid-cols-2 sm:grid-cols-3 gap-4">
        {[
          { label: 'Global XP Multiplier', key: 'xpMultiplier' },
          { label: 'Kill XP Multiplier', key: 'killXpMultiplier' },
          { label: 'Harvest XP Multiplier', key: 'harvestXpMultiplier' },
          { label: 'Craft XP Multiplier', key: 'craftXpMultiplier' },
          { label: 'Generic XP Multiplier', key: 'genericXpMultiplier' },
          { label: 'Special XP Multiplier', key: 'specialXpMultiplier' },
        ].map((f) => (
          <div key={f.key}>
            <label className="block text-xs text-slate-400 mb-1">{f.label}</label>
            <input
              type="number"
              step="0.5"
              min={0.1}
              className="beacon-input w-full font-mono"
              value={ex[f.key as keyof typeof ex] as number}
              onChange={(e) => setEx({ enabled: true, [f.key]: parseFloat(e.target.value) || 1 })}
            />
          </div>
        ))}
      </div>

      <div className="beacon-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-white flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-violet-400" /> Player Level Curve Wizard
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={10}
              max={300}
              className="beacon-input w-20 text-xs"
              value={wizMaxLvl}
              onChange={(e) => setWizMaxLvl(Math.max(10, parseInt(e.target.value, 10) || 105))}
              title="Max Player Levels"
            />
            <span className="text-xs text-slate-400">lvls ·</span>
            <input
              type="number"
              min={1}
              className="beacon-input w-20 text-xs"
              value={wizBaseEp}
              onChange={(e) => setWizBaseEp(Math.max(1, parseInt(e.target.value, 10) || 25))}
              title="Engram Points Per Level"
            />
            <span className="text-xs text-slate-400">EP/lvl</span>
            <button onClick={generatePlayerCurve} className="beacon-btn beacon-btn-primary text-xs">
              Generate Curve
            </button>
            {ex.playerLevels.length > 0 && (
              <button
                onClick={() => setEx({ playerLevels: [], maxPlayerXp: 0 })}
                className="beacon-btn beacon-btn-danger text-xs"
              >
                Clear
              </button>
            )}
          </div>
        </div>
        {ex.playerLevels.length > 0 && (
          <div className="text-xs text-emerald-400">
            Generated {ex.playerLevels.length} player levels (Max XP:{' '}
            {ex.playerLevels[ex.playerLevels.length - 1].xp.toLocaleString()}, Total EP:{' '}
            {ex.playerLevels.reduce((a, b) => a + b.engramPoints, 0).toLocaleString()}).
          </div>
        )}
      </div>
    </div>
  );
};

// 5. STAT MULTIPLIERS EDITOR
export const StatMultipliersEditor: React.FC<Props> = ({ project, onChange }) => {
  const sm = project.statMultipliers;

  const updateCell = (
    cat: 'player' | 'dinoWild' | 'dinoTamed' | 'dinoTamedAdd' | 'dinoTamedAffinity',
    idx: number,
    val: number
  ) => {
    onChange((p) => {
      const nextArr = [...p.statMultipliers[cat]] as StatArray;
      nextArr[idx] = val;
      return {
        ...p,
        statMultipliers: { ...p.statMultipliers, enabled: true, [cat]: nextArr },
      };
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Stat Multipliers</h2>
          <p className="text-sm text-slate-400">Adjust per-level stat gains for Players, Wild Dinos, and Tamed Dinos.</p>
        </div>
        <label className="beacon-card px-3.5 py-2 flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={sm.enabled}
            onChange={(e) =>
              onChange((p) => ({ ...p, statMultipliers: { ...p.statMultipliers, enabled: e.target.checked } }))
            }
            className="accent-violet-500 w-4 h-4"
          />
          <span className="text-xs font-medium text-white">Enable Stat Multipliers</span>
        </label>
      </div>

      <div className="beacon-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#12151c] text-slate-400 border-b border-[#262c3b]">
            <tr>
              <th className="py-2.5 px-3">Stat</th>
              <th className="py-2.5 px-3">Player</th>
              <th className="py-2.5 px-3">Wild Dino</th>
              <th className="py-2.5 px-3">Tamed Dino</th>
              <th className="py-2.5 px-3">Tamed Add</th>
              <th className="py-2.5 px-3">Tamed Affinity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#222836]">
            {STAT_NAMES.map((name, idx) => (
              <tr key={name} className="hover:bg-[#1c202b]">
                <td className="py-2 px-3 font-medium text-white">
                  <span className="text-slate-500 font-mono mr-2">[{idx}]</span>
                  {name}
                </td>
                {(['player', 'dinoWild', 'dinoTamed', 'dinoTamedAdd', 'dinoTamedAffinity'] as const).map((cat) => (
                  <td key={cat} className="py-2 px-3">
                    <input
                      type="number"
                      step="0.25"
                      className={`beacon-input w-20 text-right font-mono text-xs py-1 ${
                        sm[cat][idx] !== 1 ? 'border-violet-500/60 text-violet-300' : ''
                      }`}
                      value={sm[cat][idx]}
                      onChange={(e) => updateCell(cat, idx, parseFloat(e.target.value) || 0)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 6. STAT LIMITS EDITOR
export const StatLimitsEditor: React.FC<Props> = ({ project, onChange }) => {
  const sl = project.statLimits;
  const setSl = (patch: Partial<BeaconProject['statLimits']>) =>
    onChange((p) => ({ ...p, statLimits: { ...p.statLimits, ...patch } }));

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">Stat Limits (Item Clamps)</h2>
          <p className="text-sm text-slate-400">Cap maximum armor, weapon damage, durability, and insulation (0 = unlimited).</p>
        </div>
        <label className="beacon-card px-3.5 py-2 flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={sl.enabled}
            onChange={(e) => setSl({ enabled: e.target.checked })}
            className="accent-violet-500 w-4 h-4"
          />
          <span className="text-xs font-medium text-white">Enable Stat Limits</span>
        </label>
      </div>

      <div className="beacon-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { label: 'Max Armor Clamp (e.g. 124 for saddles / 496 flak)', key: 'armorClamp' },
          { label: 'Max Weapon Damage % (e.g. 298)', key: 'weaponDamageClamp' },
          { label: 'Max Durability Clamp', key: 'durabilityClamp' },
          { label: 'Max Hypothermic Insulation', key: 'hypothermicClamp' },
          { label: 'Max Hyperthermic Insulation', key: 'hyperthermicClamp' },
        ].map((f) => (
          <div key={f.key}>
            <label className="block text-xs text-slate-400 mb-1">{f.label}</label>
            <input
              type="number"
              min={0}
              className="beacon-input w-full font-mono"
              value={sl[f.key as keyof typeof sl] as number}
              onChange={(e) => setSl({ enabled: true, [f.key]: parseFloat(e.target.value) || 0 })}
            />
          </div>
        ))}
      </div>
    </div>
  );
};

// 7. DINO ADJUSTMENTS EDITOR
export const DinoAdjustmentsEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const [search, setSearch] = useState('');
  const creatures = dataset?.creatures || [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return creatures.filter((c) => c.label.toLowerCase().includes(q) || c.cls.toLowerCase().includes(q)).slice(0, 30);
  }, [creatures, search]);

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold text-white">Dino Adjustments</h2>
        <p className="text-sm text-slate-400">
          Tune per-creature wild/tamed damage, resistance, or disable taming (<code className="text-violet-300">PreventDinoTameClassNames</code>).
        </p>
      </div>

      <div className="beacon-card p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="beacon-input w-full pl-9 text-xs"
            placeholder="Search creature to adjust (e.g. Giganotosaurus, Rex, Shadowmane, Carcharodontosaurus)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {search.trim() && (
          <div className="max-h-44 overflow-y-auto bg-[#12151c] border border-[#262c3b] rounded-lg p-1 space-y-0.5">
            {(() => {
              const res = resolveExternalCreature(search, creatures);
              if (!res) return null;
              return (
                <button
                  onClick={() => {
                    if (!project.dinoAdjustments.some((d) => d.creatureCls === res.cls)) {
                      onChange((p) => ({
                        ...p,
                        dinoAdjustments: [
                          ...p.dinoAdjustments,
                          {
                            creatureCls: res.cls,
                            creatureLabel: res.label,
                            wildDamage: 1,
                            wildResistance: 1,
                            tamedDamage: 1,
                            tamedResistance: 1,
                            preventTame: false,
                          },
                        ],
                      }));
                    }
                    setSearch('');
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-xs flex items-center justify-between gap-2 cursor-pointer mb-1 ${
                    res.found
                      ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/25'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <span>{res.found ? `✓ Có trong DB: ${res.label}` : `+ Thêm trực tiếp mã thú ngoài: ${res.cls}`}</span>
                    {res.found && <SourceBadge isOfficial={res.isOfficial} pack={res.pack} />}
                  </span>
                </button>
              );
            })()}
            {filtered.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  if (!project.dinoAdjustments.some((d) => d.creatureCls === c.cls)) {
                    onChange((p) => ({
                      ...p,
                      dinoAdjustments: [
                        ...p.dinoAdjustments,
                        {
                          creatureCls: c.cls,
                          creatureLabel: c.label,
                          wildDamage: 1,
                          wildResistance: 1,
                          tamedDamage: 1,
                          tamedResistance: 1,
                          preventTame: false,
                        },
                      ],
                    }));
                  }
                  setSearch('');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded text-xs hover:bg-violet-600/20 text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate">{c.label}</span>
                  <SourceBadge isOfficial={c.isOfficial} pack={c.pack} />
                </span>
                <span className="text-[10px] font-mono text-slate-500 shrink-0">{c.cls}</span>
              </button>
            ))}
          </div>
        )}

        <div className="space-y-2">
          {project.dinoAdjustments.map((da, idx) => (
            <div key={da.creatureCls} className="p-3 rounded-lg bg-[#12151c] border border-[#242a38] space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-white">{da.creatureLabel}</div>
                  <div className="text-[10px] font-mono text-slate-500">{da.creatureCls}</div>
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-xs text-red-300 flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={da.preventTame}
                      onChange={(e) =>
                        onChange((p) => ({
                          ...p,
                          dinoAdjustments: p.dinoAdjustments.map((x, i) =>
                            i === idx ? { ...x, preventTame: e.target.checked } : x
                          ),
                        }))
                      }
                      className="accent-red-500"
                    />
                    Prevent Taming
                  </label>
                  <button
                    onClick={() =>
                      onChange((p) => ({ ...p, dinoAdjustments: p.dinoAdjustments.filter((_, i) => i !== idx) }))
                    }
                    className="text-slate-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { label: 'Wild Damage', key: 'wildDamage' },
                  { label: 'Wild Resistance', key: 'wildResistance' },
                  { label: 'Tamed Damage', key: 'tamedDamage' },
                  { label: 'Tamed Resistance', key: 'tamedResistance' },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-[10px] text-slate-500">{f.label}</label>
                    <input
                      type="number"
                      step="0.1"
                      className="beacon-input w-full text-xs py-1 font-mono"
                      value={da[f.key as keyof typeof da] as number}
                      onChange={(e) =>
                        onChange((p) => ({
                          ...p,
                          dinoAdjustments: p.dinoAdjustments.map((x, i) =>
                            i === idx ? { ...x, [f.key]: parseFloat(e.target.value) || 1 } : x
                          ),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
          {project.dinoAdjustments.length === 0 && (
            <div className="text-center text-xs text-slate-500 py-8 flex flex-col items-center gap-1.5">
              <Shield className="w-6 h-6 opacity-40" />
              Search any creature above to customize its damage, resistance, or taming rules.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
