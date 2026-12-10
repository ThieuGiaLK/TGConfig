import React, { useMemo, useState } from 'react';
import {
  BeaconDataset,
  BeaconProject,
  LootDropDef,
  LootDropProjectOverride,
  LootEntry,
  LootItemSet,
} from '../../types/beacon';
import { QUALITY_TIERS } from '../../engine/defaults';
import { SourceBadge } from '../SourceBadge';
import {
  Plus,
  Trash2,
  Dice5,
  Package,
  Search,
  Sparkles,
  Copy,
  Layers,
} from 'lucide-react';

interface Props {
  project: BeaconProject;
  dataset: BeaconDataset | null;
  onChange: (updater: (p: BeaconProject) => BeaconProject) => void;
}

const DROP_COLORS: Record<string, string> = {
  White: '#e2e8f0',
  Green: '#22c55e',
  Blue: '#3b82f6',
  Purple: '#a855f7',
  Yellow: '#eab308',
  Red: '#ef4444',
  Cyan: '#06b6d4',
  Orange: '#f97316',
};

function uid(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export const LootDropsEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const [selectedDropId, setSelectedDropId] = useState<string | null>(
    project.lootDrops[0]?.lootDropId || null
  );
  const [selectedSetId, setSelectedSetId] = useState<string | null>(null);
  const [showAddDrop, setShowAddDrop] = useState(false);
  const [dropSearch, setDropSearch] = useState('');
  const [engramSearch, setEngramSearch] = useState('');
  const [addingItemToSetId, setAddingItemToSetId] = useState<string | null>(null);
  const [simResult, setSimResult] = useState<{ label: string; qty: number; quality: string; qualColor: string; isBp: boolean }[] | null>(null);

  const allDrops = dataset?.lootDrops || [];
  const allEngrams = dataset?.engrams || [];
  const engramById = useMemo(() => new Map(allEngrams.map((e) => [e.id, e])), [allEngrams]);

  const activeDrop = project.lootDrops.find((d) => d.lootDropId === selectedDropId) || project.lootDrops[0] || null;
  const activeSet =
    activeDrop?.itemSets.find((s) => s.id === selectedSetId) || activeDrop?.itemSets[0] || null;

  const filteredCatalogDrops = useMemo(() => {
    const q = dropSearch.trim().toLowerCase();
    const existing = new Set(project.lootDrops.map((d) => d.lootDropId));
    return allDrops
      .filter((d) => !existing.has(d.id))
      .filter((d) => !q || d.label.toLowerCase().includes(q) || d.cls.toLowerCase().includes(q))
      .slice(0, 60);
  }, [allDrops, dropSearch, project.lootDrops]);

  const filteredEngrams = useMemo(() => {
    const q = engramSearch.trim().toLowerCase();
    if (!q) return allEngrams.slice(0, 40);
    return allEngrams
      .filter((e) => e.label.toLowerCase().includes(q) || e.cls.toLowerCase().includes(q))
      .slice(0, 40);
  }, [allEngrams, engramSearch]);

  const addLootDrop = (def: LootDropDef, withDefaultSets: boolean) => {
    const itemSets: LootItemSet[] = withDefaultSets
      ? structuredClone(def.itemSets)
      : [
          {
            id: uid('set'),
            label: 'Custom Item Set 1',
            minEntries: 1,
            maxEntries: 2,
            weight: 1,
            preventDuplicates: true,
            entries: [],
          },
        ];

    const override: LootDropProjectOverride = {
      lootDropId: def.id,
      cls: def.cls,
      label: def.label,
      color: def.color || 'White',
      mode: 'replace',
      minSets: def.minSets || 1,
      maxSets: def.maxSets || 1,
      preventDuplicates: def.preventDuplicates ?? true,
      multMin: def.multMin || 1,
      multMax: def.multMax || 1,
      itemSets,
    };

    onChange((p) => ({ ...p, lootDrops: [...p.lootDrops, override] }));
    setSelectedDropId(def.id);
    setSelectedSetId(itemSets[0]?.id || null);
    setShowAddDrop(false);
    setSimResult(null);
  };

  const updateActiveDrop = (fn: (d: LootDropProjectOverride) => LootDropProjectOverride) => {
    if (!activeDrop) return;
    onChange((p) => ({
      ...p,
      lootDrops: p.lootDrops.map((d) => (d.lootDropId === activeDrop.lootDropId ? fn(d) : d)),
    }));
  };

  const deleteDrop = (id: string) => {
    onChange((p) => ({ ...p, lootDrops: p.lootDrops.filter((d) => d.lootDropId !== id) }));
    if (selectedDropId === id) {
      setSelectedDropId(null);
      setSelectedSetId(null);
    }
  };

  const addItemSet = () => {
    if (!activeDrop) return;
    const newSet: LootItemSet = {
      id: uid('set'),
      label: `Item Set ${activeDrop.itemSets.length + 1}`,
      minEntries: 1,
      maxEntries: 2,
      weight: 1,
      preventDuplicates: true,
      entries: [],
    };
    updateActiveDrop((d) => ({ ...d, itemSets: [...d.itemSets, newSet] }));
    setSelectedSetId(newSet.id);
  };

  const addEntryToSet = (setId: string, engramId: string) => {
    const newEntry: LootEntry = {
      id: uid('ent'),
      minQty: 1,
      maxQty: 1,
      minQual: 'Tier0',
      maxQual: 'Tier2',
      bpChance: 0.15,
      weight: 1,
      items: [{ engramId, weight: 1 }],
    };
    updateActiveDrop((d) => ({
      ...d,
      itemSets: d.itemSets.map((s) => (s.id === setId ? { ...s, entries: [...s.entries, newEntry] } : s)),
    }));
    setAddingItemToSetId(null);
    setEngramSearch('');
  };

  const updateEntry = (setId: string, entryId: string, patch: Partial<LootEntry>) => {
    updateActiveDrop((d) => ({
      ...d,
      itemSets: d.itemSets.map((s) =>
        s.id === setId
          ? { ...s, entries: s.entries.map((e) => (e.id === entryId ? { ...e, ...patch } : e)) }
          : s
      ),
    }));
  };

  const removeEntry = (setId: string, entryId: string) => {
    updateActiveDrop((d) => ({
      ...d,
      itemSets: d.itemSets.map((s) =>
        s.id === setId ? { ...s, entries: s.entries.filter((e) => e.id !== entryId) } : s
      ),
    }));
  };

  const simulateDrop = () => {
    if (!activeDrop || activeDrop.itemSets.length === 0) return;
    const results: { label: string; qty: number; quality: string; qualColor: string; isBp: boolean }[] = [];
    const setCount =
      Math.floor(Math.random() * (Math.max(activeDrop.maxSets, activeDrop.minSets) - activeDrop.minSets + 1)) +
      activeDrop.minSets;

    const pool = [...activeDrop.itemSets];
    for (let i = 0; i < setCount && pool.length > 0; i++) {
      const totalW = pool.reduce((acc, s) => acc + Math.max(0.01, s.weight), 0);
      let r = Math.random() * totalW;
      let pickedIdx = 0;
      for (let j = 0; j < pool.length; j++) {
        r -= Math.max(0.01, pool[j].weight);
        if (r <= 0) {
          pickedIdx = j;
          break;
        }
      }
      const pickedSet = pool[pickedIdx];
      if (activeDrop.preventDuplicates) pool.splice(pickedIdx, 1);
      if (!pickedSet || pickedSet.entries.length === 0) continue;

      const entCount =
        Math.floor(
          Math.random() * (Math.max(pickedSet.maxEntries, pickedSet.minEntries) - pickedSet.minEntries + 1)
        ) + pickedSet.minEntries;
      const ePool = [...pickedSet.entries];
      for (let k = 0; k < entCount && ePool.length > 0; k++) {
        const eTotal = ePool.reduce((acc, e) => acc + Math.max(0.01, e.weight), 0);
        let er = Math.random() * eTotal;
        let eIdx = 0;
        for (let m = 0; m < ePool.length; m++) {
          er -= Math.max(0.01, ePool[m].weight);
          if (er <= 0) {
            eIdx = m;
            break;
          }
        }
        const entry = ePool[eIdx];
        if (pickedSet.preventDuplicates) ePool.splice(eIdx, 1);
        const item = entry.items[Math.floor(Math.random() * entry.items.length)];
        const eng = item ? engramById.get(item.engramId) : null;
        const qty =
          Math.floor(Math.random() * (Math.max(entry.maxQty, entry.minQty) - entry.minQty + 1)) + entry.minQty;
        const minQi = QUALITY_TIERS.findIndex((q) => q.id === entry.minQual);
        const maxQi = QUALITY_TIERS.findIndex((q) => q.id === entry.maxQual);
        const qIdx =
          minQi >= 0 && maxQi >= minQi
            ? Math.floor(Math.random() * (maxQi - minQi + 1)) + minQi
            : 0;
        const tier = QUALITY_TIERS[qIdx] || QUALITY_TIERS[0];
        const isBp = Math.random() < entry.bpChance;
        results.push({
          label: eng?.label || item?.engramId || 'Unknown Item',
          qty,
          quality: tier.label,
          qualColor: tier.color,
          isBp,
        });
      }
    }
    setSimResult(results);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Loot Drops Editor</h2>
          <p className="text-sm text-slate-400">
            Customize supply crates, cave drops, and boss loot tables ({allDrops.length} official drops available).
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeDrop && (
            <button onClick={simulateDrop} className="beacon-btn beacon-btn-secondary">
              <Dice5 className="w-4 h-4 text-amber-400" />
              Simulate Loot Roll
            </button>
          )}
          <button onClick={() => setShowAddDrop(true)} className="beacon-btn beacon-btn-primary">
            <Plus className="w-4 h-4" />
            Add Loot Drop
          </button>
        </div>
      </div>

      {/* Add Loot Drop Picker Modal */}
      {showAddDrop && (
        <div className="beacon-card p-4 border-violet-500/50 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Select an Official Supply Crate / Loot Drop</h3>
            <button className="text-xs text-slate-400 hover:text-white" onClick={() => setShowAddDrop(false)}>
              Close
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              className="beacon-input w-full pl-9"
              placeholder="Filter drops (e.g. Island Red, Cave, Boss, Deep Sea, OSD)..."
              value={dropSearch}
              onChange={(e) => setDropSearch(e.target.value)}
              autoFocus
            />
          </div>
          <div className="max-h-64 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
            {filteredCatalogDrops.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between p-2.5 rounded-lg bg-[#12151c] border border-[#262c3b] hover:border-violet-500/50"
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: DROP_COLORS[d.color] || '#94a3b8' }}
                    />
                    <span className="text-sm font-medium text-white truncate">{d.label}</span>
                    <SourceBadge isOfficial={d.isOfficial} pack={d.pack} />
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">{d.cls}</div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    onClick={() => addLootDrop(d, true)}
                    className="text-xs px-2 py-1 rounded bg-violet-600 hover:bg-violet-500 text-white cursor-pointer"
                    title="Import with official default item sets"
                  >
                    + Default
                  </button>
                  <button
                    onClick={() => addLootDrop(d, false)}
                    className="text-xs px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 cursor-pointer"
                    title="Start with empty custom item set"
                  >
                    + Blank
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Simulator Results Banner */}
      {simResult && (
        <div className="beacon-card p-4 border-amber-500/40 bg-amber-500/[0.05]">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
              <Sparkles className="w-4 h-4" />
              Simulated Roll for {activeDrop?.label}
            </div>
            <div className="flex gap-2">
              <button onClick={simulateDrop} className="text-xs text-amber-300 hover:underline cursor-pointer">
                Roll Again
              </button>
              <button onClick={() => setSimResult(null)} className="text-xs text-slate-400 hover:text-white cursor-pointer">
                Dismiss
              </button>
            </div>
          </div>
          {simResult.length === 0 ? (
            <p className="text-xs text-slate-400">No items rolled (add entries to your item sets first).</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {simResult.map((r, i) => (
                <span
                  key={i}
                  className="text-xs px-2.5 py-1 rounded-md bg-[#12151c] border border-[#2a3142] font-medium"
                  style={{ color: r.qualColor }}
                >
                  {r.qty}× {r.label} ({r.quality}
                  {r.isBp ? ' Blueprint' : ''})
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {project.lootDrops.length === 0 ? (
        <div className="beacon-card p-10 text-center space-y-3">
          <Package className="w-10 h-10 text-slate-600 mx-auto" />
          <div className="text-base font-medium text-slate-200">No Loot Drops Configured Yet</div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Click <strong>Add Loot Drop</strong> above to customize any official supply crate, cave drop, or boss loot
            table and automatically generate <code className="text-violet-300">ConfigOverrideSupplyCrateItems</code>.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Column 1: Configured Loot Drops */}
          <div className="lg:col-span-3 beacon-card p-3 space-y-1.5 max-h-[640px] overflow-y-auto">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-2 pb-1">
              Loot Drops ({project.lootDrops.length})
            </div>
            {project.lootDrops.map((d) => {
              const isActive = activeDrop?.lootDropId === d.lootDropId;
              return (
                <div
                  key={d.lootDropId}
                  onClick={() => {
                    setSelectedDropId(d.lootDropId);
                    setSelectedSetId(d.itemSets[0]?.id || null);
                    setSimResult(null);
                  }}
                  className={`flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-colors ${
                    isActive ? 'bg-violet-600/20 border border-violet-500/50 text-white' : 'hover:bg-[#202532] text-slate-300 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: DROP_COLORS[d.color] || '#94a3b8' }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{d.label}</div>
                      <div className="text-[10px] text-slate-500">{d.itemSets.length} sets · {d.mode}</div>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteDrop(d.lootDropId);
                    }}
                    className="p-1 text-slate-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Column 2 & 3: Selected Drop Config + Item Sets + Entries */}
          {activeDrop && (
            <div className="lg:col-span-9 space-y-4">
              {/* Drop Settings */}
              <div className="beacon-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-white">{activeDrop.label}</h3>
                    <div className="text-xs font-mono text-slate-500">{activeDrop.cls}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      className="beacon-input text-xs"
                      value={activeDrop.mode}
                      onChange={(e) =>
                        updateActiveDrop((d) => ({ ...d, mode: e.target.value as 'replace' | 'append' }))
                      }
                    >
                      <option value="replace">Replace Default Contents</option>
                      <option value="append">Append to Default Contents</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Min Item Sets</label>
                    <input
                      type="number"
                      min={1}
                      className="beacon-input w-full"
                      value={activeDrop.minSets}
                      onChange={(e) => updateActiveDrop((d) => ({ ...d, minSets: Math.max(1, +e.target.value || 1) }))}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Max Item Sets</label>
                    <input
                      type="number"
                      min={1}
                      className="beacon-input w-full"
                      value={activeDrop.maxSets}
                      onChange={(e) => updateActiveDrop((d) => ({ ...d, maxSets: Math.max(1, +e.target.value || 1) }))}
                    />
                  </div>
                  <div className="col-span-2 flex items-end pb-1.5">
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeDrop.preventDuplicates}
                        onChange={(e) => updateActiveDrop((d) => ({ ...d, preventDuplicates: e.target.checked }))}
                        className="accent-violet-500"
                      />
                      Prevent Duplicate Item Sets
                    </label>
                  </div>
                </div>
              </div>

              {/* Item Sets + Entries */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-4 beacon-card p-3 space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" /> Item Sets ({activeDrop.itemSets.length})
                    </span>
                    <button
                      onClick={addItemSet}
                      className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Set
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
                    {activeDrop.itemSets.map((s) => {
                      const isSel = activeSet?.id === s.id;
                      return (
                        <div
                          key={s.id}
                          onClick={() => setSelectedSetId(s.id)}
                          className={`p-2.5 rounded-lg cursor-pointer flex items-center justify-between ${
                            isSel
                              ? 'bg-violet-600/20 border border-violet-500/50 text-white'
                              : 'bg-[#12151c] border border-[#242a38] text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium truncate">{s.label}</div>
                            <div className="text-[10px] text-slate-500">
                              {s.entries.length} entries · Weight {s.weight}
                            </div>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              updateActiveDrop((d) => ({
                                ...d,
                                itemSets: d.itemSets.filter((x) => x.id !== s.id),
                              }));
                            }}
                            className="p-1 text-slate-500 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Entries Editor */}
                <div className="md:col-span-8 beacon-card p-4 space-y-3">
                  {activeSet ? (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-b border-[#262c3b] pb-3">
                        <div className="col-span-2">
                          <label className="block text-[10px] text-slate-400 mb-1">Set Label</label>
                          <input
                            type="text"
                            className="beacon-input w-full text-xs"
                            value={activeSet.label}
                            onChange={(e) =>
                              updateActiveDrop((d) => ({
                                ...d,
                                itemSets: d.itemSets.map((s) =>
                                  s.id === activeSet.id ? { ...s, label: e.target.value } : s
                                ),
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Min / Max Items</label>
                          <div className="flex gap-1">
                            <input
                              type="number"
                              min={1}
                              className="beacon-input w-full text-xs"
                              value={activeSet.minEntries}
                              onChange={(e) =>
                                updateActiveDrop((d) => ({
                                  ...d,
                                  itemSets: d.itemSets.map((s) =>
                                    s.id === activeSet.id ? { ...s, minEntries: +e.target.value || 1 } : s
                                  ),
                                }))
                              }
                            />
                            <input
                              type="number"
                              min={1}
                              className="beacon-input w-full text-xs"
                              value={activeSet.maxEntries}
                              onChange={(e) =>
                                updateActiveDrop((d) => ({
                                  ...d,
                                  itemSets: d.itemSets.map((s) =>
                                    s.id === activeSet.id ? { ...s, maxEntries: +e.target.value || 1 } : s
                                  ),
                                }))
                              }
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Set Weight</label>
                          <input
                            type="number"
                            step="0.1"
                            className="beacon-input w-full text-xs"
                            value={activeSet.weight}
                            onChange={(e) =>
                              updateActiveDrop((d) => ({
                                ...d,
                                itemSets: d.itemSets.map((s) =>
                                  s.id === activeSet.id ? { ...s, weight: +e.target.value || 1 } : s
                                ),
                              }))
                            }
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-300">
                          Loot Entries ({activeSet.entries.length})
                        </span>
                        <button
                          onClick={() => setAddingItemToSetId(addingItemToSetId ? null : activeSet.id)}
                          className="beacon-btn beacon-btn-primary text-xs py-1 px-2.5"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Item Entry
                        </button>
                      </div>

                      {addingItemToSetId === activeSet.id && (
                        <div className="p-3 rounded-lg bg-[#12151c] border border-violet-500/40 space-y-2">
                          <input
                            type="text"
                            className="beacon-input w-full text-xs"
                            placeholder="Search any of 2,000+ engrams/items (e.g. Tek Rifle, Rex Saddle, Element)..."
                            value={engramSearch}
                            onChange={(e) => setEngramSearch(e.target.value)}
                            autoFocus
                          />
                          <div className="max-h-40 overflow-y-auto space-y-1">
                            {filteredEngrams.map((eng) => (
                              <button
                                key={eng.id}
                                onClick={() => addEntryToSet(activeSet.id, eng.id)}
                                className="w-full text-left px-2.5 py-1.5 rounded text-xs hover:bg-violet-600/20 text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                              >
                                <span className="flex items-center gap-1.5 min-w-0">
                                  <span className="truncate">{eng.label}</span>
                                  <SourceBadge isOfficial={eng.isOfficial} pack={eng.pack} />
                                </span>
                                <span className="text-[10px] font-mono text-slate-500 truncate ml-2">{eng.cls}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                        {activeSet.entries.map((ent) => {
                          const firstItem = ent.items[0];
                          const eng = firstItem ? engramById.get(firstItem.engramId) : null;
                          return (
                            <div
                              key={ent.id}
                              className="p-2.5 rounded-lg bg-[#12151c] border border-[#242a38] space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-xs font-medium text-white flex items-center gap-1.5 min-w-0">
                                  <span className="truncate">{eng?.label || firstItem?.engramId || 'Empty Entry'}</span>
                                  {eng && <SourceBadge isOfficial={eng.isOfficial} pack={eng.pack} />}
                                  {ent.items.length > 1 && (
                                    <span className="text-slate-400 shrink-0">
                                      (+{ent.items.length - 1} more)
                                    </span>
                                  )}
                                </div>
                                <button
                                  onClick={() => removeEntry(activeSet.id, ent.id)}
                                  className="text-slate-500 hover:text-red-400 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                                <div>
                                  <label className="block text-[10px] text-slate-500">Min Qty</label>
                                  <input
                                    type="number"
                                    min={1}
                                    className="beacon-input w-full text-xs py-1"
                                    value={ent.minQty}
                                    onChange={(e) => updateEntry(activeSet.id, ent.id, { minQty: +e.target.value || 1 })}
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-slate-500">Max Qty</label>
                                  <input
                                    type="number"
                                    min={1}
                                    className="beacon-input w-full text-xs py-1"
                                    value={ent.maxQty}
                                    onChange={(e) => updateEntry(activeSet.id, ent.id, { maxQty: +e.target.value || 1 })}
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-slate-500">Min Quality</label>
                                  <select
                                    className="beacon-input w-full text-xs py-1"
                                    value={ent.minQual}
                                    onChange={(e) => updateEntry(activeSet.id, ent.id, { minQual: e.target.value })}
                                  >
                                    {QUALITY_TIERS.map((q) => (
                                      <option key={q.id} value={q.id}>
                                        {q.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[10px] text-slate-500">Max Quality</label>
                                  <select
                                    className="beacon-input w-full text-xs py-1"
                                    value={ent.maxQual}
                                    onChange={(e) => updateEntry(activeSet.id, ent.id, { maxQual: e.target.value })}
                                  >
                                    {QUALITY_TIERS.map((q) => (
                                      <option key={q.id} value={q.id}>
                                        {q.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[10px] text-slate-500">BP % (0-100)</label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="beacon-input w-full text-xs py-1"
                                    value={Math.round(ent.bpChance * 100)}
                                    onChange={(e) =>
                                      updateEntry(activeSet.id, ent.id, {
                                        bpChance: Math.min(1, Math.max(0, (+e.target.value || 0) / 100)),
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                        {activeSet.entries.length === 0 && (
                          <div className="text-center text-xs text-slate-500 py-6">
                            No items in this set. Click "Add Item Entry" above.
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="text-center text-xs text-slate-500 py-10">
                      Select or create an Item Set on the left.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
