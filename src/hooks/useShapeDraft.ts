import React, { useRef } from 'react';
import { Stroke, ToolType, UndoRedoCommand } from '../types';
import { autoGroupStroke } from '../utils/geometry';
import { getStoredSettings } from '../utils/settings';

export interface UseShapeDraftProps {
  activeTool: ToolType;
  strokeSize: number;
  swatches: string[];
  activeColorRef: React.MutableRefObject<string>;
  startXRef: React.MutableRefObject<number>;
  startYRef: React.MutableRefObject<number>;
  middleButtonLineRef: React.MutableRefObject<boolean>;
  strokesRef: React.MutableRefObject<Stroke[]>;
  undoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redraw: () => void;
  persistStrokes: () => void;
  canvasRef?: React.RefObject<HTMLCanvasElement | null>;
}

export interface UseShapeDraftReturn {
  activeDrawingRef: React.MutableRefObject<Stroke | null>;
  getShapeColor: (e?: PointerEvent | React.PointerEvent | KeyboardEvent) => string;
  getConstrainedEndpoint: (sx: number, sy: number, x: number, y: number, isAlt?: boolean) => { x: number; y: number };
  updateShapePreview: (x: number, y: number, e?: PointerEvent | React.PointerEvent | KeyboardEvent) => void;
  finalizeShapeDraft: (x: number, y: number, e?: PointerEvent | React.PointerEvent | KeyboardEvent) => void;
}

export function useShapeDraft({
  activeTool,
  strokeSize,
  swatches,
  activeColorRef,
  startXRef,
  startYRef,
  middleButtonLineRef,
  strokesRef,
  undoStackRef,
  redoStackRef,
  redraw,
  persistStrokes,
  canvasRef,
}: UseShapeDraftProps): UseShapeDraftReturn {
  const activeDrawingRef = useRef<Stroke | null>(null);

  const getShapeColor = (e?: PointerEvent | React.PointerEvent | KeyboardEvent) => {
    const redColor = swatches.find(c => c.toUpperCase() === '#E8602C') || '#E8602C';
    const greenColor = swatches.find(c => c.toUpperCase() === '#22C55E') || '#22C55E';
    let color = activeColorRef.current;
    if ((activeTool === 'line' || activeTool === 'arrow' || middleButtonLineRef.current) && e) {
      if (e.shiftKey) {
        color = redColor;
      } else if (e.ctrlKey || e.metaKey) {
        color = greenColor;
      }
    }
    return color;
  };

  const getConstrainedEndpoint = (sx: number, sy: number, x: number, y: number, isAlt?: boolean) => {
    if (!isAlt) return { x, y };
    const dx = x - sx;
    const dy = y - sy;
    if (Math.abs(dx) >= Math.abs(dy)) {
      return { x, y: sy };
    } else {
      return { x: sx, y };
    }
  };

  const updateShapePreview = (x: number, y: number, e?: PointerEvent | React.PointerEvent | KeyboardEvent) => {
    const color = getShapeColor(e);
    const size = strokeSize;
    const sx = startXRef.current;
    const sy = startYRef.current;

    const isAlt = e ? e.altKey : false;
    const isShift = e ? e.shiftKey : false;
    const end = getConstrainedEndpoint(sx, sy, x, y, isAlt);

    if (activeTool === 'line' || middleButtonLineRef.current) {
      activeDrawingRef.current = {
        type: 'line',
        x1: sx,
        y1: sy,
        x2: end.x,
        y2: end.y,
        color,
        size,
      };
    } else if (activeTool === 'rect') {
      activeDrawingRef.current = {
        type: 'rect',
        x: Math.min(sx, x),
        y: Math.min(sy, y),
        w: Math.abs(x - sx),
        h: Math.abs(y - sy),
        color,
        size,
        filled: isShift,
      };
    } else if (activeTool === 'circle') {
      activeDrawingRef.current = {
        type: 'circle',
        cx: (sx + x) / 2,
        cy: (sy + y) / 2,
        rx: Math.abs(x - sx) / 2,
        ry: Math.abs(y - sy) / 2,
        color,
        size,
        filled: isShift,
      };
    } else if (activeTool === 'arrow') {
      activeDrawingRef.current = {
        type: 'arrow',
        x1: sx,
        y1: sy,
        x2: end.x,
        y2: end.y,
        color,
        size,
      };
    }
    redraw();
  };

  const finalizeShapeDraft = (x: number, y: number, e?: PointerEvent | React.PointerEvent | KeyboardEvent) => {
    const color = getShapeColor(e);
    const size = strokeSize;
    const sx = startXRef.current;
    const sy = startYRef.current;

    const isAlt = e ? e.altKey : false;
    const isShift = e ? e.shiftKey : false;
    const end = getConstrainedEndpoint(sx, sy, x, y, isAlt);

    let shape: Stroke | null = null;

    if (activeTool === 'line' || middleButtonLineRef.current) {
      shape = {
        type: 'line',
        x1: sx,
        y1: sy,
        x2: end.x,
        y2: end.y,
        color,
        size,
      };
    } else if (activeTool === 'rect') {
      shape = {
        type: 'rect',
        x: Math.min(sx, x),
        y: Math.min(sy, y),
        w: Math.abs(x - sx),
        h: Math.abs(y - sy),
        color,
        size,
        filled: isShift,
      };
    } else if (activeTool === 'circle') {
      shape = {
        type: 'circle',
        cx: (sx + x) / 2,
        cy: (sy + y) / 2,
        rx: Math.abs(x - sx) / 2,
        ry: Math.abs(y - sy) / 2,
        color,
        size,
        filled: isShift,
      };
    } else if (activeTool === 'arrow') {
      shape = {
        type: 'arrow',
        x1: sx,
        y1: sy,
        x2: end.x,
        y2: end.y,
        color,
        size,
      };
    }

    if (shape) {
      const before = JSON.parse(JSON.stringify(strokesRef.current));
      strokesRef.current.push(shape);
      const newIdx = strokesRef.current.length - 1;

      const settings = getStoredSettings();
      let isGrouped = false;
      if (settings.autoLockAnnotations !== false) {
        const ctx = canvasRef?.current ? canvasRef.current.getContext('2d') : null;
        isGrouped = autoGroupStroke(strokesRef.current, newIdx, ctx);
      }

      if (isGrouped) {
        undoStackRef.current.push({ type: 'clear', strokes: before });
      } else {
        undoStackRef.current.push({ type: 'add', idx: newIdx });
      }

      redoStackRef.current.length = 0;
      activeDrawingRef.current = null;
      persistStrokes();
    }
  };

  return {
    activeDrawingRef,
    getShapeColor,
    getConstrainedEndpoint,
    updateShapePreview,
    finalizeShapeDraft,
  };
}
