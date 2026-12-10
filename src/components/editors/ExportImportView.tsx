import React, { useMemo, useRef, useState } from 'react';
import { BeaconDataset, BeaconProject } from '../../types/beacon';
import { generateServerConfig } from '../../engine/iniGenerator';
import { importIniIntoProject, ImportSummary } from '../../engine/iniImporter';
import { Copy, Check, Download, Upload, FileCode2, CheckCircle2 } from 'lucide-react';

interface Props {
  project: BeaconProject;
  dataset: BeaconDataset | null;
  onReplaceProject: (next: BeaconProject) => void;
}

export const ExportImportView: React.FC<Props> = ({ project, dataset, onReplaceProject }) => {
  const output = useMemo(() => {
    const raw = generateServerConfig(project, dataset);
    // Keep strictly Game.ini and GameUserSettings.ini
    const filtered = raw.files.filter(
      (f) => f.filename === 'Game.ini' || f.filename === 'GameUserSettings.ini'
    );
    return { ...raw, files: filtered.length > 0 ? filtered : raw.files };
  }, [project, dataset]);

  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState('');
  const [importTargetName, setImportTargetName] = useState<'auto' | 'GameUserSettings.ini' | 'Game.ini'>('auto');
  const [lastImport, setLastImport] = useState<{ filename: string; summary: ImportSummary } | null>(null);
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

  const handleImportContent = (filename: string, text: string) => {
    const { updated, summary } = importIniIntoProject(project, dataset, filename, text);
    onReplaceProject(updated);
    setLastImport({ filename, summary });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    // Support uploading both Game.ini and GameUserSettings.ini at the same time!
    const fileArray = Array.from(files);
    let workingProject = project;
    const combinedSummary: ImportSummary = {
      matchedOptions: 0,
      importedOverrides: 0,
      unmatchedLines: 0,
      breakdown: {},
    };

    Promise.all(
      fileArray.map(
        (file) =>
          new Promise<{ name: string; text: string }>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve({ name: file.name, text: String(reader.result || '') });
            reader.readAsText(file);
          })
      )
    ).then((loaded) => {
      for (const item of loaded) {
        const res = importIniIntoProject(workingProject, dataset, item.name, item.text);
        workingProject = res.updated;
        combinedSummary.matchedOptions += res.summary.matchedOptions;
        combinedSummary.importedOverrides += res.summary.importedOverrides;
        combinedSummary.unmatchedLines += res.summary.unmatchedLines;
        for (const [k, v] of Object.entries(res.summary.breakdown)) {
          combinedSummary.breakdown[k] = (combinedSummary.breakdown[k] || 0) + v;
        }
      }
      onReplaceProject(workingProject);
      setLastImport({
        filename: loaded.map((l) => l.name).join(' + '),
        summary: combinedSummary,
      });
    });

    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Export & Import Configuration</h2>
          <p className="text-sm text-slate-400">
            Xuất hoặc nhập trực tiếp <code className="text-violet-300">Game.ini</code> &{' '}
            <code className="text-cyan-300">GameUserSettings.ini</code> — tự động nhận dạng và phân loại thông số vào đúng từng mục chỉnh sửa.
          </p>
        </div>
        <button onClick={downloadAll} className="beacon-btn beacon-btn-primary">
          <Download className="w-4 h-4" />
          Tải Game.ini & GameUserSettings.ini
        </button>
      </div>

      {/* Live Output Viewer (Game.ini & GameUserSettings.ini only) */}
      <div className="beacon-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#12151c] border-b border-[#262c3b]">
          <div className="flex items-center gap-1">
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
                {copied ? 'Đã copy!' : 'Copy'}
              </button>
              <button
                onClick={() => downloadBlob(activeFile.filename, activeFile.content)}
                className="beacon-btn beacon-btn-secondary text-xs py-1 px-2.5"
              >
                <Download className="w-3.5 h-3.5" />
                Tải {activeFile.filename}
              </button>
            </div>
          )}
        </div>
        <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto max-h-[420px] leading-relaxed whitespace-pre-wrap break-all">
          {activeFile?.content.trim()
            ? activeFile.content
            : `; ${activeFile?.filename} chưa có cấu hình tùy chỉnh.\n; Chỉnh thông số ở các mục bên trái hoặc Import file INI bên dưới.`}
        </pre>
      </div>

      {/* Import Section */}
      <div className="beacon-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-emerald-400" /> Nhập Game.ini / GameUserSettings.ini để chỉnh sửa tiếp
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Hỗ trợ chọn cùng lúc cả 2 file hoặc dán trực tiếp nội dung INI. Hệ thống tự nhận dạng và đưa vào đúng từng mục (Loot Drops, Crafting, Stack, Breeding, General Settings...).
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".ini,.txt"
              multiple
              className="hidden"
              onChange={handleFileUpload}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="beacon-btn beacon-btn-secondary"
            >
              <Upload className="w-3.5 h-3.5" />
              Chọn file .ini (1 hoặc 2 file)...
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Hoặc dán nội dung vào đây:</span>
          <select
            className="beacon-input text-xs py-1"
            value={importTargetName}
            onChange={(e) => setImportTargetName(e.target.value as 'auto' | 'GameUserSettings.ini' | 'Game.ini')}
          >
            <option value="auto">Tự động nhận dạng (Game.ini / GameUserSettings.ini)</option>
            <option value="GameUserSettings.ini">GameUserSettings.ini</option>
            <option value="Game.ini">Game.ini</option>
          </select>
        </div>

        <textarea
          rows={6}
          className="beacon-input w-full font-mono text-xs"
          placeholder="Dán nội dung Game.ini hoặc GameUserSettings.ini vào đây..."
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[200px]">
            {lastImport && (
              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Đã nhập {lastImport.filename}: {lastImport.summary.importedOverrides} thông số chuyên biệt +{' '}
                  {lastImport.summary.matchedOptions} cài đặt chung
                  {lastImport.summary.unmatchedLines > 0
                    ? ` (${lastImport.summary.unmatchedLines} dòng mod/tùy chỉnh đưa vào Custom Config)`
                    : ''}
                </div>
                {Object.keys(lastImport.summary.breakdown).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {Object.entries(lastImport.summary.breakdown).map(([cat, cnt]) => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 rounded bg-[#12151c] border border-emerald-500/25 text-[11px] text-slate-200"
                      >
                        {cat}: <strong className="text-emerald-300">{cnt}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <button
            disabled={!importText.trim()}
            onClick={() => {
              handleImportContent(
                importTargetName === 'auto' ? 'Auto-Detected INI' : importTargetName,
                importText
              );
              setImportText('');
            }}
            className="beacon-btn beacon-btn-primary disabled:opacity-40 shrink-0"
          >
            Nhập & Tự Phân Loại
          </button>
        </div>
      </div>
    </div>
  );
};
