import React, { useRef } from 'react';
import { Stroke, Bounds, Point, UndoRedoCommand } from '../types';
import {
  getLocalBounds,
  getBoundsCenter,
  hitTestCorner,
  scaleShape,
  moveShape,
  rotatePoint,
  isRotatableStroke,
  SELECTION_PAD,
} from '../utils/geometry';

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
  const resizeOppLocalXRef = useRef(0);
  const resizeOppLocalYRef = useRef(0);

  const tryStartResize = (
    wp: Point,
    canvas: HTMLCanvasElement,
    pointerId: number
  ): boolean => {
    if (selectedIndicesRef.current.length !== 1) return false;
    const singleIdx = selectedIndicesRef.current[0];
    const stroke = strokesRef.current[singleIdx];
    const b = getLocalBounds(stroke, canvas.getContext('2d'));
    if (!b) return false;

    const rot = isRotatableStroke(stroke) ? (stroke.rotation || 0) : 0;
    const corner = hitTestCorner(wp.x, wp.y, b, scaleRef.current, rot);
    if (corner === -1) return false;

    isResizingRef.current = true;
    resizeHandleRef.current = corner;
    resizeBoundsSnapshotRef.current = { ...b };
    resizeStrokeSnapshotRef.current = JSON.parse(JSON.stringify(stroke));

    const pad = SELECTION_PAD;
    const bx = b.x - pad;
    const by = b.y - pad;
    const bx2 = b.x + b.w + pad;
    const by2 = b.y + b.h + pad;

    // Anchor opposite corner in local space and capture its fixed world coordinates
    const oppLocalX = corner === 0 || corner === 2 ? bx2 : bx;
    const oppLocalY = corner === 0 || corner === 1 ? by2 : by;
    resizeOppLocalXRef.current = oppLocalX;
    resizeOppLocalYRef.current = oppLocalY;

    const oppWorld = rot
      ? rotatePoint({ x: oppLocalX, y: oppLocalY }, getBoundsCenter(b), rot)
      : { x: oppLocalX, y: oppLocalY };
    resizeOppXRef.current = oppWorld.x;
    resizeOppYRef.current = oppWorld.y;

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
    const orig = resizeStrokeSnapshotRef.current;
    const ob = resizeBoundsSnapshotRef.current;
    if (!ob) return false;

    const pad = SELECTION_PAD;
    const origBounds = {
      x: ob.x - pad,
      y: ob.y - pad,
      w: ob.w + pad * 2,
      h: ob.h + pad * 2,
    };

    const rot = isRotatableStroke(orig) ? (orig.rotation || 0) : 0;
    const oxWorld = resizeOppXRef.current;
    const oyWorld = resizeOppYRef.current;
    const oxLocal = resizeOppLocalXRef.current;
    const oyLocal = resizeOppLocalYRef.current;

    const deltaWorld = { x: wp.x - oxWorld, y: wp.y - oyWorld };
    const deltaLocal = rot ? rotatePoint(deltaWorld, { x: 0, y: 0 }, -rot) : deltaWorld;

    let rw = Math.abs(deltaLocal.x);
    let rh = Math.abs(deltaLocal.y);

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

    const nx = deltaLocal.x < 0 ? oxLocal - rw : oxLocal;
    const ny = deltaLocal.y < 0 ? oyLocal - rh : oyLocal;

    const nb = {
      x: nx,
      y: ny,
      w: rw,
      h: rh,
    };

    const nextStroke: Stroke = JSON.parse(JSON.stringify(orig));
    scaleShape(nextStroke, orig, origBounds, nb, canvasCtx);

    if (rot) {
      const oppInNbX = deltaLocal.x < 0 ? nb.x + nb.w : nb.x;
      const oppInNbY = deltaLocal.y < 0 ? nb.y + nb.h : nb.y;
      const newLocalCenter = getBoundsCenter(nb);
      const oppWorldActual = rotatePoint({ x: oppInNbX, y: oppInNbY }, newLocalCenter, rot);
      moveShape(nextStroke, oxWorld - oppWorldActual.x, oyWorld - oppWorldActual.y);
    }

    strokesRef.current[singleIdx] = nextStroke;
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
