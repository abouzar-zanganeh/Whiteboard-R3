import { RefObject, MutableRefObject } from 'react';
import { Stroke, TextStroke, UndoRedoCommand } from '../types';
import {
  MindMapTheme,
  applyMindMapTheme,
  DEFAULT_BRANCH_PALETTE,
  getBranchColorForIndex,
} from '../utils/mindmap';

export interface UseMindMapThemesOptions {
  strokesRef: MutableRefObject<Stroke[]>;
  selectedIndicesRef: MutableRefObject<number[]>;
  undoStackRef: MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: MutableRefObject<UndoRedoCommand[]>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  redraw: () => void;
  persistStrokes: () => void;
  triggerToast: (msg: string) => void;
}

/**
 * Custom hook for applying and generating mind map color themes (Color-coded vs Classic Monochrome).
 */
export function useMindMapThemes({
  strokesRef,
  selectedIndicesRef,
  undoStackRef,
  redoStackRef,
  canvasRef,
  redraw,
  persistStrokes,
  triggerToast,
}: UseMindMapThemesOptions) {
  /**
   * Applies a mind map theme ('color-coded' or 'classic') to the currently selected mind map root or sub-node tree.
   */
  const handleApplyMindMapTheme = (theme: MindMapTheme) => {
    if (selectedIndicesRef.current.length !== 1) return;
    const selIdx = selectedIndicesRef.current[0];
    const selStroke = strokesRef.current[selIdx] as TextStroke;
    if (!selStroke || selStroke.type !== 'text' || !selStroke.isMindMap) return;

    const snap = JSON.parse(JSON.stringify(strokesRef.current));
    undoStackRef.current.push({ type: 'clear', strokes: snap });
    redoStackRef.current.length = 0;

    const ctx = canvasRef.current?.getContext('2d');
    const mmRootId = selStroke.mindMapId || selStroke.id;
    if (mmRootId) {
      applyMindMapTheme(mmRootId, theme, strokesRef.current, ctx);
    }

    redraw();
    persistStrokes();
    const themeLabel = theme === 'color-coded' ? 'Color-coded' : 'Classic Monochrome';
    triggerToast(`Applied ${themeLabel} theme to mind map!`);
  };

  return {
    handleApplyMindMapTheme,
    branchPalette: DEFAULT_BRANCH_PALETTE,
    getBranchColor: getBranchColorForIndex,
  };
}
