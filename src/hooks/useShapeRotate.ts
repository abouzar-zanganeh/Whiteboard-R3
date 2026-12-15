import React, { useRef } from 'react';
import { Stroke, Point, UndoRedoCommand } from '../types';
import {
  getLocalBounds,
  getBoundsCenter,
  hitTestRotateHandle,
  isRotatableStroke,
} from '../utils/geometry';

export interface UseShapeRotateProps {
  strokesRef: React.MutableRefObject<Stroke[]>;
  selectedIndicesRef: React.MutableRefObject<number[]>;
  scaleRef: React.MutableRefObject<number>;
  undoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redraw: () => void;
  persistStrokes: () => void;
}

function normalizeAngle(rad: number): number {
  return Math.atan2(Math.sin(rad), Math.cos(rad));
}

export function useShapeRotate({
  strokesRef,
  selectedIndicesRef,
  scaleRef,
  undoStackRef,
  redoStackRef,
  redraw,
  persistStrokes,
}: UseShapeRotateProps) {
  const isRotatingRef = useRef(false);
  const rotateStrokeSnapshotRef = useRef<Stroke | null>(null);
  const rotateCenterRef = useRef<Point>({ x: 0, y: 0 });
  const rotateStartAngleRef = useRef(0);
  const rotateInitialAngleRef = useRef(0);

  const tryStartRotate = (
    wp: Point,
    canvas: HTMLCanvasElement,
    pointerId: number
  ): boolean => {
    if (selectedIndicesRef.current.length !== 1) return false;
    const singleIdx = selectedIndicesRef.current[0];
    const stroke = strokesRef.current[singleIdx];
    if (!stroke || !isRotatableStroke(stroke)) return false;

    const ctx = canvas.getContext('2d');
    if (!hitTestRotateHandle(wp.x, wp.y, stroke, scaleRef.current, ctx)) {
      return false;
    }

    const lb = getLocalBounds(stroke, ctx);
    if (!lb) return false;

    const center = getBoundsCenter(lb);
    isRotatingRef.current = true;
    rotateStrokeSnapshotRef.current = JSON.parse(JSON.stringify(stroke));
    rotateCenterRef.current = center;
    rotateStartAngleRef.current = Math.atan2(wp.y - center.y, wp.x - center.x);
    rotateInitialAngleRef.current = stroke.rotation || 0;

    canvas.setPointerCapture(pointerId);
    return true;
  };

  const handleRotateMove = (wp: Point): boolean => {
    if (
      !isRotatingRef.current ||
      selectedIndicesRef.current.length !== 1 ||
      !rotateStrokeSnapshotRef.current
    ) {
      return false;
    }

    const singleIdx = selectedIndicesRef.current[0];
    const center = rotateCenterRef.current;
    const currentAngle = Math.atan2(wp.y - center.y, wp.x - center.x);
    const deltaAngle = currentAngle - rotateStartAngleRef.current;
    const nextRotation = normalizeAngle(rotateInitialAngleRef.current + deltaAngle);

    const nextStroke: Stroke = JSON.parse(JSON.stringify(rotateStrokeSnapshotRef.current));
    nextStroke.rotation = nextRotation;
    strokesRef.current[singleIdx] = nextStroke;

    redraw();
    return true;
  };

  const finishRotate = (): boolean => {
    if (!isRotatingRef.current) return false;

    isRotatingRef.current = false;
    if (rotateStrokeSnapshotRef.current && selectedIndicesRef.current.length === 1) {
      const singleIdx = selectedIndicesRef.current[0];
      const after = JSON.parse(JSON.stringify(strokesRef.current[singleIdx]));
      if (JSON.stringify(rotateStrokeSnapshotRef.current) !== JSON.stringify(after)) {
        undoStackRef.current.push({
          type: 'move',
          idx: singleIdx,
          before: rotateStrokeSnapshotRef.current,
          after,
        });
        redoStackRef.current.length = 0;
      }
    }

    rotateStrokeSnapshotRef.current = null;
    redraw();
    persistStrokes();
    return true;
  };

  return {
    isRotatingRef,
    tryStartRotate,
    handleRotateMove,
    finishRotate,
  };
}
