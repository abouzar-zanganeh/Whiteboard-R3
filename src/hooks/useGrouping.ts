import React, { useCallback } from 'react';
import { Stroke, UndoRedoCommand } from '../types';

export const expandGroupIndices = (indices: number[], strokes: Stroke[]): number[] => {
  if (!indices || indices.length === 0) return [];
  const groupIds = new Set<string>();
  indices.forEach(idx => {
    const stroke = strokes[idx];
    if (stroke && stroke.groupId) {
      groupIds.add(stroke.groupId);
    }
  });
  if (groupIds.size === 0) return indices;

  const resultSet = new Set<number>(indices);
  strokes.forEach((stroke, i) => {
    if (stroke && stroke.groupId && groupIds.has(stroke.groupId)) {
      resultSet.add(i);
    }
  });
  return Array.from(resultSet).sort((a, b) => a - b);
};

export interface UseGroupingProps {
  strokesRef: React.MutableRefObject<Stroke[]>;
  selectedIndicesRef: React.MutableRefObject<number[]>;
  undoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  updateSelection: (indices: number[]) => void;
  redraw: () => void;
  persistStrokes: () => void;
  triggerToast: (msg: string) => void;
}

export function useGrouping({
  strokesRef,
  selectedIndicesRef,
  undoStackRef,
  redoStackRef,
  updateSelection,
  redraw,
  persistStrokes,
  triggerToast,
}: UseGroupingProps) {
  const doGroup = useCallback(() => {
    const currentIndices = selectedIndicesRef.current;
    if (currentIndices.length < 2) {
      triggerToast('Select at least 2 shapes to group');
      return;
    }
    const before = JSON.parse(JSON.stringify(strokesRef.current));
    const newGroupId = 'grp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9);

    currentIndices.forEach(idx => {
      if (strokesRef.current[idx]) {
        strokesRef.current[idx] = {
          ...strokesRef.current[idx],
          groupId: newGroupId,
        };
      }
    });

    undoStackRef.current.push({
      type: 'clear',
      strokes: before,
    });
    redoStackRef.current.length = 0;
    updateSelection(currentIndices);
    redraw();
    persistStrokes();
    triggerToast('Grouped selected elements');
  }, [strokesRef, selectedIndicesRef, undoStackRef, redoStackRef, updateSelection, redraw, persistStrokes, triggerToast]);

  const doUngroup = useCallback(() => {
    const currentIndices = selectedIndicesRef.current;
    if (currentIndices.length === 0) return;

    const targetGroupIds = new Set<string>();
    currentIndices.forEach(idx => {
      const s = strokesRef.current[idx];
      if (s && s.groupId) {
        targetGroupIds.add(s.groupId);
      }
    });

    if (targetGroupIds.size === 0) {
      triggerToast('No grouped items in current selection');
      return;
    }

    const before = JSON.parse(JSON.stringify(strokesRef.current));

    strokesRef.current.forEach((s, idx) => {
      if (s && s.groupId && targetGroupIds.has(s.groupId)) {
        const copy = { ...s };
        delete copy.groupId;
        strokesRef.current[idx] = copy;
      }
    });

    undoStackRef.current.push({
      type: 'clear',
      strokes: before,
    });
    redoStackRef.current.length = 0;
    updateSelection(currentIndices);
    redraw();
    persistStrokes();
    triggerToast('Ungrouped elements');
  }, [strokesRef, selectedIndicesRef, undoStackRef, redoStackRef, updateSelection, redraw, persistStrokes, triggerToast]);

  return {
    doGroup,
    doUngroup,
  };
}
