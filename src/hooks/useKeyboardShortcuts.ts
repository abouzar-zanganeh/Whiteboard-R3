import React, { useEffect, useRef } from 'react';
import { Stroke, ToolType, Shortcuts, UndoRedoCommand, TextStroke, isColorCapableTool } from '../types';
import { moveShape } from '../utils/geometry';
import {
  createChildNode,
  createSiblingNode,
  getMindMapNavigation,
} from '../utils/mindmap';
import { LayerOrderAction } from '../utils/layerOrder';
import { resolvePenStrokeColor } from '../utils/penCursor';
import { DEFAULT_HIGHLIGHTER_COLOR } from '../utils/highlighter';

export const DEFAULT_SHORTCUTS: Shortcuts = {
  pen: 'a',
  highlighter: 'x',
  line: 'l',
  rect: 'c',
  circle: 'o',
  arrow: '',
  text: 'd',
  eraser: '',
  eyedropper: 'q',
  resetColors: 'r',
  pan: 'h',
  select: 'v',
  undo: 'e',
  redo: 'f',
  clear: 'Delete',
  zoom: 'z',
  fullscreen: 'Shift+F',
  toggleElements: 'Shift+E',
  bookmarks: 'b',
};

export const loadSavedShortcuts = (): Shortcuts => {
  const SHORTCUTS_VER = 'v6_defaults';
  if (typeof window === 'undefined') return { ...DEFAULT_SHORTCUTS };

  try {
    const savedVer = localStorage.getItem('wb-shortcuts-version');
    if (savedVer !== SHORTCUTS_VER) {
      localStorage.setItem('wb-shortcuts-version', SHORTCUTS_VER);
      const saved = localStorage.getItem('wb-shortcuts');
      if (saved) {
        const parsed = JSON.parse(saved);
        const migrated: Shortcuts = {
          ...DEFAULT_SHORTCUTS,
          ...parsed,
          highlighter: parsed.highlighter || DEFAULT_SHORTCUTS.highlighter || 'x',
          redo: parsed.redo || DEFAULT_SHORTCUTS.redo || 'f',
          fullscreen: parsed.fullscreen || DEFAULT_SHORTCUTS.fullscreen || 'Shift+F',
          toggleElements: parsed.toggleElements !== undefined ? parsed.toggleElements : (DEFAULT_SHORTCUTS.toggleElements || 'Shift+E'),
          eyedropper: parsed.eyedropper || DEFAULT_SHORTCUTS.eyedropper || 'q',
          bookmarks: parsed.bookmarks !== undefined ? parsed.bookmarks : (DEFAULT_SHORTCUTS.bookmarks || 'b'),
        };
        localStorage.setItem('wb-shortcuts', JSON.stringify(migrated));
        return migrated;
      }
      localStorage.setItem('wb-shortcuts', JSON.stringify(DEFAULT_SHORTCUTS));
      return { ...DEFAULT_SHORTCUTS };
    }

    const saved = localStorage.getItem('wb-shortcuts');
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        ...DEFAULT_SHORTCUTS,
        ...parsed,
        highlighter: parsed.highlighter !== undefined ? parsed.highlighter : (DEFAULT_SHORTCUTS.highlighter || 'x'),
        redo: parsed.redo !== undefined ? parsed.redo : (DEFAULT_SHORTCUTS.redo || 'f'),
        fullscreen: parsed.fullscreen || DEFAULT_SHORTCUTS.fullscreen || 'Shift+F',
        toggleElements: parsed.toggleElements !== undefined ? parsed.toggleElements : (DEFAULT_SHORTCUTS.toggleElements || 'Shift+E'),
        eyedropper: parsed.eyedropper || DEFAULT_SHORTCUTS.eyedropper || 'q',
        bookmarks: parsed.bookmarks !== undefined ? parsed.bookmarks : (DEFAULT_SHORTCUTS.bookmarks || 'b'),
      };
    }
  } catch (e) {
    console.error('Failed to parse saved shortcuts', e);
  }

  return { ...DEFAULT_SHORTCUTS };
};

export const scActions: { key: keyof Shortcuts; label: string }[] = [
  { key: 'pen', label: 'Pen / Pencil' },
  { key: 'highlighter', label: 'Highlighter' },
  { key: 'line', label: 'Line' },
  { key: 'rect', label: 'Rectangle' },
  { key: 'circle', label: 'Circle' },
  { key: 'arrow', label: 'Arrow' },
  { key: 'text', label: 'Text' },
  { key: 'eraser', label: 'Eraser' },
  { key: 'eyedropper', label: 'Eyedropper / Color Sampler' },
  { key: 'resetColors', label: 'Reset Color Palette' },
  { key: 'pan', label: 'Pan' },
  { key: 'select', label: 'Select' },
  { key: 'zoom', label: 'Zoom Tool' },
  { key: 'undo', label: 'Undo' },
  { key: 'redo', label: 'Redo' },
  { key: 'fullscreen', label: 'Toggle Clean UI / Full-screen' },
  { key: 'toggleElements', label: 'Hide / Unhide Canvas Elements' },
  { key: 'bookmarks', label: 'Bookmarks (PDF / Video)' },
  { key: 'clear', label: 'Clear' },
];

