import React, { useMemo, useState } from 'react';
import {
  BeaconDataset,
  BeaconProject,
  CreatureDef,
  LootDropDef,
  LootDropProjectOverride,
  LootEntry,
  LootItemSet,
} from '../../types/beacon';
import { QUALITY_TIERS } from '../../engine/defaults';
import {
  SourceBadge,
  SourceFilterSelect,
  collectModNames,
  matchesSourceFilter,
  resolveExternalDrop,
  resolveExternalEngram,
} from '../SourceBadge';
import {
  Plus,
  Trash2,
  Dice5,
  Package,
  Search,
  Sparkles,
  Layers,
  Bug,
  Wand2,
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

/**
 * Derive the best DinoDropInventoryComponent class string for a creature.
 * Checks official/mod lootDrops first; falls back to ARK's standard naming convention.
 */
function inferDinoDropClass(creature: CreatureDef, allDrops: LootDropDef[]): { cls: string; matchedDrop?: LootDropDef } {
  const cleanName = creature.label.toLowerCase();
  const baseToken = creature.cls
    .replace(/_Character_BP(_C)?$/i, '')
    .replace(/_BP(_C)?$/i, '')
    .replace(/_C$/i, '');

  // Try matching an existing DinoDropInventoryComponent in dataset.lootDrops
  const dinoDrops = allDrops.filter((d) => d.cls.toLowerCase().includes('dinodropinventory'));
  const exact = dinoDrops.find(
    (d) =>
      d.cls.toLowerCase().includes(`_${baseToken.toLowerCase()}_c`) ||
      d.label.toLowerCase() === cleanName ||
      d.label.toLowerCase() === `${cleanName} drop`
  );
  if (exact) {
    return { cls: exact.cls, matchedDrop: exact };
  }

  return { cls: `DinoDropInventoryComponent_${baseToken}_C` };
}

export const LootDropsEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const [selectedDropId, setSelectedDropId] = useState<string | null>(
    project.lootDrops[0]?.lootDropId || null
  );
  const [selectedSetId, setSelectedSetId] = useState<string | null>(null);
  const [addPanel, setAddPanel] = useState<'none' | 'crate' | 'dino' | 'bulk_mod'>('none');

  // Crate search
  const [dropSearch, setDropSearch] = useState('');
  const [dropSourceFilter, setDropSourceFilter] = useState<string>('all');

  // Dino / Boss search
  const [dinoSearch, setDinoSearch] = useState('');
  const [dinoSourceFilter, setDinoSourceFilter] = useState<string>('all');
  const [dinoMode, setDinoMode] = useState<'append' | 'replace'>('append');
  const [extDropCode, setExtDropCode] = useState('');
  const [extDropLabel, setExtDropLabel] = useState('');
  const [extItemCode, setExtItemCode] = useState('');

  // Bulk Mod Dino Apply state
  const [bulkModFilter, setBulkModFilter] = useState<string>('');
  const [bulkMode, setBulkMode] = useState<'append' | 'replace'>('append');
  const [bulkSourceDropId, setBulkSourceDropId] = useState<string>('');
  const [bulkStatus, setBulkStatus] = useState<string | null>(null);

  // Item entry search
  const [engramSearch, setEngramSearch] = useState('');
  const [engramSourceFilter, setEngramSourceFilter] = useState<string>('all');
  const [addingItemToSetId, setAddingItemToSetId] = useState<string | null>(null);

  const [simResult, setSimResult] = useState<
    { label: string; qty: number; quality: string; qualColor: string; isBp: boolean }[] | null
  >(null);

  const allDrops = dataset?.lootDrops || [];
  const allEngrams = dataset?.engrams || [];
  const allCreatures = dataset?.creatures || [];
  const engramById = useMemo(() => new Map(allEngrams.map((e) => [e.id, e])), [allEngrams]);

  const dropModNames = useMemo(() => collectModNames(allDrops), [allDrops]);
  const creatureModNames = useMemo(() => collectModNames(allCreatures), [allCreatures]);
  const engramModNames = useMemo(() => collectModNames(allEngrams), [allEngrams]);

  const activeDrop =
    project.lootDrops.find((d) => d.lootDropId === selectedDropId) || project.lootDrops[0] || null;
  const activeSet =
    activeDrop?.itemSets.find((s) => s.id === selectedSetId) || activeDrop?.itemSets[0] || null;

  const filteredCatalogDrops = useMemo(() => {
    const q = dropSearch.trim().toLowerCase();
    const existing = new Set(project.lootDrops.map((d) => d.lootDropId));
    return allDrops
      .filter((d) => !existing.has(d.id))
      .filter((d) => matchesSourceFilter(d, dropSourceFilter))
      .filter((d) => !q || d.label.toLowerCase().includes(q) || d.cls.toLowerCase().includes(q))
      .slice(0, 60);
  }, [allDrops, dropSearch, dropSourceFilter, project.lootDrops]);

  const filteredCreatures = useMemo(() => {
    const q = dinoSearch.trim().toLowerCase();
    return allCreatures
      .filter((c) => matchesSourceFilter(c, dinoSourceFilter))
      .filter(
        (c) =>
          !q ||
          c.label.toLowerCase().includes(q) ||
          c.cls.toLowerCase().includes(q) ||
          (c.pack || '').toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [allCreatures, dinoSearch, dinoSourceFilter]);

  const filteredEngrams = useMemo(() => {
    const q = engramSearch.trim().toLowerCase();
    return allEngrams
      .filter((e) => matchesSourceFilter(e, engramSourceFilter))
      .filter((e) => !q || e.label.toLowerCase().includes(q) || e.cls.toLowerCase().includes(q))
      .slice(0, 45);
  }, [allEngrams, engramSearch, engramSourceFilter]);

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
    setAddPanel('none');
    setSimResult(null);
  };

  const addExternalDrop = () => {
    const resolved = resolveExternalDrop(extDropCode, allDrops, allCreatures, extDropLabel);
    if (!resolved) return;

    // If matched an existing LootDrop in DB, use DB definition directly
    if (resolved.foundDrop) {
      addLootDrop(resolved.foundDrop, dinoMode === 'replace');
      setExtDropCode('');
      setExtDropLabel('');
      return;
    }

    // If matched an existing Creature in DB, use DB creature directly
    if (resolved.foundCreature) {
      addDinoDrop(resolved.foundCreature, false);
      setExtDropCode('');
      setExtDropLabel('');
      return;
    }

    const id = `ext_drop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const setId = uid('set');
    const override: LootDropProjectOverride = {
      lootDropId: id,
      cls: resolved.cls,
      label: `🔧 ${resolved.label} (Mã ngoài)`,
      color: 'Orange',
      mode: dinoMode,
      minSets: 1,
      maxSets: 1,
      preventDuplicates: true,
      multMin: 1,
      multMax: 1,
      itemSets: [
        {
          id: setId,
          label: `${resolved.label} Loot Set`,
          minEntries: 1,
          maxEntries: 1,
          weight: 1,
          preventDuplicates: true,
          entries: [],
        },
      ],
    };
    onChange((p) => ({ ...p, lootDrops: [...p.lootDrops, override] }));
    setSelectedDropId(id);
    setSelectedSetId(setId);
    setExtDropCode('');
    setExtDropLabel('');
    setAddPanel('none');
  };

  const addDinoDrop = (creature: CreatureDef, copyTemplateFromActive: boolean) => {
    const { cls, matchedDrop } = inferDinoDropClass(creature, allDrops);
    const id = `dino_${creature.id}`;
    const existing = project.lootDrops.find((d) => d.lootDropId === id || d.cls === cls);
    if (existing) {
      setSelectedDropId(existing.lootDropId);
      setAddPanel('none');
      return;
    }

    const itemSets: LootItemSet[] =
      copyTemplateFromActive && activeDrop
        ? structuredClone(activeDrop.itemSets).map((s) => ({ ...s, id: uid('set') }))
        : matchedDrop && matchedDrop.itemSets.length > 0 && dinoMode === 'replace'
        ? structuredClone(matchedDrop.itemSets)
        : [
            {
              id: uid('set'),
              label: `${creature.label} Bonus Loot`,
              minEntries: 1,
              maxEntries: 1,
              weight: 1,
              preventDuplicates: true,
              entries: [],
            },
          ];

    const override: LootDropProjectOverride = {
      lootDropId: id,
      cls,
      label: `🦖 ${creature.label} (${creature.isOfficial === false ? `Mod: ${creature.pack}` : 'Vanilla'})`,
      color: creature.isOfficial === false ? 'Orange' : 'Cyan',
      mode: dinoMode,
      minSets: 1,
      maxSets: 1,
      preventDuplicates: true,
      multMin: 1,
      multMax: 1,
      itemSets,
    };

    onChange((p) => ({ ...p, lootDrops: [...p.lootDrops, override] }));
    setSelectedDropId(id);
    setSelectedSetId(itemSets[0]?.id || null);
    setAddPanel('none');
    setSimResult(null);
  };

  const applyBulkModDinoDrops = () => {
    if (!bulkModFilter) return;
    const targets = allCreatures.filter((c) => matchesSourceFilter(c, bulkModFilter));
    if (targets.length === 0) return;

    const templateDrop =
      project.lootDrops.find((d) => d.lootDropId === bulkSourceDropId) || activeDrop || null;

    const baseSets: LootItemSet[] =
      templateDrop && templateDrop.itemSets.length > 0
        ? templateDrop.itemSets
        : [
            {
              id: uid('set'),
              label: 'Mod Dino Bonus Loot',
              minEntries: 1,
              maxEntries: 1,
              weight: 1,
              preventDuplicates: true,
              entries: [],
            },
          ];

    let addedCount = 0;
    onChange((p) => {
      const existingIds = new Set(p.lootDrops.map((d) => d.lootDropId));
      const nextDrops = [...p.lootDrops];

      for (const cr of targets) {
        const id = `dino_${cr.id}`;
        const { cls } = inferDinoDropClass(cr, allDrops);
        const clonedSets = structuredClone(baseSets).map((s) => ({
          ...s,
          id: uid('set'),
          entries: s.entries.map((e) => ({ ...e, id: uid('ent') })),
        }));

        if (existingIds.has(id)) {
          const idx = nextDrops.findIndex((d) => d.lootDropId === id);
          if (idx >= 0) {
            nextDrops[idx] = { ...nextDrops[idx], mode: bulkMode, itemSets: clonedSets };
          }
        } else {
          nextDrops.push({
            lootDropId: id,
            cls,
            label: `🦖 ${cr.label} (${cr.isOfficial === false ? `Mod: ${cr.pack}` : 'Vanilla'})`,
            color: cr.isOfficial === false ? 'Orange' : 'Cyan',
            mode: bulkMode,
            minSets: templateDrop?.minSets || 1,
            maxSets: templateDrop?.maxSets || 1,
            preventDuplicates: templateDrop?.preventDuplicates ?? true,
            multMin: 1,
            multMax: 1,
            itemSets: clonedSets,
          });
          existingIds.add(id);
        }
        addedCount++;
      }

      return { ...p, lootDrops: nextDrops };
    });

    setBulkStatus(
      `Đã áp dụng bảng Loot Drop (${bulkMode === 'append' ? 'Thêm vào drop gốc' : 'Ghi đè hoàn toàn'}) cho ${addedCount} loài thú!`
    );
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
          <h2 className="text-xl font-semibold text-white">Loot Drops & Dino/Boss Drop Editor</h2>
          <p className="text-sm text-slate-400">
            Chỉnh vật phẩm rơi ra từ Supply Crate, Hang, Boss, hoặc trực tiếp trên từng con thú (Vanilla & Mod) hoặc toàn bộ 1 Mod.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {activeDrop && (
            <button onClick={simulateDrop} className="beacon-btn beacon-btn-secondary text-xs">
              <Dice5 className="w-4 h-4 text-amber-400" />
              Simulate Roll
            </button>
          )}
          <button
            onClick={() => setAddPanel(addPanel === 'crate' ? 'none' : 'crate')}
            className={`beacon-btn text-xs ${addPanel === 'crate' ? 'beacon-btn-primary' : 'beacon-btn-secondary'}`}
          >
            <Plus className="w-3.5 h-3.5" />
            Thêm Supply Crate / Boss
          </button>
          <button
            onClick={() => setAddPanel(addPanel === 'dino' ? 'none' : 'dino')}
            className={`beacon-btn text-xs ${addPanel === 'dino' ? 'beacon-btn-primary' : 'beacon-btn-secondary'}`}
          >
            <Bug className="w-3.5 h-3.5 text-cyan-400" />
            Thêm Drop Theo Thú
          </button>
          <button
            onClick={() => {
              setAddPanel(addPanel === 'bulk_mod' ? 'none' : 'bulk_mod');
              setBulkStatus(null);
            }}
            className={`beacon-btn text-xs ${addPanel === 'bulk_mod' ? 'beacon-btn-primary' : 'beacon-btn-primary'}`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            Áp Dụng Hàng Loạt Theo Mod
          </button>
        </div>
      </div>

      {/* PANEL 1: Add Official Supply Crate / Boss Loot Drop */}
      {addPanel === 'crate' && (
        <div className="beacon-card p-4 border-violet-500/50 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Chọn Supply Crate / Hang / Boss Drop ({allDrops.length})</h3>
            <button className="text-xs text-slate-400 hover:text-white cursor-pointer" onClick={() => setAddPanel('none')}>
              Đóng
            </button>
          </div>
          {/* External Custom Drop Code Input */}
          <div className="p-3 rounded-lg bg-[#12151c] border border-amber-500/35 space-y-2">
            <div className="text-[11px] font-semibold text-amber-300">
              Nhập mã Drop / ClassString bên ngoài (khi Mod chưa có trong kho data)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                className="beacon-input text-xs sm:col-span-3"
                placeholder="Tên gợi nhớ (tùy chọn)"
                value={extDropLabel}
                onChange={(e) => setExtDropLabel(e.target.value)}
              />
              <input
                type="text"
                className="beacon-input text-xs font-mono sm:col-span-6"
                placeholder="Dán DinoDropInventoryComponent_..._C hoặc SupplyCrate_..._C hoặc Blueprint'...'..."
                value={extDropCode}
                onChange={(e) => setExtDropCode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addExternalDrop()}
              />
              <button
                onClick={addExternalDrop}
                className="beacon-btn beacon-btn-primary text-xs justify-center sm:col-span-3"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm Mã Ngoài
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                className="beacon-input w-full pl-9 text-xs"
                placeholder="Tìm Supply Crate, Cave, Boss, Alpha Rex, Deep Sea..."
                value={dropSearch}
                onChange={(e) => setDropSearch(e.target.value)}
                autoFocus
              />
            </div>
            <SourceFilterSelect value={dropSourceFilter} onChange={setDropSourceFilter} modNames={dropModNames} />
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
                    <span className="text-xs font-medium text-white truncate">{d.label}</span>
                    <SourceBadge isOfficial={d.isOfficial} pack={d.pack} />
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 truncate mt-0.5">{d.cls}</div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    onClick={() => addLootDrop(d, true)}
                    className="text-xs px-2 py-1 rounded bg-violet-600 hover:bg-violet-500 text-white cursor-pointer"
                    title="Nạp sẵn danh sách đồ mặc định"
                  >
                    + Gốc
                  </button>
                  <button
                    onClick={() => addLootDrop(d, false)}
                    className="text-xs px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 cursor-pointer"
                    title="Tạo bảng trống"
                  >
                    + Trống
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PANEL 2: Add Drop for Specific Creature / Boss (Vanilla or Mod) */}
      {addPanel === 'dino' && (
        <div className="beacon-card p-4 border-cyan-500/50 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-cyan-300 flex items-center gap-1.5">
                <Bug className="w-4 h-4" /> Chỉnh Đồ Rơi Ra Cho Từng Con Thú / Boss (Vanilla & Mod)
              </h3>
              <p className="text-xs text-slate-400">
                Chọn bất kỳ con thú Vanilla hoặc Mod nào để tự tạo <code className="text-cyan-300">DinoDropInventoryComponent</code> (có thể sửa tay ClassString sau khi thêm).
              </p>
            </div>
            <button className="text-xs text-slate-400 hover:text-white cursor-pointer" onClick={() => setAddPanel('none')}>
              Đóng
            </button>
          </div>
          {/* External Custom Drop Code Input */}
          <div className="p-3 rounded-lg bg-[#12151c] border border-amber-500/35 space-y-2">
            <div className="text-[11px] font-semibold text-amber-300">
              Nhập mã Drop / ClassString bên ngoài (khi Mod chưa có trong kho data)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                className="beacon-input text-xs sm:col-span-3"
                placeholder="Tên gợi nhớ (tùy chọn)"
                value={extDropLabel}
                onChange={(e) => setExtDropLabel(e.target.value)}
              />
              <input
                type="text"
                className="beacon-input text-xs font-mono sm:col-span-6"
                placeholder="Dán DinoDropInventoryComponent_..._C hoặc SupplyCrate_..._C hoặc Blueprint'...'..."
                value={extDropCode}
                onChange={(e) => setExtDropCode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addExternalDrop()}
              />
              <button
                onClick={addExternalDrop}
                className="beacon-btn beacon-btn-primary text-xs justify-center sm:col-span-3"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm Mã Ngoài
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                className="beacon-input w-full pl-9 text-xs"
                placeholder="Tìm tên khủng long / boss (VD: Rex, Giga, Alpha, Celestial, Demonic...)..."
                value={dinoSearch}
                onChange={(e) => setDinoSearch(e.target.value)}
                autoFocus
              />
            </div>
            <SourceFilterSelect value={dinoSourceFilter} onChange={setDinoSourceFilter} modNames={creatureModNames} />
            <select
              className="beacon-input text-xs"
              value={dinoMode}
              onChange={(e) => setDinoMode(e.target.value as 'append' | 'replace')}
            >
              <option value="append">Chế độ: Thêm vào drop gốc (Append)</option>
              <option value="replace">Chế độ: Ghi đè toàn bộ (Replace)</option>
            </select>
          </div>
          <div className="max-h-64 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
            {filteredCreatures.map((cr) => {
              const inferred = inferDinoDropClass(cr, allDrops);
              return (
                <div
                  key={cr.id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#12151c] border border-[#262c3b] hover:border-cyan-500/50"
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium text-white truncate">{cr.label}</span>
                      <SourceBadge isOfficial={cr.isOfficial} pack={cr.pack} />
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 truncate mt-0.5">{inferred.cls}</div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      onClick={() => addDinoDrop(cr, false)}
                      className="text-xs px-2 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
                    >
                      + Tạo Drop
                    </button>
                    {activeDrop && (
                      <button
                        onClick={() => addDinoDrop(cr, true)}
                        className="text-xs px-2 py-1 rounded bg-violet-600/80 hover:bg-violet-500 text-white cursor-pointer"
                        title={`Sao chép Item Sets từ "${activeDrop.label}"`}
                      >
                        + Copy Mẫu
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PANEL 3: Bulk Apply Drop to ALL Creatures in a Mod (or Vanilla) */}
      {addPanel === 'bulk_mod' && (
        <div className="beacon-card p-4 border-amber-500/50 bg-amber-500/[0.04] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-amber-300 flex items-center gap-1.5">
                <Wand2 className="w-4 h-4" /> Áp Dụng Loot Drop Hàng Loạt Cho Toàn Bộ Thú Của 1 Mod
              </h3>
              <p className="text-xs text-slate-400">
                Chọn 1 bảng Loot Drop mẫu bạn đã tạo (chứa vật phẩm muốn rơi) rồi áp dụng cùng lúc cho toàn bộ thú của 1 Mod chỉ bằng 1 click!
              </p>
            </div>
            <button className="text-xs text-slate-400 hover:text-white cursor-pointer" onClick={() => setAddPanel('none')}>
              Đóng
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">1. Chọn nhóm thú / Mod mục tiêu</label>
              <SourceFilterSelect
                value={bulkModFilter || 'vanilla'}
                onChange={(v) => setBulkModFilter(v)}
                modNames={creatureModNames}
                className="w-full"
              />
              <div className="text-[10px] text-slate-400 mt-1">
                Số thú sẽ áp dụng:{' '}
                <strong className="text-amber-300">
                  {allCreatures.filter((c) => matchesSourceFilter(c, bulkModFilter || 'vanilla')).length}
                </strong>{' '}
                loài
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">2. Lấy Item Sets mẫu từ Drop</label>
              <select
                className="beacon-input w-full text-xs"
                value={bulkSourceDropId || activeDrop?.lootDropId || ''}
                onChange={(e) => setBulkSourceDropId(e.target.value)}
              >
                <option value="">-- Tạo Item Set trống --</option>
                {project.lootDrops.map((d) => (
                  <option key={d.lootDropId} value={d.lootDropId}>
                    {d.label} ({d.itemSets.length} sets)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">3. Chế độ rơi đồ</label>
              <select
                className="beacon-input w-full text-xs"
                value={bulkMode}
                onChange={(e) => setBulkMode(e.target.value as 'append' | 'replace')}
              >
                <option value="append">Append — Giữ drop gốc + Rơi thêm đồ mới (Khuyên dùng)</option>
                <option value="replace">Replace — Thay thế hoàn toàn drop gốc</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-emerald-400">{bulkStatus}</span>
            <button
              onClick={() => {
                if (!bulkModFilter) setBulkModFilter('vanilla');
                applyBulkModDinoDrops();
              }}
              className="beacon-btn beacon-btn-primary text-xs"
            >
              <Wand2 className="w-3.5 h-3.5" /> Áp Dụng Hàng Loạt Ngay
            </button>
          </div>
        </div>
      )}

      {/* Simulator Results Banner */}
      {simResult && (
        <div className="beacon-card p-4 border-amber-500/40 bg-amber-500/[0.05]">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
              <Sparkles className="w-4 h-4" />
              Kết quả mô phỏng cho {activeDrop?.label}
            </div>
            <div className="flex gap-2">
              <button onClick={simulateDrop} className="text-xs text-amber-300 hover:underline cursor-pointer">
                Quay lại
              </button>
              <button onClick={() => setSimResult(null)} className="text-xs text-slate-400 hover:text-white cursor-pointer">
                Đóng
              </button>
            </div>
          </div>
          {simResult.length === 0 ? (
            <p className="text-xs text-slate-400">Chưa có vật phẩm nào trong Item Set để mô phỏng.</p>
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
          <div className="text-base font-medium text-slate-200">Chưa cấu hình Loot Drop nào</div>
          <p className="text-xs text-slate-400 max-w-lg mx-auto">
            Bấm <strong>Thêm Supply Crate / Boss</strong>, <strong>Thêm Drop Theo Thú</strong> (chỉnh cho từng con thú Vanilla/Mod) hoặc{' '}
            <strong>Áp Dụng Hàng Loạt Theo Mod</strong> ở phía trên để tự động sinh mã <code className="text-violet-300">ConfigOverrideSupplyCrateItems</code>.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Column 1: Configured Loot Drops */}
          <div className="lg:col-span-3 beacon-card p-3 space-y-1.5 max-h-[640px] overflow-y-auto">
            <div className="flex items-center justify-between px-2 pb-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Danh sách ({project.lootDrops.length})
              </span>
              {project.lootDrops.length > 3 && (
                <button
                  onClick={() => {
                    onChange((p) => ({ ...p, lootDrops: [] }));
                    setSelectedDropId(null);
                  }}
                  className="text-[10px] text-red-400 hover:underline cursor-pointer"
                >
                  Xóa hết
                </button>
              )}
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
                    isActive
                      ? 'bg-violet-600/20 border border-violet-500/50 text-white'
                      : 'hover:bg-[#202532] text-slate-300 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: DROP_COLORS[d.color] || '#94a3b8' }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{d.label}</div>
                      <div className="text-[10px] text-slate-500">
                        {d.itemSets.length} sets · {d.mode}
                      </div>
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
              <div className="beacon-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold text-white truncate">{activeDrop.label}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[11px] text-slate-400 shrink-0">ClassString:</span>
                      <input
                        type="text"
                        className="beacon-input text-[11px] font-mono py-0.5 flex-1 max-w-md"
                        value={activeDrop.cls}
                        onChange={(e) => updateActiveDrop((d) => ({ ...d, cls: e.target.value }))}
                        title="Có thể chỉnh sửa trực tiếp SupplyCrateClassString / DinoDropInventoryComponent"
                      />
                    </div>
                  </div>
                  <select
                    className="beacon-input text-xs"
                    value={activeDrop.mode}
                    onChange={(e) =>
                      updateActiveDrop((d) => ({ ...d, mode: e.target.value as 'replace' | 'append' }))
                    }
                  >
                    <option value="replace">Ghi đè toàn bộ (Replace)</option>
                    <option value="append">Thêm vào drop gốc (Append)</option>
                  </select>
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
                      Không rơi trùng Item Set (Prevent Duplicates)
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
                      <Plus className="w-3.5 h-3.5" /> Thêm Set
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
                              {s.entries.length} vật phẩm · Weight {s.weight}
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
                          <label className="block text-[10px] text-slate-400 mb-1">Tên Set</label>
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
                          Vật phẩm trong Set ({activeSet.entries.length})
                        </span>
                        <button
                          onClick={() => setAddingItemToSetId(addingItemToSetId ? null : activeSet.id)}
                          className="beacon-btn beacon-btn-primary text-xs py-1 px-2.5"
                        >
                          <Plus className="w-3.5 h-3.5" /> Thêm Vật Phẩm
                        </button>
                      </div>

                      {addingItemToSetId === activeSet.id && (
                        <div className="p-3 rounded-lg bg-[#12151c] border border-violet-500/40 space-y-2">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              className="beacon-input flex-1 text-xs"
                              placeholder="Tìm bất kỳ vật phẩm Vanilla hoặc Mod nào..."
                              value={engramSearch}
                              onChange={(e) => setEngramSearch(e.target.value)}
                              autoFocus
                            />
                            <SourceFilterSelect
                              value={engramSourceFilter}
                              onChange={setEngramSourceFilter}
                              modNames={engramModNames}
                              className="w-40"
                            />
                          </div>
                          <div className="flex gap-2 pt-1 border-t border-[#242a38]">
                            <input
                              type="text"
                              className="beacon-input flex-1 text-xs font-mono"
                              placeholder="Hoặc dán mã vật phẩm bên ngoài (PrimalItem_..._C hoặc Blueprint'...')..."
                              value={extItemCode}
                              onChange={(e) => setExtItemCode(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const res = resolveExternalEngram(extItemCode, allEngrams);
                                  if (res) {
                                    addEntryToSet(activeSet.id, res.engram ? res.engram.id : res.cls);
                                    setExtItemCode('');
                                  }
                                }
                              }}
                            />
                            <button
                              onClick={() => {
                                const res = resolveExternalEngram(extItemCode, allEngrams);
                                if (res) {
                                  addEntryToSet(activeSet.id, res.engram ? res.engram.id : res.cls);
                                  setExtItemCode('');
                                }
                              }}
                              className="beacon-btn beacon-btn-secondary text-xs shrink-0 text-amber-300"
                            >
                              + Thêm Mã Ngoài
                            </button>
                          </div>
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
                                    <span className="text-slate-400 shrink-0">(+{ent.items.length - 1} more)</span>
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
                            Chưa có vật phẩm trong Set này. Bấm "Thêm Vật Phẩm" ở trên.
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="text-center text-xs text-slate-500 py-10">
                      Chọn hoặc tạo một Item Set ở cột bên trái.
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
