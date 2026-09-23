import React, { useRef } from 'react';
import { Stroke, Bounds, Point, UndoRedoCommand } from '../types';
import { getBounds, hitTestCorner, scaleShape } from '../utils/geometry';

export interface UseShapeResizeProps {
  strokesRef: React.MutableRefObject<Stroke[]>;
  selectedIndicesRef: React.MutableRefObject<number[]>;
  scaleRef: React.MutableRefObject<number>;
  undoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redraw: () => void;
  persistStrokes: () => void;
}

export function useShapeResize({
  strokesRef,
  selectedIndicesRef,
  scaleRef,
  undoStackRef,
  redoStackRef,
  redraw,
  persistStrokes,
}: UseShapeResizeProps) {
  const isResizingRef = useRef(false);
  const resizeHandleRef = useRef(-1);
  const resizeBoundsSnapshotRef = useRef<Bounds | null>(null);
  const resizeStrokeSnapshotRef = useRef<Stroke | null>(null);
  const resizeOppXRef = useRef(0);
  const resizeOppYRef = useRef(0);

  const tryStartResize = (
    wp: Point,
    canvas: HTMLCanvasElement,
    pointerId: number
  ): boolean => {
    if (selectedIndicesRef.current.length !== 1) return false;
    const singleIdx = selectedIndicesRef.current[0];
    const b = getBounds(strokesRef.current[singleIdx], canvas.getContext('2d'));
    if (!b) return false;

    const corner = hitTestCorner(wp.x, wp.y, b, scaleRef.current);
    if (corner === -1) return false;

    isResizingRef.current = true;
    resizeHandleRef.current = corner;
    resizeBoundsSnapshotRef.current = { ...b };
    resizeStrokeSnapshotRef.current = JSON.parse(
      JSON.stringify(strokesRef.current[singleIdx])
    );

    const pad = 6;
    const bx = b.x - pad;
    const by = b.y - pad;
    const bx2 = b.x + b.w + pad;
    const by2 = b.y + b.h + pad;

    // Anchor opposite corner
    resizeOppXRef.current = corner === 0 || corner === 2 ? bx2 : bx;
    resizeOppYRef.current = corner === 0 || corner === 1 ? by2 : by;
    canvas.setPointerCapture(pointerId);
    return true;
  };

  const handleResizeMove = (
    wp: Point,
    shiftKey: boolean,
    canvasCtx: CanvasRenderingContext2D | null
  ): boolean => {
    if (
      !isResizingRef.current ||
      selectedIndicesRef.current.length !== 1 ||
      !resizeStrokeSnapshotRef.current
    ) {
      return false;
    }
    const singleIdx = selectedIndicesRef.current[0];
    const ob = resizeBoundsSnapshotRef.current;
    if (!ob) return false;

    const pad = 6;
    const origBounds = {
      x: ob.x - pad,
      y: ob.y - pad,
      w: ob.w + pad * 2,
      h: ob.h + pad * 2,
    };

    const ox = resizeOppXRef.current;
    const oy = resizeOppYRef.current;

    let rw = Math.abs(wp.x - ox);
    let rh = Math.abs(wp.y - oy);

    if (!shiftKey) {
      const ratio = (origBounds.w || 1) / (origBounds.h || 1);
      const byW = rw / ratio;
      const byH = rh * ratio;
      if (byH <= rw) {
        rw = byH;
      } else {
        rh = byW;
      }
    }

    rw = Math.max(rw, 4);
    rh = Math.max(rh, 4);

    let nx = ox;
    let ny = oy;
    if (wp.x < ox) {
      nx = ox - rw;
    }
    if (wp.y < oy) {
      ny = oy - rh;
    }

    const nb = {
      x: nx,
      y: ny,
      w: rw,
      h: rh,
    };

    strokesRef.current[singleIdx] = JSON.parse(
      JSON.stringify(resizeStrokeSnapshotRef.current)
    );
    scaleShape(
      strokesRef.current[singleIdx],
      resizeStrokeSnapshotRef.current,
      origBounds,
      nb,
      canvasCtx
    );
    redraw();
    return true;
  };

  const finishResize = (): boolean => {
    if (!isResizingRef.current) return false;

    isResizingRef.current = false;
    if (resizeStrokeSnapshotRef.current && selectedIndicesRef.current.length === 1) {
      const singleIdx = selectedIndicesRef.current[0];
      const after = JSON.parse(JSON.stringify(strokesRef.current[singleIdx]));
      if (JSON.stringify(resizeStrokeSnapshotRef.current) !== JSON.stringify(after)) {
        undoStackRef.current.push({
          type: 'move',
          idx: singleIdx,
          before: resizeStrokeSnapshotRef.current,
          after,
        });
        redoStackRef.current.length = 0;
      }
    }
    resizeStrokeSnapshotRef.current = null;
    resizeBoundsSnapshotRef.current = null;
    redraw();
    persistStrokes();
    return true;
  };

  return {
    isResizingRef,
    resizeHandleRef,
    resizeBoundsSnapshotRef,
    resizeStrokeSnapshotRef,
    resizeOppXRef,
    resizeOppYRef,
    tryStartResize,
    handleResizeMove,
    finishResize,
  };
}