export interface KeyboardLikeEvent {
  key: string;
  code: string;
  shiftKey: boolean;
}

export const matchesShortcut = (
  shortcutVal: string | undefined | null,
  e: KeyboardLikeEvent | KeyboardEvent | React.KeyboardEvent,
  englishKey: string
): boolean => {
  if (!shortcutVal) return false;

  const parts = shortcutVal.split('+').map(p => p.trim());
  const primaryKey = parts[parts.length - 1];
  const modifiers = parts.slice(0, -1).map(m => m.toLowerCase());

  const requiresShift = modifiers.includes('shift');
  const requiresCtrl = modifiers.includes('ctrl') || modifiers.includes('control');
  const requiresAlt = modifiers.includes('alt');
  const requiresMeta = modifiers.includes('meta') || modifiers.includes('cmd') || modifiers.includes('command');

  const shiftActive = 'shiftKey' in e ? Boolean(e.shiftKey) : false;
  const ctrlActive = 'ctrlKey' in e ? Boolean(e.ctrlKey) : false;
  const altActive = 'altKey' in e ? Boolean(e.altKey) : false;
  const metaActive = 'metaKey' in e ? Boolean(e.metaKey) : false;

  if (shiftActive !== requiresShift) return false;
  if (ctrlActive !== requiresCtrl) return false;
  if (altActive !== requiresAlt) return false;
  if (metaActive !== requiresMeta) return false;

  const normTarget = primaryKey.toLowerCase();
  const normEnglishKey = englishKey.toLowerCase();

  if (normTarget === 'space' && (normEnglishKey === ' ' || e.code === 'Space')) return true;
  if (normTarget === 'delete' && (normEnglishKey === 'delete' || e.code === 'Delete')) return true;
  if (normTarget === 'backspace' && (normEnglishKey === 'backspace' || e.code === 'Backspace')) return true;

  if (normTarget.length === 1 && /^[a-z0-9]$/.test(normTarget)) {
    if (normEnglishKey === normTarget) return true;
    if (e.code && e.code.toLowerCase() === `key${normTarget}`) return true;
    if (e.code && e.code.toLowerCase() === `digit${normTarget}`) return true;
  }

  return normEnglishKey === normTarget || ('key' in e && e.key.toLowerCase() === normTarget);
};

export const getEnglishKeyFromEvent = (e: KeyboardLikeEvent): string => {
  if (e.key.length > 1) {
    return e.key;
  }

  const code = e.code;
  if (!code) {
    return e.key;
  }

  if (code.startsWith('Key')) {
    const letter = code.slice(3).toLowerCase();
    return e.shiftKey ? letter.toUpperCase() : letter;
  }

  if (code.startsWith('Digit')) {
    const digit = code.slice(5);
    if (e.shiftKey) {
      const shiftDigits: Record<string, string> = {
        '1': '!', '2': '@', '3': '#', '4': '$', '5': '%', '6': '^', '7': '&', '8': '*', '9': '(', '0': ')'
      };
      return shiftDigits[digit] || digit;
    }
    return digit;
  }

  if (code === 'Space') {
    return ' ';
  }

  const otherCodes: Record<string, string> = {
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Semicolon: ';',
    Quote: "'",
    Backquote: '`',
    Comma: ',',
    Period: '.',
    Slash: '/',
    Backslash: '\\',
  };

  const otherCodesShift: Record<string, string> = {
    Minus: '_',
    Equal: '+',
    BracketLeft: '{',
    BracketRight: '}',
    Semicolon: ':',
    Quote: '"',
    Backquote: '~',
    Comma: '<',
    Period: '>',
    Slash: '?',
    Backslash: '|',
  };

  if (otherCodes[code]) {
    return e.shiftKey ? (otherCodesShift[code] || otherCodes[code]) : otherCodes[code];
  }

  return e.key;
};

