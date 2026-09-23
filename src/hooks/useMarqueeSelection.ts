import React, { useState, useRef, useCallback } from 'react';
import { Stroke, Bounds, Point } from '../types';
import { getBounds, boundsOverlap } from '../utils/geometry';
import { isMindMapNodeHidden } from '../utils/mindmap';
import { expandGroupIndices } from './useGrouping';

export { expandGroupIndices };

export interface UseMarqueeSelectionProps {
  strokesRef: React.MutableRefObject<Stroke[]>;
}

export function useMarqueeSelection({
  strokesRef,
}: UseMarqueeSelectionProps) {
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(-1);
  const [marqueeBounds, setMarqueeBounds] = useState<Bounds | null>(null);

  const selectedIndicesRef = useRef<number[]>([]);
  const selectedIdxRef = useRef<number>(-1);
  const isMarqueeSelectingRef = useRef<boolean>(false);
  const marqueeStartSelectionRef = useRef<number[]>([]);
  const marqueeBoundsRef = useRef<Bounds | null>(null);

  const updateSelection = useCallback((indices: number[]) => {
    const expanded = expandGroupIndices(indices, strokesRef.current);
    selectedIndicesRef.current = expanded;
    setSelectedIndices(expanded);
    if (expanded.length === 1) {
      selectedIdxRef.current = expanded[0];
      setSelectedIdx(expanded[0]);
    } else {
      selectedIdxRef.current = -1;
      setSelectedIdx(-1);
    }
  }, [strokesRef]);

  const startMarqueeSelection = useCallback((wp: Point, shiftKey: boolean) => {
    if (!shiftKey) {
      updateSelection([]);
    }
    marqueeStartSelectionRef.current = [...selectedIndicesRef.current];
    isMarqueeSelectingRef.current = true;
    const initialBounds: Bounds = { x: wp.x, y: wp.y, w: 0, h: 0 };
    marqueeBoundsRef.current = initialBounds;
    setMarqueeBounds(initialBounds);
  }, [updateSelection]);

  const updateMarqueeSelection = useCallback((
    startPos: Point,
    currentPos: Point,
    shiftKey: boolean,
    ctx: CanvasRenderingContext2D | null
  ) => {
    if (!isMarqueeSelectingRef.current) return;

    const x = Math.min(startPos.x, currentPos.x);
    const y = Math.min(startPos.y, currentPos.y);
    const w = Math.abs(currentPos.x - startPos.x);
    const h = Math.abs(currentPos.y - startPos.y);

    const mb: Bounds = { x, y, w, h };
    marqueeBoundsRef.current = mb;
    setMarqueeBounds(mb);

    const overlapped: number[] = [];
    strokesRef.current.forEach((stroke, idx) => {
      if (stroke._editing) return;
      if (isMindMapNodeHidden(stroke, strokesRef.current)) return;
      const b = getBounds(stroke, ctx);
      if (b && boundsOverlap(mb, b)) {
        overlapped.push(idx);
      }
    });

    if (shiftKey) {
      const combined = Array.from(new Set([...marqueeStartSelectionRef.current, ...overlapped]));
      updateSelection(combined);
    } else {
      updateSelection(overlapped);
    }
  }, [strokesRef, updateSelection]);

  const finishMarqueeSelection = useCallback(() => {
    isMarqueeSelectingRef.current = false;
    marqueeBoundsRef.current = null;
    setMarqueeBounds(null);
  }, []);

  return {
    selectedIndices,
    setSelectedIndices,
    selectedIdx,
    setSelectedIdx,
    marqueeBounds,
    setMarqueeBounds,
    selectedIndicesRef,
    selectedIdxRef,
    isMarqueeSelectingRef,
    marqueeStartSelectionRef,
    marqueeBoundsRef,
    updateSelection,
    startMarqueeSelection,
    updateMarqueeSelection,
    finishMarqueeSelection,
  };
}
