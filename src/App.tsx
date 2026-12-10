import React, { useEffect, useMemo, useState } from 'react';
import { BeaconDataset, BeaconProject, CreatureDef, EditorSectionId, GameId, ModPackData } from './types/beacon';
import { createDefaultProject, GAME_META, loadSavedProjects, saveProjects } from './engine/defaults';
import { loadGameDataset, loadModPack, mergeDatasetWithMods } from './engine/dataLoader';
import { ProjectSettingsEditor } from './components/editors/ProjectSettingsEditor';
import { ModsEditor } from './components/editors/ModsEditor';
import { DinoWikiEditor } from './components/editors/DinoWikiEditor';
import { ItemWikiEditor } from './components/editors/ItemWikiEditor';
import { GeneralSettingsEditor } from './components/editors/GeneralSettingsEditor';
import { LootDropsEditor } from './components/editors/LootDropsEditor';
import { CreatureSpawnsEditor } from './components/editors/CreatureSpawnsEditor';
import { EngramControlEditor } from './components/editors/EngramControlEditor';
import {
  CraftingCostsEditor,
  HarvestRatesEditor,
  StackSizesEditor,
  SpoilTimersEditor,
} from './components/editors/ItemEditors';
import {
  BreedingMultipliersEditor,
  DayCycleEditor,
  DifficultyEditor,
  ExperienceEditor,
  StatMultipliersEditor,
  StatLimitsEditor,
  DinoAdjustmentsEditor,
} from './components/editors/RatesAndBalanceEditors';
import { AccountsEditor, CustomConfigEditor } from './components/editors/AccountsAndCustomEditors';
import { ExportImportView } from './components/editors/ExportImportView';
import {
  Settings,
  Sliders,
  Package,
  Bug,
  BookOpen,
  Hammer,
  Pickaxe,
  Boxes,
  Heart,
  Sun,
  Gauge,
  TrendingUp,
  BarChart3,
  ShieldAlert,
  Swords,
  Clock,
  Users,
  Code2,
  FileOutput,
  Plus,
  Trash2,
  FolderOpen,
  Loader2,
  X,
  Puzzle,
  Terminal,
} from 'lucide-react';

