import { RefObject, MutableRefObject } from 'react';
import { Stroke, TextStroke, UndoRedoCommand, Point } from '../types';
import {
  createChildNode,
  createSiblingNode,
} from '../utils/mindmap';
import { useMindMapThemes } from './useMindMapThemes';

export interface UseMindMapTreeOptions {
  strokesRef: MutableRefObject<Stroke[]>;
  selectedIndicesRef: MutableRefObject<number[]>;
  undoStackRef: MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: MutableRefObject<UndoRedoCommand[]>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  activeColorRef: MutableRefObject<string>;
  strokeSize: number;
  updateSelection: (indices: number[]) => void;
  redraw: () => void;
  persistStrokes: () => void;
  openTextEdit: (idx: number) => void;
  triggerToast: (msg: string) => void;
  // Shared collapse animation state and handlers
  collapseAnimNodesRef: any;
  stopCollapseAnimation: (snapToTarget?: boolean) => void;
  toggleCollapseForNode: (nodeId: string) => void;
  handleToggleMindMapCollapse: () => void;
  tryToggleCollapseAtPoint: (wp: Point, ctx: CanvasRenderingContext2D) => boolean;
}

export function useMindMapTree({
  strokesRef,
  selectedIndicesRef,
  undoStackRef,
  redoStackRef,
  canvasRef,
  activeColorRef,
  strokeSize,
  updateSelection,
  redraw,
  persistStrokes,
  openTextEdit,
  triggerToast,
  collapseAnimNodesRef,
  stopCollapseAnimation,
  toggleCollapseForNode,
  handleToggleMindMapCollapse,
  tryToggleCollapseAtPoint,
}: UseMindMapTreeOptions) {

  const handleAddMindMapChild = () => {
    if (selectedIndicesRef.current.length !== 1) return;
    const selIdx = selectedIndicesRef.current[0];
    const parent = strokesRef.current[selIdx] as TextStroke;
    if (parent) {
      const snap = JSON.parse(JSON.stringify(strokesRef.current));
      undoStackRef.current.push({ type: 'clear', strokes: snap });
      redoStackRef.current.length = 0;
      const ctx = canvasRef.current?.getContext('2d');
      const res = createChildNode(
        parent,
        strokesRef.current,
        ctx,
        '',
        activeColorRef.current,
        strokeSize
      );
      updateSelection([res.index]);
      redraw();
      persistStrokes();
      openTextEdit(res.index);
    }
  };

  const handleAddMindMapSibling = () => {
    if (selectedIndicesRef.current.length !== 1) return;
    const selIdx = selectedIndicesRef.current[0];
    const node = strokesRef.current[selIdx] as TextStroke;
    if (node) {
      const snap = JSON.parse(JSON.stringify(strokesRef.current));
      undoStackRef.current.push({ type: 'clear', strokes: snap });
      redoStackRef.current.length = 0;
      const ctx = canvasRef.current?.getContext('2d');
      const res = createSiblingNode(
        node,
        strokesRef.current,
        ctx,
        '',
        activeColorRef.current,
        strokeSize
      );
      if (res) {
        updateSelection([res.index]);
        redraw();
        persistStrokes();
        openTextEdit(res.index);
      }
    }
  };

  const { handleApplyMindMapTheme } = useMindMapThemes({
    strokesRef,
    selectedIndicesRef,
    undoStackRef,
    redoStackRef,
    canvasRef,
    redraw,
    persistStrokes,
    triggerToast,
  });

  return {
    collapseAnimNodesRef,
    stopCollapseAnimation,
    handleAddMindMapChild,
    handleAddMindMapSibling,
    handleToggleMindMapCollapse,
    toggleCollapseForNode,
    tryToggleCollapseAtPoint,
    handleApplyMindMapTheme,
  };
}
