import React, { useMemo, useState } from 'react';
import { BeaconDataset } from '../../types/beacon';
import {
  SourceBadge,
  SourceFilterSelect,
  collectModNames,
  matchesSourceFilter,
} from '../SourceBadge';
import { Search, Copy, Check, Package } from 'lucide-react';

interface Props {
  dataset: BeaconDataset | null;
}

export const ItemWikiEditor: React.FC<Props> = ({ dataset }) => {
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [qty, setQty] = useState(1);
  const [quality, setQuality] = useState(0);
  const [blueprint, setBlueprint] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const engrams = dataset?.engrams || [];
  const modNames = useMemo(() => collectModNames(engrams), [engrams]);

  const copyCmd = (key: string, cmd: string) => {
    navigator.clipboard.writeText(cmd);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return engrams.filter((e) => {
      if (!matchesSourceFilter(e, sourceFilter)) return false;
      if (!q) return true;
      return (
        e.label.toLowerCase().includes(q) ||
        e.cls.toLowerCase().includes(q) ||
        (e.gfi || '').toLowerCase().includes(q) ||
        (e.entry || '').toLowerCase().includes(q) ||
        (e.pack || '').toLowerCase().includes(q)
      );
    });
  }, [engrams, search, sourceFilter]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-white flex items-center gap-2">
          <Package className="w-5 h-5 text-violet-400" /> Item Wiki & Spawn Codes
        </h2>
        <p className="text-sm text-slate-400">
          Tra cứu toàn bộ vật phẩm & Engram (Vanilla + Mod), xem Stack / Level / EP và copy nhanh lệnh GFI hoặc GiveItem.
        </p>
      </div>

      {/* Search & Controls */}
      <div className="flex flex-wrap gap-2.5 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="beacon-input w-full pl-9 text-xs"
            placeholder="Tìm tên đồ, mã GFI, ClassString hoặc tên Mod..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <SourceFilterSelect value={sourceFilter} onChange={setSourceFilter} modNames={modNames} />
      </div>

      {/* Spawn Parameters */}
      <div className="beacon-card p-3 flex flex-wrap items-center gap-4 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400">Số lượng (Qty):</span>
          <input
            type="number"
            min={1}
            className="beacon-input w-20 py-1 text-xs font-mono text-right"
            value={qty}
            onChange={(e) => setQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400">Chất lượng (Quality):</span>
          <input
            type="number"
            min={0}
            max={100}
            className="beacon-input w-20 py-1 text-xs font-mono text-right"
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
          Sinh bản vẽ (Blueprint)
        </label>
        <span className="text-slate-500 ml-auto">
          Tổng: <strong className="text-slate-200">{filteredItems.length.toLocaleString()}</strong> vật phẩm
        </span>
      </div>

      {/* Item Table */}
      <div className="beacon-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#12151c] text-slate-400 border-b border-[#262c3b]">
              <tr>
                <th className="py-2.5 px-3 font-medium">Vật Phẩm & Nguồn</th>
                <th className="py-2.5 px-3 font-medium w-28">Stack / Lv</th>
                <th className="py-2.5 px-3 font-medium">Lệnh Spawn (GFI / GiveItem)</th>
                <th className="py-2.5 px-3 font-medium text-right w-40">Copy nhanh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222836]">
              {filteredItems.slice(0, 120).map((e) => {
                const bpFlag = blueprint ? 1 : 0;
                const gfiCmd = e.gfi ? `cheat gfi ${e.gfi} ${qty} ${quality} ${bpFlag}` : '';
                const giveCmd = `cheat giveitem "${e.cls}" ${qty} ${quality} ${bpFlag}`;
                const primaryCmd = gfiCmd || giveCmd;
                return (
                  <tr key={e.id} className="hover:bg-[#1c202b]">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-medium text-white">{e.label}</span>
                        <SourceBadge isOfficial={e.isOfficial} pack={e.pack} />
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5 truncate max-w-[300px]">
                        {e.cls}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-[11px] font-mono text-slate-400">
                      ×{e.stack} · Lv{e.lvl ?? '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <code className="text-[11px] font-mono text-emerald-300 bg-[#12151c] px-2 py-1 rounded border border-[#242a38] inline-block break-all">
                        {primaryCmd}
                      </code>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => copyCmd(`${e.id}_p`, primaryCmd)}
                          className="beacon-btn beacon-btn-secondary text-[11px] py-1 px-2"
                        >
                          {copiedKey === `${e.id}_p` ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {gfiCmd ? 'GFI' : 'Copy'}
                        </button>
                        {gfiCmd && (
                          <button
                            onClick={() => copyCmd(`${e.id}_cls`, e.cls)}
                            className="beacon-btn beacon-btn-secondary text-[11px] py-1 px-2 text-slate-300"
                            title={`Copy ClassString: ${e.cls}`}
                          >
                            {copiedKey === `${e.id}_cls` ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              'Class'
                            )}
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
          <div className="text-center text-xs text-slate-500 py-2 border-t border-[#262c3b]">
            Đang hiển thị 120 / {filteredItems.length.toLocaleString()} vật phẩm. Dùng ô tìm kiếm hoặc lọc theo Mod.
          </div>
        )}
      </div>
    </div>
  );
};
