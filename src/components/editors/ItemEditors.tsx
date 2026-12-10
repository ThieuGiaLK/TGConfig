import React, { useMemo, useState } from 'react';
import { BeaconDataset, BeaconProject, EngramDef } from '../../types/beacon';
import { Plus, Trash2, Search, RotateCcw, Hammer } from 'lucide-react';
import {
  SourceBadge,
  SourceFilterSelect,
  collectModNames,
  matchesSourceFilter,
  resolveExternalEngram,
} from '../SourceBadge';

interface Props {
  project: BeaconProject;
  dataset: BeaconDataset | null;
  onChange: (updater: (p: BeaconProject) => BeaconProject) => void;
}

// 1. CRAFTING COSTS EDITOR
export const CraftingCostsEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const [itemSearch, setItemSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [filterMode, setFilterMode] = useState<'all' | 'modified'>('all');
  const [resSearch, setResSearch] = useState('');
  const [resSourceFilter, setResSourceFilter] = useState<string>('all');
  const [extCraftItem, setExtCraftItem] = useState('');
  const [selectedCls, setSelectedCls] = useState<string | null>(project.craftingCosts[0]?.itemCls || null);

  const engrams = useMemo(() => {
    const base = dataset?.engrams || [];
    const seen = new Set(base.map((e) => e.cls.toLowerCase()));
    const extras: EngramDef[] = [];
    for (const cc of project.craftingCosts) {
      if (!seen.has(cc.itemCls.toLowerCase())) {
        seen.add(cc.itemCls.toLowerCase());
        extras.push({
          id: `ext_cc_${cc.itemCls}`,
          label: cc.itemLabel,
          cls: cc.itemCls,
          stack: 1,
          pack: 'Mã ngoài / Import',
          isOfficial: false,
        });
      }
    }
    return [...extras, ...base];
  }, [dataset, project.craftingCosts]);
  const engramById = useMemo(() => new Map(engrams.map((e) => [e.id, e])), [engrams]);
  const overrideMap = useMemo(
    () => new Map(project.craftingCosts.map((c) => [c.itemCls.toLowerCase(), c])),
    [project.craftingCosts]
  );
  const modNames = useMemo(() => collectModNames(engrams), [engrams]);

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return engrams.filter((e) => {
      if (filterMode === 'modified' && !overrideMap.has(e.cls.toLowerCase())) return false;
      if (!matchesSourceFilter(e, sourceFilter)) return false;
      if (!q) return true;
      return (
        e.label.toLowerCase().includes(q) ||
        e.cls.toLowerCase().includes(q) ||
        (e.pack || '').toLowerCase().includes(q)
      );
    });
  }, [engrams, itemSearch, sourceFilter, filterMode, overrideMap]);

  const filteredRes = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    return engrams
      .filter((e) => matchesSourceFilter(e, resSourceFilter))
      .filter((e) => !q || e.label.toLowerCase().includes(q) || e.cls.toLowerCase().includes(q))
      .slice(0, 35);
  }, [engrams, resSearch, resSourceFilter]);

  const active = project.craftingCosts.find((c) => c.itemCls === selectedCls) || null;

  const selectOrCreateOverride = (eng: EngramDef) => {
    const existing = overrideMap.get(eng.cls.toLowerCase());
    if (existing) {
      setSelectedCls(existing.itemCls);
      return;
    }
    const ingredients = (eng.recipe || []).map((r) => {
      const res = engramById.get(r.id);
      return {
        resourceCls: res?.cls || r.id,
        resourceLabel: res?.label || r.id,
        quantity: r.qty || 1,
        exact: Boolean(r.exact),
      };
    });
    onChange((p) => ({
      ...p,
      craftingCosts: [...p.craftingCosts, { itemCls: eng.cls, itemLabel: eng.label, ingredients }],
    }));
    setSelectedCls(eng.cls);
  };

  const addExternalCraftItem = () => {
    const res = resolveExternalEngram(extCraftItem, engrams);
    if (!res) return;
    if (res.engram) {
      selectOrCreateOverride(res.engram);
      setExtCraftItem('');
      return;
    }
    const existing = overrideMap.get(res.cls.toLowerCase());
    if (!existing) {
      onChange((p) => ({
        ...p,
        craftingCosts: [
          ...p.craftingCosts,
          { itemCls: res.cls, itemLabel: res.label, ingredients: [] },
        ],
      }));
      setSelectedCls(res.cls);
    } else {
      setSelectedCls(existing.itemCls);
    }
    setExtCraftItem('');
  };

  const removeOverride = (itemCls: string) => {
    onChange((p) => ({
      ...p,
      craftingCosts: p.craftingCosts.filter((x) => x.itemCls !== itemCls),
    }));
    if (selectedCls === itemCls) setSelectedCls(null);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-white">Crafting Costs</h2>
        <p className="text-sm text-slate-400">
          Chỉnh công thức chế tạo cho bất kỳ vật phẩm nào (<code className="text-violet-300">ConfigOverrideItemCraftingCosts</code>).
          Chọn vật phẩm trong danh sách bên dưới để tự nạp công thức gốc và chỉnh sửa.
        </p>
      </div>

      {/* Search & Filter Bar (like Engram Control) */}
      <div className="flex flex-wrap gap-2.5 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="beacon-input w-full pl-9 text-xs"
            placeholder="Tìm vật phẩm theo tên, ClassString hoặc tên Mod..."
            value={itemSearch}
            onChange={(e) => setItemSearch(e.target.value)}
          />
        </div>
        <SourceFilterSelect value={sourceFilter} onChange={setSourceFilter} modNames={modNames} />
        <div className="flex gap-1.5">
          <button
            onClick={() => setFilterMode('all')}
            className={`beacon-btn text-xs ${filterMode === 'all' ? 'beacon-btn-primary' : 'beacon-btn-secondary'}`}
          >
            Tất cả ({engrams.length})
          </button>
          <button
            onClick={() => setFilterMode('modified')}
            className={`beacon-btn text-xs ${filterMode === 'modified' ? 'beacon-btn-primary' : 'beacon-btn-secondary'}`}
          >
            Đã chỉnh ({project.craftingCosts.length})
          </button>
        </div>
      </div>

      {/* Add External Item Code for Crafting */}
      <div className="flex gap-2">
        <input
          type="text"
          className="beacon-input flex-1 text-xs font-mono"
          placeholder="Mod chưa có trong kho? Dán ClassString / Blueprint vật phẩm cần chỉnh công thức (VD: PrimalItem_CustomSword_C)..."
          value={extCraftItem}
          onChange={(e) => setExtCraftItem(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addExternalCraftItem()}
        />
        <button onClick={addExternalCraftItem} className="beacon-btn beacon-btn-secondary text-xs text-amber-300 shrink-0">
          <Plus className="w-3.5 h-3.5" /> Thêm Mã Ngoài
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Engram-style Full Item List */}
        <div className="lg:col-span-6 beacon-card overflow-hidden flex flex-col max-h-[600px]">
          <div className="overflow-y-auto flex-1">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#12151c] text-slate-400 border-b border-[#262c3b] sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Vật phẩm & Nguồn</th>
                  <th className="py-2.5 px-3 font-medium w-24 text-center">Công thức</th>
                  <th className="py-2.5 px-3 font-medium w-28 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222836]">
                {filteredItems.slice(0, 120).map((eng) => {
                  const ov = overrideMap.get(eng.cls.toLowerCase());
                  const isSel = selectedCls?.toLowerCase() === eng.cls.toLowerCase();
                  return (
                    <tr
                      key={eng.id}
                      onClick={() => selectOrCreateOverride(eng)}
                      className={`cursor-pointer transition-colors ${
                        isSel
                          ? 'bg-violet-600/20'
                          : ov
                          ? 'bg-violet-500/[0.06] hover:bg-violet-500/15'
                          : 'hover:bg-[#1c202b]'
                      }`}
                    >
                      <td className="py-2 px-3">
                        <div className="font-medium text-white flex items-center gap-1.5 flex-wrap">
                          <span>{eng.label}</span>
                          <SourceBadge isOfficial={eng.isOfficial} pack={eng.pack} />
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 truncate max-w-[260px]">{eng.cls}</div>
                      </td>
                      <td className="py-2 px-3 text-center">
                        {ov ? (
                          <span className="text-[11px] font-medium text-violet-300">
                            {ov.ingredients.length} nguyên liệu
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            {eng.recipe?.length ? `${eng.recipe.length} gốc` : 'Mặc định'}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              selectOrCreateOverride(eng);
                            }}
                            className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                              isSel
                                ? 'bg-violet-600 text-white'
                                : 'bg-[#12151c] text-slate-300 border border-[#2a3142] hover:border-violet-500/60'
                            }`}
                          >
                            {ov ? 'Sửa' : 'Chỉnh'}
                          </button>
                          {ov && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                removeOverride(eng.cls);
                              }}
                              className="p-1 text-slate-400 hover:text-red-400 cursor-pointer"
                              title="Reset về công thức mặc định"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredItems.length > 120 && (
            <div className="text-center text-[11px] text-slate-500 py-1.5 border-t border-[#262c3b] bg-[#12151c]">
              Đang hiện 120 / {filteredItems.length.toLocaleString()} vật phẩm. Dùng ô tìm kiếm hoặc lọc theo Mod.
            </div>
          )}
        </div>

        {/* Right: Active Recipe Editor */}
        <div className="lg:col-span-6 beacon-card p-4 space-y-3 max-h-[600px] overflow-y-auto">
          {active ? (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-[#262c3b] pb-2.5">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white truncate">{active.itemLabel}</h3>
                  <div className="text-[11px] font-mono text-slate-500 truncate">{active.itemCls}</div>
                </div>
                <button
                  onClick={() => removeOverride(active.itemCls)}
                  className="beacon-btn beacon-btn-danger text-xs py-1 px-2 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Xóa Override
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  className="beacon-input flex-1 text-xs"
                  placeholder="Tìm nguyên liệu thêm vào (Metal Ingot, Fiber, Element...)..."
                  value={resSearch}
                  onChange={(e) => setResSearch(e.target.value)}
                />
                <SourceFilterSelect
                  value={resSourceFilter}
                  onChange={setResSourceFilter}
                  modNames={modNames}
                  className="w-36"
                />
              </div>

              {resSearch.trim() && (
                <div className="max-h-40 overflow-y-auto bg-[#12151c] border border-[#262c3b] rounded-lg p-1 space-y-0.5">
                  {(() => {
                    const res = resolveExternalEngram(resSearch, engrams);
                    if (!res) return null;
                    return (
                      <button
                        onClick={() => {
                          onChange((p) => ({
                            ...p,
                            craftingCosts: p.craftingCosts.map((c) =>
                              c.itemCls === active.itemCls
                                ? {
                                    ...c,
                                    ingredients: [
                                      ...c.ingredients,
                                      {
                                        resourceCls: res.cls,
                                        resourceLabel: res.label,
                                        quantity: 10,
                                        exact: false,
                                      },
                                    ],
                                  }
                                : c
                            ),
                          }));
                          setResSearch('');
                        }}
                        className={`w-full text-left px-2 py-1.5 rounded text-xs flex items-center justify-between gap-2 cursor-pointer mb-1 ${
                          res.found
                            ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/25'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <span>{res.found ? `✓ Có trong DB: ${res.label}` : `+ Dùng mã nguyên liệu ngoài: ${res.cls}`}</span>
                          {res.found && <SourceBadge isOfficial={res.isOfficial} pack={res.pack} />}
                        </span>
                      </button>
                    );
                  })()}
                  {filteredRes.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => {
                        onChange((p) => ({
                          ...p,
                          craftingCosts: p.craftingCosts.map((c) =>
                            c.itemCls === active.itemCls
                              ? {
                                  ...c,
                                  ingredients: [
                                    ...c.ingredients,
                                    { resourceCls: r.cls, resourceLabel: r.label, quantity: 10, exact: false },
                                  ],
                                }
                              : c
                          ),
                        }));
                        setResSearch('');
                      }}
                      className="w-full text-left px-2 py-1 rounded text-xs hover:bg-violet-600/20 text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate">{r.label}</span>
                      <SourceBadge isOfficial={r.isOfficial} pack={r.pack} />
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                {active.ingredients.map((ing, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-[#12151c] border border-[#242a38] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-white truncate">{ing.resourceLabel}</div>
                      <div className="text-[10px] font-mono text-slate-500 truncate">{ing.resourceCls}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={1}
                        className="beacon-input w-20 text-xs py-1 text-right font-mono"
                        value={ing.quantity}
                        onChange={(e) =>
                          onChange((p) => ({
                            ...p,
                            craftingCosts: p.craftingCosts.map((c) =>
                              c.itemCls === active.itemCls
                                ? {
                                    ...c,
                                    ingredients: c.ingredients.map((x, i) =>
                                      i === idx ? { ...x, quantity: Math.max(1, +e.target.value || 1) } : x
                                    ),
                                  }
                                : c
                            ),
                          }))
                        }
                      />
                      <label className="text-xs text-slate-400 flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ing.exact}
                          onChange={(e) =>
                            onChange((p) => ({
                              ...p,
                              craftingCosts: p.craftingCosts.map((c) =>
                                c.itemCls === active.itemCls
                                  ? {
                                      ...c,
                                      ingredients: c.ingredients.map((x, i) =>
                                        i === idx ? { ...x, exact: e.target.checked } : x
                                      ),
                                    }
                                  : c
                              ),
                            }))
                          }
                          className="accent-violet-500"
                        />
                        Exact
                      </label>
                      <button
                        onClick={() =>
                          onChange((p) => ({
                            ...p,
                            craftingCosts: p.craftingCosts.map((c) =>
                              c.itemCls === active.itemCls
                                ? { ...c, ingredients: c.ingredients.filter((_, i) => i !== idx) }
                                : c
                            ),
                          }))
                        }
                        className="text-slate-500 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {active.ingredients.length === 0 && (
                  <div className="text-center text-xs text-slate-500 py-6">
                    Chưa có nguyên liệu nào. Tìm nguyên liệu ở ô phía trên để thêm vào công thức.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="text-center text-xs text-slate-500 py-16 flex flex-col items-center gap-2">
              <Hammer className="w-8 h-8 opacity-40" />
              <div>Chọn bất kỳ vật phẩm nào ở danh sách bên trái để chỉnh công thức chế tạo.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// 2. HARVEST RATES EDITOR
export const HarvestRatesEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const [search, setSearch] = useState('');
  const engrams = dataset?.engrams || [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return engrams.filter((e) => e.label.toLowerCase().includes(q) || e.cls.toLowerCase().includes(q)).slice(0, 30);
  }, [engrams, search]);

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold text-white">Harvest Rates</h2>
        <p className="text-sm text-slate-400">
          Set the global harvest multiplier and per-resource multipliers (Metal, Wood, Fiber, Element, etc.).
        </p>
      </div>

      <div className="beacon-card p-4 flex items-center justify-between">
        <div>
          <div className="text-sm font-medium text-white">Global Harvest Amount Multiplier</div>
          <div className="text-xs text-slate-400 font-mono">HarvestAmountMultiplier</div>
        </div>
        <input
          type="number"
          step="0.5"
          min={0.1}
          className="beacon-input w-28 text-right font-mono"
          value={project.harvestGlobalMultiplier}
          onChange={(e) => onChange((p) => ({ ...p, harvestGlobalMultiplier: parseFloat(e.target.value) || 1 }))}
        />
      </div>

      <div className="beacon-card p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="beacon-input w-full pl-9 text-xs"
            placeholder="Search resource to add custom multiplier (e.g. Metal, Stone, Hide, Black Pearl)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {search.trim() && (
          <div className="max-h-44 overflow-y-auto bg-[#12151c] border border-[#262c3b] rounded-lg p-1 space-y-0.5">
            <button
              onClick={() => {
                const res = resolveExternalEngram(search, engrams);
                if (res && !project.harvestRates.some((h) => h.itemCls === res.cls)) {
                  onChange((p) => ({
                    ...p,
                    harvestRates: [
                      ...p.harvestRates,
                      { itemCls: res.cls, itemLabel: res.label, multiplier: 2.0 },
                    ],
                  }));
                }
                setSearch('');
              }}
              className="w-full text-left px-2.5 py-1.5 rounded text-xs bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 cursor-pointer border border-amber-500/25 mb-1"
            >
              {(() => {
                const res = resolveExternalEngram(search, engrams);
                return res?.found ? `✓ Có trong DB: ${res.label} (${res.cls})` : `+ Thêm trực tiếp mã ngoài: ${res?.cls}`;
              })()}
            </button>
            {filtered.map((e) => (
              <button
                key={e.id}
                onClick={() => {
                  if (!project.harvestRates.some((h) => h.itemCls === e.cls)) {
                    onChange((p) => ({
                      ...p,
                      harvestRates: [...p.harvestRates, { itemCls: e.cls, itemLabel: e.label, multiplier: 2.0 }],
                    }));
                  }
                  setSearch('');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded text-xs hover:bg-violet-600/20 text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate">{e.label}</span>
                  <SourceBadge isOfficial={e.isOfficial} pack={e.pack} />
                </span>
                <span className="text-[10px] font-mono text-slate-500 shrink-0">{e.cls}</span>
              </button>
            ))}
          </div>
        )}

        <div className="space-y-2">
          {project.harvestRates.map((hr, idx) => (
            <div
              key={hr.itemCls}
              className="p-2.5 rounded-lg bg-[#12151c] border border-[#242a38] flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs font-medium text-white">{hr.itemLabel}</div>
                <div className="text-[10px] font-mono text-slate-500">{hr.itemCls}</div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.5"
                  className="beacon-input w-24 text-right text-xs font-mono"
                  value={hr.multiplier}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      harvestRates: p.harvestRates.map((x, i) =>
                        i === idx ? { ...x, multiplier: parseFloat(e.target.value) || 1 } : x
                      ),
                    }))
                  }
                />
                <span className="text-xs text-slate-400">×</span>
                <button
                  onClick={() =>
                    onChange((p) => ({ ...p, harvestRates: p.harvestRates.filter((_, i) => i !== idx) }))
                  }
                  className="text-slate-500 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// 3. STACK SIZES EDITOR
export const StackSizesEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const [search, setSearch] = useState('');
  const engrams = dataset?.engrams || [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return engrams.filter((e) => e.label.toLowerCase().includes(q) || e.cls.toLowerCase().includes(q)).slice(0, 30);
  }, [engrams, search]);

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold text-white">Stack Sizes</h2>
        <p className="text-sm text-slate-400">
          Set global stack multiplier and exact per-item stack limits (<code className="text-violet-300">ConfigOverrideItemMaxQuantity</code>).
        </p>
      </div>

      <div className="beacon-card p-4 flex items-center justify-between">
        <div>
          <div className="text-sm font-medium text-white">Global Item Stack Size Multiplier</div>
          <div className="text-xs text-slate-400 font-mono">ItemStackSizeMultiplier</div>
        </div>
        <input
          type="number"
          step="1"
          min={1}
          className="beacon-input w-28 text-right font-mono"
          value={project.stackGlobalMultiplier}
          onChange={(e) => onChange((p) => ({ ...p, stackGlobalMultiplier: parseFloat(e.target.value) || 1 }))}
        />
      </div>

      <div className="beacon-card p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="beacon-input w-full pl-9 text-xs"
            placeholder="Search item to override max stack size (e.g. Raw Prime Meat, Raw Mutton, Element, Honey)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {search.trim() && (
          <div className="max-h-44 overflow-y-auto bg-[#12151c] border border-[#262c3b] rounded-lg p-1 space-y-0.5">
            <button
              onClick={() => {
                const res = resolveExternalEngram(search, engrams);
                if (res && !project.stackSizes.some((s) => s.itemCls === res.cls)) {
                  onChange((p) => ({
                    ...p,
                    stackSizes: [
                      ...p.stackSizes,
                      {
                        itemCls: res.cls,
                        itemLabel: res.label,
                        maxQuantity: res.engram ? Math.max(100, res.engram.stack * 5) : 1000,
                        ignoreMultiplier: true,
                      },
                    ],
                  }));
                }
                setSearch('');
              }}
              className="w-full text-left px-2.5 py-1.5 rounded text-xs bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 cursor-pointer border border-amber-500/25 mb-1"
            >
              {(() => {
                const res = resolveExternalEngram(search, engrams);
                return res?.found ? `✓ Có trong DB: ${res.label} (${res.cls})` : `+ Thêm trực tiếp mã ngoài: ${res?.cls}`;
              })()}
            </button>
            {filtered.map((e) => (
              <button
                key={e.id}
                onClick={() => {
                  if (!project.stackSizes.some((s) => s.itemCls === e.cls)) {
                    onChange((p) => ({
                      ...p,
                      stackSizes: [
                        ...p.stackSizes,
                        { itemCls: e.cls, itemLabel: e.label, maxQuantity: Math.max(100, e.stack * 5), ignoreMultiplier: true },
                      ],
                    }));
                  }
                  setSearch('');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded text-xs hover:bg-violet-600/20 text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate">{e.label}</span>
                  <SourceBadge isOfficial={e.isOfficial} pack={e.pack} />
                </span>
                <span className="text-[10px] text-slate-500 shrink-0">Default stack: {e.stack}</span>
              </button>
            ))}
          </div>
        )}

        <div className="space-y-2">
          {project.stackSizes.map((st, idx) => (
            <div
              key={st.itemCls}
              className="p-2.5 rounded-lg bg-[#12151c] border border-[#242a38] flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs font-medium text-white">{st.itemLabel}</div>
                <div className="text-[10px] font-mono text-slate-500">{st.itemCls}</div>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  className="beacon-input w-24 text-right text-xs font-mono"
                  value={st.maxQuantity}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      stackSizes: p.stackSizes.map((x, i) =>
                        i === idx ? { ...x, maxQuantity: Math.max(1, parseInt(e.target.value, 10) || 1) } : x
                      ),
                    }))
                  }
                />
                <label className="text-xs text-slate-400 flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={st.ignoreMultiplier}
                    onChange={(e) =>
                      onChange((p) => ({
                        ...p,
                        stackSizes: p.stackSizes.map((x, i) =>
                          i === idx ? { ...x, ignoreMultiplier: e.target.checked } : x
                        ),
                      }))
                    }
                    className="accent-violet-500"
                  />
                  Ignore Global
                </label>
                <button
                  onClick={() =>
                    onChange((p) => ({ ...p, stackSizes: p.stackSizes.filter((_, i) => i !== idx) }))
                  }
                  className="text-slate-500 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// 4. SPOIL TIMERS EDITOR
export const SpoilTimersEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const [search, setSearch] = useState('');
  const engrams = dataset?.engrams || [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return engrams.filter((e) => e.label.toLowerCase().includes(q) || e.cls.toLowerCase().includes(q)).slice(0, 30);
  }, [engrams, search]);

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold text-white">Spoil Timers</h2>
        <p className="text-sm text-slate-400">
          Control global and per-item spoil durations (<code className="text-violet-300">GlobalSpoilingTimeMultiplier</code>).
        </p>
      </div>

      <div className="beacon-card p-4 flex items-center justify-between">
        <div>
          <div className="text-sm font-medium text-white">Global Spoiling Time Multiplier</div>
          <div className="text-xs text-slate-400">Higher = items last longer before spoiling.</div>
        </div>
        <input
          type="number"
          step="0.5"
          min={0.1}
          className="beacon-input w-28 text-right font-mono"
          value={project.globalSpoilMultiplier}
          onChange={(e) => onChange((p) => ({ ...p, globalSpoilMultiplier: parseFloat(e.target.value) || 1 }))}
        />
      </div>

      <div className="beacon-card p-4 space-y-3">
        <input
          type="text"
          className="beacon-input w-full text-xs"
          placeholder="Search perishable item (e.g. Wyvern Milk, Raw Prime Meat, Organic Polymer)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search.trim() && (
          <div className="max-h-44 overflow-y-auto bg-[#12151c] border border-[#262c3b] rounded-lg p-1 space-y-0.5">
            <button
              onClick={() => {
                const res = resolveExternalEngram(search, engrams);
                if (res && !project.spoilTimers.some((s) => s.itemCls === res.cls)) {
                  onChange((p) => ({
                    ...p,
                    spoilTimers: [
                      ...p.spoilTimers,
                      { itemCls: res.cls, itemLabel: res.label, multiplier: 5.0 },
                    ],
                  }));
                }
                setSearch('');
              }}
              className="w-full text-left px-2.5 py-1.5 rounded text-xs bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 cursor-pointer border border-amber-500/25 mb-1"
            >
              {(() => {
                const res = resolveExternalEngram(search, engrams);
                return res?.found ? `✓ Có trong DB: ${res.label} (${res.cls})` : `+ Thêm trực tiếp mã ngoài: ${res?.cls}`;
              })()}
            </button>
            {filtered.map((e) => (
              <button
                key={e.id}
                onClick={() => {
                  if (!project.spoilTimers.some((s) => s.itemCls === e.cls)) {
                    onChange((p) => ({
                      ...p,
                      spoilTimers: [...p.spoilTimers, { itemCls: e.cls, itemLabel: e.label, multiplier: 5.0 }],
                    }));
                  }
                  setSearch('');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded text-xs hover:bg-violet-600/20 text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="truncate">{e.label}</span>
                <SourceBadge isOfficial={e.isOfficial} pack={e.pack} />
              </button>
            ))}
          </div>
        )}
        <div className="space-y-2">
          {project.spoilTimers.map((sp, idx) => (
            <div
              key={sp.itemCls}
              className="p-2.5 rounded-lg bg-[#12151c] border border-[#242a38] flex items-center justify-between"
            >
              <div>
                <div className="text-xs font-medium text-white">{sp.itemLabel}</div>
                <div className="text-[10px] font-mono text-slate-500">{sp.itemCls}</div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.5"
                  className="beacon-input w-24 text-right text-xs font-mono"
                  value={sp.multiplier}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      spoilTimers: p.spoilTimers.map((x, i) =>
                        i === idx ? { ...x, multiplier: parseFloat(e.target.value) || 1 } : x
                      ),
                    }))
                  }
                />
                <span className="text-xs text-slate-400">×</span>
                <button
                  onClick={() =>
                    onChange((p) => ({ ...p, spoilTimers: p.spoilTimers.filter((_, i) => i !== idx) }))
                  }
                  className="text-slate-500 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
