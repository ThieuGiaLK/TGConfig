import React, { useMemo, useState } from 'react';
import { BeaconDataset, BeaconProject, EngramDef, EngramOverride } from '../../types/beacon';
import { Search, Copy, Check, RotateCcw, Lock, Unlock } from 'lucide-react';
import {
  SourceBadge,
  SourceFilterSelect,
  collectModNames,
  matchesSourceFilter,
} from '../SourceBadge';

interface Props {
  project: BeaconProject;
  dataset: BeaconDataset | null;
  onChange: (updater: (p: BeaconProject) => BeaconProject) => void;
}

export const EngramControlEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'modified'>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const engrams = useMemo(() => {
    const base = (dataset?.engrams || []).filter((e) => Boolean(e.entry));
    const seen = new Set(base.map((e) => e.entry!.toLowerCase()));
    const extras: EngramDef[] = [];
    for (const ov of project.engrams) {
      if (!seen.has(ov.entryString.toLowerCase())) {
        seen.add(ov.entryString.toLowerCase());
        extras.push({
          id: `ext_en_${ov.entryString}`,
          label: ov.label,
          cls: ov.entryString,
          entry: ov.entryString,
          lvl: ov.levelRequirement ?? 1,
          pts: ov.pointsCost ?? 0,
          stack: 1,
          pack: 'Mã ngoài / Import',
          isOfficial: false,
        });
      }
    }
    return [...extras, ...base];
  }, [dataset, project.engrams]);
  const modNames = useMemo(() => collectModNames(engrams), [engrams]);

  const overrideMap = useMemo(
    () => new Map(project.engrams.map((e) => [e.entryString.toLowerCase(), e])),
    [project.engrams]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return engrams.filter((e) => {
      if (filterMode === 'modified' && !overrideMap.has(e.entry!.toLowerCase())) return false;
      if (!matchesSourceFilter(e, sourceFilter)) return false;
      if (!q) return true;
      return (
        e.label.toLowerCase().includes(q) ||
        (e.entry || '').toLowerCase().includes(q) ||
        (e.gfi || '').toLowerCase().includes(q) ||
        (e.pack || '').toLowerCase().includes(q)
      );
    });
  }, [engrams, search, filterMode, sourceFilter, overrideMap]);

  const upsertOverride = (eng: EngramDef, patch: Partial<EngramOverride>) => {
    const entryString = eng.entry!;
    onChange((p) => {
      const existing = p.engrams.find((x) => x.entryString === entryString);
      if (existing) {
        return {
          ...p,
          engrams: p.engrams.map((x) => (x.entryString === entryString ? { ...x, ...patch } : x)),
        };
      }
      const created: EngramOverride = {
        entryString,
        label: eng.label,
        hidden: false,
        autoUnlock: false,
        removePreReq: false,
        levelRequirement: eng.lvl ?? undefined,
        pointsCost: eng.pts ?? undefined,
        ...patch,
      };
      return { ...p, engrams: [...p.engrams, created] };
    });
  };

  const removeOverride = (entryString: string) => {
    onChange((p) => ({ ...p, engrams: p.engrams.filter((x) => x.entryString !== entryString) }));
  };

  const copyGfi = (eng: EngramDef) => {
    const cmd = eng.gfi ? `cheat gfi ${eng.gfi} 1 0 0` : `cheat giveitem "${eng.cls}" 1 0 0`;
    navigator.clipboard.writeText(cmd);
    setCopiedId(eng.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Engram Control</h2>
          <p className="text-sm text-slate-400">
            Hide, auto-unlock, or change level & point costs across {engrams.length.toLocaleString()} official engrams.
          </p>
        </div>

        <label className="beacon-card px-3.5 py-2 flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={project.engramAutoUnlockAll}
            onChange={(e) => onChange((p) => ({ ...p, engramAutoUnlockAll: e.target.checked }))}
            className="accent-violet-500 w-4 h-4"
          />
          <span className="text-xs font-medium text-white">Auto-Unlock All Engrams (bAutoUnlockAllEngrams)</span>
        </label>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="beacon-input w-full pl-9"
            placeholder="Search engram name, EngramEntry class, or GFI code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <SourceFilterSelect value={sourceFilter} onChange={setSourceFilter} modNames={modNames} />
          <button
            onClick={() => setFilterMode('all')}
            className={`beacon-btn ${filterMode === 'all' ? 'beacon-btn-primary' : 'beacon-btn-secondary'}`}
          >
            All ({engrams.length})
          </button>
          <button
            onClick={() => setFilterMode('modified')}
            className={`beacon-btn ${filterMode === 'modified' ? 'beacon-btn-primary' : 'beacon-btn-secondary'}`}
          >
            Modified ({project.engrams.length})
          </button>
        </div>
      </div>

      <div className="beacon-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#12151c] text-slate-400 border-b border-[#262c3b]">
              <tr>
                <th className="py-2.5 px-3 font-medium">Engram</th>
                <th className="py-2.5 px-3 font-medium w-24">Level</th>
                <th className="py-2.5 px-3 font-medium w-24">EP Cost</th>
                <th className="py-2.5 px-3 font-medium w-44">Behavior</th>
                <th className="py-2.5 px-3 font-medium w-28 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222836]">
              {filtered.slice(0, 120).map((eng) => {
                const ov = overrideMap.get(eng.entry!.toLowerCase());
                return (
                  <tr key={eng.id} className={ov ? 'bg-violet-500/[0.05]' : 'hover:bg-[#1c202b]'}>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-white flex items-center gap-1.5 flex-wrap">
                        <span>{eng.label}</span>
                        <SourceBadge isOfficial={eng.isOfficial} pack={eng.pack} />
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">{eng.entry}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        className="beacon-input w-16 text-xs py-1"
                        value={ov?.levelRequirement ?? eng.lvl ?? 1}
                        onChange={(e) => upsertOverride(eng, { levelRequirement: parseInt(e.target.value, 10) || 1 })}
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        className="beacon-input w-16 text-xs py-1"
                        value={ov?.pointsCost ?? eng.pts ?? 0}
                        onChange={(e) => upsertOverride(eng, { pointsCost: parseInt(e.target.value, 10) || 0 })}
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => upsertOverride(eng, { hidden: !(ov?.hidden ?? false), autoUnlock: false })}
                          className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer flex items-center gap-1 ${
                            ov?.hidden
                              ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                              : 'bg-[#12151c] text-slate-400 border border-[#2a3142]'
                          }`}
                        >
                          <Lock className="w-3 h-3" /> Hide
                        </button>
                        <button
                          onClick={() => upsertOverride(eng, { autoUnlock: !(ov?.autoUnlock ?? false), hidden: false })}
                          className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer flex items-center gap-1 ${
                            ov?.autoUnlock
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'bg-[#12151c] text-slate-400 border border-[#2a3142]'
                          }`}
                        >
                          <Unlock className="w-3 h-3" /> Auto
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => copyGfi(eng)}
                          className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-700/60 cursor-pointer"
                          title="Copy GFI spawn command"
                        >
                          {copiedId === eng.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {ov && (
                          <button
                            onClick={() => removeOverride(eng.entry!)}
                            className="p-1.5 rounded text-slate-400 hover:text-red-400 cursor-pointer"
                            title="Reset engram override"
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
        {filtered.length > 120 && (
          <div className="text-center text-xs text-slate-500 py-2 border-t border-[#262c3b]">
            Showing first 120 of {filtered.length} engrams. Use search to find any specific item.
          </div>
        )}
      </div>
    </div>
  );
};