export interface UseKeyboardShortcutsOptions {
  shortcutPanelOpen: boolean;
  textInputRef: React.RefObject<HTMLTextAreaElement | null>;
  shortcuts: Shortcuts;
  activeTool: ToolType;
  setActiveTool: (tool: ToolType) => void;
  uiVisibleRef: React.RefObject<boolean>;
  setUiVisible: (visible: boolean | ((prev: boolean) => boolean)) => void;
  triggerToast: (msg: string) => void;
  swatches: string[];
  setActiveColor: (col: string) => void;
  activeColorRef: React.RefObject<string>;
  highlighterColorRef?: React.RefObject<string>;
  applyColorToSelected: (col: string) => void;
  doCopy: () => void;
  doCut: () => void;
  doPaste: (targetWorldPos?: { x: number; y: number }) => void | Promise<void>;
  doGroup: () => void;
  doUngroup: () => void;
  doDuplicate: () => void;
  selectedIndicesRef: React.RefObject<number[]>;
  strokesRef: React.RefObject<Stroke[]>;
  handleAiExpandMindMap: (id: string) => void;
  updateSelection: (indices: number[]) => void;
  redraw: () => void;
  doUndo: () => void;
  doRedo: () => void;
  startZoom: (sx: number, sy: number, delta: number) => void;
  viewport: { w: number; h: number };
  targetScaleRef: React.RefObject<number>;
  zoomOriginXRef: React.RefObject<number>;
  zoomOriginYRef: React.RefObject<number>;
  zoomRafIdRef: React.RefObject<number | null>;
  animateZoom: () => void;
  undoViewport: () => void;
  redoViewport: () => void;
  saveViewportState?: (force?: boolean) => void;
  setShortcutPanelOpen: (open: boolean) => void;
  handleClearAction: () => void;
  undoStackRef: React.RefObject<UndoRedoCommand[]>;
  redoStackRef: React.RefObject<UndoRedoCommand[]>;
  persistStrokes: () => void;
  openTextEdit: (index: number, selectAll?: boolean) => void;
  scaleRef: React.RefObject<number>;
  isDrawingRef: React.RefObject<boolean>;
  activeDrawingRef: React.RefObject<Stroke | null>;
  middleButtonLineRef: React.RefObject<boolean>;
  lastXRef: React.RefObject<number>;
  lastYRef: React.RefObject<number>;
  updateShapePreview: (x: number, y: number, e: KeyboardEvent) => void;
  handleSelectTool: (tool: ToolType) => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onQuickExport?: () => void;
  lastMouseWorldPosRef?: React.RefObject<{ x: number; y: number } | null>;
  isPdf?: boolean;
  isVideo?: boolean;
  videoHudVisibleRef?: React.RefObject<boolean>;
  setVideoHudVisible?: (visible: boolean | ((prev: boolean) => boolean)) => void;
  currentPage?: number;
  totalPages?: number;
  onJumpToPdfPage?: (page: number) => void;
  onPdfFitWidth?: () => void;
  isModalOpen?: boolean;
  onStepFontSize?: (direction: 'increase' | 'decrease') => void;
  onOpenFile?: () => void;
  onStartMindMapPresentation?: () => void;
  isMindMapPresenting?: boolean;
  onTriggerEyedropper?: () => void;
  onTriggerTextBgEyedropper?: () => void;
  onSelectFilledTextTool?: (mode?: 'one-shot' | 'persistent') => void;
  onSelectSwatchIndex?: (index: number) => void;
  onSelectColor?: (color: string, index?: number) => void;
  onResetColors?: () => void;
  onOpenBookmarks?: () => void;
  elementsVisibleRef?: React.RefObject<boolean>;
  onToggleElementsVisible?: () => void;
  onReorderLayer?: (action: LayerOrderAction) => void;
  isDragErasingRef?: React.RefObject<boolean>;
  onCancelDragErase?: () => void;
}

