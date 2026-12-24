import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Stroke, ToolType, UndoRedoCommand } from '../types';
import { MIN_HIGHLIGHTER_SIZE, MAX_HIGHLIGHTER_SIZE } from '../utils/highlighter';

export const MIN_STROKE_SIZE = 1;
export const MAX_STROKE_SIZE = 24;
const TRACKPAD_DELTA_THRESHOLD = 30;
const UNDO_COMMIT_DEBOUNCE_MS = 400;

export interface StrokeSizePreviewState {
  visible: boolean;
  x: number;
  y: number;
  size: number;
  scale: number;
}

export interface UseShiftWheelStrokeSizeOptions {
  activeTool?: ToolType;
  strokeSize: number;
  setStrokeSize: (size: number) => void;
  highlighterSize?: number;
  setHighlighterSize?: (size: number) => void;
  strokesRef: React.RefObject<Stroke[]>;
  selectedIndicesRef: React.RefObject<number[]>;
  undoStackRef: React.RefObject<UndoRedoCommand[]>;
  redoStackRef: React.RefObject<UndoRedoCommand[]>;
  scaleRef: React.RefObject<number>;
  getScreenPos: (e: { clientX: number; clientY: number }) => { x: number; y: number };
  redraw: () => void;
  persistStrokes: () => void;
  isAnyModalOpenRef: React.RefObject<boolean>;
}

