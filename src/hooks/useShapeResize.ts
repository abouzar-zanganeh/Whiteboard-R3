import React, { useRef } from 'react';
import { Stroke, Bounds, Point, UndoRedoCommand } from '../types';
import {
  getLocalBounds,
  getTightLocalBounds,
  getBoundsCenter,
  hitTestCorner,
  scaleShape,
  moveShape,
  rotatePoint,
  isRotatableStroke,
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
  const resizeGrabOffsetLocalRef = useRef<Point>({ x: 0, y: 0 });

  const tryStartResize = (
    wp: Point,
    canvas: HTMLCanvasElement,
    pointerId: number
  ): boolean => {
    if (selectedIndicesRef.current.length !== 1) return false;
    const singleIdx = selectedIndicesRef.current[0];
    const stroke = strokesRef.current[singleIdx];
    const ctx = canvas.getContext('2d');
    const b = getLocalBounds(stroke, ctx);
    if (!b) return false;

    const rot = isRotatableStroke(stroke) ? (stroke.rotation || 0) : 0;
    const corner = hitTestCorner(wp.x, wp.y, b, scaleRef.current, rot);
    if (corner === -1) return false;

    const tightBounds = getTightLocalBounds(stroke, ctx) || b;

    isResizingRef.current = true;
    resizeHandleRef.current = corner;
    resizeBoundsSnapshotRef.current = { ...tightBounds };
    resizeStrokeSnapshotRef.current = JSON.parse(JSON.stringify(stroke));

    const bx = tightBounds.x;
    const by = tightBounds.y;
    const bx2 = tightBounds.x + tightBounds.w;
    const by2 = tightBounds.y + tightBounds.h;

    // Anchor opposite corner of the true unpadded geometry in local & world space
    const oppLocalX = corner === 0 || corner === 2 ? bx2 : bx;
    const oppLocalY = corner === 0 || corner === 1 ? by2 : by;
    const draggedLocalX = corner === 0 || corner === 2 ? bx : bx2;
    const draggedLocalY = corner === 0 || corner === 1 ? by : by2;
    resizeOppLocalXRef.current = oppLocalX;
    resizeOppLocalYRef.current = oppLocalY;

    const center = getBoundsCenter(tightBounds);
    const oppWorld = rot
      ? rotatePoint({ x: oppLocalX, y: oppLocalY }, center, rot)
      : { x: oppLocalX, y: oppLocalY };
    resizeOppXRef.current = oppWorld.x;
    resizeOppYRef.current = oppWorld.y;

    // Preserve initial offset between the padded handle grab point and the true shape corner
    const wpLocal = rot ? rotatePoint(wp, center, -rot) : wp;
    resizeGrabOffsetLocalRef.current = {
      x: wpLocal.x - draggedLocalX,
      y: wpLocal.y - draggedLocalY,
    };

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

    const origBounds = ob;

    const rot = isRotatableStroke(orig) ? (orig.rotation || 0) : 0;
    const oxWorld = resizeOppXRef.current;
    const oyWorld = resizeOppYRef.current;
    const oxLocal = resizeOppLocalXRef.current;
    const oyLocal = resizeOppLocalYRef.current;
    const grabOffset = resizeGrabOffsetLocalRef.current;

    const deltaWorld = { x: wp.x - oxWorld, y: wp.y - oyWorld };
    const deltaLocalRaw = rot ? rotatePoint(deltaWorld, { x: 0, y: 0 }, -rot) : deltaWorld;
    const deltaLocal = {
      x: deltaLocalRaw.x - grabOffset.x,
      y: deltaLocalRaw.y - grabOffset.y,
    };

    let rw = Math.abs(deltaLocal.x);
    let rh = Math.abs(deltaLocal.y);

    if (!shiftKey && origBounds.w > 0.001 && origBounds.h > 0.001) {
      const ratio = origBounds.w / origBounds.h;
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
