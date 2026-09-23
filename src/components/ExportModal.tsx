import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Image,
  Download,
  Eye,
  Crop,
  FileJson,
  Upload,
  Check,
  AlertCircle,
  FolderOutput,
  RefreshCw,
  PlusCircle,
  FileText,
  Copy,
  Layers,
  FolderArchive,
  FilePlus,
  Loader2,
} from 'lucide-react';
import { get, set, del } from 'idb-keyval';
import { v4 as uuidv4 } from 'uuid';
import { Stroke, TextStroke } from '../types';
import {
  exportCanvas,
  exportJSON,
  exportWorkspaceJSON,
  exportMarkdownFile,
  WorkspaceBackupTab,
} from '../utils/exporter';
import { exportMindMapToMarkdown } from '../utils/mindmap';
import { exportAnnotatedPdf } from '../utils/pdfExporter';
import { useSettings } from '../hooks/useSettings';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  strokes: Stroke[];
  themeBgColor: string;
  viewportW: number;
  viewportH: number;
  panX: number;
  panY: number;
  scale: number;
  selectedIdx?: number;
  currentTabId?: string;
  isPdf?: boolean;
  pdfDocId?: string;
  onImportJSON?: (strokes: Stroke[], mode: 'replace' | 'append') => void;
  onImportMarkdown?: (markdownText: string) => void;
  onTriggerToast?: (message: string) => void;
}