export function useKeyboardShortcuts({
  shortcutPanelOpen,
  textInputRef,
  shortcuts,
  activeTool,
  setActiveTool,
  uiVisibleRef,
  setUiVisible,
  triggerToast,
  swatches,
  setActiveColor,
  activeColorRef,
  highlighterColorRef,
  applyColorToSelected,
  doCopy,
  doCut,
  doPaste,
  doGroup,
  doUngroup,
  doDuplicate,
  selectedIndicesRef,
  strokesRef,
  handleAiExpandMindMap,
  updateSelection,
  redraw,
  doUndo,
  doRedo,
  startZoom,
  viewport,
  targetScaleRef,
  zoomOriginXRef,
  zoomOriginYRef,
  zoomRafIdRef,
  animateZoom,
  undoViewport,
  redoViewport,
  saveViewportState,
  setShortcutPanelOpen,
  handleClearAction,
  undoStackRef,
  redoStackRef,
  persistStrokes,
  openTextEdit,
  scaleRef,
  isDrawingRef,
  activeDrawingRef,
  middleButtonLineRef,
  lastXRef,
  lastYRef,
  updateShapePreview,
  handleSelectTool,
  canvasRef,
  onQuickExport,
  lastMouseWorldPosRef,
  isPdf,
  isVideo = false,
  videoHudVisibleRef,
  setVideoHudVisible,
  currentPage,
  totalPages,
  onJumpToPdfPage,
  onPdfFitWidth,
  isModalOpen,
  onStepFontSize,
  onOpenFile,
  onStartMindMapPresentation,
  isMindMapPresenting = false,
  onTriggerEyedropper,
  onTriggerTextBgEyedropper,
  onSelectFilledTextTool,
  onSelectSwatchIndex,
  onSelectColor,
  onResetColors,
  onOpenBookmarks,
  elementsVisibleRef,
  onToggleElementsVisible,
  onReorderLayer,
  isDragErasingRef,
  onCancelDragErase,
}: UseKeyboardShortcutsOptions) {
  const spaceHeldRef = useRef(false);
  const toolBeforeSpaceRef = useRef<ToolType | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (shortcutPanelOpen || isModalOpen) return;
      if (document.activeElement === textInputRef.current) return;
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        (document.activeElement as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      const englishKey = getEnglishKeyFromEvent(e);

      // Escape: Cancel active drag-erase first, otherwise exit clean canvas / distraction-free mode
      if (e.key === 'Escape' || e.code === 'Escape') {
        if (isDragErasingRef?.current && onCancelDragErase) {
          e.preventDefault();
          onCancelDragErase();
          return;
        }
        const toolbarsHidden = !uiVisibleRef.current;
        const videoHudHidden = isVideo && videoHudVisibleRef && !videoHudVisibleRef.current;
        if (toolbarsHidden || videoHudHidden) {
          e.preventDefault();
          setUiVisible(true);
          if (isVideo && setVideoHudVisible) {
            setVideoHudVisible(true);
          }
          triggerToast('Toolbars visible');
          return;
        }
      }

      // Alt+P: Toggle Mind Map Presentation Tour
      if (e.altKey && (englishKey.toLowerCase() === 'p' || e.code === 'KeyP')) {
        e.preventDefault();
        onStartMindMapPresentation?.();
        return;
      }

      // When actively presenting, let MindMapPresentationHud handle slide navigation exclusively
      if (isMindMapPresenting) {
        return;
      }

      // PDF Page Navigation shortcuts: PageDown, PageUp, Home, End
      if (isPdf && onJumpToPdfPage && totalPages && totalPages > 0) {
        const page = currentPage || 1;
        if (e.key === 'PageDown' || e.code === 'PageDown') {
          e.preventDefault();
          if (page < totalPages) {
            onJumpToPdfPage(page + 1);
          }
          return;
        }
        if (e.key === 'PageUp' || e.code === 'PageUp') {
          e.preventDefault();
          if (page > 1) {
            onJumpToPdfPage(page - 1);
          }
          return;
        }
        if (e.key === 'Home' || e.code === 'Home') {
          if (!e.altKey) {
            e.preventDefault();
            if (page !== 1) {
              onJumpToPdfPage(1);
            }
            return;
          }
        }
        if (e.key === 'End' || e.code === 'End') {
          if (!e.altKey) {
            e.preventDefault();
            if (page !== totalPages) {
              onJumpToPdfPage(totalPages);
            }
            return;
          }
        }
      }

      // Prevent browser menu bar focus when holding Alt for freeform highlighter drawing
      if (activeTool === 'highlighter' && (e.key === 'Alt' || e.code === 'AltLeft' || e.code === 'AltRight')) {
        e.preventDefault();
      }

      // Dynamic temporary color update for pen and highlighter tools on Shift/Control hold
      if (isDrawingRef.current && activeTool === 'pen' && activeDrawingRef.current?.type === 'pen') {
        const targetCol = resolvePenStrokeColor(activeColorRef.current, swatches, e);
        if (activeDrawingRef.current.color !== targetCol) {
          activeDrawingRef.current.color = targetCol;
          redraw();
        }
      } else if (isDrawingRef.current && activeTool === 'highlighter' && activeDrawingRef.current?.type === 'highlighter') {
        const hlBaseColor = highlighterColorRef?.current || DEFAULT_HIGHLIGHTER_COLOR;
        const targetCol = resolvePenStrokeColor(hlBaseColor, swatches, e);
        if (activeDrawingRef.current.color !== targetCol) {
          activeDrawingRef.current.color = targetCol;
          redraw();
        }
      }

      // Dynamic live preview update when Shift or Alt is pressed during shape drafting
      if (
        isDrawingRef.current &&
        (activeTool === 'rect' || activeTool === 'circle' || activeTool === 'line' || activeTool === 'arrow' || middleButtonLineRef.current) &&
        activeDrawingRef.current
      ) {
        updateShapePreview(lastXRef.current, lastYRef.current, e);
      }

      // Toggle clean canvas / full-screen (configurable via shortcuts.fullscreen, default Shift+F)
      const fsShortcut = shortcuts.fullscreen ?? DEFAULT_SHORTCUTS.fullscreen ?? 'Shift+F';
      if (matchesShortcut(fsShortcut, e, englishKey)) {
        e.preventDefault();

        const fsKeyLabel = fsShortcut;

        // Dedicated stepped concealment cycle for video tabs:
        // 1st press: Hide toolbars, keep video player HUD visible
        // 2nd press: Hide video player HUD (all controls hidden)
        // 3rd press: Restore both toolbars and video HUD
        if (isVideo) {
          const toolbarsVisible = Boolean(uiVisibleRef.current);
          const hudVisible = videoHudVisibleRef ? Boolean(videoHudVisibleRef.current) : true;

          if (toolbarsVisible) {
            // First use: Hide toolbars, keep video player HUD visible
            setUiVisible(false);
            setVideoHudVisible?.(true);
            triggerToast(`Toolbars hidden (Press ${fsKeyLabel} to hide video controls)`);
          } else if (hudVisible) {
            // Second use: Hide video player HUD (all controls hidden)
            setVideoHudVisible?.(false);
            triggerToast(`All controls hidden (Press ${fsKeyLabel} to restore all)`);
          } else {
            // Third use: Both reappear
            setUiVisible(true);
            setVideoHudVisible?.(true);
            triggerToast('All controls restored');
          }
          return;
        }

        // Standard 2-state toggle for non-video tabs (canvas / PDF)
        const next = !uiVisibleRef.current;
        triggerToast(next ? 'Toolbars visible' : `Toolbars hidden (Press ${fsKeyLabel} to restore)`);
        setUiVisible(next);
        return;
      }

      // Toggle canvas elements visibility (configurable via shortcuts.toggleElements, default Shift+E)
      const toggleElementsShortcut = shortcuts.toggleElements ?? DEFAULT_SHORTCUTS.toggleElements ?? 'Shift+E';
      if (toggleElementsShortcut && matchesShortcut(toggleElementsShortcut, e, englishKey)) {
        e.preventDefault();
        onToggleElementsVisible?.();
        return;
      }

      const elementsHidden = elementsVisibleRef ? !elementsVisibleRef.current : false;
      const warnElementsHidden = () => {
        triggerToast(`Elements are hidden — first unhide by pressing ${toggleElementsShortcut}`);
      };

      // Shift+1 to Shift+6 color toggles
      if (e.shiftKey && e.code >= 'Digit1' && e.code <= 'Digit6') {
        const idx = parseInt(e.code.replace('Digit', '')) - 1;
        if (idx >= 0 && idx < swatches.length) {
          const col = swatches[idx];
          if (onSelectColor) {
            onSelectColor(col, idx);
          } else {
            setActiveColor(col);
            activeColorRef.current = col;
            onSelectSwatchIndex?.(idx);
            applyColorToSelected(col);
          }
          triggerToast(`Switched color to ${col}`);
        }
        return;
      }

      // Ctrl/Cmd + Shift + Space: PDF Fit Width
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (englishKey === ' ' || e.code === 'Space')) {
        if (isPdf && onPdfFitWidth) {
          e.preventDefault();
          onPdfFitWidth();
          return;
        }
      }

      // Spacebar panning toggle (disabled on video tabs where Space is dedicated to video play/pause)
      if (!isVideo && (englishKey === ' ' || e.code === 'Space') && !e.ctrlKey && !e.metaKey && !e.shiftKey && !spaceHeldRef.current) {
        e.preventDefault();
        spaceHeldRef.current = true;
        toolBeforeSpaceRef.current = activeTool;
        setActiveTool('pan');
        return;
      }

      // Ctrl/Cmd modifiers
      if (e.ctrlKey || e.metaKey) {
        if (englishKey.toLowerCase() === 'o' || e.code === 'KeyO') {
          e.preventDefault();
          onOpenFile?.();
          return;
        }
        if (englishKey.toLowerCase() === 's' || e.code === 'KeyS') {
          e.preventDefault();
          onQuickExport?.();
          return;
        }
        if (englishKey.toLowerCase() === 'c' || e.code === 'KeyC') {
          e.preventDefault();
          if (elementsHidden) { warnElementsHidden(); return; }
          doCopy();
          return;
        }
        if (englishKey.toLowerCase() === 'x' || e.code === 'KeyX') {
          e.preventDefault();
          if (elementsHidden) { warnElementsHidden(); return; }
          doCut();
          return;
        }
        if (englishKey.toLowerCase() === 'v' || e.code === 'KeyV') {
          e.preventDefault();
          if (elementsHidden) { warnElementsHidden(); return; }
          doPaste(lastMouseWorldPosRef?.current || undefined);
          return;
        }
        if (englishKey.toLowerCase() === 'g' || e.code === 'KeyG') {
          e.preventDefault();
          if (elementsHidden) { warnElementsHidden(); return; }
          if (e.shiftKey) {
            doUngroup();
          } else {
            doGroup();
          }
          return;
        }
        if (englishKey.toLowerCase() === 'd' || e.code === 'KeyD') {
          e.preventDefault();
          if (elementsHidden) { warnElementsHidden(); return; }
          doDuplicate();
          return;
        }
        if (englishKey.toLowerCase() === 'a' || e.code === 'KeyA') {
          if (elementsHidden) {
            e.preventDefault();
            warnElementsHidden();
            return;
          }
          if (e.shiftKey) {
            if (selectedIndicesRef.current.length === 1) {
              const selIdx = selectedIndicesRef.current[0];
              const selStroke = strokesRef.current[selIdx] as TextStroke;
              if (selStroke && selStroke.type === 'text' && selStroke.isMindMap && selStroke.id) {
                e.preventDefault();
                handleAiExpandMindMap(selStroke.id);
                return;
              }
            }
          }
          if (activeTool === 'select') {
            e.preventDefault();
            if (strokesRef.current.length > 0) {
              const allIndices = strokesRef.current.map((_, i) => i);
              updateSelection(allIndices);
              redraw();
              triggerToast(`Selected all ${allIndices.length} elements`);
            }
            return;
          }
        }
        if (englishKey.toLowerCase() === 'z') {
          e.preventDefault();
          if (elementsHidden) { warnElementsHidden(); return; }
          if (e.shiftKey) doRedo();
          else doUndo();
          return;
        }
        if (englishKey.toLowerCase() === 'y') {
          e.preventDefault();
          if (elementsHidden) { warnElementsHidden(); return; }
          doRedo();
          return;
        }
        if (englishKey === ']' || e.code === 'BracketRight') {
          e.preventDefault();
          if (elementsHidden) { warnElementsHidden(); return; }
          onStepFontSize?.('increase');
          return;
        }
        if (englishKey === '[' || e.code === 'BracketLeft') {
          e.preventDefault();
          if (elementsHidden) { warnElementsHidden(); return; }
          onStepFontSize?.('decrease');
          return;
        }
        if (englishKey === '=' || englishKey === '+') {
          e.preventDefault();
          startZoom(viewport.w / 2, viewport.h / 2, -300);
          return;
        }
        if (englishKey === '-') {
          e.preventDefault();
          startZoom(viewport.w / 2, viewport.h / 2, 300);
          return;
        }
        if (englishKey === '0') {
          e.preventDefault();
          if (saveViewportState) saveViewportState(true);
          targetScaleRef.current = 1;
          zoomOriginXRef.current = viewport.w / 2;
          zoomOriginYRef.current = viewport.h / 2;
          if (!zoomRafIdRef.current) {
            zoomRafIdRef.current = requestAnimationFrame(animateZoom);
          }
          return;
        }
        return;
      }

      // Text re-assign checks
      if (englishKey === '?') {
        setShortcutPanelOpen(true);
        return;
      }

      // Explicit Delete/Backspace handler
      if (englishKey === 'Delete' || englishKey === 'Backspace') {
        e.preventDefault();
        if (elementsHidden) { warnElementsHidden(); return; }
        handleClearAction();
        return;
      }

      // Layer ordering shortcuts: ] (Forward), [ (Backward), Shift+] (Front), Shift+[ (Back)
      // Skipped on video tabs where BracketLeft/BracketRight control A/B loop markers.
      if (
        !isVideo &&
        !e.altKey &&
        !isDrawingRef.current &&
        selectedIndicesRef.current.length > 0 &&
        onReorderLayer
      ) {
        if (e.code === 'BracketRight' || englishKey === ']' || englishKey === '}') {
          e.preventDefault();
          if (elementsHidden) { warnElementsHidden(); return; }
          onReorderLayer(e.shiftKey ? 'bring-to-front' : 'bring-forward');
          return;
        }
        if (e.code === 'BracketLeft' || englishKey === '[' || englishKey === '{') {
          e.preventDefault();
          if (elementsHidden) { warnElementsHidden(); return; }
          onReorderLayer(e.shiftKey ? 'send-to-back' : 'send-backward');
          return;
        }
      }

      // Mind Map Canvas Keyboard Shortcuts (when 1 mindmap node is selected on canvas)
      if (
        !elementsHidden &&
        selectedIndicesRef.current.length === 1 &&
        (activeTool === 'select' || activeTool === 'pan' || activeTool === 'mindmap')
      ) {
        const selIdx = selectedIndicesRef.current[0];
        const selStroke = strokesRef.current[selIdx] as TextStroke;
        if (selStroke && selStroke.type === 'text' && selStroke.isMindMap && selStroke.id) {
          if (englishKey === 'Tab') {
            e.preventDefault();
            if (e.shiftKey) {
              const navRes = getMindMapNavigation(selStroke.id, 'parent', strokesRef.current);
              if (navRes) {
                updateSelection([navRes.index]);
                redraw();
              }
            } else {
              const ctx = canvasRef.current?.getContext('2d');
              const res = createChildNode(selStroke, strokesRef.current, ctx);
              undoStackRef.current.push({ type: 'add', idx: res.index });
              redoStackRef.current = [];
              persistStrokes();
              redraw();
              openTextEdit(res.index);
            }
            return;
          }

          if (englishKey === 'Enter') {
            e.preventDefault();
            const ctx = canvasRef.current?.getContext('2d');
            const res = createSiblingNode(selStroke, strokesRef.current, ctx);
            if (res) {
              undoStackRef.current.push({ type: 'add', idx: res.index });
              redoStackRef.current = [];
              persistStrokes();
              redraw();
              openTextEdit(res.index);
            }
            return;
          }

          if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(englishKey)) {
            e.preventDefault();
            const navDirMap: Record<string, 'parent' | 'child' | 'prevSibling' | 'nextSibling'> = {
              ArrowLeft: 'parent',
              ArrowRight: 'child',
              ArrowUp: 'prevSibling',
              ArrowDown: 'nextSibling',
            };
            const navRes = getMindMapNavigation(selStroke.id, navDirMap[englishKey], strokesRef.current);
            if (navRes) {
              updateSelection([navRes.index]);
              redraw();
            }
            return;
          }
        }
      }

      // Shape nudges via Arrow keys on Selected Index
      if (!elementsHidden && selectedIndicesRef.current.length > 0 && (activeTool === 'select' || activeTool === 'pan')) {
        const step = e.shiftKey ? 20 : 2;
        const arrowMap: Record<string, [number, number]> = {
          ArrowLeft: [-step, 0],
          ArrowRight: [step, 0],
          ArrowUp: [0, -step],
          ArrowDown: [0, step],
        };
        if (arrowMap[englishKey]) {
          e.preventDefault();
          const [dx, dy] = arrowMap[englishKey];
          const before = JSON.parse(JSON.stringify(strokesRef.current));
          undoStackRef.current.push({
            type: 'clear',
            strokes: before,
          });
          redoStackRef.current = [];
          selectedIndicesRef.current.forEach(idx => {
            moveShape(strokesRef.current[idx], dx / scaleRef.current, dy / scaleRef.current);
          });
          redraw();
          persistStrokes();
          return;
        }
      }

      if (isDrawingRef.current && (activeTool === 'pen' || activeTool === 'line' || activeTool === 'arrow' || middleButtonLineRef.current) && activeDrawingRef.current) {
        const redColor = swatches.find(c => c.toUpperCase() === '#E8602C') || '#E8602C';
        const greenColor = swatches.find(c => c.toUpperCase() === '#22C55E') || '#22C55E';
        let targetCol = activeColorRef.current;
        if (e.shiftKey) {
          targetCol = redColor;
        } else if (e.ctrlKey || e.metaKey) {
          targetCol = greenColor;
        }
        if (activeDrawingRef.current.color !== targetCol) {
          activeDrawingRef.current.color = targetCol;
        }
        if (activeTool === 'line' || activeTool === 'arrow' || middleButtonLineRef.current) {
          if (e.key === 'Alt' || e.altKey) {
            e.preventDefault();
          }
          updateShapePreview(lastXRef.current, lastYRef.current, e);
        } else {
          redraw();
        }
      }

      // Shift+S or S for viewport history
      if (englishKey.toLowerCase() === 's' || e.code === 'KeyS') {
        if (!e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          if (e.shiftKey) {
            redoViewport();
          } else {
            undoViewport();
          }
          return;
        }
      }

      // Check shortcuts mapping
      const keyStr = englishKey.length === 1 ? englishKey.toLowerCase() : englishKey;

      if (keyStr === 'w' && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        handleSelectTool('table');
        return;
      }

      if (keyStr === 't' && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        onSelectFilledTextTool?.('persistent');
        return;
      }

      // Direct check for Eyedropper shortcuts:
      // Shift+Q (eyedropper key + Shift) samples text background color; Q samples foreground color
      const eyedropperKey = shortcuts.eyedropper || 'q';
      if (matchesShortcut(`Shift+${eyedropperKey}`, e, englishKey)) {
        if ((isColorCapableTool(activeTool) || activeTool === 'select') && !isDrawingRef.current) {
          e.preventDefault();
          onTriggerTextBgEyedropper?.();
          return;
        }
      }
      if (matchesShortcut(eyedropperKey, e, englishKey)) {
        if ((isColorCapableTool(activeTool) || activeTool === 'select') && !isDrawingRef.current) {
          e.preventDefault();
          onTriggerEyedropper?.();
          return;
        }
      }

      // Direct check for one-shot Filled-Background Text shortcut (Shift+D / Shift+<text shortcut>)
      const textKey = shortcuts.text || 'd';
      if (matchesShortcut(`Shift+${textKey}`, e, englishKey)) {
        if (!isDrawingRef.current) {
          e.preventDefault();
          onSelectFilledTextTool?.('one-shot');
          return;
        }
      }

      // Direct check for Reset Color Palette shortcut ('r' by default)
      const resetColorsKey = shortcuts.resetColors || 'r';
      if (matchesShortcut(resetColorsKey, e, englishKey)) {
        if (!isDrawingRef.current) {
          e.preventDefault();
          onResetColors?.();
          return;
        }
      }

      // Direct check for Bookmarks shortcut ('b' by default, context-aware for PDF / Video tabs)
      const bookmarksKey = shortcuts.bookmarks ?? DEFAULT_SHORTCUTS.bookmarks ?? 'b';
      if (bookmarksKey && matchesShortcut(bookmarksKey, e, englishKey)) {
        if (!isDrawingRef.current && onOpenBookmarks) {
          e.preventDefault();
          onOpenBookmarks();
          return;
        }
      }

      const actionMatched = Object.entries(shortcuts).find(([act, shortcutVal]) => {
        if (!shortcutVal || act === 'fullscreen' || act === 'toggleElements' || act === 'bookmarks') return false;
        return matchesShortcut(shortcutVal as string, e, englishKey);
      });

      if (actionMatched) {
        const [actionName] = actionMatched;
        if (actionName === 'eyedropper') {
          if ((isColorCapableTool(activeTool) || activeTool === 'select') && !isDrawingRef.current) {
            e.preventDefault();
            onTriggerEyedropper?.();
          }
        } else if (actionName === 'resetColors') {
          if (!isDrawingRef.current) {
            e.preventDefault();
            onResetColors?.();
          }
        } else if (actionName === 'undo') {
          if (elementsHidden) { e.preventDefault(); warnElementsHidden(); return; }
          doUndo();
        } else if (actionName === 'redo') {
          if (elementsHidden) { e.preventDefault(); warnElementsHidden(); return; }
          doRedo();
        } else if (actionName === 'clear') {
          if (elementsHidden) { e.preventDefault(); warnElementsHidden(); return; }
          handleClearAction();
        } else {
          handleSelectTool(actionName as ToolType);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const englishKey = getEnglishKeyFromEvent(e);
      if ((englishKey === ' ' || e.code === 'Space') && spaceHeldRef.current) {
        spaceHeldRef.current = false;
        if (toolBeforeSpaceRef.current) {
          setActiveTool(toolBeforeSpaceRef.current);
          toolBeforeSpaceRef.current = null;
        }
      }
      if (
        isDrawingRef.current &&
        (activeTool === 'pen' ||
          activeTool === 'highlighter' ||
          activeTool === 'line' ||
          activeTool === 'arrow' ||
          activeTool === 'rect' ||
          activeTool === 'circle' ||
          middleButtonLineRef.current) &&
        activeDrawingRef.current
      ) {
        if (activeTool === 'pen' && activeDrawingRef.current.type === 'pen') {
          const targetCol = resolvePenStrokeColor(activeColorRef.current, swatches, e);
          if (activeDrawingRef.current.color !== targetCol) {
            activeDrawingRef.current.color = targetCol;
          }
        } else if (activeTool === 'highlighter' && activeDrawingRef.current.type === 'highlighter') {
          const hlBaseColor = highlighterColorRef?.current || DEFAULT_HIGHLIGHTER_COLOR;
          const targetCol = resolvePenStrokeColor(hlBaseColor, swatches, e);
          if (activeDrawingRef.current.color !== targetCol) {
            activeDrawingRef.current.color = targetCol;
          }
        }
        if (
          activeTool === 'line' ||
          activeTool === 'arrow' ||
          activeTool === 'rect' ||
          activeTool === 'circle' ||
          middleButtonLineRef.current
        ) {
          updateShapePreview(lastXRef.current, lastYRef.current, e);
        } else {
          redraw();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    shortcuts,
    activeTool,
    shortcutPanelOpen,
    viewport,
    isPdf,
    currentPage,
    totalPages,
    onJumpToPdfPage,
    onPdfFitWidth,
    isModalOpen,
    onTriggerEyedropper,
    onSelectSwatchIndex,
    onSelectColor,
    onOpenBookmarks,
    onToggleElementsVisible,
    onReorderLayer,
    onCancelDragErase,
    isVideo,
  ]);
}
