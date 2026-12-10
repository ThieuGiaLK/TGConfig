import React from 'react';
import { BeaconDataset, BeaconProject } from '../../types/beacon';
import { GAME_META } from '../../engine/defaults';
import { Globe, Layers, ShieldCheck, Info } from 'lucide-react';

interface Props {
  project: BeaconProject;
  dataset: BeaconDataset | null;
  onChange: (updater: (p: BeaconProject) => BeaconProject) => void;
}

export const ProjectSettingsEditor: React.FC<Props> = ({ project, dataset, onChange }) => {
  const meta = GAME_META[project.gameId];
  const maps = dataset?.maps || [];
  const packs = dataset?.contentPacks || [];

  const toggleMap = (arkId: string) => {
    onChange((p) => {
      const exists = p.selectedMaps.includes(arkId);
      return {
        ...p,
        selectedMaps: exists
          ? p.selectedMaps.filter((m) => m !== arkId)
          : [...p.selectedMaps, arkId],
      };
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold text-white">Project Settings</h2>
        <p className="text-sm text-slate-400 mt-1">
          Configure document identity, target maps, and compatibility rules for your {meta.name} server.
        </p>
      </div>

      <div className="beacon-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#262c3b] pb-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Info className="w-4 h-4 text-violet-400" />
            Document Details
          </div>
          <span
            className="text-xs font-bold px-2.5 py-1 rounded-full"
            style={{ backgroundColor: `${meta.accent}25`, color: meta.accent, border: `1px solid ${meta.accent}55` }}
          >
            {meta.name}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Project Name</label>
            <input
              type="text"
              className="beacon-input w-full"
              value={project.name}
              onChange={(e) => onChange((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. PvE Cluster - The Island"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Output Format</label>
            <input
              type="text"
              className="beacon-input w-full opacity-70 cursor-not-allowed"
              value={meta.primaryOutput}
              readOnly
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">Description / Notes</label>
          <textarea
            rows={3}
            className="beacon-input w-full resize-y"
            value={project.description}
            onChange={(e) => onChange((p) => ({ ...p, description: e.target.value }))}
            placeholder="Server rates, cluster rules, wipe schedule, admin notes..."
          />
        </div>

        {(project.gameId === 'ArkSA' || project.gameId === 'Ark') && (
          <label className="flex items-center gap-3 pt-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={project.consoleSafe}
              onChange={(e) => onChange((p) => ({ ...p, consoleSafe: e.target.checked }))}
              className="w-4 h-4 accent-violet-500 rounded"
            />
            <div>
              <div className="text-sm font-medium text-slate-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Console-Safe Mode (Xbox / PlayStation)
              </div>
              <div className="text-xs text-slate-400">
                Restricts content suggestions to official & console-compatible engrams and creatures.
              </div>
            </div>
          </label>
        )}
      </div>

      {maps.length > 0 && (
        <div className="beacon-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#262c3b] pb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Globe className="w-4 h-4 text-cyan-400" />
              Active Maps ({project.selectedMaps.length} selected)
            </div>
            <div className="flex gap-2">
              <button
                className="text-xs text-violet-400 hover:text-violet-300"
                onClick={() => onChange((p) => ({ ...p, selectedMaps: maps.map((m) => m.arkId) }))}
              >
                Select All
              </button>
              <span className="text-slate-600">|</span>
              <button
                className="text-xs text-slate-400 hover:text-slate-300"
                onClick={() => onChange((p) => ({ ...p, selectedMaps: [] }))}
              >
                Clear
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {maps.map((m) => {
              const selected = project.selectedMaps.includes(m.arkId);
              return (
                <button
                  key={m.id}
                  onClick={() => toggleMap(m.arkId)}
                  className={`text-left p-3 rounded-lg border transition-all cursor-pointer ${
                    selected
                      ? 'bg-violet-500/15 border-violet-500/60 text-white'
                      : 'bg-[#12151c] border-[#262c3b] text-slate-400 hover:border-slate-600'
                  }`}
                >
                  <div className="text-sm font-medium truncate">{m.label}</div>
                  <div className="text-[11px] text-slate-500 font-mono truncate mt-0.5">
                    {m.worldName || m.arkId} · Diff {m.diffScale}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {dataset && (
        <div className="beacon-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white mb-3">
            <Layers className="w-4 h-4 text-amber-400" />
            Loaded Beacon Database Summary
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatTile label="Config Options" value={dataset.configOptions.length} />
            {dataset.engrams && <StatTile label="Engrams / Items" value={dataset.engrams.length} />}
            {dataset.creatures && <StatTile label="Creatures" value={dataset.creatures.length} />}
            {dataset.lootDrops && <StatTile label="Loot Drops" value={dataset.lootDrops.length} />}
            {dataset.spawnPoints && <StatTile label="Spawn Points" value={dataset.spawnPoints.length} />}
            {dataset.templates && <StatTile label="Loot Templates" value={dataset.templates.length} />}
            {packs.length > 0 && <StatTile label="Known Mods/DLCs" value={packs.length} />}
          </div>
        </div>
      )}
    </div>
  );
};

const StatTile: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="bg-[#12151c] border border-[#242a38] rounded-lg p-3">
    <div className="text-lg font-bold text-white tabular-nums">{value.toLocaleString()}</div>
    <div className="text-xs text-slate-400">{label}</div>
  </div>
);
