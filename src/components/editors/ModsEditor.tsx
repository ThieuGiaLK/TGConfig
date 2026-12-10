import React, { useMemo, useRef, useState } from 'react';
import { BeaconDataset, BeaconProject, CreatureDef, CustomModPack, EngramDef } from '../../types/beacon';
import {
  Search,
  Puzzle,
  Plus,
  Trash2,
  Download,
  Upload,
  Sparkles,
  CheckCircle2,
  Bug,
  Package,
} from 'lucide-react';

interface Props {
  project: BeaconProject;
  dataset: BeaconDataset | null;
  onChange: (updater: (p: BeaconProject) => BeaconProject) => void;
}

function uid(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export const ModsEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const [tab, setTab] = useState<'catalog' | 'custom'>('catalog');
  const [search, setSearch] = useState('');
  const [newModName, setNewModName] = useState('');
  const [newModId, setNewModId] = useState('');
  const [selectedCustomId, setSelectedCustomId] = useState<string | null>(
    project.customMods?.[0]?.id || null
  );

  // Manual add creature/item state
  const [crLabel, setCrLabel] = useState('');
  const [crCls, setCrCls] = useState('');
  const [crTag, setCrTag] = useState('');

  const [enLabel, setEnLabel] = useState('');
  const [enCls, setEnCls] = useState('');
  const [enEntry, setEnEntry] = useState('');
  const [enGfi, setEnGfi] = useState('');

  const [bulkText, setBulkText] = useState('');
  const [bulkKind, setBulkKind] = useState<'creature' | 'engram'>('creature');
  const [bulkStatus, setBulkStatus] = useState<string | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);

  const enabledModIds = project.enabledModIds || [];
  const customMods = project.customMods || [];

  const catalogMods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (dataset?.contentPacks || [])
      .filter((cp) => !cp.official && cp.hasData)
      .filter(
        (cp) =>
          !q ||
          cp.name.toLowerCase().includes(q) ||
          (cp.marketplaceId || '').toLowerCase().includes(q)
      );
  }, [dataset, search]);

  const activeCustomMod =
    customMods.find((m) => m.id === selectedCustomId) || customMods[0] || null;

  const toggleCatalogMod = (modId: string) => {
    onChange((p) => {
      const cur = p.enabledModIds || [];
      const exists = cur.includes(modId);
      return {
        ...p,
        enabledModIds: exists ? cur.filter((id) => id !== modId) : [...cur, modId],
      };
    });
  };

  const createCustomMod = () => {
    const name = newModName.trim();
    if (!name) return;
    const mod: CustomModPack = {
      id: uid('cmod'),
      name,
      modId: newModId.trim(),
      enabled: true,
      creatures: [],
      engrams: [],
    };
    onChange((p) => ({ ...p, customMods: [...(p.customMods || []), mod] }));
    setSelectedCustomId(mod.id);
    setNewModName('');
    setNewModId('');
  };

  const updateCustomMod = (id: string, fn: (m: CustomModPack) => CustomModPack) => {
    onChange((p) => ({
      ...p,
      customMods: (p.customMods || []).map((m) => (m.id === id ? fn(m) : m)),
    }));
  };

  const addCreature = () => {
    if (!activeCustomMod || !crLabel.trim() || !crCls.trim()) return;
    const cls = crCls.trim().endsWith('_C') ? crCls.trim() : `${crCls.trim()}_C`;
    const c: CreatureDef = {
      id: uid('ccr'),
      label: crLabel.trim(),
      cls,
      tag: crTag.trim() || crLabel.trim().replace(/\s+/g, ''),
      pack: activeCustomMod.name,
      isOfficial: false,
    };
    updateCustomMod(activeCustomMod.id, (m) => ({ ...m, creatures: [...m.creatures, c] }));
    setCrLabel('');
    setCrCls('');
    setCrTag('');
  };

  const addEngram = () => {
    if (!activeCustomMod || !enLabel.trim() || !enCls.trim()) return;
    const cls = enCls.trim().endsWith('_C') ? enCls.trim() : `${enCls.trim()}_C`;
    const e: EngramDef = {
      id: uid('cen'),
      label: enLabel.trim(),
      cls,
      entry: enEntry.trim() || null,
      gfi: enGfi.trim() || null,
      stack: 100,
      lvl: 1,
      pts: 0,
      pack: activeCustomMod.name,
      isOfficial: false,
    };
    updateCustomMod(activeCustomMod.id, (m) => ({ ...m, engrams: [...m.engrams, e] }));
    setEnLabel('');
    setEnCls('');
    setEnEntry('');
    setEnGfi('');
  };

  const handleBulkImport = () => {
    if (!activeCustomMod || !bulkText.trim()) return;
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    let added = 0;
    const newCreatures: CreatureDef[] = [];
    const newEngrams: EngramDef[] = [];

    for (const line of lines) {
      // Support formats:
      // 1) "Name | ClassString" or "Name,ClassString"
      // 2) Blueprint'/Game/.../Foo_BP.Foo_BP' or "cheat Summon Foo_BP_C" or "cheat gfi ..."
      let label = '';
      let cls = '';
      let gfi: string | null = null;

      if (line.includes('|')) {
        const [a, b] = line.split('|').map((s) => s.trim());
        label = a;
        cls = b;
      } else {
        const bpMatch = line.match(/\.([A-Za-z0-9_]+)(?:['"\s]|$)/);
        const summonMatch = line.match(/(?:Summon|SDF|SpawnDino)\s+["']?([A-Za-z0-9_]+)["']?/i);
        const gfiMatch = line.match(/gfi\s+([A-Za-z0-9_]+)/i);

        if (bpMatch) {
          cls = bpMatch[1].endsWith('_C') ? bpMatch[1] : `${bpMatch[1]}_C`;
          label = bpMatch[1].replace(/_Character_BP|_BP|PrimalItem_|PrimalItemResource_|PrimalItemArmor_|PrimalItemConsumable_/g, '').replace(/_/g, ' ').trim() || cls;
        } else if (summonMatch) {
          cls = summonMatch[1].endsWith('_C') ? summonMatch[1] : `${summonMatch[1]}_C`;
          label = summonMatch[1].replace(/_Character_BP|_BP|_C$/g, '').replace(/_/g, ' ').trim() || cls;
        } else if (gfiMatch) {
          gfi = gfiMatch[1];
          cls = `${gfi}_C`;
          label = gfi.replace(/_/g, ' ');
        } else {
          cls = line.endsWith('_C') ? line : `${line}_C`;
          label = line.replace(/_C$/, '').replace(/_/g, ' ');
        }
      }

      if (!cls) continue;
      if (!cls.endsWith('_C')) cls += '_C';

      if (bulkKind === 'creature') {
        newCreatures.push({
          id: uid('ccr'),
          label: label || cls,
          cls,
          tag: (label || cls).replace(/\s+/g, ''),
          pack: activeCustomMod.name,
          isOfficial: false,
        });
        added++;
      } else {
        newEngrams.push({
          id: uid('cen'),
          label: label || cls,
          cls,
          gfi,
          stack: 100,
          lvl: 1,
          pts: 0,
          pack: activeCustomMod.name,
          isOfficial: false,
        });
        added++;
      }
    }

    updateCustomMod(activeCustomMod.id, (m) => ({
      ...m,
      creatures: [...m.creatures, ...newCreatures],
      engrams: [...m.engrams, ...newEngrams],
    }));
    setBulkText('');
    setBulkStatus(`Đã nhập nhanh ${added} ${bulkKind === 'creature' ? 'thú' : 'đồ'} vào mod "${activeCustomMod.name}".`);
  };

  const exportModJson = (mod: CustomModPack) => {
    const payload = {
      id: mod.id,
      name: mod.name,
      gameId: project.gameId,
      marketplaceId: mod.modId,
      creatures: mod.creatures,
      engrams: mod.engrams,
      lootDrops: [],
      spawnPoints: [],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mod.name.replace(/[^a-z0-9-_]+/gi, '_')}.mod.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportModJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const modName = parsed.name || file.name.replace(/\.json$/i, '');
        const mod: CustomModPack = {
          id: parsed.id || uid('cmod'),
          name: modName,
          modId: parsed.marketplaceId || parsed.modId || '',
          enabled: true,
          creatures: (parsed.creatures || []).map((c: CreatureDef) => ({
            ...c,
            id: c.id || uid('ccr'),
            pack: modName,
            isOfficial: false,
          })),
          engrams: (parsed.engrams || []).map((en: EngramDef) => ({
            ...en,
            id: en.id || uid('cen'),
            pack: modName,
            isOfficial: false,
          })),
        };
        onChange((p) => ({ ...p, customMods: [...(p.customMods || []), mod] }));
        setSelectedCustomId(mod.id);
        setTab('custom');
      } catch {
        alert('File JSON mod không hợp lệ.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Puzzle className="w-5 h-5 text-amber-400" /> Mods & Kho Dữ Liệu
          </h2>
          <p className="text-sm text-slate-400">
            Bật sẵn mod từ kho dữ liệu Beacon (usebeacon.app) hoặc tự thêm Thú & Đồ của bất kỳ mod nào.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={importFileRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImportModJson}
          />
          <button
            onClick={() => importFileRef.current?.click()}
            className="beacon-btn beacon-btn-secondary text-xs"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-400" /> Import Mod .json
          </button>
          <div className="flex gap-1 bg-[#12151c] p-1 rounded-lg border border-[#262c3b]">
            <button
              onClick={() => setTab('catalog')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                tab === 'catalog' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Kho Mod Có Sẵn ({enabledModIds.length} bật)
            </button>
            <button
              onClick={() => setTab('custom')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                tab === 'custom' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Mod Tự Thêm ({customMods.length})
            </button>
          </div>
        </div>
      </div>

      {tab === 'catalog' ? (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              className="beacon-input w-full pl-9"
              placeholder="Tìm mod có sẵn theo tên hoặc Mod ID (VD: Primal Fear, S+, Additions, Dino Storage, Awesome Spyglass)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {catalogMods.map((mod) => {
              const active = enabledModIds.includes(mod.id);
              return (
                <button
                  key={mod.id}
                  onClick={() => toggleCatalogMod(mod.id)}
                  className={`text-left p-3.5 rounded-lg border transition-all cursor-pointer flex items-start justify-between gap-2 ${
                    active
                      ? 'bg-amber-500/10 border-amber-500/50 text-white'
                      : 'bg-[#181c25] border-[#262c3b] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate flex items-center gap-1.5">
                      {active && <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      <span className="truncate">{mod.name}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 flex flex-wrap gap-2">
                      {mod.marketplaceId && (
                        <span className="font-mono text-slate-500">ID: {mod.marketplaceId}</span>
                      )}
                      {(mod.creaturesCount || 0) > 0 && (
                        <span className="text-cyan-300">{mod.creaturesCount} thú</span>
                      )}
                      {(mod.engramsCount || 0) > 0 && (
                        <span className="text-violet-300">{mod.engramsCount} đồ</span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                      active ? 'bg-amber-500/25 text-amber-300' : 'bg-[#12151c] text-slate-500'
                    }`}
                  >
                    {active ? 'ĐANG BẬT' : 'TẮT'}
                  </span>
                </button>
              );
            })}
          </div>
          {catalogMods.length === 0 && (
            <div className="beacon-card p-8 text-center text-xs text-slate-400">
              Không tìm thấy mod nào khớp từ khóa. Bạn có thể chuyển sang tab <strong>Mod Tự Thêm</strong> để thêm mod mới.
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: List of Custom Mods */}
          <div className="lg:col-span-4 beacon-card p-3.5 space-y-3">
            <div className="text-xs font-semibold text-white">Tạo Mod Mới</div>
            <div className="space-y-2">
              <input
                type="text"
                className="beacon-input w-full text-xs"
                placeholder="Tên Mod (VD: Primal Nemesis, Omega...)"
                value={newModName}
                onChange={(e) => setNewModName(e.target.value)}
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  className="beacon-input w-full text-xs font-mono"
                  placeholder="Mod ID (không bắt buộc)"
                  value={newModId}
                  onChange={(e) => setNewModId(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && createCustomMod()}
                />
                <button onClick={createCustomMod} className="beacon-btn beacon-btn-primary text-xs shrink-0">
                  <Plus className="w-3.5 h-3.5" /> Tạo
                </button>
              </div>
            </div>

            <div className="border-t border-[#262c3b] pt-2 space-y-1.5">
              {customMods.map((m) => (
                <div
                  key={m.id}
                  onClick={() => setSelectedCustomId(m.id)}
                  className={`p-2.5 rounded-lg cursor-pointer flex items-center justify-between ${
                    activeCustomMod?.id === m.id
                      ? 'bg-violet-600/20 border border-violet-500/50 text-white'
                      : 'bg-[#12151c] border border-[#242a38] text-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{m.name}</div>
                    <div className="text-[10px] text-slate-400">
                      {m.creatures.length} thú · {m.engrams.length} đồ
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      type="checkbox"
                      checked={m.enabled}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => updateCustomMod(m.id, (x) => ({ ...x, enabled: e.target.checked }))}
                      className="accent-amber-500"
                      title="Bật/Tắt mod này"
                    />
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onChange((p) => ({
                          ...p,
                          customMods: (p.customMods || []).filter((x) => x.id !== m.id),
                        }));
                      }}
                      className="p-1 text-slate-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {customMods.length === 0 && (
                <div className="text-center text-xs text-slate-500 py-6">
                  Chưa có mod tự thêm. Tạo mod mới ở trên hoặc bấm Import Mod .json.
                </div>
              )}
            </div>
          </div>

          {/* Right: Add Creatures & Engrams to Selected Custom Mod */}
          <div className="lg:col-span-8 space-y-4">
            {activeCustomMod ? (
              <>
                <div className="beacon-card p-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-white">{activeCustomMod.name}</h3>
                    <div className="text-xs text-slate-400">
                      {activeCustomMod.modId ? `Mod ID: ${activeCustomMod.modId} · ` : ''}
                      {activeCustomMod.creatures.length} thú · {activeCustomMod.engrams.length} đồ
                    </div>
                  </div>
                  <button
                    onClick={() => exportModJson(activeCustomMod)}
                    className="beacon-btn beacon-btn-secondary text-xs"
                  >
                    <Download className="w-3.5 h-3.5 text-cyan-400" /> Xuất File Mod .json (để up GitHub)
                  </button>
                </div>

                {/* Quick Bulk Import */}
                <div className="beacon-card p-4 space-y-2.5 border-amber-500/30">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" /> Nhập Nhanh Hàng Loạt (Paste Spawn Code / Blueprint / Tên|Class)
                    </div>
                    <select
                      className="beacon-input text-xs py-1"
                      value={bulkKind}
                      onChange={(e) => setBulkKind(e.target.value as 'creature' | 'engram')}
                    >
                      <option value="creature">Nhập vào danh sách Thú (Creatures)</option>
                      <option value="engram">Nhập vào danh sách Đồ (Items/Engrams)</option>
                    </select>
                  </div>
                  <textarea
                    rows={4}
                    className="beacon-input w-full font-mono text-xs"
                    placeholder={
                      bulkKind === 'creature'
                        ? 'Mỗi dòng 1 thú. Hỗ trợ:\nAlpha Celestial Rex | CelestialRex_Character_BP_C\nadmincheat Summon ToxicRex_Character_BP_C\nBlueprint\'/Game/Mods/MyMod/Dinos/FireWyvern_Character_BP.FireWyvern_Character_BP\''
                        : 'Mỗi dòng 1 món đồ. Hỗ trợ:\nTek Super Sword | PrimalItem_WeaponSuperSword_C\ncheat gfi SuperSword 1 0 0\nBlueprint\'/Game/Mods/MyMod/Items/PrimalItem_SuperArmor.PrimalItem_SuperArmor\''
                    }
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-emerald-400">{bulkStatus}</span>
                    <button onClick={handleBulkImport} className="beacon-btn beacon-btn-primary text-xs">
                      Nhập Hàng Loạt
                    </button>
                  </div>
                </div>

                {/* Add 1 Creature */}
                <div className="beacon-card p-4 space-y-3">
                  <div className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                    <Bug className="w-4 h-4" /> Thú trong Mod ({activeCustomMod.creatures.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      className="beacon-input text-xs"
                      placeholder="Tên thú (VD: Celestial Rex)"
                      value={crLabel}
                      onChange={(e) => setCrLabel(e.target.value)}
                    />
                    <input
                      type="text"
                      className="beacon-input text-xs font-mono sm:col-span-2"
                      placeholder="ClassString (VD: CelestialRex_Character_BP_C)"
                      value={crCls}
                      onChange={(e) => setCrCls(e.target.value)}
                    />
                    <button onClick={addCreature} className="beacon-btn beacon-btn-primary text-xs justify-center">
                      <Plus className="w-3.5 h-3.5" /> Thêm Thú
                    </button>
                  </div>
                  <div className="max-h-44 overflow-y-auto space-y-1">
                    {activeCustomMod.creatures.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#12151c] border border-[#242a38] text-xs"
                      >
                        <div className="truncate">
                          <span className="text-white font-medium">{c.label}</span>
                          <span className="text-[10px] font-mono text-slate-500 ml-2">{c.cls}</span>
                        </div>
                        <button
                          onClick={() =>
                            updateCustomMod(activeCustomMod.id, (m) => ({
                              ...m,
                              creatures: m.creatures.filter((x) => x.id !== c.id),
                            }))
                          }
                          className="text-slate-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Add 1 Engram / Item */}
                <div className="beacon-card p-4 space-y-3">
                  <div className="text-xs font-semibold text-violet-300 flex items-center gap-1.5">
                    <Package className="w-4 h-4" /> Đồ / Vật Phẩm trong Mod ({activeCustomMod.engrams.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      className="beacon-input text-xs"
                      placeholder="Tên đồ (VD: Super Tranq Dart)"
                      value={enLabel}
                      onChange={(e) => setEnLabel(e.target.value)}
                    />
                    <input
                      type="text"
                      className="beacon-input text-xs font-mono sm:col-span-2"
                      placeholder="ClassString (VD: PrimalItemAmmo_SuperDart_C)"
                      value={enCls}
                      onChange={(e) => setEnCls(e.target.value)}
                    />
                    <button onClick={addEngram} className="beacon-btn beacon-btn-primary text-xs justify-center">
                      <Plus className="w-3.5 h-3.5" /> Thêm Đồ
                    </button>
                  </div>
                  <div className="max-h-44 overflow-y-auto space-y-1">
                    {activeCustomMod.engrams.map((en) => (
                      <div
                        key={en.id}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#12151c] border border-[#242a38] text-xs"
                      >
                        <div className="truncate">
                          <span className="text-white font-medium">{en.label}</span>
                          <span className="text-[10px] font-mono text-slate-500 ml-2">{en.cls}</span>
                        </div>
                        <button
                          onClick={() =>
                            updateCustomMod(activeCustomMod.id, (m) => ({
                              ...m,
                              engrams: m.engrams.filter((x) => x.id !== en.id),
                            }))
                          }
                          className="text-slate-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="beacon-card p-10 text-center text-xs text-slate-500">
                Tạo hoặc chọn một Mod tự thêm ở cột bên trái để thêm Thú & Đồ.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
