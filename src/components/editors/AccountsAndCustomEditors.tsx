import React, { useState } from 'react';
import { BeaconProject } from '../../types/beacon';
import { Plus, Trash2, Users, Code2 } from 'lucide-react';

interface Props {
  project: BeaconProject;
  onChange: (updater: (p: BeaconProject) => BeaconProject) => void;
}

export const AccountsEditor: React.FC<Props> = ({ project, onChange }) => {
  const [adminInput, setAdminInput] = useState('');
  const [wlInput, setWlInput] = useState('');
  const [banInput, setBanInput] = useState('');

  const addItem = (list: 'admins' | 'whitelist' | 'banned', val: string, clear: () => void) => {
    const clean = val.trim();
    if (!clean) return;
    if (project.accounts[list].includes(clean)) return;
    onChange((p) => ({
      ...p,
      accounts: { ...p.accounts, [list]: [...p.accounts[list], clean] },
    }));
    clear();
  };

  const removeItem = (list: 'admins' | 'whitelist' | 'banned', idx: number) => {
    onChange((p) => ({
      ...p,
      accounts: { ...p.accounts, [list]: p.accounts[list].filter((_, i) => i !== idx) },
    }));
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold text-white">Accounts & Permissions</h2>
        <p className="text-sm text-slate-400">
          Manage SteamID64 / EOS IDs for server administrators, exclusive join whitelist, and bans.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            key: 'admins' as const,
            title: 'Admins (AllowedCheaterAccountIDs.txt)',
            val: adminInput,
            setVal: setAdminInput,
            color: 'text-violet-400',
          },
          {
            key: 'whitelist' as const,
            title: 'Whitelist (PlayersExclusiveJoinList.txt)',
            val: wlInput,
            setVal: setWlInput,
            color: 'text-emerald-400',
          },
          {
            key: 'banned' as const,
            title: 'Banned (BanList.txt)',
            val: banInput,
            setVal: setBanInput,
            color: 'text-red-400',
          },
        ].map((col) => (
          <div key={col.key} className="beacon-card p-4 space-y-3">
            <div className={`text-xs font-semibold flex items-center gap-1.5 ${col.color}`}>
              <Users className="w-3.5 h-3.5" /> {col.title}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                className="beacon-input w-full text-xs font-mono"
                placeholder="SteamID64 or EOS ID..."
                value={col.val}
                onChange={(e) => col.setVal(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addItem(col.key, col.val, () => col.setVal(''))}
              />
              <button
                onClick={() => addItem(col.key, col.val, () => col.setVal(''))}
                className="beacon-btn beacon-btn-primary px-2.5"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1 max-h-60 overflow-y-auto">
              {project.accounts[col.key].map((id, idx) => (
                <div
                  key={id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#12151c] border border-[#242a38] text-xs font-mono text-slate-300"
                >
                  <span className="truncate">{id}</span>
                  <button
                    onClick={() => removeItem(col.key, idx)}
                    className="text-slate-500 hover:text-red-400 cursor-pointer ml-2"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {project.accounts[col.key].length === 0 && (
                <div className="text-[11px] text-slate-500 text-center py-4">Empty list</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const CustomConfigEditor: React.FC<Props> = ({ project, onChange }) => {
  const isArk = project.gameId === 'ArkSA' || project.gameId === 'Ark';

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold text-white flex items-center gap-2">
          <Code2 className="w-5 h-5 text-violet-400" /> Custom Config
        </h2>
        <p className="text-sm text-slate-400">
          Append raw INI or XML lines for third-party mods or advanced settings. These are merged into your exported files.
        </p>
      </div>

      {isArk ? (
        <div className="grid grid-cols-1 gap-4">
          <div className="beacon-card p-4 space-y-2">
            <label className="text-xs font-semibold text-violet-300 font-mono">
              Custom GameUserSettings.ini Content
            </label>
            <textarea
              rows={10}
              className="beacon-input w-full font-mono text-xs leading-relaxed"
              placeholder="[AwesomeSpyGlass]&#10;AllowGPS=True&#10;AllowOutline=True"
              value={project.customGameUserSettings}
              onChange={(e) => onChange((p) => ({ ...p, customGameUserSettings: e.target.value }))}
            />
          </div>
          <div className="beacon-card p-4 space-y-2">
            <label className="text-xs font-semibold text-cyan-300 font-mono">Custom Game.ini Content</label>
            <textarea
              rows={10}
              className="beacon-input w-full font-mono text-xs leading-relaxed"
              placeholder="[/Script/ShooterGame.ShooterGameMode]&#10;bDisableFriendlyFire=true"
              value={project.customGameIni}
              onChange={(e) => onChange((p) => ({ ...p, customGameIni: e.target.value }))}
            />
          </div>
        </div>
      ) : (
        <div className="beacon-card p-4 space-y-2">
          <label className="text-xs font-semibold text-amber-300 font-mono">
            Custom {project.gameId === 'Palworld' ? 'PalWorldSettings.ini' : 'serverconfig.xml'} Content
          </label>
          <textarea
            rows={14}
            className="beacon-input w-full font-mono text-xs leading-relaxed"
            placeholder="Paste custom lines to append to the exported config..."
            value={project.customOtherConfig}
            onChange={(e) => onChange((p) => ({ ...p, customOtherConfig: e.target.value }))}
          />
        </div>
      )}
    </div>
  );
};
