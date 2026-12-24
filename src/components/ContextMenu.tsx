import React from 'react';
import {
  Type,
  Group,
  Ungroup,
  Scissors,
  Copy,
  Clipboard,
  Trash2,
  Heading,
  TableProperties,
  Plus,
  Check,
  Sparkles,
  Loader2,
  Minus,
  Palette,
  Network,
  Play,
  ChevronsLeft,
  ChevronsRight,
  Bookmark,
  List,
  Camera,
  ZoomIn,
  Maximize,
  Minimize,
  BringToFront,
  SendToBack,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { Stroke, TableStroke, TextStroke } from '../types';
import { canReorderSelection } from '../utils/layerOrder';

export interface ContextMenuProps {
  pos: { x: number; y: number } | null;
  onClose: () => void;
  selectedIndices: number[];
  strokes: Stroke[];
  onEditText: (index: number) => void;
  onGroup: () => void;
  onUngroup: () => void;
  onBringToFront?: () => void;
  onBringForward?: () => void;
  onSendBackward?: () => void;
  onSendToBack?: () => void;
  onCut: () => void;
  onCopy: () => void;
  onPaste: (worldPos?: { x: number; y: number }) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  screenToWorld: (x: number, y: number) => { x: number; y: number };
  onToggleHeader?: (type: 'row' | 'col', targetTableId?: string) => void;
  onUpdateTableStructure?: (action: 'add-row' | 'add-col' | 'delete-row' | 'delete-col', targetTableId?: string, targetCell?: { r: number; c: number } | null) => void;
  editingCell?: { r: number; c: number } | null;
  editingTableId?: string | null;
  isAiExpanding?: boolean;
  onAiExpandMindMap?: (id: string) => void;
  onAddChild?: () => void;
  onAddSibling?: () => void;
  onApplyMindMapTheme?: (theme: 'color-coded' | 'classic') => void;
  onToggleCollapse?: () => void;
  onConvertTextToMindMapRoot?: (stroke: TextStroke) => void;
  onStartPresentation?: () => void;
  isVideo?: boolean;
  onStepVideoFrame?: (direction: -1 | 1) => void;
  onPinVideoFrame?: () => void;
  onToggleVideoBookmarks?: () => void;
  onToggleVideoBookmarksTimeline?: () => void;
  onCaptureVideoFrame?: () => void;
  onExportVideoSnapshot?: () => void;
  onFitVideoToScreen?: () => void;
  onToggleVideoFullscreen?: () => void;
  isVideoFullscreen?: boolean;
  uiVisible?: boolean;
  onExitFullscreen?: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  pos,
  onClose,
  selectedIndices,
  strokes,
  onEditText,
  onGroup,
  onUngroup,
  onBringToFront,
  onBringForward,
  onSendBackward,
  onSendToBack,
  onCut,
  onCopy,
  onPaste,
  onDuplicate,
  onDelete,
  screenToWorld,
  onToggleHeader,
  onUpdateTableStructure,
  editingCell,
  editingTableId,
  isAiExpanding = false,
  onAiExpandMindMap,
  onAddChild,
  onAddSibling,
  onApplyMindMapTheme,
  onToggleCollapse,
  onConvertTextToMindMapRoot,
  onStartPresentation,
  isVideo = false,
  onStepVideoFrame,
  onPinVideoFrame,
  onToggleVideoBookmarks,
  onToggleVideoBookmarksTimeline,
  onCaptureVideoFrame,
  onExportVideoSnapshot,
  onFitVideoToScreen,
  onToggleVideoFullscreen,
  isVideoFullscreen = false,
  uiVisible = true,
  onExitFullscreen,
}) => {
  const handleToggleBookmarks = onToggleVideoBookmarks || onToggleVideoBookmarksTimeline;
  const handleCaptureFrame = onCaptureVideoFrame || onExportVideoSnapshot;
  const menuRef = React.useRef<HTMLDivElement>(null);
  const [adjustedPos, setAdjustedPos] = React.useState<{ x: number; y: number } | null>(null);

  // Close context menu when Escape is pressed while open
  React.useEffect(() => {
    if (!pos) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [pos, onClose]);

  React.useLayoutEffect(() => {
    if (!pos) {
      setAdjustedPos(null);
      return;
    }

    if (menuRef.current) {
      const rect = menuRef.current.getBoundingClientRect();
      const menuWidth = rect.width || 208;
      const menuHeight = rect.height || 250;

      let x = pos.x;
      let y = pos.y;

      if (x + menuWidth > window.innerWidth) {
        x = window.innerWidth - menuWidth - 12;
      }
      if (x < 12) x = 12;

      if (y + menuHeight > window.innerHeight) {
        y = window.innerHeight - menuHeight - 12;
      }
      if (y < 12) y = 12;

      setAdjustedPos({ x, y });
    }
  }, [pos, selectedIndices, strokes, editingTableId, editingCell]);

  if (!pos) return null;

  const isSingleTextSelected =
    selectedIndices.length === 1 && strokes[selectedIndices[0]]?.type === 'text';
  const isSingleTableSelected =
    selectedIndices.length === 1 && strokes[selectedIndices[0]]?.type === 'table';

  const targetMindMapNode = isSingleTextSelected
    ? (strokes[selectedIndices[0]] as TextStroke)
    : undefined;
  const isMindMapNode = !!targetMindMapNode?.isMindMap;

  const targetTable = isSingleTableSelected
    ? (strokes[selectedIndices[0]] as TableStroke)
    : (editingTableId ? (strokes.find((s) => s.id === editingTableId) as TableStroke | undefined) : undefined);

  const hasGroupable = selectedIndices.length >= 2;
  const hasUngroupable = selectedIndices.some((idx) => !!strokes[idx]?.groupId);
  const hasSelection = selectedIndices.length > 0;
  const hasLayerOrderControls = !!(onBringToFront && onBringForward && onSendBackward && onSendToBack);
  const canMoveFront = hasSelection && canReorderSelection(strokes, selectedIndices, 'bring-to-front');
  const canMoveForward = hasSelection && canReorderSelection(strokes, selectedIndices, 'bring-forward');
  const canMoveBackward = hasSelection && canReorderSelection(strokes, selectedIndices, 'send-backward');
  const canMoveBack = hasSelection && canReorderSelection(strokes, selectedIndices, 'send-to-back');

  return (
    <>
      <div
        className="fixed inset-0 z-[250]"
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
      />
      <div
        ref={menuRef}
        style={{
          left: adjustedPos ? adjustedPos.x : pos.x,
          top: adjustedPos ? adjustedPos.y : pos.y,
          visibility: adjustedPos ? 'visible' : 'hidden',
        }}
        className="fixed z-[260] w-52 bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border border-gray-200/90 dark:border-[#2E2E2E] shadow-2xl rounded-xl p-1.5 flex flex-col gap-0.5 text-xs select-none animate-in fade-in zoom-in-95 duration-100"
      >
        {/* Full-screen / Distraction-free Canvas Exit Action */}
        {!uiVisible && onExitFullscreen && (
          <>
            <button
              onClick={() => {
                onExitFullscreen();
                onClose();
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 font-medium text-left cursor-pointer transition-colors"
              title="Exit Full-screen (Esc or Shift+H)"
            >
              <div className="flex items-center gap-2">
                <Minimize className="w-3.5 h-3.5 text-blue-500" />
                <span className="font-semibold">Exit Full-screen</span>
              </div>
              <span className="text-[10px] font-mono font-semibold text-blue-500/80 bg-blue-50 dark:bg-blue-950/40 px-1.5 py-0.5 rounded border border-blue-200/50 dark:border-blue-800/40">Esc</span>
            </button>
            <div className="h-[1px] bg-gray-100 dark:bg-white/5 my-0.5" />
          </>
        )}

        {/* Video Controls Actions */}
        {isVideo && (
          <>
            <div className="px-2.5 py-1 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider flex items-center justify-between">
              <span>Video Controls</span>
            </div>

            {/* Previous Frame */}
            {onStepVideoFrame && (
              <button
                onClick={() => {
                  onStepVideoFrame(-1);
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400 font-medium text-left cursor-pointer transition-colors"
                title="Previous Frame (Shift+Left Arrow)"
              >
                <div className="flex items-center gap-2">
                  <ChevronsLeft className="w-3.5 h-3.5 text-amber-500" />
                  <span>Previous Frame</span>
                </div>
                <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Shift+←</span>
              </button>
            )}

            {/* Next Frame */}
            {onStepVideoFrame && (
              <button
                onClick={() => {
                  onStepVideoFrame(1);
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400 font-medium text-left cursor-pointer transition-colors"
                title="Next Frame (Shift+Right Arrow)"
              >
                <div className="flex items-center gap-2">
                  <ChevronsRight className="w-3.5 h-3.5 text-amber-500" />
                  <span>Next Frame</span>
                </div>
                <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Shift+→</span>
              </button>
            )}

            {/* Pin Frame */}
            {onPinVideoFrame && (
              <button
                onClick={() => {
                  onPinVideoFrame();
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400 font-medium text-left cursor-pointer transition-colors"
                title="Bookmark Current Frame (creates keyframe pin)"
              >
                <div className="flex items-center gap-2">
                  <Bookmark className="w-3.5 h-3.5 text-amber-500" />
                  <span>Pin Frame</span>
                </div>
              </button>
            )}

            {/* Bookmark Timeline */}
            {handleToggleBookmarks && (
              <button
                onClick={() => {
                  handleToggleBookmarks();
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400 font-medium text-left cursor-pointer transition-colors"
                title="View Keyframe Bookmarks Timeline"
              >
                <div className="flex items-center gap-2">
                  <List className="w-3.5 h-3.5 text-amber-500" />
                  <span>Bookmark Timeline</span>
                </div>
              </button>
            )}

            {/* Capture Frame */}
            {handleCaptureFrame && (
              <button
                onClick={() => {
                  handleCaptureFrame();
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400 font-medium text-left cursor-pointer transition-colors"
                title="Capture current video frame along with all drawings and annotations as a PNG image"
              >
                <div className="flex items-center gap-2">
                  <Camera className="w-3.5 h-3.5 text-amber-500" />
                  <span>Capture Frame</span>
                </div>
                <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">PNG</span>
              </button>
            )}

            {/* Fit Video to Screen */}
            {onFitVideoToScreen && (
              <button
                onClick={() => {
                  onFitVideoToScreen();
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400 font-medium text-left cursor-pointer transition-colors"
                title="Fit Video to Screen"
              >
                <div className="flex items-center gap-2">
                  <ZoomIn className="w-3.5 h-3.5 text-amber-500" />
                  <span>Fit Video to Screen</span>
                </div>
              </button>
            )}

            {/* Enter / Exit Fullscreen */}
            {onToggleVideoFullscreen && (
              <button
                onClick={() => {
                  onToggleVideoFullscreen();
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400 font-medium text-left cursor-pointer transition-colors"
                title={isVideoFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              >
                <div className="flex items-center gap-2">
                  {isVideoFullscreen ? (
                    <Minimize className="w-3.5 h-3.5 text-amber-500" />
                  ) : (
                    <Maximize className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  <span>{isVideoFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
                </div>
              </button>
            )}

            <div className="h-px bg-gray-200/80 dark:bg-[#2E2E2E] my-1" />
          </>
        )}

        {/* Mind Map Actions */}
        {isMindMapNode && targetMindMapNode && (
          <>
            <div className="px-2.5 py-1 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider flex items-center justify-between">
              <span>Mind Map Options</span>
            </div>

            {/* Present Mind Map */}
            {onStartPresentation && (
              <button
                onClick={() => {
                  onStartPresentation();
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/10 hover:text-indigo-600 dark:hover:text-indigo-400 font-medium text-left cursor-pointer transition-colors"
                title="Present Mind Map (Alt+P)"
              >
                <div className="flex items-center gap-2">
                  <Play className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 fill-indigo-600/20" />
                  <span>Present Mind Map</span>
                </div>
                <span className="text-[10px] font-mono text-indigo-500/80 dark:text-indigo-400/80">Alt+P</span>
              </button>
            )}

            {/* AI Brainstorm */}
            {onAiExpandMindMap && (
              <button
                disabled={isAiExpanding}
                onClick={() => {
                  if (targetMindMapNode.id) onAiExpandMindMap(targetMindMapNode.id);
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 font-medium text-left cursor-pointer transition-all shadow-sm active:scale-[0.98] disabled:opacity-50"
              >
                <div className="flex items-center gap-2">
                  {isAiExpanding ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>AI Brainstorm</span>
                </div>
                <span className="text-[10px] opacity-80 font-normal">Shift+A</span>
              </button>
            )}

            {onAddChild && (
              <button
                onClick={() => {
                  onAddChild();
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 font-medium text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Plus className="w-3.5 h-3.5 text-orange-500" />
                  <span>Add Child Node</span>
                </div>
                <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Tab</span>
              </button>
            )}

            {onAddSibling && !targetMindMapNode.isRoot && (
              <button
                onClick={() => {
                  onAddSibling();
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 font-medium text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Plus className="w-3.5 h-3.5 text-blue-500" />
                  <span>Add Sibling Node</span>
                </div>
                <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Enter</span>
              </button>
            )}

            {onToggleCollapse && (targetMindMapNode.childIds?.length ?? 0) > 0 && (
              <button
                onClick={() => {
                  onToggleCollapse();
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 font-medium text-left cursor-pointer transition-colors"
              >
                {targetMindMapNode.isCollapsed ? (
                  <div className="flex items-center gap-2">
                    <Plus className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Expand Subtree</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Minus className="w-3.5 h-3.5 text-red-500" />
                    <span>Collapse Subtree</span>
                  </div>
                )}
              </button>
            )}

            {onApplyMindMapTheme && (
              <>
                <div className="my-1 h-[1px] bg-gray-200/80 dark:bg-[#333333]" />
                <div className="px-2.5 py-0.5 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                  Mind Map Theme
                </div>
                <button
                  onClick={() => {
                    onApplyMindMapTheme('color-coded');
                    onClose();
                  }}
                  className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 font-medium text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Palette className="w-3.5 h-3.5 text-purple-500" />
                    <span>Color-coded</span>
                  </div>
                  {(targetMindMapNode.mindMapTheme === 'color-coded' || !targetMindMapNode.mindMapTheme) && (
                    <Check className="w-3.5 h-3.5 text-green-500" />
                  )}
                </button>

                <button
                  onClick={() => {
                    onApplyMindMapTheme('classic');
                    onClose();
                  }}
                  className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 font-medium text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Palette className="w-3.5 h-3.5 text-gray-400" />
                    <span>Classic Monochrome</span>
                  </div>
                  {targetMindMapNode.mindMapTheme === 'classic' && (
                    <Check className="w-3.5 h-3.5 text-green-500" />
                  )}
                </button>
              </>
            )}

            <div className="my-1 h-[1px] bg-gray-200/80 dark:bg-[#333333]" />
          </>
        )}

        {/* Table Operations */}
        {targetTable && onToggleHeader && onUpdateTableStructure && (
          <>
            <div className="px-2.5 py-1 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
              Table Options
            </div>

            <button
              onClick={() => {
                onToggleHeader('row', targetTable.id);
                onClose();
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 font-medium text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <Heading className="w-3.5 h-3.5 text-orange-500" />
                <span>Top Row Header</span>
              </div>
              {targetTable.hasHeaderRow && <Check className="w-3.5 h-3.5 text-green-500" />}
            </button>

            <button
              onClick={() => {
                onToggleHeader('col', targetTable.id);
                onClose();
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 font-medium text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <TableProperties className="w-3.5 h-3.5 text-orange-500" />
                <span>Left Col Header</span>
              </div>
              {targetTable.hasHeaderCol && <Check className="w-3.5 h-3.5 text-green-500" />}
            </button>

            <div className="my-1 h-[1px] bg-gray-200/80 dark:bg-[#333333]" />

            <button
              onClick={() => {
                const cell = targetTable.id === editingTableId ? editingCell : null;
                onUpdateTableStructure('add-row', targetTable.id, cell);
                onClose();
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 font-medium text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <Plus className="w-3.5 h-3.5 text-orange-500" />
                <span>Add Row Below</span>
              </div>
            </button>

            <button
              disabled={targetTable.rows <= 1}
              onClick={() => {
                const cell = targetTable.id === editingTableId ? editingCell : null;
                onUpdateTableStructure('delete-row', targetTable.id, cell);
                onClose();
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-700 dark:disabled:hover:text-gray-200 font-medium text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5 text-orange-500" />
                <span>Delete Active Row</span>
              </div>
            </button>

            <div className="my-1 h-[1px] bg-gray-200/80 dark:bg-[#333333]" />

            <button
              onClick={() => {
                const cell = targetTable.id === editingTableId ? editingCell : null;
                onUpdateTableStructure('add-col', targetTable.id, cell);
                onClose();
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 font-medium text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <Plus className="w-3.5 h-3.5 text-orange-500" />
                <span>Add Column Right</span>
              </div>
            </button>

            <button
              disabled={targetTable.cols <= 1}
              onClick={() => {
                const cell = targetTable.id === editingTableId ? editingCell : null;
                onUpdateTableStructure('delete-col', targetTable.id, cell);
                onClose();
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-700 dark:disabled:hover:text-gray-200 font-medium text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5 text-orange-500" />
                <span>Delete Active Column</span>
              </div>
            </button>

            <div className="my-1 h-[1px] bg-gray-200/80 dark:bg-[#333333]" />
          </>
        )}

        {/* Edit Text */}
        {isSingleTextSelected && (
          <>
            <button
              onClick={() => {
                onEditText(selectedIndices[0]);
                onClose();
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 font-medium text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <Type className="w-3.5 h-3.5 text-orange-500" />
                <span>Edit Text</span>
              </div>
              <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">double-click</span>
            </button>

            {!isMindMapNode && onConvertTextToMindMapRoot && (
              <button
                onClick={() => {
                  if (targetMindMapNode) {
                    onConvertTextToMindMapRoot(targetMindMapNode);
                  }
                  onClose();
                }}
                className="flex items-center justify-between w-full px-2.5 py-1.5 mt-1 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 font-medium text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Network className="w-3.5 h-3.5 text-orange-500" />
                  <span>Make Mind Map</span>
                </div>
              </button>
            )}

            <div className="my-1 h-[1px] bg-gray-200/80 dark:bg-[#333333]" />
          </>
        )}

        {/* Layer Order */}
        {hasLayerOrderControls && hasSelection && (
          <>
            <div className="px-2.5 py-1 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
              Order
            </div>
            <button
              disabled={!canMoveFront}
              onClick={() => {
                onBringToFront?.();
                onClose();
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-700 dark:disabled:hover:text-gray-200 transition-colors font-medium text-left cursor-pointer disabled:cursor-not-allowed"
            >
              <div className="flex items-center gap-2">
                <BringToFront className="w-3.5 h-3.5 text-orange-500" />
                <span>Bring to Front</span>
              </div>
              <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Shift+]</span>
            </button>

            <button
              disabled={!canMoveForward}
              onClick={() => {
                onBringForward?.();
                onClose();
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-700 dark:disabled:hover:text-gray-200 transition-colors font-medium text-left cursor-pointer disabled:cursor-not-allowed"
            >
              <div className="flex items-center gap-2">
                <ArrowUp className="w-3.5 h-3.5 text-orange-500" />
                <span>Bring Forward</span>
              </div>
              <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">]</span>
            </button>

            <button
              disabled={!canMoveBackward}
              onClick={() => {
                onSendBackward?.();
                onClose();
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-700 dark:disabled:hover:text-gray-200 transition-colors font-medium text-left cursor-pointer disabled:cursor-not-allowed"
            >
              <div className="flex items-center gap-2">
                <ArrowDown className="w-3.5 h-3.5 text-orange-500" />
                <span>Send Backward</span>
              </div>
              <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">[</span>
            </button>

            <button
              disabled={!canMoveBack}
              onClick={() => {
                onSendToBack?.();
                onClose();
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-700 dark:disabled:hover:text-gray-200 transition-colors font-medium text-left cursor-pointer disabled:cursor-not-allowed"
            >
              <div className="flex items-center gap-2">
                <SendToBack className="w-3.5 h-3.5 text-orange-500" />
                <span>Send to Back</span>
              </div>
              <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Shift+[</span>
            </button>

            <div className="my-1 h-[1px] bg-gray-200/80 dark:bg-[#333333]" />
          </>
        )}

        {/* Group */}
        <button
          disabled={!hasGroupable}
          onClick={() => {
            onGroup();
            onClose();
          }}
          className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-700 dark:disabled:hover:text-gray-200 transition-colors font-medium text-left cursor-pointer disabled:cursor-not-allowed"
        >
          <div className="flex items-center gap-2">
            <Group className="w-3.5 h-3.5 text-orange-500" />
            <span>Group</span>
          </div>
          <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Ctrl+G</span>
        </button>

        {/* Ungroup */}
        <button
          disabled={!hasUngroupable}
          onClick={() => {
            onUngroup();
            onClose();
          }}
          className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-700 dark:disabled:hover:text-gray-200 transition-colors font-medium text-left cursor-pointer disabled:cursor-not-allowed"
        >
          <div className="flex items-center gap-2">
            <Ungroup className="w-3.5 h-3.5 text-orange-500" />
            <span>Ungroup</span>
          </div>
          <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Ctrl+Shift+G</span>
        </button>

        <div className="my-1 h-[1px] bg-gray-200/80 dark:bg-[#333333]" />

        {/* Cut */}
        <button
          disabled={!hasSelection}
          onClick={() => {
            onCut();
            onClose();
          }}
          className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-700 dark:disabled:hover:text-gray-200 transition-colors font-medium text-left cursor-pointer disabled:cursor-not-allowed"
        >
          <div className="flex items-center gap-2">
            <Scissors className="w-3.5 h-3.5 text-orange-500" />
            <span>Cut</span>
          </div>
          <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Ctrl+X</span>
        </button>

        {/* Copy */}
        <button
          disabled={!hasSelection}
          onClick={() => {
            onCopy();
            onClose();
          }}
          className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-700 dark:disabled:hover:text-gray-200 transition-colors font-medium text-left cursor-pointer disabled:cursor-not-allowed"
        >
          <div className="flex items-center gap-2">
            <Copy className="w-3.5 h-3.5 text-orange-500" />
            <span>Copy</span>
          </div>
          <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Ctrl+C</span>
        </button>

        {/* Paste */}
        <button
          onClick={() => {
            if (pos) {
              const wp = screenToWorld(pos.x, pos.y);
              onPaste(wp);
            } else {
              onPaste();
            }
            onClose();
          }}
          className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 transition-colors font-medium text-left cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Clipboard className="w-3.5 h-3.5 text-orange-500" />
            <span>Paste</span>
          </div>
          <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Ctrl+V</span>
        </button>

        {/* Duplicate */}
        <button
          disabled={!hasSelection}
          onClick={() => {
            onDuplicate();
            onClose();
          }}
          className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-700 dark:disabled:hover:text-gray-200 transition-colors font-medium text-left cursor-pointer disabled:cursor-not-allowed"
        >
          <div className="flex items-center gap-2">
            <Copy className="w-3.5 h-3.5 text-orange-500" />
            <span>Duplicate</span>
          </div>
          <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Ctrl+D</span>
        </button>

        {/* Delete */}
        <button
          disabled={!hasSelection}
          onClick={() => {
            onDelete();
            onClose();
          }}
          className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-500/10 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-red-600 dark:disabled:hover:text-red-400 transition-colors font-medium text-left cursor-pointer disabled:cursor-not-allowed"
        >
          <div className="flex items-center gap-2">
            <Trash2 className="w-3.5 h-3.5 text-red-500" />
            <span>Delete</span>
          </div>
          <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500">Del</span>
        </button>
      </div>
    </>
  );
};

export interface ClearCanvasModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmClear: () => void;
}

export const ClearCanvasModal: React.FC<ClearCanvasModalProps> = ({
  isOpen,
  onClose,
  onConfirmClear,
}) => {
  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[499]"
        onClick={onClose}
      />
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] max-w-[calc(100vw-32px)] bg-white dark:bg-[#1E1E1E] border border-gray-200 dark:border-[#2E2E2E] rounded-2xl p-6 shadow-2xl z-[500] font-sans">
        <h3 className="text-base font-semibold text-gray-900 dark:text-[#E8E8E6] mb-2">
          Clear Whiteboard?
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 font-medium">
          This will clear all drawings and text from your canvas. This action can be undone.
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onClose();
              onConfirmClear();
            }}
            className="px-4 py-2.5 text-xs font-semibold bg-red-500 hover:bg-red-600 text-white rounded-xl shadow-md transition-colors cursor-pointer"
          >
            Clear All
          </button>
        </div>
      </div>
    </>
  );
};
