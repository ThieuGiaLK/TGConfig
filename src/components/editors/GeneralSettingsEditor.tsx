import React, { useMemo, useState } from 'react';
import { BeaconDataset, BeaconProject, ConfigOptionDef } from '../../types/beacon';
import { Search, RotateCcw, Filter, CheckCircle2 } from 'lucide-react';

interface Props {
  project: BeaconProject;
  dataset: BeaconDataset | null;
  onChange: (updater: (p: BeaconProject) => BeaconProject) => void;
}

export const GeneralSettingsEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
  const [modifiedOnly, setModifiedOnly] = useState(false);

  const options = dataset?.configOptions || [];

  const groups = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of options) {
      const g = o.group || 'General';
      map.set(g, (map.get(g) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [options]);

  const keyFor = (o: ConfigOptionDef) => `${o.file}::${o.header || ''}::${o.key}`;

  const modifiedCount = useMemo(() => {
    let c = 0;
    for (const o of options) {
      const k = keyFor(o);
      if (project.generalSettings[k] !== undefined && project.generalSettings[k] !== o.default) {
        c++;
      }
    }
    return c;
  }, [options, project.generalSettings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return options.filter((o) => {
      if (selectedGroup !== 'ALL' && (o.group || 'General') !== selectedGroup) return false;
      const k = keyFor(o);
      const isMod = project.generalSettings[k] !== undefined && project.generalSettings[k] !== o.default;
      if (modifiedOnly && !isMod) return false;
      if (!q) return true;
      return (
        o.label.toLowerCase().includes(q) ||
        o.key.toLowerCase().includes(q) ||
        (o.desc || '').toLowerCase().includes(q) ||
        (o.group || '').toLowerCase().includes(q)
      );
    });
  }, [options, search, selectedGroup, modifiedOnly, project.generalSettings]);

  const setVal = (o: ConfigOptionDef, value: string) => {
    const k = keyFor(o);
    onChange((p) => {
      const next = { ...p.generalSettings };
      if (value === o.default) {
        delete next[k];
      } else {
        next[k] = value;
      }
      return { ...p, generalSettings: next };
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">General Settings</h2>
          <p className="text-sm text-slate-400">
            {options.length} server parameters ·{' '}
            <span className="text-violet-400 font-medium">{modifiedCount} modified</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setModifiedOnly((v) => !v)}
            className={`beacon-btn ${modifiedOnly ? 'beacon-btn-primary' : 'beacon-btn-secondary'}`}
          >
            <Filter className="w-3.5 h-3.5" />
            Modified Only ({modifiedCount})
          </button>
          {modifiedCount > 0 && (
            <button
              onClick={() => onChange((p) => ({ ...p, generalSettings: {} }))}
              className="beacon-btn beacon-btn-danger"
              title="Reset all general settings to defaults"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset All
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="beacon-input w-full pl-9"
            placeholder="Search by label, INI key, or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="beacon-input sm:w-60"
          value={selectedGroup}
          onChange={(e) => setSelectedGroup(e.target.value)}
        >
          <option value="ALL">All Categories ({options.length})</option>
          {groups.map(([g, count]) => (
            <option key={g} value={g}>
              {g} ({count})
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        {filtered.slice(0, 200).map((opt) => {
          const k = keyFor(opt);
          const curVal = project.generalSettings[k] !== undefined ? project.generalSettings[k] : opt.default;
          const isMod = project.generalSettings[k] !== undefined && project.generalSettings[k] !== opt.default;

          return (
            <div
              key={opt.id}
              className={`beacon-card p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors ${
                isMod ? 'border-violet-500/50 bg-violet-500/[0.04]' : ''
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-white">{opt.label}</span>
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#12151c] text-slate-400 border border-[#262c3b]">
                    {opt.key}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                    {opt.file}
                  </span>
                  {isMod && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-violet-300 font-medium">
                      <CheckCircle2 className="w-3 h-3" /> Modified
                    </span>
                  )}
                </div>
                {opt.desc && <p className="text-xs text-slate-400 mt-1 leading-relaxed">{opt.desc}</p>}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {opt.type === 'Boolean' ? (
                  <button
                    onClick={() => setVal(opt, curVal.toLowerCase() === 'true' ? 'False' : 'True')}
                    className={`relative w-12 h-6 rounded-full transition-colors cursor-pointer ${
                      curVal.toLowerCase() === 'true' ? 'bg-violet-600' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                        curVal.toLowerCase() === 'true' ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                ) : opt.type === 'Numeric' ? (
                  <input
                    type="number"
                    step="any"
                    className="beacon-input w-36 text-right font-mono"
                    value={curVal}
                    onChange={(e) => setVal(opt, e.target.value)}
                  />
                ) : (
                  <input
                    type="text"
                    className="beacon-input w-56 font-mono"
                    value={curVal}
                    placeholder={opt.default || '(empty)'}
                    onChange={(e) => setVal(opt, e.target.value)}
                  />
                )}

                {isMod && (
                  <button
                    onClick={() => setVal(opt, opt.default)}
                    className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-700/60 cursor-pointer"
                    title={`Reset to default (${opt.default || 'empty'})`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="beacon-card p-8 text-center text-slate-400 text-sm">
            No settings match your current search or filter.
          </div>
        )}
        {filtered.length > 200 && (
          <div className="text-center text-xs text-slate-500 py-2">
            Showing first 200 of {filtered.length} matching options. Narrow your search to see more.
          </div>
        )}
      </div>
    </div>
  );
};