interface NavItem {
  id: EditorSectionId;
  label: string;
  icon: React.FC<{ className?: string }>;
  arkOnly?: boolean;
  badge?: (p: BeaconProject) => number | string | null;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'project', label: 'Project Settings', icon: Settings },
  {
    id: 'mods',
    label: 'Mods & Data',
    icon: Puzzle,
    arkOnly: true,
    badge: (p) => (p.enabledModIds?.length || 0) + (p.customMods?.filter((m) => m.enabled).length || 0) || null,
  },
  {
    id: 'dino-wiki',
    label: 'Dino Wiki & Spawn',
    icon: Bug,
    arkOnly: true,
  },
  {
    id: 'item-wiki',
    label: 'Item Wiki & Spawn',
    icon: Terminal,
    arkOnly: true,
  },
  {
    id: 'general',
    label: 'General Settings',
    icon: Sliders,
    badge: (p) => Object.keys(p.generalSettings).length || null,
  },
  {
    id: 'loot',
    label: 'Loot Drops',
    icon: Package,
    arkOnly: true,
    badge: (p) => p.lootDrops.length || null,
  },
  {
    id: 'spawns',
    label: 'Creature Spawns',
    icon: Bug,
    arkOnly: true,
    badge: (p) => p.spawnPoints.length + p.spawnWeights.length || null,
  },
  {
    id: 'engrams',
    label: 'Engram Control',
    icon: BookOpen,
    arkOnly: true,
    badge: (p) => (p.engramAutoUnlockAll ? 'ALL' : p.engrams.length || null),
  },
  {
    id: 'crafting',
    label: 'Crafting Costs',
    icon: Hammer,
    arkOnly: true,
    badge: (p) => p.craftingCosts.length || null,
  },
  {
    id: 'harvest',
    label: 'Harvest Rates',
    icon: Pickaxe,
    arkOnly: true,
    badge: (p) => (p.harvestGlobalMultiplier !== 1 || p.harvestRates.length ? p.harvestRates.length || `${p.harvestGlobalMultiplier}×` : null),
  },
  {
    id: 'stacks',
    label: 'Stack Sizes',
    icon: Boxes,
    arkOnly: true,
    badge: (p) => (p.stackGlobalMultiplier !== 1 || p.stackSizes.length ? p.stackSizes.length || `${p.stackGlobalMultiplier}×` : null),
  },
  {
    id: 'breeding',
    label: 'Breeding',
    icon: Heart,
    arkOnly: true,
    badge: (p) => (p.breeding.enabled ? 'ON' : null),
  },
  {
    id: 'daycycle',
    label: 'Day & Night Cycle',
    icon: Sun,
    arkOnly: true,
    badge: (p) => (p.dayCycle.enabled ? 'ON' : null),
  },
  {
    id: 'difficulty',
    label: 'Difficulty & Levels',
    icon: Gauge,
    arkOnly: true,
    badge: (p) => (p.difficulty.enabled ? `Lv${Math.round(p.difficulty.overrideOfficialDifficulty * 30)}` : null),
  },
  {
    id: 'experience',
    label: 'Experience & Levels',
    icon: TrendingUp,
    arkOnly: true,
    badge: (p) => (p.experience.enabled ? 'ON' : null),
  },
  {
    id: 'stats',
    label: 'Stat Multipliers',
    icon: BarChart3,
    arkOnly: true,
    badge: (p) => (p.statMultipliers.enabled ? 'ON' : null),
  },
  {
    id: 'statlimits',
    label: 'Stat Limits',
    icon: ShieldAlert,
    arkOnly: true,
    badge: (p) => (p.statLimits.enabled ? 'ON' : null),
  },
  {
    id: 'dinoadjust',
    label: 'Dino Adjustments',
    icon: Swords,
    arkOnly: true,
    badge: (p) => p.dinoAdjustments.length || null,
  },
  {
    id: 'spoil',
    label: 'Spoil Timers',
    icon: Clock,
    arkOnly: true,
    badge: (p) => (p.globalSpoilMultiplier !== 1 || p.spoilTimers.length ? p.spoilTimers.length || `${p.globalSpoilMultiplier}×` : null),
  },
  {
    id: 'accounts',
    label: 'Accounts',
    icon: Users,
    arkOnly: true,
    badge: (p) => p.accounts.admins.length + p.accounts.whitelist.length + p.accounts.banned.length || null,
  },
  {
    id: 'custom',
    label: 'Custom Config',
    icon: Code2,
    badge: (p) =>
      p.customGameIni.trim() || p.customGameUserSettings.trim() || p.customOtherConfig.trim() ? 'RAW' : null,
  },
  { id: 'export', label: 'Export / Import', icon: FileOutput },
];

const VISIBLE_GAMES: GameId[] = ['Ark'];

