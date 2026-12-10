import React, { useMemo, useState } from 'react';
import { BeaconDataset, CreatureDef } from '../../types/beacon';
import {
  SourceBadge,
  SourceFilterSelect,
  collectModNames,
  matchesSourceFilter,
} from '../SourceBadge';
import { Search, Copy, Check, Bug, Palette, Dna, Package } from 'lucide-react';

interface Props {
  dataset: BeaconDataset | null;
  onQuickCreateDinoDrop?: (creature: CreatureDef) => void;
}

function fmtSec(sec?: number | null): string {
  if (!sec || sec <= 0) return '—';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export const DinoWikiEditor: React.FC<Props> = ({ dataset, onQuickCreateDinoDrop }) => {
  const [subTab, setSubTab] = useState<'dinos' | 'colors' | 'traits'>('dinos');
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [dinoLevel, setDinoLevel] = useState(150);
  const [colorRegion, setColorRegion] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const creatures = dataset?.creatures || [];
  const modNames = useMemo(() => collectModNames(creatures), [creatures]);

  const copyCmd = (key: string, cmd: string) => {
    navigator.clipboard.writeText(cmd);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const filteredDinos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return creatures.filter((c) => {
      if (!matchesSourceFilter(c, sourceFilter)) return false;
      if (!q) return true;
      return (
        c.label.toLowerCase().includes(q) ||
        c.cls.toLowerCase().includes(q) ||
        (c.tag || '').toLowerCase().includes(q) ||
        (c.pack || '').toLowerCase().includes(q)
      );
    });
  }, [creatures, search, sourceFilter]);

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
      (t) => !q || t.label.toLowerCase().includes(q) || (t.desc || '').toLowerCase().includes(q)
    );
  }, [dataset, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Bug className="w-5 h-5 text-cyan-400" /> Dino Wiki & Spawn Codes
          </h2>
          <p className="text-sm text-slate-400">
            Tra cứu khủng long & boss (Vanilla + Mod), copy lệnh Summon / GMSummon / SDF, xem thời gian ấp & bảng màu Dino.
          </p>
        </div>

        <div className="flex gap-1 bg-[#12151c] p-1 rounded-lg border border-[#262c3b]">
          <button
            onClick={() => setSubTab('dinos')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
              subTab === 'dinos' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bug className="w-3.5 h-3.5" /> Khủng Long ({creatures.length.toLocaleString()})
          </button>
          <button
            onClick={() => setSubTab('colors')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
              subTab === 'colors' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Palette className="w-3.5 h-3.5" /> Bảng Màu ({dataset?.colors?.length || 0})
          </button>
          {(dataset?.traits?.length || 0) > 0 && (
            <button
              onClick={() => setSubTab('traits')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
                subTab === 'traits' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Dna className="w-3.5 h-3.5" /> Traits ({dataset?.traits?.length || 0})
            </button>
          )}
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap gap-2.5 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="beacon-input w-full pl-9 text-xs"
            placeholder={
              subTab === 'dinos'
                ? 'Tìm tên thú, ClassString, DinoNameTag hoặc tên Mod...'
                : subTab === 'colors'
                ? 'Tìm tên màu hoặc Color ID...'
                : 'Tìm Gene Trait...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {subTab === 'dinos' && (
          <>
            <SourceFilterSelect value={sourceFilter} onChange={setSourceFilter} modNames={modNames} />
            <div className="flex items-center gap-1.5 text-xs beacon-card px-2.5 py-1.5">
              <span className="text-slate-400">Level:</span>
              <input
                type="number"
                min={1}
                className="beacon-input w-20 py-0.5 text-xs font-mono text-right"
                value={dinoLevel}
                onChange={(e) => setDinoLevel(Math.max(1, parseInt(e.target.value, 10) || 150))}
              />
            </div>
          </>
        )}

        {subTab === 'colors' && (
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

      {/* SUBTAB 1: DINOS */}
      {subTab === 'dinos' && (
        <div className="beacon-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#12151c] text-slate-400 border-b border-[#262c3b]">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Khủng Long & Nguồn</th>
                  <th className="py-2.5 px-3 font-medium w-32">Ấp / Lớn</th>
                  <th className="py-2.5 px-3 font-medium">Lệnh Spawn</th>
                  <th className="py-2.5 px-3 font-medium text-right w-52">Thao tác nhanh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222836]">
                {filteredDinos.slice(0, 120).map((c) => {
                  const summonCmd = `cheat summon ${c.cls}`;
                  const gmCmd = `cheat gmsummon "${c.cls}" ${dinoLevel}`;
                  const sdfCmd = c.tag ? `cheat sdf ${c.tag} 1 ${dinoLevel}` : '';
                  return (
                    <tr key={c.id} className="hover:bg-[#1c202b]">
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium text-white">{c.label}</span>
                          <SourceBadge isOfficial={c.isOfficial} pack={c.pack} />
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                          {c.cls}
                          {c.tag ? ` · Tag: ${c.tag}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-400 font-mono">
                        {fmtSec(c.inc)} / {fmtSec(c.mat)}
                      </td>
                      <td className="py-2.5 px-3">
                        <code className="text-[11px] font-mono text-cyan-300 bg-[#12151c] px-2 py-1 rounded border border-[#242a38] inline-block break-all">
                          {summonCmd}
                        </code>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1 flex-wrap justify-end">
                          <button
                            onClick={() => copyCmd(`${c.id}_s`, summonCmd)}
                            className="beacon-btn beacon-btn-secondary text-[11px] py-1 px-2"
                            title={summonCmd}
                          >
                            {copiedKey === `${c.id}_s` ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            Wild
                          </button>
                          <button
                            onClick={() => copyCmd(`${c.id}_gm`, gmCmd)}
                            className="beacon-btn beacon-btn-secondary text-[11px] py-1 px-2 text-cyan-300"
                            title={gmCmd}
                          >
                            {copiedKey === `${c.id}_gm` ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              `Tamed Lv${dinoLevel}`
                            )}
                          </button>
                          {sdfCmd && (
                            <button
                              onClick={() => copyCmd(`${c.id}_sdf`, sdfCmd)}
                              className="beacon-btn beacon-btn-secondary text-[11px] py-1 px-1.5 text-slate-300"
                              title={sdfCmd}
                            >
                              {copiedKey === `${c.id}_sdf` ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                'SDF'
                              )}
                            </button>
                          )}
                          {onQuickCreateDinoDrop && (
                            <button
                              onClick={() => onQuickCreateDinoDrop(c)}
                              className="beacon-btn beacon-btn-secondary text-[11px] py-1 px-1.5 text-amber-300"
                              title="Tạo Loot Drop riêng cho con thú này"
                            >
                              <Package className="w-3 h-3" />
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
          {filteredDinos.length > 120 && (
            <div className="text-center text-xs text-slate-500 py-2 border-t border-[#262c3b]">
              Đang hiển thị 120 / {filteredDinos.length.toLocaleString()} loài thú. Dùng ô tìm kiếm hoặc lọc theo Mod.
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: COLORS */}
      {subTab === 'colors' && (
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

      {/* SUBTAB 3: TRAITS */}
      {subTab === 'traits' && (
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
