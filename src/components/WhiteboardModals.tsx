import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Stroke, Shortcuts, UndoRedoCommand } from '../types';
import { importMarkdownToMindMap } from '../utils/mindmap';
import { PdfOutlineItem } from '../utils/pdfOutline';
import ExportModal from './ExportModal';
import InstallPwaModal from './InstallPwaModal';
import SettingsModal from './SettingsModal';
import ShortcutsModal from './ShortcutsModal';
import ChangelogModal from './ChangelogModal';
import { ClearCanvasModal } from './ContextMenu';
import { PdfBookmarksModal } from './PdfBookmarksModal';

export interface WhiteboardModalsProps {
  // Swatch menu & color picker
  swatchMenuOpen: boolean;
  setSwatchMenuOpen: (open: boolean) => void;
  swatchMenuPos: { x: number; y: number };
  swatches: string[];
  menuTargetIdx: number;
  updateSwatchAtIndex: (index: number, newColor: string) => void;
  activeColor: string;
  setActiveColor: (color: string) => void;
  onResetColors?: () => void;

  // Shortcuts modal
  shortcutPanelOpen: boolean;
  onCloseShortcutPanel: () => void;
  shortcuts: Shortcuts;
  setShortcuts: React.Dispatch<React.SetStateAction<Shortcuts>>;
  recordingAction: keyof Shortcuts | null;
  setRecordingAction: (action: keyof Shortcuts | null) => void;

  // Export modal
  exportModalOpen: boolean;
  setExportModalOpen: (open: boolean) => void;
  strokesRef: React.MutableRefObject<Stroke[]>;
  tabId: string;
  isPdf?: boolean;
  pdfDocId?: string;
  resolvedDark: boolean;
  viewport: { w: number; h: number };
  panX: number;
  panY: number;
  scale: number;
  selectedIdx: number;
  setSelectedIdx: (idx: number) => void;
  selectedIdxRef: React.MutableRefObject<number>;
  updateSelection: (indices: number[]) => void;
  undoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redraw: () => void;
  persistStrokes: () => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  activeColorRef: React.MutableRefObject<string>;
  strokeSize: number;

  // PWA install modal
  showInstallModal: boolean;
  setShowInstallModal: (open: boolean) => void;
  triggerInstall: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isOffline: boolean;

  // Settings modal
  settingsModalOpen: boolean;
  setSettingsModalOpen: (open: boolean) => void;

  // Changelog modal
  changelogModalOpen: boolean;
  setChangelogModalOpen: (open: boolean) => void;
  isUpgradeNotice: boolean;

  // Clear canvas modal
  clearConfirmOpen: boolean;
  setClearConfirmOpen: (open: boolean) => void;

  // PDF Bookmarks Modal
  pdfBookmarksModalOpen?: boolean;
  setPdfBookmarksModalOpen?: (open: boolean) => void;
  pdfOutline?: PdfOutlineItem[];
  currentPage?: number;
  totalPages?: number;
  onJumpToPdfPage?: (page: number) => void;

  // Global toast
  triggerToast: (msg: string) => void;

  // Software Updates
  updateAvailable?: boolean;
  isCheckingUpdate?: boolean;
  lastCheckedTime?: number | null;
  onCheckForUpdate?: () => Promise<{ hasUpdate: boolean; error?: string }> | void;
  onApplyUpdate?: () => void;
}