export default function App() {
  const [projects, setProjects] = useState<BeaconProject[]>(() => {
    const saved = loadSavedProjects();
    const hasVisible = saved.some((p) => VISIBLE_GAMES.includes(p.gameId));
    return hasVisible ? saved : [createDefaultProject('Ark'), ...saved];
  });
  const visibleProjects = useMemo(
    () => projects.filter((p) => VISIBLE_GAMES.includes(p.gameId)),
    [projects]
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => projects.find((p) => VISIBLE_GAMES.includes(p.gameId))?.id || projects[0].id
  );
  const [activeSection, setActiveSection] = useState<EditorSectionId>('project');
  const [baseDataset, setBaseDataset] = useState<BeaconDataset | null>(null);
  const [loadedMods, setLoadedMods] = useState<ModPackData[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjGame, setNewProjGame] = useState<GameId>('Ark');

  const activeProject = useMemo(
    () => visibleProjects.find((p) => p.id === activeProjectId) || visibleProjects[0] || projects[0],
    [visibleProjects, projects, activeProjectId]
  );

  // Persist to localStorage automatically
  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  // Load dataset when active game changes
  useEffect(() => {
    let cancelled = false;
    setLoadingData(true);
    setDataError(null);
    loadGameDataset(activeProject.gameId)
      .then((data) => {
        if (!cancelled) {
          setBaseDataset(data);
          setLoadingData(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDataError(err instanceof Error ? err.message : String(err));
          setLoadingData(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeProject.gameId]);

  // Lazy-load any enabled catalog mod packs
  const enabledModKey = (activeProject.enabledModIds || []).join(',');
  useEffect(() => {
    let cancelled = false;
    const ids = activeProject.enabledModIds || [];
    if (ids.length === 0) {
      setLoadedMods([]);
      return;
    }
    Promise.all(ids.map((id) => loadModPack(activeProject.gameId, id))).then((results) => {
      if (!cancelled) {
        setLoadedMods(results.filter((m): m is ModPackData => m !== null));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeProject.gameId, enabledModKey]);

  const dataset = useMemo(() => {
    if (!baseDataset) return null;
    return mergeDatasetWithMods(baseDataset, loadedMods, activeProject.customMods || []);
  }, [baseDataset, loadedMods, activeProject.customMods]);

  const isArk = activeProject.gameId === 'ArkSA' || activeProject.gameId === 'Ark';
  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((item) => !item.arkOnly || isArk),
    [isArk]
  );

  // If switching from ARK to Palworld/7DTD while on an ARK-only tab, return to project
  useEffect(() => {
    if (!visibleNav.some((n) => n.id === activeSection)) {
      setActiveSection('project');
    }
  }, [visibleNav, activeSection]);

  const updateActiveProject = (updater: (p: BeaconProject) => BeaconProject) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? { ...updater(p), updatedAt: Date.now() } : p))
    );
  };

  const createProject = () => {
    const p = createDefaultProject(newProjGame, newProjName.trim() || undefined);
    setProjects((prev) => [p, ...prev]);
    setActiveProjectId(p.id);
    setActiveSection('project');
    setNewProjName('');
    setShowNewModal(false);
  };

  const deleteCurrentProject = () => {
    if (visibleProjects.length <= 1) return;
    const remaining = projects.filter((p) => p.id !== activeProject.id);
    const nextVisible = remaining.find((p) => VISIBLE_GAMES.includes(p.gameId));
    setProjects(remaining);
    if (nextVisible) setActiveProjectId(nextVisible.id);
  };

  const handleQuickCreateDinoDrop = (creature: CreatureDef) => {
    const baseToken = creature.cls
      .replace(/_Character_BP(_C)?$/i, '')
      .replace(/_BP(_C)?$/i, '')
      .replace(/_C$/i, '');
    const cls = `DinoDropInventoryComponent_${baseToken}_C`;
    const id = `dino_${creature.id}`;
    updateActiveProject((p) => {
      if (p.lootDrops.some((d) => d.lootDropId === id || d.cls === cls)) return p;
      return {
        ...p,
        lootDrops: [
          ...p.lootDrops,
          {
            lootDropId: id,
            cls,
            label: `🦖 ${creature.label} (${creature.isOfficial === false ? `Mod: ${creature.pack}` : 'Vanilla'})`,
            color: creature.isOfficial === false ? 'Orange' : 'Cyan',
            mode: 'append',
            minSets: 1,
            maxSets: 1,
            preventDuplicates: true,
            multMin: 1,
            multMax: 1,
            itemSets: [
              {
                id: `set_${Date.now()}`,
                label: `${creature.label} Bonus Loot`,
                minEntries: 1,
                maxEntries: 1,
                weight: 1,
                preventDuplicates: true,
                entries: [],
              },
            ],
          },
        ],
      };
    });
    setActiveSection('loot');
  };

  const gameMeta = GAME_META[activeProject.gameId];

  return (
    <div className="h-screen flex flex-col bg-[#111318] text-[#e6e9f0] overflow-hidden">
      {/* Top Application Bar */}
      <header className="h-13 shrink-0 bg-[#161922] border-b border-[#262c3b] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <img src="./tg-logo.svg" alt="MayChuGameTG" className="w-7 h-7 rounded-md" />
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-white">MayChuGameTG</div>
              <div className="text-[10px] text-slate-400">Server Configuration Studio</div>
            </div>
          </div>

          <div className="h-6 w-px bg-[#2a3142] hidden sm:block" />

          {/* Project Switcher */}
          <div className="flex items-center gap-2 min-w-0">
            <FolderOpen className="w-4 h-4 text-slate-500 hidden sm:block shrink-0" />
            <select
              className="beacon-input text-xs py-1 max-w-[240px] truncate"
              value={activeProject.id}
              onChange={(e) => setActiveProjectId(e.target.value)}
            >
              {visibleProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  [{GAME_META[p.gameId].badge}] {p.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => setShowNewModal(true)}
              className="beacon-btn beacon-btn-secondary text-xs py-1 px-2.5"
              title="Create new server project"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden md:inline">New</span>
            </button>
            {visibleProjects.length > 1 && (
              <button
                onClick={deleteCurrentProject}
                className="p-1.5 rounded text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                title="Delete current project"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span
            className="hidden sm:inline-flex items-center text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
            style={{
              backgroundColor: `${gameMeta.accent}20`,
              color: gameMeta.accent,
              border: `1px solid ${gameMeta.accent}45`,
            }}
          >
            {gameMeta.shortName}
          </span>
          <button
            onClick={() => setActiveSection('export')}
            className="beacon-btn beacon-btn-primary text-xs py-1.5 px-3"
          >
            <FileOutput className="w-3.5 h-3.5" />
            Export Config
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Sidebar Navigation */}
        <aside className="w-56 shrink-0 bg-[#141720] border-r border-[#242a38] flex flex-col overflow-y-auto py-3 px-2 space-y-0.5">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const badge = item.badge ? item.badge(activeProject) : null;
            return (
              <button
                key={item.id}
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-violet-600/20 text-white border border-violet-500/40'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#1c212e] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-violet-400' : 'text-slate-500'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {badge !== null && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 shrink-0">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Active Editor Content */}
        <main className="flex-1 overflow-y-auto p-6">
          {loadingData ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-3">
              <Loader2 className="w-7 h-7 animate-spin text-violet-400" />
              <div className="text-sm">Loading {gameMeta.name} database...</div>
            </div>
          ) : dataError ? (
            <div className="beacon-card p-6 border-red-500/40 text-red-300 max-w-lg mx-auto mt-10">
              <div className="font-semibold mb-1">Failed to load game database</div>
              <div className="text-xs opacity-80">{dataError}</div>
            </div>
          ) : (
            <>
              {activeSection === 'project' && (
                <ProjectSettingsEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'mods' && (
                <ModsEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'dino-wiki' && (
                <DinoWikiEditor dataset={dataset} onQuickCreateDinoDrop={handleQuickCreateDinoDrop} />
              )}
              {activeSection === 'item-wiki' && (
                <ItemWikiEditor dataset={dataset} />
              )}
              {activeSection === 'general' && (
                <GeneralSettingsEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'loot' && (
                <LootDropsEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'spawns' && (
                <CreatureSpawnsEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'engrams' && (
                <EngramControlEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'crafting' && (
                <CraftingCostsEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'harvest' && (
                <HarvestRatesEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'stacks' && (
                <StackSizesEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'breeding' && (
                <BreedingMultipliersEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'daycycle' && (
                <DayCycleEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'difficulty' && (
                <DifficultyEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'experience' && (
                <ExperienceEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'stats' && (
                <StatMultipliersEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'statlimits' && (
                <StatLimitsEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'dinoadjust' && (
                <DinoAdjustmentsEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'spoil' && (
                <SpoilTimersEditor project={activeProject} dataset={dataset} onChange={updateActiveProject} />
              )}
              {activeSection === 'accounts' && (
                <AccountsEditor project={activeProject} onChange={updateActiveProject} />
              )}
              {activeSection === 'custom' && (
                <CustomConfigEditor project={activeProject} onChange={updateActiveProject} />
              )}
              {activeSection === 'export' && (
                <ExportImportView
                  project={activeProject}
                  dataset={dataset}
                  onReplaceProject={(next) => updateActiveProject(() => next)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Footer */}
      <footer className="h-8 shrink-0 bg-[#141720] border-t border-[#242a38] px-4 flex items-center justify-between text-[11px] text-slate-400">
        <span>
          Phát triển bởi <strong className="text-violet-300 font-semibold">TG Server</strong> — Dựa theo cấu trúc của Beacon
        </span>
        <span className="hidden sm:inline text-slate-500">MayChuGameTG</span>
      </footer>

      {/* New Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="beacon-card w-full max-w-md p-5 space-y-4 shadow-2xl border-violet-500/40">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Create New MayChuGameTG Project</h3>
              <button onClick={() => setShowNewModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Select Game</label>
                <div className="grid grid-cols-1 gap-2">
                  {VISIBLE_GAMES.map((gid) => {
                    const m = GAME_META[gid];
                    const selected = newProjGame === gid;
                    return (
                      <button
                        key={gid}
                        onClick={() => setNewProjGame(gid)}
                        className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                          selected
                            ? 'bg-violet-600/20 border-violet-500 text-white'
                            : 'bg-[#12151c] border-[#262c3b] text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-xs font-bold" style={{ color: m.accent }}>
                          {m.badge}
                        </div>
                        <div className="text-xs font-medium mt-0.5 truncate">{m.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Project Name</label>
                <input
                  type="text"
                  className="beacon-input w-full"
                  placeholder="e.g. PvE Cluster - Season 1"
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && createProject()}
                  autoFocus
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowNewModal(false)} className="beacon-btn beacon-btn-secondary">
                Cancel
              </button>
              <button onClick={createProject} className="beacon-btn beacon-btn-primary">
                Create Project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
