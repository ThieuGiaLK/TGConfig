import React, { useMemo, useState } from 'react';
import { BeaconDataset, BeaconProject } from '../../types/beacon';
import {
  SourceBadge,
  SourceFilterSelect,
  collectModNames,
  matchesSourceFilter,
} from '../SourceBadge';
import { Search, Copy, Check, Terminal, Palette, Dna, Bug, Package } from 'lucide-react';

interface Props {
  project: BeaconProject;
  dataset: BeaconDataset | null;
}

export const DatabaseExplorer: React.FC<Props> = ({ project, dataset }) => {
  const [tab, setTab] = useState<'cheats' | 'colors' | 'traits'>('cheats');
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'creature' | 'engram'>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const modNames = useMemo(
    () => collectModNames([...(dataset?.creatures || []), ...(dataset?.engrams || [])]),
    [dataset]
  );
  const [qty, setQty] = useState(1);
  const [quality, setQuality] = useState(0);
  const [blueprint, setBlueprint] = useState(false);
  const [dinoLevel, setDinoLevel] = useState(150);
  const [colorRegion, setColorRegion] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyCmd = (key: string, cmd: string) => {
    navigator.clipboard.writeText(cmd);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const cheatEntries = useMemo(() => {
    const items: {
      id: string;
      kind: 'creature' | 'engram';
      label: string;
      cls: string;
      pack?: string | null;
      isOfficial?: boolean;
      code: string;
      altCode?: string;
    }[] = [];

    if (kindFilter === 'all' || kindFilter === 'creature') {
      for (const c of dataset?.creatures || []) {
        items.push({
          id: `cr_${c.id}`,
          kind: 'creature',
          label: c.label,
          cls: c.cls,
          pack: c.pack,
          isOfficial: c.isOfficial,
          code: `cheat summon ${c.cls}`,
          altCode: `cheat gmsummon "${c.cls}" ${dinoLevel}`,
        });
      }
    }

    if (kindFilter === 'all' || kindFilter === 'engram') {
      for (const e of dataset?.engrams || []) {
        const bpFlag = blueprint ? 1 : 0;
        const code = e.gfi
          ? `cheat gfi ${e.gfi} ${qty} ${quality} ${bpFlag}`
          : `cheat giveitem "${e.cls}" ${qty} ${quality} ${bpFlag}`;
        items.push({
          id: `en_${e.id}`,
          kind: 'engram',
          label: e.label,
          cls: e.cls,
          pack: e.pack,
          isOfficial: e.isOfficial,
          code,
        });
      }
    }

    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (!matchesSourceFilter(it, sourceFilter)) return false;
      if (!q) return true;
      return (
        it.label.toLowerCase().includes(q) ||
        it.cls.toLowerCase().includes(q) ||
        it.code.toLowerCase().includes(q) ||
        (it.pack || '').toLowerCase().includes(q)
      );
    });
  }, [dataset, kindFilter, sourceFilter, search, qty, quality, blueprint, dinoLevel]);

  const colors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (dataset?.colors || []).filter(
      (c) =>
        !q ||
        c.label.toLowerCase().includes(q) ||
        String(c.id).includes(q) ||
        (c.code || '').toLowerCase().includes(q)
    );
  }, [dataset, search]);

  const traits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (dataset?.traits || []).filter(
      (t) =>
        !q ||
        t.label.toLowerCase().includes(q) ||
        (t.desc || '').toLowerCase().includes(q)
    );
  }, [dataset, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Terminal className="w-5 h-5 text-cyan-400" /> Kho Dữ Liệu & Spawn Codes
          </h2>
          <p className="text-sm text-slate-400">
            Tra cứu nhanh lệnh Spawn Thú / Đồ (GFI, Summon, GMSummon), Bảng Màu Dino & Gene Traits từ dữ liệu usebeacon.app.
          </p>
        </div>

        <div className="flex gap-1 bg-[#12151c] p-1 rounded-lg border border-[#262c3b]">
          <button
            onClick={() => setTab('cheats')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
              tab === 'cheats' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" /> Spawn Codes
          </button>
          <button
            onClick={() => setTab('colors')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
              tab === 'colors' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Palette className="w-3.5 h-3.5" /> Bảng Màu ({dataset?.colors?.length || 0})
          </button>
          {(dataset?.traits?.length || 0) > 0 && (
            <button
              onClick={() => setTab('traits')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
                tab === 'traits' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Dna className="w-3.5 h-3.5" /> Gene Traits ({dataset?.traits?.length || 0})
            </button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex flex-wrap gap-2.5 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="beacon-input w-full pl-9 text-xs"
            placeholder={
              tab === 'cheats'
                ? 'Tìm tên thú, tên đồ, ClassString, mã GFI hoặc tên Mod...'
                : tab === 'colors'
                ? 'Tìm tên màu hoặc Color ID (VD: Red, Cyan, 14)...'
                : 'Tìm Gene Trait...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {tab === 'cheats' && (
          <>
            <select
              className="beacon-input text-xs"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as 'all' | 'creature' | 'engram')}
            >
              <option value="all">Thú + Đồ</option>
              <option value="creature">Chỉ Thú ({dataset?.creatures?.length || 0})</option>
              <option value="engram">Chỉ Đồ ({dataset?.engrams?.length || 0})</option>
            </select>
            <SourceFilterSelect value={sourceFilter} onChange={setSourceFilter} modNames={modNames} />
          </>
        )}

        {tab === 'colors' && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Region (0–5):</span>
            <select
              className="beacon-input text-xs py-1"
              value={colorRegion}
              onChange={(e) => setColorRegion(parseInt(e.target.value, 10))}
            >
              {[0, 1, 2, 3, 4, 5].map((r) => (
                <option key={r} value={r}>
                  Region {r}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Spawn Code Parameter Controls */}
      {tab === 'cheats' && (
        <div className="beacon-card p-3 flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Số lượng (Qty):</span>
            <input
              type="number"
              min={1}
              className="beacon-input w-16 py-1 text-xs font-mono"
              value={qty}
              onChange={(e) => setQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Quality:</span>
            <input
              type="number"
              min={0}
              max={100}
              className="beacon-input w-16 py-1 text-xs font-mono"
              value={quality}
              onChange={(e) => setQuality(Math.max(0, parseInt(e.target.value, 10) || 0))}
            />
          </div>
          <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={blueprint}
              onChange={(e) => setBlueprint(e.target.checked)}
              className="accent-violet-500"
            />
            Blueprint
          </label>
          <div className="h-4 w-px bg-[#2a3142]" />
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Level GMSummon:</span>
            <input
              type="number"
              min={1}
              className="beacon-input w-20 py-1 text-xs font-mono"
              value={dinoLevel}
              onChange={(e) => setDinoLevel(Math.max(1, parseInt(e.target.value, 10) || 150))}
            />
          </div>
        </div>
      )}

      {/* TAB 1: SPAWN CODES */}
      {tab === 'cheats' && (
        <div className="beacon-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#12151c] text-slate-400 border-b border-[#262c3b]">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Tên & Nguồn</th>
                  <th className="py-2.5 px-3 font-medium">Lệnh Spawn (Copy)</th>
                  <th className="py-2.5 px-3 font-medium text-right w-36">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222836]">
                {cheatEntries.slice(0, 120).map((it) => (
                  <tr key={it.id} className="hover:bg-[#1c202b]">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {it.kind === 'creature' ? (
                          <Bug className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        ) : (
                          <Package className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                        )}
                        <span className="font-medium text-white">{it.label}</span>
                        <SourceBadge isOfficial={it.isOfficial} pack={it.pack} />
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5">{it.cls}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <code className="text-[11px] font-mono text-emerald-300 bg-[#12151c] px-2 py-1 rounded border border-[#242a38] inline-block break-all">
                        {it.code}
                      </code>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => copyCmd(it.id, it.code)}
                          className="beacon-btn beacon-btn-secondary text-[11px] py-1 px-2"
                        >
                          {copiedKey === it.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          Copy
                        </button>
                        {it.altCode && (
                          <button
                            onClick={() => copyCmd(`${it.id}_gm`, it.altCode!)}
                            className="beacon-btn beacon-btn-secondary text-[11px] py-1 px-2 text-cyan-300"
                            title={it.altCode}
                          >
                            {copiedKey === `${it.id}_gm` ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              'Tamed'
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {cheatEntries.length > 120 && (
            <div className="text-center text-xs text-slate-500 py-2 border-t border-[#262c3b]">
              Đang hiển thị 120 / {cheatEntries.length.toLocaleString()} kết quả. Gõ từ khóa để lọc chính xác hơn.
            </div>
          )}
        </div>
      )}

      {/* TAB 2: COLORS */}
      {tab === 'colors' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
          {colors.map((col) => {
            const hex = col.code?.startsWith('#') ? col.code : `#${(col.code || '888888').slice(0, 6)}`;
            const cmd = `cheat setTargetDinoColor ${colorRegion} ${col.id}`;
            return (
              <button
                key={col.id}
                onClick={() => copyCmd(`col_${col.id}`, cmd)}
                className="beacon-card p-2.5 text-left hover:border-violet-500/60 transition-colors cursor-pointer flex items-center gap-2.5"
                title={`Click để copy: ${cmd}`}
              >
                <span
                  className="w-8 h-8 rounded-md shrink-0 border border-white/15"
                  style={{ backgroundColor: hex }}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-white truncate">{col.label}</div>
                  <div className="text-[10px] font-mono text-slate-400">
                    ID {col.id} · {copiedKey === `col_${col.id}` ? 'Đã copy!' : hex}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* TAB 3: GENE TRAITS (ASA) */}
      {tab === 'traits' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {traits.map((tr) => (
            <div key={tr.id} className="beacon-card p-3.5 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">{tr.label}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-violet-500/20 text-violet-300">
                  Max Stack: {tr.max}
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{tr.desc}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