export default function ExportModal({
  isOpen,
  onClose,
  strokes,
  themeBgColor,
  viewportW,
  viewportH,
  panX,
  panY,
  scale,
  selectedIdx = -1,
  currentTabId,
  isPdf,
  pdfDocId,
  onImportJSON,
  onImportMarkdown,
  onTriggerToast,
}: ExportModalProps) {
  const [activeTab, setActiveTab] = useState<'image' | 'json' | 'markdown' | 'pdf'>(isPdf ? 'pdf' : 'image');

  const { settings } = useSettings();
  const exportDefaults = settings.exportDefaults;

  // Image export state
  const [format, setFormat] = useState<'png' | 'jpeg'>('png');
  const [range, setRange] = useState<'viewport' | 'auto-crop'>('auto-crop');
  const [background, setBackground] = useState<'transparent' | 'theme' | 'white'>('theme');
  const [dpi, setDpi] = useState<number>(300);

  // Sync settings when modal opens
  useEffect(() => {
    if (isOpen && exportDefaults) {
      setFormat(exportDefaults.format || 'png');
      setRange(exportDefaults.range || 'auto-crop');
      setDpi(exportDefaults.dpi || 300);
      if (exportDefaults.themeMode === 'light') {
        setBackground('white');
      } else if (exportDefaults.themeMode === 'transparent' && exportDefaults.format === 'png') {
        setBackground('transparent');
      } else {
        setBackground('theme');
      }
    }
  }, [isOpen]);

  // JSON Export & Import state
  const [jsonSubMode, setJsonSubMode] = useState<'export' | 'import'>('export');
  const [jsonExportScope, setJsonExportScope] = useState<'active' | 'workspace'>('active');
  const [workspaceTabCount, setWorkspaceTabCount] = useState<number>(1);
  const [isExportingWorkspace, setIsExportingWorkspace] = useState<boolean>(false);

  // Import State
  const [selectedJsonFile, setSelectedJsonFile] = useState<File | null>(null);
  const [jsonImportType, setJsonImportType] = useState<'none' | 'single-board' | 'workspace'>('none');
  const [parsedSingleStrokes, setParsedSingleStrokes] = useState<Stroke[] | null>(null);
  const [parsedWorkspaceData, setParsedWorkspaceData] = useState<WorkspaceBackupTab[] | null>(null);
  const [jsonImportMode, setJsonImportMode] = useState<
    'replace' | 'append' | 'new-tab' | 'workspace-replace' | 'workspace-append'
  >('replace');
  const [jsonImportError, setJsonImportError] = useState<string | null>(null);
  const [isJsonDragging, setIsJsonDragging] = useState(false);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);

  // Markdown state
  const [mdSubMode, setMdSubMode] = useState<'export' | 'import'>('export');
  const [exportedMdText, setExportedMdText] = useState<string>('');
  const [importMdText, setImportMdText] = useState<string>('');
  const [selectedMdFile, setSelectedMdFile] = useState<File | null>(null);
  const [mdImportError, setMdImportError] = useState<string | null>(null);
  const [isMdDragging, setIsMdDragging] = useState(false);
  const mdFileInputRef = useRef<HTMLInputElement | null>(null);

  // PDF state
  const [pdfFlatten, setPdfFlatten] = useState<boolean>(true);
  const [isPdfExporting, setIsPdfExporting] = useState<boolean>(false);

  // Fetch tabs count when modal opens
  useEffect(() => {
    if (!isOpen) return;
    get<Array<{ id: string; title: string }>>('wb-tabs').then((tabs) => {
      if (tabs && tabs.length > 0) {
        setWorkspaceTabCount(tabs.length);
      }
    });
  }, [isOpen]);

  // Compute mindmap markdown whenever modal opens or strokes change
  useEffect(() => {
    if (!isOpen) return;

    // Find mind map roots on canvas
    const mmRoots = strokes.filter(
      (s): s is TextStroke => s.type === 'text' && !!s.isMindMap && !!s.isRoot && !!s.id
    );

    let targetRootId = '';
    if (selectedIdx >= 0 && selectedIdx < strokes.length) {
      const sel = strokes[selectedIdx] as TextStroke;
      if (sel && sel.type === 'text' && sel.isMindMap && sel.mindMapId) {
        targetRootId = sel.mindMapId;
      }
    }

    if (!targetRootId && mmRoots.length > 0) {
      targetRootId = mmRoots[0].id || '';
    }

    if (targetRootId) {
      const md = exportMindMapToMarkdown(targetRootId, strokes);
      setExportedMdText(md);
      if (md) setMdSubMode('export');
      else setMdSubMode('import');
    } else if (mmRoots.length > 0) {
      const combinedMd = mmRoots
        .map(r => exportMindMapToMarkdown(r.id!, strokes))
        .filter(Boolean)
        .join('\n\n');
      setExportedMdText(combinedMd);
      setMdSubMode('export');
    } else {
      setExportedMdText('');
      setMdSubMode('import');
    }
  }, [isOpen, strokes, selectedIdx]);

  if (!isOpen) return null;

  // Handler functions
  const handleExportImage = () => {
    exportCanvas({
      strokes,
      format,
      range,
      background,
      themeBgColor,
      viewportW,
      viewportH,
      panX,
      panY,
      scale,
      dpi,
    });
    onClose();
  };

  const handleExportJSON = async () => {
    const dateStr = new Date().toISOString().slice(0, 10);
    if (jsonExportScope === 'active') {
      exportJSON(strokes, `whiteboard-board-${dateStr}.json`);
      if (onTriggerToast) onTriggerToast('Active board exported to JSON file.');
      onClose();
    } else {
      setIsExportingWorkspace(true);
      try {
        const allTabs = (await get<Array<{ id: string; title: string }>>('wb-tabs')) || [];
        const tabsData: WorkspaceBackupTab[] = await Promise.all(
          allTabs.map(async (t) => {
            let boardStrokes: Stroke[] = [];
            if (t.id === currentTabId) {
              boardStrokes = strokes;
            } else {
              boardStrokes = (await get<Stroke[]>(`wb-strokes-${t.id}`)) || [];
            }
            return { id: t.id, title: t.title, strokes: boardStrokes };
          })
        );
        exportWorkspaceJSON(tabsData, `whiteboard-workspace-backup-${dateStr}.json`);
        if (onTriggerToast) onTriggerToast(`Exported full workspace backup (${tabsData.length} boards).`);
        onClose();
      } catch (err) {
        setJsonImportError('Failed to read workspace data for export.');
      } finally {
        setIsExportingWorkspace(false);
      }
    }
  };

  const handleJsonFileProcess = (file: File) => {
    setJsonImportError(null);
    setSelectedJsonFile(file);
    setParsedSingleStrokes(null);
    setParsedWorkspaceData(null);
    setJsonImportType('none');

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const data = JSON.parse(text);

        if (data && (data.type === 'whiteboard-workspace' || Array.isArray(data.tabs))) {
          // Workspace Backup File
          const tabs = Array.isArray(data.tabs) ? data.tabs : [];
          if (tabs.length === 0) {
            setJsonImportError('Workspace file contains no boards.');
            return;
          }
          setJsonImportType('workspace');
          setParsedWorkspaceData(tabs);
          setJsonImportMode('workspace-append');
        } else if (Array.isArray(data)) {
          // Single Board Array of Strokes
          setJsonImportType('single-board');
          setParsedSingleStrokes(data);
          setJsonImportMode('replace');
        } else if (data && Array.isArray(data.strokes)) {
          // Wrapped Single Board
          setJsonImportType('single-board');
          setParsedSingleStrokes(data.strokes);
          setJsonImportMode('replace');
        } else {
          setJsonImportError('Unrecognized JSON format. Must be a Board or Workspace backup file.');
        }
      } catch (err) {
        setJsonImportError('Failed to parse JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const handleJsonFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleJsonFileProcess(e.target.files[0]);
    }
  };

  const handleJsonDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsJsonDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleJsonFileProcess(e.dataTransfer.files[0]);
    }
  };

  const handleImportJsonSubmit = async () => {
    if (jsonImportType === 'single-board' && parsedSingleStrokes) {
      if (jsonImportMode === 'replace' || jsonImportMode === 'append') {
        if (onImportJSON) {
          onImportJSON(parsedSingleStrokes, jsonImportMode);
          if (onTriggerToast) {
            onTriggerToast(
              jsonImportMode === 'replace'
                ? 'Canvas replaced with imported board.'
                : 'Imported board elements merged onto canvas.'
            );
          }
        }
      } else if (jsonImportMode === 'new-tab') {
        const fileNameRaw = selectedJsonFile?.name.replace(/\.json$/i, '') || 'Imported Board';
        const cleanTitle = fileNameRaw.replace(/[-_]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
        const newTabId = uuidv4();
        const existingTabs = (await get<Array<{ id: string; title: string }>>('wb-tabs')) || [];
        const newTabs = [...existingTabs, { id: newTabId, title: cleanTitle }];

        await set(`wb-strokes-${newTabId}`, parsedSingleStrokes);
        await set('wb-tabs', newTabs);

        window.dispatchEvent(new CustomEvent('wb-tabs-updated', { detail: { newActiveTabId: newTabId } }));
        if (onTriggerToast) onTriggerToast(`Imported board created in new tab "${cleanTitle}".`);
      }
      onClose();
    } else if (jsonImportType === 'workspace' && parsedWorkspaceData) {
      if (jsonImportMode === 'workspace-replace') {
        const existingTabs = (await get<Array<{ id: string; title: string }>>('wb-tabs')) || [];
        for (const t of existingTabs) {
          await del(`wb-strokes-${t.id}`);
        }
        const newTabs: Array<{ id: string; title: string }> = [];
        for (const importedTab of parsedWorkspaceData) {
          const tabId = uuidv4();
          newTabs.push({ id: tabId, title: importedTab.title || 'Board' });
          await set(`wb-strokes-${tabId}`, importedTab.strokes || []);
        }
        await set('wb-tabs', newTabs);
        const firstTabId = newTabs[0]?.id;
        window.dispatchEvent(new CustomEvent('wb-tabs-updated', { detail: { newActiveTabId: firstTabId } }));
        if (onTriggerToast) onTriggerToast(`Workspace replaced with ${newTabs.length} imported boards.`);
      } else {
        // workspace-append
        const existingTabs = (await get<Array<{ id: string; title: string }>>('wb-tabs')) || [];
        const newTabs = [...existingTabs];
        let firstNewTabId = '';

        for (const importedTab of parsedWorkspaceData) {
          const tabId = uuidv4();
          if (!firstNewTabId) firstNewTabId = tabId;
          newTabs.push({ id: tabId, title: importedTab.title || 'Imported Board' });
          await set(`wb-strokes-${tabId}`, importedTab.strokes || []);
        }

        await set('wb-tabs', newTabs);
        window.dispatchEvent(new CustomEvent('wb-tabs-updated', { detail: { newActiveTabId: firstNewTabId } }));
        if (onTriggerToast) onTriggerToast(`Appended ${parsedWorkspaceData.length} boards to workspace.`);
      }
      onClose();
    }
  };

  // Markdown handlers
  const handleMdFileProcess = (file: File) => {
    setMdImportError(null);
    setSelectedMdFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (text) {
        setImportMdText(text);
      } else {
        setMdImportError('Selected Markdown file is empty.');
      }
    };
    reader.readAsText(file);
  };

  const handleMdFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleMdFileProcess(e.target.files[0]);
    }
  };

  const handleMdDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsMdDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleMdFileProcess(e.dataTransfer.files[0]);
    }
  };

  const handleImportMdSubmit = () => {
    if (!importMdText.trim()) {
      setMdImportError('Please enter or upload Markdown text first.');
      return;
    }
    if (onImportMarkdown) {
      onImportMarkdown(importMdText);
      onClose();
    }
  };

  const handleCopyMd = () => {
    if (exportedMdText) {
      navigator.clipboard.writeText(exportedMdText);
      if (onTriggerToast) onTriggerToast('Copied Mind Map Markdown to clipboard!');
    }
  };

  const handleDownloadMd = () => {
    if (exportedMdText) {
      exportMarkdownFile(exportedMdText);
      onClose();
    }
  };

  const handleExportPdf = async () => {
    if (!pdfDocId) return;
    setIsPdfExporting(true);
    try {
      await exportAnnotatedPdf(pdfDocId, strokes, pdfFlatten);
      if (onTriggerToast) onTriggerToast('Exported PDF successfully!');
      onClose();
    } catch (e) {
      console.error(e);
      if (onTriggerToast) onTriggerToast('Failed to export PDF.');
    } finally {
      setIsPdfExporting(false);
    }
  };

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[299] transition-opacity"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] max-w-[calc(100vw-32px)] max-h-[90vh] flex flex-col bg-white dark:bg-[#1E1E1E] border border-[#E2E2DE] dark:border-[#2E2E2E] rounded-2xl p-6 shadow-2xl z-[300] font-sans">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E2DE] dark:border-[#2E2E2E] pb-4 mb-4 shrink-0">
          <div className="flex items-center gap-2">
            <FolderOutput className="w-5 h-5 text-orange-500" />
            <h3 className="text-base font-semibold text-gray-900 dark:text-[#E8E8E6]">
              Import & Export Center
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-400 hover:text-gray-900 dark:hover:text-[#E8E8E6] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Primary Tabs */}
        <div className={`grid ${isPdf ? 'grid-cols-4' : 'grid-cols-3'} gap-1 p-1 bg-gray-100 dark:bg-black/30 rounded-xl mb-5 shrink-0`}>
          {isPdf && (
            <button
              type="button"
              onClick={() => setActiveTab('pdf')}
              className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'pdf'
                  ? 'bg-white dark:bg-[#2A2A2A] text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-red-500" />
              <span>PDF Document</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('image')}
            className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'image'
                ? 'bg-white dark:bg-[#2A2A2A] text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <Image className="w-3.5 h-3.5 text-orange-500" />
            <span>Image</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('json')}
            className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'json'
                ? 'bg-white dark:bg-[#2A2A2A] text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <FileJson className="w-3.5 h-3.5 text-blue-500" />
            <span>JSON Project</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('markdown')}
            className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'markdown'
                ? 'bg-white dark:bg-[#2A2A2A] text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-purple-500" />
            <span>Mind Map Markdown</span>
          </button>
        </div>

        {/* TAB 1: Image Export */}
        {activeTab === 'image' && (
          <div className="space-y-4 overflow-y-auto pr-1">
            {/* Format */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                File Format
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 dark:bg-black/20 rounded-xl">
                <button
                  type="button"
                  onClick={() => setFormat('png')}
                  className={`py-2 px-3 text-sm font-medium rounded-lg transition-all ${
                    format === 'png'
                      ? 'bg-white dark:bg-[#2A2A2A] text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  PNG Image (.png)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormat('jpeg');
                    if (background === 'transparent') {
                      setBackground('theme');
                    }
                  }}
                  className={`py-2 px-3 text-sm font-medium rounded-lg transition-all ${
                    format === 'jpeg'
                      ? 'bg-white dark:bg-[#2A2A2A] text-gray-900 dark:text-white shadow-sm'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  JPEG Image (.jpg)
                </button>
              </div>
            </div>

            {/* Area/Range */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                Export Range
              </label>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setRange('auto-crop')}
                  className={`w-full flex items-start gap-3 p-3 border rounded-xl text-left transition-all ${
                    range === 'auto-crop'
                      ? 'border-orange-500/50 bg-orange-50/10 dark:bg-orange-950/10 text-gray-900 dark:text-white'
                      : 'border-gray-200 dark:border-[#2E2E2E] hover:border-gray-300 dark:hover:border-gray-700'
                  }`}
                >
                  <Crop className="w-5 h-5 mt-0.5 text-orange-500 shrink-0" />
                  <div>
                    <div className="text-sm font-semibold">All Drawings (Smart-crop)</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      Automatically wraps precisely around all vector strokes, trimming unused margin space.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRange('viewport')}
                  className={`w-full flex items-start gap-3 p-3 border rounded-xl text-left transition-all ${
                    range === 'viewport'
                      ? 'border-orange-500/50 bg-orange-50/10 dark:bg-orange-950/10 text-gray-900 dark:text-white'
                      : 'border-gray-200 dark:border-[#2E2E2E] hover:border-gray-300 dark:hover:border-gray-700'
                  }`}
                >
                  <Eye className="w-5 h-5 mt-0.5 text-blue-500 shrink-0" />
                  <div>
                    <div className="text-sm font-semibold">Current Viewport</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      Exports exactly what is currently visible in your browser frame.
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Background */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                Background Option
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={format === 'jpeg'}
                  onClick={() => setBackground('transparent')}
                  className={`py-2 px-1 text-xs font-semibold border rounded-lg transition-all flex flex-col items-center gap-1.5 ${
                    format === 'jpeg'
                      ? 'opacity-40 cursor-not-allowed border-gray-100 dark:border-[#2E2E2E] text-gray-300'
                      : background === 'transparent'
                      ? 'border-orange-500 bg-orange-500/5 text-orange-600 dark:text-orange-400'
                      : 'border-gray-200 dark:border-[#2E2E2E] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="w-4 h-4 rounded border border-dashed border-gray-400 flex items-center justify-center text-[8px] font-sans">
                    ø
                  </div>
                  Transparent
                </button>

                <button
                  type="button"
                  onClick={() => setBackground('theme')}
                  className={`py-2 px-1 text-xs font-semibold border rounded-lg transition-all flex flex-col items-center gap-1.5 ${
                    background === 'theme'
                      ? 'border-orange-500 bg-orange-500/5 text-orange-600 dark:text-orange-400'
                      : 'border-gray-200 dark:border-[#2E2E2E] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                  }`}
                >
                  <div
                    className="w-4 h-4 rounded border border-gray-300 shadow-sm"
                    style={{ backgroundColor: themeBgColor }}
                  />
                  Theme Color
                </button>

                <button
                  type="button"
                  onClick={() => setBackground('white')}
                  className={`py-2 px-1 text-xs font-semibold border rounded-lg transition-all flex flex-col items-center gap-1.5 ${
                    background === 'white'
                      ? 'border-orange-500 bg-orange-500/5 text-orange-600 dark:text-orange-400'
                      : 'border-gray-200 dark:border-[#2E2E2E] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="w-4 h-4 rounded border border-gray-300 bg-white shadow-sm" />
                  Solid White
                </button>
              </div>
            </div>

            {/* Resolution / DPI */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                Resolution / Density (DPI)
              </label>
              <div className="grid grid-cols-3 gap-2 p-1 bg-gray-100 dark:bg-black/20 rounded-xl">
                <button
                  type="button"
                  onClick={() => setDpi(600)}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all flex flex-col items-center gap-0.5 ${
                    dpi === 600
                      ? 'bg-white dark:bg-[#2A2A2A] text-orange-600 dark:text-orange-400 shadow-sm border border-orange-500/30'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  <span>600 DPI</span>
                  <span className="text-[10px] font-normal opacity-75">Ultra HD Print</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDpi(300)}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all flex flex-col items-center gap-0.5 ${
                    dpi === 300
                      ? 'bg-white dark:bg-[#2A2A2A] text-orange-600 dark:text-orange-400 shadow-sm border border-orange-500/30'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  <span>300 DPI</span>
                  <span className="text-[10px] font-normal opacity-75">Standard Print</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDpi(96)}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition-all flex flex-col items-center gap-0.5 ${
                    dpi === 96
                      ? 'bg-white dark:bg-[#2A2A2A] text-orange-600 dark:text-orange-400 shadow-sm border border-orange-500/30'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  <span>96 DPI</span>
                  <span className="text-[10px] font-normal opacity-75">Screen / Web</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: JSON Project (Export / Import) */}
        {activeTab === 'json' && (
          <div className="space-y-4 overflow-y-auto pr-1">
            {/* Mode Sub-toggle */}
            <div className="flex border-b border-gray-200 dark:border-[#2E2E2E] gap-4 mb-2">
              <button
                type="button"
                onClick={() => setJsonSubMode('export')}
                className={`pb-2 text-xs font-semibold transition-all relative ${
                  jsonSubMode === 'export'
                    ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-500'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Export JSON Backup
              </button>
              <button
                type="button"
                onClick={() => setJsonSubMode('import')}
                className={`pb-2 text-xs font-semibold transition-all relative ${
                  jsonSubMode === 'import'
                    ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-500'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Import JSON Backup
              </button>
            </div>

            {jsonSubMode === 'export' ? (
              <>
                <div className="p-4 rounded-xl border border-blue-500/20 bg-blue-50/50 dark:bg-blue-950/20 text-gray-800 dark:text-gray-200">
                  <div className="flex items-center gap-2 font-semibold text-sm text-blue-600 dark:text-blue-400 mb-1">
                    <FileJson className="w-4 h-4" />
                    <span>Editable Vector Backup (.json)</span>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                    Exporting saves vector paths, text nodes, custom shapes, groupings, and mind maps. Choose whether to backup only the active board or your entire multi-board workspace.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                    Export Scope
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setJsonExportScope('active')}
                      className={`flex items-start gap-2.5 p-3 border rounded-xl text-left transition-all ${
                        jsonExportScope === 'active'
                          ? 'border-blue-500/50 bg-blue-50/10 dark:bg-blue-950/20 text-gray-900 dark:text-white'
                          : 'border-gray-200 dark:border-[#2E2E2E] text-gray-700 dark:text-gray-300 hover:border-gray-300'
                      }`}
                    >
                      <Layers className="w-4 h-4 mt-0.5 text-blue-500 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold">Active Board Only</div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                          Exports current canvas ({strokes.length} items).
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setJsonExportScope('workspace')}
                      className={`flex items-start gap-2.5 p-3 border rounded-xl text-left transition-all ${
                        jsonExportScope === 'workspace'
                          ? 'border-blue-500/50 bg-blue-50/10 dark:bg-blue-950/20 text-gray-900 dark:text-white'
                          : 'border-gray-200 dark:border-[#2E2E2E] text-gray-700 dark:text-gray-300 hover:border-gray-300'
                      }`}
                    >
                      <FolderArchive className="w-4 h-4 mt-0.5 text-blue-500 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold">All Boards (Workspace)</div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                          Consolidates all {workspaceTabCount} boards into one file.
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-gray-200 dark:border-[#2E2E2E] bg-gray-50/50 dark:bg-black/20 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 dark:text-gray-400">Selected Export Scope:</span>
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {jsonExportScope === 'active' ? 'Active Canvas Board' : `Full Workspace (${workspaceTabCount} Boards)`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 dark:text-gray-400">File Type:</span>
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {jsonExportScope === 'active' ? 'Board Backup (.json)' : 'Workspace Backup (.json)'}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <input
                  type="file"
                  ref={jsonFileInputRef}
                  accept=".json"
                  onChange={handleJsonFileChange}
                  className="hidden"
                />
                <div
                  onDragOver={(e) => { e.preventDefault(); setIsJsonDragging(true); }}
                  onDragLeave={() => setIsJsonDragging(false)}
                  onDrop={handleJsonDrop}
                  onClick={() => jsonFileInputRef.current?.click()}
                  className={`p-5 border-2 border-dashed rounded-xl cursor-pointer transition-all text-center flex flex-col items-center justify-center gap-2 ${
                    isJsonDragging
                      ? 'border-blue-500 bg-blue-500/10'
                      : selectedJsonFile && (parsedSingleStrokes || parsedWorkspaceData)
                      ? 'border-emerald-500/50 bg-emerald-50/10 dark:bg-emerald-950/10'
                      : 'border-gray-300 dark:border-gray-700 hover:border-blue-400 bg-gray-50/50 dark:bg-black/20'
                  }`}
                >
                  {selectedJsonFile && (parsedSingleStrokes || parsedWorkspaceData) ? (
                    <>
                      <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center">
                        <Check className="w-4 h-4" />
                      </div>
                      <div className="text-xs font-semibold text-gray-900 dark:text-white">
                        {selectedJsonFile.name}
                      </div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                        {jsonImportType === 'workspace'
                          ? `Detected Workspace Backup (${parsedWorkspaceData?.length || 0} boards)`
                          : `Detected Single Board (${parsedSingleStrokes?.length || 0} vector elements)`}
                      </div>
                    </>
                  ) : (
                    <>
                      <Upload className="w-6 h-6 text-blue-500 opacity-80" />
                      <div className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                        Click to browse or drop .json backup file here
                      </div>
                      <div className="text-[11px] text-gray-400">
                        Supports both Single Board (.json) and Multi-board Workspace (.json)
                      </div>
                    </>
                  )}
                </div>

                {/* Options for Single Board Import */}
                {jsonImportType === 'single-board' && parsedSingleStrokes && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                      Import Behavior (Single Board)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setJsonImportMode('replace')}
                        className={`p-3 border rounded-xl text-left transition-all flex flex-col gap-1 ${
                          jsonImportMode === 'replace'
                            ? 'border-blue-500/50 bg-blue-50/10 dark:bg-blue-950/20 text-gray-900 dark:text-white'
                            : 'border-gray-200 dark:border-[#2E2E2E] text-gray-700 dark:text-gray-300 hover:border-gray-300'
                        }`}
                      >
                        <RefreshCw className="w-4 h-4 text-blue-500 shrink-0" />
                        <div className="text-xs font-semibold">Replace Active</div>
                        <div className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
                          Clears current active canvas.
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setJsonImportMode('append')}
                        className={`p-3 border rounded-xl text-left transition-all flex flex-col gap-1 ${
                          jsonImportMode === 'append'
                            ? 'border-blue-500/50 bg-blue-50/10 dark:bg-blue-950/20 text-gray-900 dark:text-white'
                            : 'border-gray-200 dark:border-[#2E2E2E] text-gray-700 dark:text-gray-300 hover:border-gray-300'
                        }`}
                      >
                        <PlusCircle className="w-4 h-4 text-blue-500 shrink-0" />
                        <div className="text-xs font-semibold">Merge Canvas</div>
                        <div className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
                          Appends onto current canvas.
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setJsonImportMode('new-tab')}
                        className={`p-3 border rounded-xl text-left transition-all flex flex-col gap-1 ${
                          jsonImportMode === 'new-tab'
                            ? 'border-blue-500/50 bg-blue-50/10 dark:bg-blue-950/20 text-gray-900 dark:text-white'
                            : 'border-gray-200 dark:border-[#2E2E2E] text-gray-700 dark:text-gray-300 hover:border-gray-300'
                        }`}
                      >
                        <FilePlus className="w-4 h-4 text-blue-500 shrink-0" />
                        <div className="text-xs font-semibold">New Board Tab</div>
                        <div className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
                          Creates a new tab for this board.
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {/* Options for Workspace Import */}
                {jsonImportType === 'workspace' && parsedWorkspaceData && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                      Import Behavior (Workspace Backup)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setJsonImportMode('workspace-append')}
                        className={`p-3 border rounded-xl text-left transition-all flex items-start gap-2.5 ${
                          jsonImportMode === 'workspace-append'
                            ? 'border-blue-500/50 bg-blue-50/10 dark:bg-blue-950/20 text-gray-900 dark:text-white'
                            : 'border-gray-200 dark:border-[#2E2E2E] text-gray-700 dark:text-gray-300 hover:border-gray-300'
                        }`}
                      >
                        <PlusCircle className="w-4 h-4 mt-0.5 text-blue-500 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold">Append as New Tabs</div>
                          <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                            Keeps existing boards and appends imported boards as new tabs.
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setJsonImportMode('workspace-replace')}
                        className={`p-3 border rounded-xl text-left transition-all flex items-start gap-2.5 ${
                          jsonImportMode === 'workspace-replace'
                            ? 'border-blue-500/50 bg-blue-50/10 dark:bg-blue-950/20 text-gray-900 dark:text-white'
                            : 'border-gray-200 dark:border-[#2E2E2E] text-gray-700 dark:text-gray-300 hover:border-gray-300'
                        }`}
                      >
                        <RefreshCw className="w-4 h-4 mt-0.5 text-blue-500 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold">Replace Workspace</div>
                          <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                            Clears all existing boards and restores imported workspace.
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {jsonImportError && (
                  <div className="p-3 rounded-xl border border-red-500/30 bg-red-50/50 dark:bg-red-950/20 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{jsonImportError}</span>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 3: Mind Map Markdown (Export / Import) */}
        {activeTab === 'markdown' && (
          <div className="space-y-4 overflow-y-auto pr-1">
            {/* Mode Sub-toggle */}
            <div className="flex border-b border-gray-200 dark:border-[#2E2E2E] gap-4 mb-2">
              <button
                type="button"
                onClick={() => setMdSubMode('export')}
                className={`pb-2 text-xs font-semibold transition-all relative ${
                  mdSubMode === 'export'
                    ? 'text-purple-600 dark:text-purple-400 border-b-2 border-purple-500'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Export Mind Map Outline
              </button>
              <button
                type="button"
                onClick={() => setMdSubMode('import')}
                className={`pb-2 text-xs font-semibold transition-all relative ${
                  mdSubMode === 'import'
                    ? 'text-purple-600 dark:text-purple-400 border-b-2 border-purple-500'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Import Markdown to Mind Map
              </button>
            </div>

            {mdSubMode === 'export' ? (
              <>
                {exportedMdText ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                      <span>Generated Mind Map Outline (Markdown):</span>
                      <button
                        type="button"
                        onClick={handleCopyMd}
                        className="flex items-center gap-1 text-purple-600 hover:text-purple-700 dark:text-purple-400 font-semibold cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Text</span>
                      </button>
                    </div>

                    <textarea
                      readOnly
                      rows={8}
                      value={exportedMdText}
                      className="w-full bg-gray-50 dark:bg-black/30 border border-gray-200 dark:border-[#333333] rounded-xl p-3 font-mono text-xs text-gray-800 dark:text-gray-200 focus:outline-none resize-none selection:bg-purple-500/20"
                    />
                  </div>
                ) : (
                  <div className="p-5 rounded-xl border border-gray-200 dark:border-[#2E2E2E] bg-gray-50/50 dark:bg-black/20 text-center space-y-2">
                    <FileText className="w-8 h-8 text-purple-400 mx-auto opacity-70" />
                    <div className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                      No Mind Map Tree Found on Canvas
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 max-w-xs mx-auto">
                      Create a Mind Map using the Mind Map tool, or switch to the Import tab to create one from Markdown.
                    </p>
                    <button
                      type="button"
                      onClick={() => setMdSubMode('import')}
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-purple-600 dark:text-purple-400 border border-purple-500/30 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-950/20 transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Switch to Import Markdown</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                  Paste or upload an indented Markdown list to convert it into a Mind Map on canvas:
                </p>

                {/* Dropzone for .md files */}
                <input
                  type="file"
                  ref={mdFileInputRef}
                  accept=".md,.markdown,.txt"
                  onChange={handleMdFileChange}
                  className="hidden"
                />
                <div
                  onDragOver={(e) => { e.preventDefault(); setIsMdDragging(true); }}
                  onDragLeave={() => setIsMdDragging(false)}
                  onDrop={handleMdDrop}
                  onClick={() => mdFileInputRef.current?.click()}
                  className={`p-4 border-2 border-dashed rounded-xl cursor-pointer transition-all text-center flex flex-col items-center justify-center gap-1.5 ${
                    isMdDragging
                      ? 'border-purple-500 bg-purple-500/10'
                      : selectedMdFile
                      ? 'border-emerald-500/50 bg-emerald-50/10 dark:bg-emerald-950/10'
                      : 'border-gray-300 dark:border-gray-700 hover:border-purple-400 bg-gray-50/50 dark:bg-black/20'
                  }`}
                >
                  {selectedMdFile ? (
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <Check className="w-4 h-4" />
                      <span>Loaded: {selectedMdFile.name}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs font-medium text-gray-600 dark:text-gray-300">
                      <Upload className="w-4 h-4 text-purple-500" />
                      <span>Click or drop a .md file here to auto-fill</span>
                    </div>
                  )}
                </div>

                <textarea
                  rows={7}
                  value={importMdText}
                  onChange={e => setImportMdText(e.target.value)}
                  placeholder={`- Main Central Idea\n  - Subtopic 1\n    - Detail A\n    - Detail B\n  - Subtopic 2`}
                  className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-[#333333] rounded-xl p-3 font-mono text-xs text-gray-800 dark:text-gray-200 focus:outline-none focus:border-purple-500 resize-none"
                />

                {mdImportError && (
                  <div className="p-3 rounded-xl border border-red-500/30 bg-red-50/50 dark:bg-red-950/20 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{mdImportError}</span>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 4: PDF Export */}
        {activeTab === 'pdf' && (
          <div className="space-y-4 overflow-y-auto pr-1">
             <div className="bg-gray-50 dark:bg-black/20 p-4 rounded-xl border border-gray-200 dark:border-[#333333]">
                <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Export Annotated PDF</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Export the original PDF document along with all your annotations.</p>
                
                <div className="flex items-start gap-3 mt-4">
                  <input 
                    type="checkbox" 
                    id="pdfFlatten" 
                    checked={pdfFlatten} 
                    onChange={e => setPdfFlatten(e.target.checked)} 
                    className="mt-0.5 w-4 h-4 text-red-500 rounded border-gray-300 dark:border-[#444] bg-white dark:bg-[#1C1C1E] focus:ring-red-500" 
                  />
                  <div>
                    <label htmlFor="pdfFlatten" className="text-sm font-medium text-gray-700 dark:text-gray-200 cursor-pointer">
                      Flatten Annotations for viewing
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      If checked, strokes will be visually drawn onto the PDF pages for standard viewing. Wait time may be slightly longer.
                      If unchecked, strokes will be saved non-destructively in metadata to be re-imported later, but won't be visible in standard PDF viewers.
                    </p>
                  </div>
                </div>
             </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center gap-3 border-t border-[#E2E2DE] dark:border-[#2E2E2E] pt-4 mt-5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 text-sm font-medium border border-[#E2E2DE] dark:border-[#2E2E2E] rounded-xl hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-[#E8E8E6] transition-colors"
          >
            Cancel
          </button>

          {/* TAB 1 ACTION */}
          {activeTab === 'image' && (
            <button
              type="button"
              onClick={handleExportImage}
              className="flex-1 py-2.5 text-sm font-medium bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow-md transition-colors flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              Download Image
            </button>
          )}

          {/* TAB 2 ACTIONS */}
          {activeTab === 'json' && jsonSubMode === 'export' && (
            <button
              type="button"
              disabled={isExportingWorkspace}
              onClick={handleExportJSON}
              className="flex-1 py-2.5 text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isExportingWorkspace ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Preparing Workspace...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  Download .json
                </>
              )}
            </button>
          )}

          {activeTab === 'json' && jsonSubMode === 'import' && (
            <button
              type="button"
              disabled={!parsedSingleStrokes && !parsedWorkspaceData}
              onClick={handleImportJsonSubmit}
              className="flex-1 py-2.5 text-sm font-medium bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:hover:bg-blue-600 text-white rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 disabled:cursor-not-allowed"
            >
              <Upload className="w-4 h-4" />
              {jsonImportType === 'workspace'
                ? jsonImportMode === 'workspace-replace'
                  ? 'Restore & Replace Workspace'
                  : 'Append Workspace Boards'
                : jsonImportType === 'single-board'
                ? jsonImportMode === 'new-tab'
                  ? 'Import as New Board Tab'
                  : jsonImportMode === 'replace'
                  ? 'Replace Canvas'
                  : 'Merge Canvas'
                : 'Import JSON'}
            </button>
          )}

          {/* TAB 3 ACTIONS */}
          {activeTab === 'markdown' && mdSubMode === 'export' && (
            <button
              type="button"
              disabled={!exportedMdText}
              onClick={handleDownloadMd}
              className="flex-1 py-2.5 text-sm font-medium bg-purple-600 hover:bg-purple-700 disabled:opacity-40 disabled:hover:bg-purple-600 text-white rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4" />
              Download .md File
            </button>
          )}

          {activeTab === 'markdown' && mdSubMode === 'import' && (
            <button
              type="button"
              disabled={!importMdText.trim()}
              onClick={handleImportMdSubmit}
              className="flex-1 py-2.5 text-sm font-medium bg-purple-600 hover:bg-purple-700 disabled:opacity-40 disabled:hover:bg-purple-600 text-white rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 disabled:cursor-not-allowed"
            >
              <Upload className="w-4 h-4" />
              Import as Mind Map
            </button>
          )}

          {/* TAB 4 ACTIONS */}
          {activeTab === 'pdf' && (
            <button
              type="button"
              disabled={isPdfExporting || !pdfDocId}
              onClick={handleExportPdf}
              className="flex-1 py-2.5 text-sm font-medium bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:hover:bg-red-600 text-white rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4" />
              {isPdfExporting ? 'Exporting...' : 'Export PDF Document'}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
