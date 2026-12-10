import React, { useMemo, useState } from 'react';
import { BeaconDataset, BeaconProject, SpawnPointOverride, SpawnWeightOverride } from '../../types/beacon';
import { Plus, Trash2, Search, Bug } from 'lucide-react';
import { SourceBadge, resolveExternalCreature } from '../SourceBadge';

interface Props {
  project: BeaconProject;
  dataset: BeaconDataset | null;
  onChange: (updater: (p: BeaconProject) => BeaconProject) => void;
}

export const CreatureSpawnsEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const [tab, setTab] = useState<'points' | 'weights'>('points');
  const [spSearch, setSpSearch] = useState('');
  const [crSearch, setCrSearch] = useState('');
  const [activeSpId, setActiveSpId] = useState<string | null>(project.spawnPoints[0]?.id || null);

  const allSpawnPoints = dataset?.spawnPoints || [];
  const allCreatures = dataset?.creatures || [];

  const filteredSpawnPoints = useMemo(() => {
    const q = spSearch.trim().toLowerCase();
    return allSpawnPoints
      .filter((s) => !q || s.label.toLowerCase().includes(q) || s.cls.toLowerCase().includes(q))
      .slice(0, 35);
  }, [allSpawnPoints, spSearch]);

  const filteredCreatures = useMemo(() => {
    const q = crSearch.trim().toLowerCase();
    return allCreatures
      .filter(
        (c) =>
          !q ||
          c.label.toLowerCase().includes(q) ||
          c.cls.toLowerCase().includes(q) ||
          (c.tag || '').toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [allCreatures, crSearch]);

  const activeSp = project.spawnPoints.find((s) => s.id === activeSpId) || project.spawnPoints[0] || null;

  const addSpawnPoint = (cls: string, label: string) => {
    const newSp: SpawnPointOverride = {
      id: `sp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      spawnPointCls: cls,
      spawnPointLabel: label,
      mode: 'add',
      entries: [],
    };
    onChange((p) => ({ ...p, spawnPoints: [...p.spawnPoints, newSp] }));
    setActiveSpId(newSp.id);
    setSpSearch('');
  };

  const addCreatureToSpawnPoint = (creatureCls: string, creatureLabel: string) => {
    if (!activeSp) return;
    onChange((p) => ({
      ...p,
      spawnPoints: p.spawnPoints.map((s) =>
        s.id === activeSp.id
          ? {
              ...s,
              entries: [...s.entries, { creatureCls, creatureLabel, weight: 0.1, maxPercentage: 0.05 }],
            }
          : s
      ),
    }));
  };

  const addSpawnWeight = (dinoNameTag: string, label: string) => {
    if (!dinoNameTag) return;
    if (project.spawnWeights.some((w) => w.dinoNameTag === dinoNameTag)) return;
    const sw: SpawnWeightOverride = {
      dinoNameTag,
      label,
      spawnWeightMultiplier: 1.0,
      overrideSpawnLimitPercentage: false,
      spawnLimitPercentage: 0.1,
    };
    onChange((p) => ({ ...p, spawnWeights: [...p.spawnWeights, sw] }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Creature Spawns</h2>
          <p className="text-sm text-slate-400">
            Add, replace, or remove creatures in spawn containers, or tune global spawn weights & replacements.
          </p>
        </div>
        <div className="flex gap-1.5 bg-[#12151c] p-1 rounded-lg border border-[#262c3b]">
          <button
            onClick={() => setTab('points')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              tab === 'points' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Spawn Containers ({project.spawnPoints.length})
          </button>
          <button
            onClick={() => setTab('weights')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              tab === 'weights' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Spawn Weights & Replacements ({project.spawnWeights.length})
          </button>
        </div>
      </div>

      {tab === 'points' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 beacon-card p-3 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                className="beacon-input w-full pl-8 text-xs"
                placeholder={`Add from ${allSpawnPoints.length} spawn containers...`}
                value={spSearch}
                onChange={(e) => setSpSearch(e.target.value)}
              />
            </div>

            {spSearch.trim() && (
              <div className="max-h-44 overflow-y-auto space-y-1 border-b border-[#262c3b] pb-2">
                {filteredSpawnPoints.map((sp) => (
                  <button
                    key={sp.id}
                    onClick={() => addSpawnPoint(sp.cls, sp.label)}
                    className="w-full text-left px-2 py-1.5 rounded text-xs hover:bg-violet-600/20 text-slate-200 flex items-center justify-between cursor-pointer"
                  >
                    <span className="truncate">{sp.label}</span>
                    <Plus className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-1.5 max-h-[460px] overflow-y-auto">
              {project.spawnPoints.map((sp) => (
                <div
                  key={sp.id}
                  onClick={() => setActiveSpId(sp.id)}
                  className={`p-2.5 rounded-lg cursor-pointer flex items-center justify-between ${
                    activeSp?.id === sp.id
                      ? 'bg-violet-600/20 border border-violet-500/50 text-white'
                      : 'bg-[#12151c] border border-[#242a38] text-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{sp.spawnPointLabel}</div>
                    <div className="text-[10px] text-slate-500">
                      {sp.mode.toUpperCase()} · {sp.entries.length} creatures
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange((p) => ({ ...p, spawnPoints: p.spawnPoints.filter((x) => x.id !== sp.id) }));
                    }}
                    className="text-slate-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {project.spawnPoints.length === 0 && (
                <div className="text-center text-xs text-slate-500 py-8">
                  Type above to add an official spawn container (e.g. Beach, Redwoods, Mountain, Snow).
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-8 beacon-card p-4 space-y-4">
            {activeSp ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262c3b] pb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{activeSp.spawnPointLabel}</h3>
                    <div className="text-[11px] font-mono text-slate-500">{activeSp.spawnPointCls}</div>
                  </div>
                  <select
                    className="beacon-input text-xs"
                    value={activeSp.mode}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        spawnPoints: p.spawnPoints.map((s) =>
                          s.id === activeSp.id ? { ...s, mode: e.target.value as 'add' | 'replace' | 'subtract' } : s
                        ),
                      }))
                    }
                  >
                    <option value="add">Add Creatures (ConfigAddNPCSpawnEntriesContainer)</option>
                    <option value="replace">Replace Container (ConfigOverrideNPCSpawnEntriesContainer)</option>
                    <option value="subtract">Remove Creatures (ConfigSubtractNPCSpawnEntriesContainer)</option>
                  </select>
                </div>

                <div>
                  <input
                    type="text"
                    className="beacon-input w-full text-xs"
                    placeholder={`Tìm ${allCreatures.length} thú hoặc dán mã ClassString/Blueprint bên ngoài rồi bấm Enter...`}
                    value={crSearch}
                    onChange={(e) => setCrSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && crSearch.trim()) {
                        const res = resolveExternalCreature(crSearch, allCreatures);
                        if (res) {
                          addCreatureToSpawnPoint(res.cls, res.label);
                          setCrSearch('');
                        }
                      }
                    }}
                  />
                  {crSearch.trim() && (
                    <div className="mt-1.5 max-h-40 overflow-y-auto bg-[#12151c] border border-[#262c3b] rounded-lg p-1 space-y-0.5">
                      {(() => {
                        const res = resolveExternalCreature(crSearch, allCreatures);
                        if (!res) return null;
                        return (
                          <button
                            onClick={() => {
                              addCreatureToSpawnPoint(res.cls, res.label);
                              setCrSearch('');
                            }}
                            className={`w-full text-left px-2 py-1.5 rounded text-xs flex items-center justify-between gap-2 cursor-pointer mb-1 ${
                              res.found
                                ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/25'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 truncate">
                              <span>
                                {res.found ? `✓ Có trong DB: ${res.label}` : `+ Dùng mã ngoài: ${res.cls}`}
                              </span>
                              {res.found && <SourceBadge isOfficial={res.isOfficial} pack={res.pack} />}
                            </span>
                          </button>
                        );
                      })()}
                      {filteredCreatures.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => {
                            addCreatureToSpawnPoint(c.cls, c.label);
                            setCrSearch('');
                          }}
                          className="w-full text-left px-2 py-1 rounded text-xs hover:bg-violet-600/20 text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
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
                </div>

                <div className="space-y-2">
                  {activeSp.entries.map((en, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-[#12151c] border border-[#242a38] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-white">{en.creatureLabel}</div>
                        <div className="text-[10px] font-mono text-slate-500">{en.creatureCls}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-500">Weight</label>
                          <input
                            type="number"
                            step="0.01"
                            className="beacon-input w-20 text-xs py-1"
                            value={en.weight}
                            onChange={(e) =>
                              onChange((p) => ({
                                ...p,
                                spawnPoints: p.spawnPoints.map((s) =>
                                  s.id === activeSp.id
                                    ? {
                                        ...s,
                                        entries: s.entries.map((item, i) =>
                                          i === idx ? { ...item, weight: parseFloat(e.target.value) || 0.1 } : item
                                        ),
                                      }
                                    : s
                                ),
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-500">Max % (0-1)</label>
                          <input
                            type="number"
                            step="0.01"
                            className="beacon-input w-20 text-xs py-1"
                            value={en.maxPercentage}
                            onChange={(e) =>
                              onChange((p) => ({
                                ...p,
                                spawnPoints: p.spawnPoints.map((s) =>
                                  s.id === activeSp.id
                                    ? {
                                        ...s,
                                        entries: s.entries.map((item, i) =>
                                          i === idx
                                            ? { ...item, maxPercentage: parseFloat(e.target.value) || 0.05 }
                                            : item
                                        ),
                                      }
                                    : s
                                ),
                              }))
                            }
                          />
                        </div>
                        <button
                          onClick={() =>
                            onChange((p) => ({
                              ...p,
                              spawnPoints: p.spawnPoints.map((s) =>
                                s.id === activeSp.id
                                  ? { ...s, entries: s.entries.filter((_, i) => i !== idx) }
                                  : s
                              ),
                            }))
                          }
                          className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer mt-3"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {activeSp.entries.length === 0 && (
                    <div className="text-center text-xs text-slate-500 py-8">
                      Search and add creatures above to configure this spawn container.
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center py-12 text-slate-500 space-y-2">
                <Bug className="w-8 h-8 mx-auto opacity-50" />
                <div className="text-xs">Select or add a spawn container on the left.</div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="beacon-card p-4 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              className="beacon-input w-full pl-9 text-xs"
              placeholder="Search creature to adjust Spawn Weight Multiplier (e.g. Rex, Ichthyornis, Giga)..."
              value={crSearch}
              onChange={(e) => setCrSearch(e.target.value)}
            />
          </div>
          {crSearch.trim() && (
            <div className="max-h-40 overflow-y-auto bg-[#12151c] border border-[#262c3b] rounded-lg p-1 space-y-0.5">
              {filteredCreatures
                .filter((c) => c.tag)
                .map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      addSpawnWeight(c.tag!, c.label);
                      setCrSearch('');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded text-xs hover:bg-violet-600/20 text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate">{c.label}</span>
                      <SourceBadge isOfficial={c.isOfficial} pack={c.pack} />
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 shrink-0">Tag: {c.tag}</span>
                  </button>
                ))}
            </div>
          )}

          <div className="space-y-2">
            {project.spawnWeights.map((sw, idx) => (
              <div
                key={sw.dinoNameTag}
                className="p-3 rounded-lg bg-[#12151c] border border-[#242a38] flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-medium text-white">{sw.label}</div>
                  <div className="text-[11px] font-mono text-slate-500">DinoNameTag: {sw.dinoNameTag}</div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <label className="block text-[10px] text-slate-400">Weight Multiplier</label>
                    <input
                      type="number"
                      step="0.1"
                      className="beacon-input w-24 text-xs py-1"
                      value={sw.spawnWeightMultiplier}
                      onChange={(e) =>
                        onChange((p) => ({
                          ...p,
                          spawnWeights: p.spawnWeights.map((x, i) =>
                            i === idx ? { ...x, spawnWeightMultiplier: parseFloat(e.target.value) || 0 } : x
                          ),
                        }))
                      }
                    />
                  </div>
                  <label className="flex items-center gap-1.5 text-xs text-slate-300 mt-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sw.overrideSpawnLimitPercentage}
                      onChange={(e) =>
                        onChange((p) => ({
                          ...p,
                          spawnWeights: p.spawnWeights.map((x, i) =>
                            i === idx ? { ...x, overrideSpawnLimitPercentage: e.target.checked } : x
                          ),
                        }))
                      }
                      className="accent-violet-500"
                    />
                    Cap %
                  </label>
                  {sw.overrideSpawnLimitPercentage && (
                    <div>
                      <label className="block text-[10px] text-slate-400">Limit (0-1)</label>
                      <input
                        type="number"
                        step="0.01"
                        className="beacon-input w-20 text-xs py-1"
                        value={sw.spawnLimitPercentage}
                        onChange={(e) =>
                          onChange((p) => ({
                            ...p,
                            spawnWeights: p.spawnWeights.map((x, i) =>
                              i === idx ? { ...x, spawnLimitPercentage: parseFloat(e.target.value) || 0 } : x
                            ),
                          }))
                        }
                      />
                    </div>
                  )}
                  <button
                    onClick={() =>
                      onChange((p) => ({
                        ...p,
                        spawnWeights: p.spawnWeights.filter((_, i) => i !== idx),
                      }))
                    }
                    className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer mt-3"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {project.spawnWeights.length === 0 && (
              <div className="text-center text-xs text-slate-500 py-8">
                No spawn weight multipliers configured. Search a creature above to boost or disable its spawns.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