export default function WhiteboardModals({
  swatchMenuOpen,
  setSwatchMenuOpen,
  swatchMenuPos,
  swatches,
  menuTargetIdx,
  updateSwatchAtIndex,
  activeColor,
  setActiveColor,
  onResetColors,
  shortcutPanelOpen,
  onCloseShortcutPanel,
  shortcuts,
  setShortcuts,
  recordingAction,
  setRecordingAction,
  exportModalOpen,
  setExportModalOpen,
  strokesRef,
  tabId,
  isPdf,
  pdfDocId,
  resolvedDark,
  viewport,
  panX,
  panY,
  scale,
  selectedIdx,
  setSelectedIdx,
  selectedIdxRef,
  updateSelection,
  undoStackRef,
  redoStackRef,
  redraw,
  persistStrokes,
  canvasRef,
  activeColorRef,
  strokeSize,
  showInstallModal,
  setShowInstallModal,
  triggerInstall,
  isInstallable,
  isInstalled,
  isIOS,
  isOffline,
  settingsModalOpen,
  setSettingsModalOpen,
  changelogModalOpen,
  setChangelogModalOpen,
  isUpgradeNotice,
  clearConfirmOpen,
  setClearConfirmOpen,
  pdfBookmarksModalOpen = false,
  setPdfBookmarksModalOpen,
  pdfOutline = [],
  currentPage = 1,
  totalPages = 1,
  onJumpToPdfPage,
  triggerToast,
  updateAvailable = false,
  isCheckingUpdate = false,
  lastCheckedTime = null,
  onCheckForUpdate,
  onApplyUpdate,
}: WhiteboardModalsProps) {
  const swatchMenuRef = React.useRef<HTMLDivElement>(null);
  const [adjustedSwatchPos, setAdjustedSwatchPos] = React.useState<{ x: number; y: number } | null>(null);

  // Close swatch context menu when Escape is pressed
  React.useEffect(() => {
    if (!swatchMenuOpen) {
      setAdjustedSwatchPos(null);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setSwatchMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [swatchMenuOpen, setSwatchMenuOpen]);

  // Viewport bounds dynamic measurement & safety clamp
  React.useLayoutEffect(() => {
    if (!swatchMenuOpen) {
      setAdjustedSwatchPos(null);
      return;
    }

    if (swatchMenuRef.current) {
      const rect = swatchMenuRef.current.getBoundingClientRect();
      const menuWidth = rect.width || 205;
      const menuHeight = rect.height || 92;
      const margin = 12;

      let x = swatchMenuPos.x;
      let y = swatchMenuPos.y;

      if (x + menuWidth > window.innerWidth - margin) {
        x = window.innerWidth - menuWidth - margin;
      }
      if (x < margin) x = margin;

      if (y + menuHeight > window.innerHeight - margin) {
        y = Math.max(margin, window.innerHeight - menuHeight - margin);
      }
      if (y < margin) y = margin;

      setAdjustedSwatchPos({ x, y });
    }
  }, [swatchMenuOpen, swatchMenuPos]);

  const effectiveSwatchPos = adjustedSwatchPos || swatchMenuPos;

  return (
    <>
      {/* Floating Right-Click Custom Color Swatch Context Menu */}
      {swatchMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-[399]"
            onClick={() => setSwatchMenuOpen(false)}
          />
          <div
            ref={swatchMenuRef}
            className="fixed z-[400] bg-white dark:bg-[#2A2A2A] border border-gray-200 dark:border-[#3A3A3A] rounded-xl p-1.5 shadow-xl font-sans min-w-[195px] select-none"
            style={{ left: effectiveSwatchPos.x, top: effectiveSwatchPos.y }}
          >
            <button
              onClick={() => {
                setSwatchMenuOpen(false);
                const picker = document.getElementById('swatch-color-picker') as HTMLInputElement;
                if (picker) picker.click();
              }}
              className="flex items-center gap-2.5 w-full text-left py-2 px-3 hover:bg-gray-100 dark:hover:bg-white/5 text-gray-900 dark:text-[#E8E8E6] rounded-lg text-xs font-medium transition-colors"
            >
              <span
                className="w-3.5 h-3.5 rounded-full border border-gray-300 dark:border-white/10 shrink-0"
                style={{ backgroundColor: swatches[menuTargetIdx] }}
              />
              <span className="flex-1">Modify color palette</span>
            </button>
            <div className="h-[1px] bg-gray-200/80 dark:bg-white/10 my-1" />
            <button
              onClick={() => {
                setSwatchMenuOpen(false);
                onResetColors?.();
              }}
              className="flex items-center justify-between w-full text-left py-2 px-3 hover:bg-gray-100 dark:hover:bg-white/5 text-gray-900 dark:text-[#E8E8E6] rounded-lg text-xs font-medium transition-colors group"
            >
              <div className="flex items-center gap-2.5">
                <RotateCcw className="w-3.5 h-3.5 text-gray-500 dark:text-neutral-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors shrink-0" />
                <span>Reset colors</span>
              </div>
              <kbd className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-100 dark:bg-white/10 border border-gray-200 dark:border-white/10 text-gray-600 dark:text-neutral-300">
                {(shortcuts.resetColors || 'r').toUpperCase()}
              </kbd>
            </button>
          </div>
        </>
      )}

      {/* Hidden Native Color picker for palette modifications */}
      <input
        type="color"
        id="swatch-color-picker"
        value={menuTargetIdx !== -1 ? swatches[menuTargetIdx] : '#1A1A1A'}
        onChange={e => {
          if (menuTargetIdx !== -1) {
            const newColor = e.target.value;
            updateSwatchAtIndex(menuTargetIdx, newColor);
            if (activeColor === swatches[menuTargetIdx]) {
              setActiveColor(newColor);
            }
          }
        }}
        className="fixed opacity-0 pointer-events-none w-0 h-0"
      />

      {/* ── Shortcut Editing Panel Overlay & Modal ── */}
      <ShortcutsModal
        isOpen={shortcutPanelOpen}
        onClose={onCloseShortcutPanel}
        shortcuts={shortcuts}
        setShortcuts={setShortcuts}
        recordingAction={recordingAction}
        setRecordingAction={setRecordingAction}
        swatches={swatches}
        triggerToast={triggerToast}
      />

      {/* ── Import & Export Center dialog ── */}
      <ExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        strokes={strokesRef.current}
        currentTabId={tabId}
        isPdf={isPdf}
        pdfDocId={pdfDocId}
        themeBgColor={resolvedDark ? '#1C1C1E' : '#F7F7F5'}
        viewportW={viewport.w}
        viewportH={viewport.h}
        panX={panX}
        panY={panY}
        scale={scale}
        selectedIdx={selectedIdx}
        onTriggerToast={triggerToast}
        onImportJSON={(importedStrokes, mode) => {
          const snap = JSON.parse(JSON.stringify(strokesRef.current));
          undoStackRef.current.push({ type: 'clear', strokes: snap });
          redoStackRef.current = [];
          if (mode === 'replace') {
            strokesRef.current = importedStrokes;
          } else {
            strokesRef.current = [...strokesRef.current, ...importedStrokes];
          }
          selectedIdxRef.current = -1;
          setSelectedIdx(-1);
          updateSelection([]);
          redraw();
          persistStrokes();
          triggerToast(`Imported ${importedStrokes.length} elements successfully!`);
        }}
        onImportMarkdown={(mdText) => {
          if (!mdText.trim()) {
            triggerToast('Please enter or upload Markdown text first.');
            return;
          }

          const snap = JSON.parse(JSON.stringify(strokesRef.current));
          undoStackRef.current.push({ type: 'clear', strokes: snap });
          redoStackRef.current = [];

          const ctx = canvasRef.current?.getContext('2d');
          const startX = viewport.w / 2 - 100 - panX;
          const startY = viewport.h / 2 - panY;

          const newRoot = importMarkdownToMindMap(
            mdText,
            startX,
            startY,
            activeColorRef.current,
            strokeSize,
            strokesRef.current,
            ctx
          );

          if (newRoot) {
            redraw();
            persistStrokes();
            triggerToast('Imported Mind Map from Markdown outline!');
          } else {
            triggerToast('Could not parse Markdown outline.');
          }
        }}
      />

      {/* Install PWA Modal */}
      <InstallPwaModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        onInstall={triggerInstall}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        isOffline={isOffline}
      />

      {/* App Preferences Settings Modal */}
      <SettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        onToast={triggerToast}
        updateAvailable={updateAvailable}
        isCheckingUpdate={isCheckingUpdate}
        lastCheckedTime={lastCheckedTime}
        onCheckForUpdate={onCheckForUpdate}
        onApplyUpdate={onApplyUpdate}
      />

      {/* Semantic Versioning Changelog Modal */}
      <ChangelogModal
        isOpen={changelogModalOpen}
        onClose={() => setChangelogModalOpen(false)}
        isUpgradeNotification={isUpgradeNotice}
      />

      {/* Custom Clear Confirmation Dialog */}
      <ClearCanvasModal
        isOpen={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirmClear={() => {
          const snap = JSON.parse(JSON.stringify(strokesRef.current));
          undoStackRef.current.push({ type: 'clear', strokes: snap });
          redoStackRef.current = [];
          strokesRef.current = [];
          selectedIdxRef.current = -1;
          setSelectedIdx(-1);
          redraw();
          persistStrokes();
          triggerToast('Whiteboard cleared');
        }}
      />

      {/* PDF Document Bookmarks / Layout Modal */}
      {isPdf && setPdfBookmarksModalOpen && onJumpToPdfPage && (
        <PdfBookmarksModal
          isOpen={pdfBookmarksModalOpen}
          onClose={() => setPdfBookmarksModalOpen(false)}
          outline={pdfOutline}
          currentPage={currentPage}
          totalPages={totalPages}
          onJumpToPage={onJumpToPdfPage}
        />
      )}
    </>
  );
}
