import React, { useMemo, useRef, useState } from 'react';
import { BeaconDataset, BeaconProject } from '../../types/beacon';
import { generateServerConfig } from '../../engine/iniGenerator';
import { importIniIntoProject } from '../../engine/iniImporter';
import { Copy, Check, Download, Upload, FileCode2, Terminal, FolderDown } from 'lucide-react';

interface Props {
  project: BeaconProject;
  dataset: BeaconDataset | null;
  onReplaceProject: (next: BeaconProject) => void;
}

export const ExportImportView: React.FC<Props> = ({ project, dataset, onReplaceProject }) => {
  const output = useMemo(() => generateServerConfig(project, dataset), [project, dataset]);
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState('');
  const [importTargetName, setImportTargetName] = useState(
    project.gameId === 'Palworld'
      ? 'PalWorldSettings.ini'
      : project.gameId === '7DaysToDie'
      ? 'serverconfig.xml'
      : 'GameUserSettings.ini'
  );
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeFile = output.files[activeFileIdx] || output.files[0];

  const copyContent = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const downloadBlob = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadAll = () => {
    for (const f of output.files) {
      downloadBlob(f.filename, f.content);
    }
  };

  const exportProjectJson = () => {
    const safeName = project.name.replace(/[^a-z0-9-_]+/gi, '_') || 'tgconfig_project';
    downloadBlob(`${safeName}.tgconfig.json`, JSON.stringify(project, null, 2));
  };

  const handleImportContent = (filename: string, text: string) => {
    if (filename.endsWith('.json') || text.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(text);
        if (parsed && parsed.gameId && parsed.name) {
          onReplaceProject({ ...parsed, id: project.id, updatedAt: Date.now() });
          setImportStatus(`Đã nhập dự án "${parsed.name}" thành công.`);
          return;
        }
      } catch {
        // fall through to INI parser
      }
    }
    const { updated, summary } = importIniIntoProject(project, dataset, filename, text);
    onReplaceProject(updated);
    setImportStatus(
      `Imported ${filename}: ${summary.matchedOptions} general options, ${summary.importedOverrides} editor overrides, ${summary.unmatchedLines} custom lines.`
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      handleImportContent(file.name, String(reader.result || ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Export & Import Configuration</h2>
          <p className="text-sm text-slate-400">
            Live-generated server configuration ready for Nitrado, GPortal, Dedicated Servers, or Local Hosting.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={exportProjectJson} className="beacon-btn beacon-btn-secondary">
            <FolderDown className="w-4 h-4 text-cyan-400" />
            Lưu .tgconfig.json
          </button>
          <button onClick={downloadAll} className="beacon-btn beacon-btn-primary">
            <Download className="w-4 h-4" />
            Download All Config Files
          </button>
        </div>
      </div>

      {/* Live Output Viewer */}
      <div className="beacon-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#12151c] border-b border-[#262c3b]">
          <div className="flex items-center gap-1 overflow-x-auto">
            {output.files.map((f, idx) => (
              <button
                key={f.filename}
                onClick={() => setActiveFileIdx(idx)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono flex items-center gap-1.5 cursor-pointer ${
                  idx === activeFileIdx
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-[#1e2330]'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5" />
                {f.filename}
              </button>
            ))}
          </div>
          {activeFile && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => copyContent(activeFile.content)}
                className="beacon-btn beacon-btn-secondary text-xs py-1 px-2.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button
                onClick={() => downloadBlob(activeFile.filename, activeFile.content)}
                className="beacon-btn beacon-btn-secondary text-xs py-1 px-2.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
            </div>
          )}
        </div>
        <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto max-h-[420px] leading-relaxed whitespace-pre-wrap break-all">
          {activeFile?.content.trim()
            ? activeFile.content
            : `; ${activeFile?.filename} has no overrides yet.\n; Modify settings in any editor on the left to generate lines here.`}
        </pre>
      </div>

      {output.commandLine && (
        <div className="beacon-card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
              <Terminal className="w-4 h-4" /> Generated Launch Command-Line Parameters
            </span>
            <button
              onClick={() => copyContent(output.commandLine)}
              className="text-xs text-violet-400 hover:underline cursor-pointer"
            >
              Copy Flags
            </button>
          </div>
          <code className="block p-3 rounded bg-[#12151c] border border-[#242a38] text-xs font-mono text-amber-200 break-all">
            {output.commandLine}
          </code>
        </div>
      )}

      {/* Import Section */}
      <div className="beacon-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-emerald-400" /> Nhập file Config hoặc .tgconfig.json
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Tải lên Game.ini, GameUserSettings.ini, PalWorldSettings.ini, serverconfig.xml hoặc file dự án .tgconfig.json.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".ini,.xml,.json,.txt"
              className="hidden"
              onChange={handleFileUpload}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="beacon-btn beacon-btn-secondary"
            >
              <Upload className="w-3.5 h-3.5" />
              Choose File...
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Or paste content as:</span>
          <select
            className="beacon-input text-xs py-1"
            value={importTargetName}
            onChange={(e) => setImportTargetName(e.target.value)}
          >
            <option value="GameUserSettings.ini">GameUserSettings.ini</option>
            <option value="Game.ini">Game.ini</option>
            <option value="PalWorldSettings.ini">PalWorldSettings.ini</option>
            <option value="serverconfig.xml">serverconfig.xml</option>
            <option value="project.tgconfig.json">.tgconfig.json</option>
          </select>
        </div>

        <textarea
          rows={5}
          className="beacon-input w-full font-mono text-xs"
          placeholder="Dán nội dung INI / XML / JSON dự án vào đây..."
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
        />
        <div className="flex items-center justify-between">
          <div className="text-xs text-emerald-400">{importStatus}</div>
          <button
            disabled={!importText.trim()}
            onClick={() => {
              handleImportContent(importTargetName, importText);
              setImportText('');
            }}
            className="beacon-btn beacon-btn-primary disabled:opacity-40"
          >
            Import Pasted Config
          </button>
        </div>
      </div>
    </div>
  );
};
