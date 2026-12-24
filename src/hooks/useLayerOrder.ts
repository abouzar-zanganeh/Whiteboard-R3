import React, { useCallback } from 'react';
import { Stroke, UndoRedoCommand } from '../types';
import { LayerOrderAction, reorderStrokes } from '../utils/layerOrder';

const ACTION_LABELS: Record<LayerOrderAction, string> = {
  'bring-to-front': 'Brought to front',
  'bring-forward': 'Brought forward',
  'send-backward': 'Sent backward',
  'send-to-back': 'Sent to back',
};

export interface UseLayerOrderProps {
  strokesRef: React.MutableRefObject<Stroke[]>;
  selectedIndicesRef: React.MutableRefObject<number[]>;
  undoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  updateSelection: (indices: number[]) => void;
  redraw: () => void;
  persistStrokes: () => void;
  triggerToast: (msg: string) => void;
}

export function useLayerOrder({
  strokesRef,
  selectedIndicesRef,
  undoStackRef,
  redoStackRef,
  canvasRef,
  updateSelection,
  redraw,
  persistStrokes,
  triggerToast,
}: UseLayerOrderProps) {
  const reorderSelection = useCallback(
    (action: LayerOrderAction) => {
      const currentIndices = selectedIndicesRef.current;
      if (currentIndices.length === 0) return;

      const ctx = canvasRef.current?.getContext('2d') || null;
      const result = reorderStrokes(strokesRef.current, currentIndices, action, ctx);

      if (!result.moved) return;

      const before = JSON.parse(JSON.stringify(strokesRef.current));
      strokesRef.current = result.strokes;

      undoStackRef.current.push({
        type: 'clear',
        strokes: before,
      });
      redoStackRef.current.length = 0;

      updateSelection(result.selectedIndices);
      redraw();
      persistStrokes();
      triggerToast(ACTION_LABELS[action]);
    },
    [
      strokesRef,
      selectedIndicesRef,
      undoStackRef,
      redoStackRef,
      canvasRef,
      updateSelection,
      redraw,
      persistStrokes,
      triggerToast,
    ]
  );

  const bringToFront = useCallback(() => reorderSelection('bring-to-front'), [reorderSelection]);
  const bringForward = useCallback(() => reorderSelection('bring-forward'), [reorderSelection]);
  const sendBackward = useCallback(() => reorderSelection('send-backward'), [reorderSelection]);
  const sendToBack = useCallback(() => reorderSelection('send-to-back'), [reorderSelection]);

  return {
    reorderSelection,
    bringToFront,
    bringForward,
    sendBackward,
    sendToBack,
  };
}