export function useShiftWheelStrokeSize({
  activeTool,
  strokeSize,
  setStrokeSize,
  highlighterSize = 24,
  setHighlighterSize,
  strokesRef,
  selectedIndicesRef,
  undoStackRef,
  redoStackRef,
  scaleRef,
  getScreenPos,
  redraw,
  persistStrokes,
  isAnyModalOpenRef,
}: UseShiftWheelStrokeSizeOptions) {
  const strokeSizeRef = useRef<number>(strokeSize);
  useEffect(() => {
    strokeSizeRef.current = strokeSize;
  }, [strokeSize]);

  const highlighterSizeRef = useRef<number>(highlighterSize);
  useEffect(() => {
    highlighterSizeRef.current = highlighterSize;
  }, [highlighterSize]);

  const activeToolRef = useRef<ToolType | undefined>(activeTool);
  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

  const [preview, setPreview] = useState<StrokeSizePreviewState>({
    visible: false,
    x: 0,
    y: 0,
    size: strokeSize,
    scale: 1,
  });
  const previewVisibleRef = useRef<boolean>(false);

  const deltaAccumRef = useRef<number>(0);
  const undoBeforeRef = useRef<Stroke[] | null>(null);
  const commitTimerRef = useRef<number | null>(null);

  const commitPendingUndo = useCallback(() => {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    if (undoBeforeRef.current !== null) {
      undoStackRef.current.push({
        type: 'clear',
        strokes: undoBeforeRef.current,
      });
      redoStackRef.current = [];
      undoBeforeRef.current = null;
      persistStrokes();
    }
  }, [undoStackRef, redoStackRef, persistStrokes]);

  const hidePreviewAndCommit = useCallback(() => {
    deltaAccumRef.current = 0;
    if (previewVisibleRef.current) {
      previewVisibleRef.current = false;
      setPreview(prev => (prev.visible ? { ...prev, visible: false } : prev));
    }
    commitPendingUndo();
  }, [commitPendingUndo]);

  // Dismiss preview promptly on Shift release, window blur, and keep dot aligned with cursor while held
  useEffect(() => {
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        hidePreviewAndCommit();
      }
    };

    const handleBlur = () => {
      hidePreviewAndCommit();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!previewVisibleRef.current) return;
      if (!e.shiftKey) {
        hidePreviewAndCommit();
        return;
      }
      const sp = getScreenPos(e);
      setPreview(prev => ({
        ...prev,
        x: sp.x,
        y: sp.y,
        scale: scaleRef.current,
      }));
    };

    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    return () => {
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('pointermove', handlePointerMove);
      commitPendingUndo();
    };
  }, [hidePreviewAndCommit, getScreenPos, scaleRef, commitPendingUndo]);

  const handleShiftWheel = useCallback(
    (e: WheelEvent): boolean => {
      if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) {
        return false;
      }
      if (isAnyModalOpenRef.current) {
        return false;
      }

      let dx = e.deltaX;
      let dy = e.deltaY;
      if (e.deltaMode === 1) {
        dx *= 20;
        dy *= 20;
      } else if (e.deltaMode === 2) {
        dx *= 400;
        dy *= 400;
      }

      // Desktop browsers often swap vertical wheel input to deltaX when Shift is held
      const dominantDelta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
      if (dominantDelta === 0) {
        return true;
      }

      const sp = getScreenPos(e);
      const selected = selectedIndicesRef.current;
      const isOnlyHighlighterSelected =
        selected.length > 0 && selected.every(idx => strokesRef.current[idx]?.type === 'highlighter');
      const isHighlighterMode =
        Boolean(setHighlighterSize) &&
        (isOnlyHighlighterSelected || (selected.length === 0 && activeToolRef.current === 'highlighter'));

      if (isHighlighterMode && setHighlighterSize) {
        let nextHlSize = highlighterSizeRef.current;
        const stepAmount = 2;

        if (Math.abs(dominantDelta) >= TRACKPAD_DELTA_THRESHOLD) {
          deltaAccumRef.current = 0;
          const step = dominantDelta < 0 ? stepAmount : -stepAmount;
          nextHlSize = Math.max(
            MIN_HIGHLIGHTER_SIZE,
            Math.min(MAX_HIGHLIGHTER_SIZE, highlighterSizeRef.current + step)
          );
        } else {
          deltaAccumRef.current += dominantDelta;
          if (Math.abs(deltaAccumRef.current) >= TRACKPAD_DELTA_THRESHOLD) {
            const step = deltaAccumRef.current < 0 ? stepAmount : -stepAmount;
            deltaAccumRef.current = 0;
            nextHlSize = Math.max(
              MIN_HIGHLIGHTER_SIZE,
              Math.min(MAX_HIGHLIGHTER_SIZE, highlighterSizeRef.current + step)
            );
          }
        }

        if (nextHlSize !== highlighterSizeRef.current) {
          highlighterSizeRef.current = nextHlSize;
          setHighlighterSize(nextHlSize);

          if (isOnlyHighlighterSelected) {
            if (undoBeforeRef.current === null) {
              undoBeforeRef.current = JSON.parse(JSON.stringify(strokesRef.current));
            }
            selected.forEach(idx => {
              if (strokesRef.current[idx]) {
                strokesRef.current[idx].size = nextHlSize;
              }
            });
            redraw();

            if (commitTimerRef.current !== null) {
              window.clearTimeout(commitTimerRef.current);
            }
            commitTimerRef.current = window.setTimeout(() => {
              commitPendingUndo();
            }, UNDO_COMMIT_DEBOUNCE_MS);
          }
        }

        // Hide the circular dot preview; the vertical HighlighterCursorOverlay updates live
        if (previewVisibleRef.current) {
          previewVisibleRef.current = false;
          setPreview(prev => (prev.visible ? { ...prev, visible: false } : prev));
        }
        return true;
      }

      let nextSize = strokeSizeRef.current;

      // Accumulate small trackpad deltas while stepping immediately on discrete mouse wheel notches
      if (Math.abs(dominantDelta) >= TRACKPAD_DELTA_THRESHOLD) {
        deltaAccumRef.current = 0;
        const step = dominantDelta < 0 ? 1 : -1;
        nextSize = Math.max(MIN_STROKE_SIZE, Math.min(MAX_STROKE_SIZE, strokeSizeRef.current + step));
      } else {
        deltaAccumRef.current += dominantDelta;
        if (Math.abs(deltaAccumRef.current) >= TRACKPAD_DELTA_THRESHOLD) {
          const step = deltaAccumRef.current < 0 ? 1 : -1;
          deltaAccumRef.current = 0;
          nextSize = Math.max(MIN_STROKE_SIZE, Math.min(MAX_STROKE_SIZE, strokeSizeRef.current + step));
        }
      }

      if (nextSize !== strokeSizeRef.current) {
        strokeSizeRef.current = nextSize;
        setStrokeSize(nextSize);

        const nonTextIndices = selectedIndicesRef.current.filter(
          idx => strokesRef.current[idx]?.type !== 'text' && strokesRef.current[idx]?.type !== 'highlighter'
        );
        if (nonTextIndices.length > 0) {
          if (undoBeforeRef.current === null) {
            undoBeforeRef.current = JSON.parse(JSON.stringify(strokesRef.current));
          }
          nonTextIndices.forEach(idx => {
            strokesRef.current[idx].size = nextSize;
          });
          redraw();

          if (commitTimerRef.current !== null) {
            window.clearTimeout(commitTimerRef.current);
          }
          commitTimerRef.current = window.setTimeout(() => {
            commitPendingUndo();
          }, UNDO_COMMIT_DEBOUNCE_MS);
        }
      }

      previewVisibleRef.current = true;
      setPreview({
        visible: true,
        x: sp.x,
        y: sp.y,
        size: nextSize,
        scale: scaleRef.current,
      });

      return true;
    },
    [
      isAnyModalOpenRef,
      getScreenPos,
      setStrokeSize,
      setHighlighterSize,
      selectedIndicesRef,
      strokesRef,
      redraw,
      commitPendingUndo,
      scaleRef,
    ]
  );

  return {
    strokeSizePreview: preview,
    handleShiftWheel,
  };
}
