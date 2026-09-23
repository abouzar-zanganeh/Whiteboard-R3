import React, { useRef, useCallback, useEffect } from 'react';
import { Stroke, UndoRedoCommand, TextStroke } from '../types';

export interface TabHistory {
  undoStack: UndoRedoCommand[];
  redoStack: UndoRedoCommand[];
}

// Global in-memory registry mapping each tabId to its dedicated undo/redo stacks
const tabHistoryRegistry = new Map<string, TabHistory>();

export function getTabHistory(tabId: string): TabHistory {
  let hist = tabHistoryRegistry.get(tabId);
  if (!hist) {
    hist = { undoStack: [], redoStack: [] };
    tabHistoryRegistry.set(tabId, hist);
  }
  return hist;
}

export function removeTabHistory(tabId: string) {
  tabHistoryRegistry.delete(tabId);
}

export function clearAllTabHistories() {
  tabHistoryRegistry.clear();
}

export interface UseHistoryParams {
  tabId: string;
  strokesRef: React.MutableRefObject<Stroke[]>;
  textInputRef: React.RefObject<HTMLTextAreaElement | null>;
  charColorsRef: React.MutableRefObject<string[]>;
  textCurrentColorRef: React.MutableRefObject<string>;
  activeColorRef: React.MutableRefObject<string>;
  setActiveColor: (col: string) => void;
  resetSelection: () => void;
  redraw: () => void;
  persistStrokes: () => void;
  syncTextBackdrop: (e?: React.SyntheticEvent | boolean) => void;
  stopSpringAnimation: (instant?: boolean) => void;
  maxHistoryDepth?: number;
}

export function useHistory({
  tabId,
  strokesRef,
  textInputRef,
  charColorsRef,
  textCurrentColorRef,
  activeColorRef,
  setActiveColor,
  resetSelection,
  redraw,
  persistStrokes,
  syncTextBackdrop,
  stopSpringAnimation,
  maxHistoryDepth = 100,
}: UseHistoryParams) {
  const initialHist = getTabHistory(tabId);
  const undoStackRef = useRef<UndoRedoCommand[]>(initialHist.undoStack);
  const redoStackRef = useRef<UndoRedoCommand[]>(initialHist.redoStack);

  // Synchronize refs whenever tabId changes or component mounts
  useEffect(() => {
    const hist = getTabHistory(tabId);
    undoStackRef.current = hist.undoStack;
    redoStackRef.current = hist.redoStack;
  }, [tabId]);

  const pushUndo = useCallback((cmd: UndoRedoCommand) => {
    undoStackRef.current.push(cmd);
    if (maxHistoryDepth > 0 && undoStackRef.current.length > maxHistoryDepth) {
      undoStackRef.current.shift();
    }
    redoStackRef.current.length = 0;
  }, [maxHistoryDepth]);

  const doUndo = useCallback(() => {
    stopSpringAnimation(true);
    if (!undoStackRef.current.length) return;
    const cmd = undoStackRef.current.pop();
    if (!cmd) return;

    if (cmd.type === 'add' && cmd.idx !== undefined) {
      const stroke = strokesRef.current.splice(cmd.idx, 1)[0];
      redoStackRef.current.push({ type: 'add', stroke, idx: cmd.idx });
    } else if (cmd.type === 'delete' && cmd.idx !== undefined && cmd.stroke) {
      strokesRef.current.splice(cmd.idx, 0, cmd.stroke);
      redoStackRef.current.push({ type: 'delete', idx: cmd.idx });
    } else if (cmd.type === 'edit') {
      if (cmd.idx !== undefined && cmd.stroke) {
        const curr = JSON.parse(JSON.stringify(strokesRef.current[cmd.idx]));
        strokesRef.current[cmd.idx] = cmd.stroke;
        redoStackRef.current.push({ type: 'edit', idx: cmd.idx, stroke: curr });
      } else if (cmd.before && cmd.after) {
        const id = cmd.before.id;
        const index = strokesRef.current.findIndex(s => s.id === id);
        if (index !== -1) {
          strokesRef.current[index] = JSON.parse(JSON.stringify(cmd.before));
          redoStackRef.current.push({
            type: 'edit',
            before: cmd.before,
            after: cmd.after,
          });
        }
      }
    } else if (cmd.type === 'move' && cmd.idx !== undefined && cmd.before) {
      strokesRef.current[cmd.idx] = JSON.parse(JSON.stringify(cmd.before));
      redoStackRef.current.push({
        type: 'move',
        idx: cmd.idx,
        before: cmd.before,
        after: cmd.after,
      });
    } else if (cmd.type === 'clear' && cmd.strokes) {
      const curr = JSON.parse(JSON.stringify(strokesRef.current));
      strokesRef.current = cmd.strokes;
      redoStackRef.current.push({ type: 'clear', strokes: curr });
    } else if (cmd.type === 'textCharColors') {
      const targetIdx = cmd.idx !== undefined ? cmd.idx : strokesRef.current.findIndex(s => s._editing);
      if (targetIdx !== -1 && strokesRef.current[targetIdx] && strokesRef.current[targetIdx].type === 'text') {
        (strokesRef.current[targetIdx] as TextStroke).charColors = cmd.prevCharColors ? [...cmd.prevCharColors] : undefined;
        if (cmd.prevColor) (strokesRef.current[targetIdx] as TextStroke).color = cmd.prevColor;
      }
      if (textInputRef.current && textInputRef.current.style.display !== 'none') {
        charColorsRef.current = cmd.prevCharColors ? [...cmd.prevCharColors] : [];
        if (cmd.prevColor) {
          textCurrentColorRef.current = cmd.prevColor;
          activeColorRef.current = cmd.prevColor;
          setActiveColor(cmd.prevColor);
        }
        syncTextBackdrop();
      }
      redoStackRef.current.push({
        type: 'textCharColors',
        idx: cmd.idx,
        prevCharColors: cmd.prevCharColors,
        nextCharColors: cmd.nextCharColors,
        prevColor: cmd.prevColor,
        nextColor: cmd.nextColor,
      });
    }

    resetSelection();
    redraw();
    persistStrokes();
  }, [
    stopSpringAnimation,
    strokesRef,
    textInputRef,
    charColorsRef,
    textCurrentColorRef,
    activeColorRef,
    setActiveColor,
    resetSelection,
    redraw,
    persistStrokes,
    syncTextBackdrop,
  ]);

  const doRedo = useCallback(() => {
    stopSpringAnimation(true);
    if (!redoStackRef.current.length) return;
    const cmd = redoStackRef.current.pop();
    if (!cmd) return;

    if (cmd.type === 'add' && cmd.idx !== undefined && cmd.stroke) {
      strokesRef.current.splice(cmd.idx, 0, cmd.stroke);
      undoStackRef.current.push({ type: 'add', idx: cmd.idx });
    } else if (cmd.type === 'delete' && cmd.idx !== undefined) {
      const stroke = strokesRef.current.splice(cmd.idx, 1)[0];
      undoStackRef.current.push({ type: 'delete', idx: cmd.idx, stroke });
    } else if (cmd.type === 'edit') {
      if (cmd.idx !== undefined && cmd.stroke) {
        const curr = JSON.parse(JSON.stringify(strokesRef.current[cmd.idx]));
        strokesRef.current[cmd.idx] = cmd.stroke;
        undoStackRef.current.push({ type: 'edit', idx: cmd.idx, stroke: curr });
      } else if (cmd.before && cmd.after) {
        const id = cmd.after.id;
        const index = strokesRef.current.findIndex(s => s.id === id);
        if (index !== -1) {
          strokesRef.current[index] = JSON.parse(JSON.stringify(cmd.after));
          undoStackRef.current.push({
            type: 'edit',
            before: cmd.before,
            after: cmd.after,
          });
        }
      }
    } else if (cmd.type === 'move' && cmd.idx !== undefined && cmd.after) {
      strokesRef.current[cmd.idx] = JSON.parse(JSON.stringify(cmd.after));
      undoStackRef.current.push({
        type: 'move',
        idx: cmd.idx,
        before: cmd.before,
        after: cmd.after,
      });
    } else if (cmd.type === 'clear' && cmd.strokes) {
      const curr = JSON.parse(JSON.stringify(strokesRef.current));
      strokesRef.current = cmd.strokes;
      undoStackRef.current.push({ type: 'clear', strokes: curr });
    } else if (cmd.type === 'textCharColors') {
      const targetIdx = cmd.idx !== undefined ? cmd.idx : strokesRef.current.findIndex(s => s._editing);
      if (targetIdx !== -1 && strokesRef.current[targetIdx] && strokesRef.current[targetIdx].type === 'text') {
        (strokesRef.current[targetIdx] as TextStroke).charColors = cmd.nextCharColors ? [...cmd.nextCharColors] : undefined;
        if (cmd.nextColor) (strokesRef.current[targetIdx] as TextStroke).color = cmd.nextColor;
      }
      if (textInputRef.current && textInputRef.current.style.display !== 'none') {
        charColorsRef.current = cmd.nextCharColors ? [...cmd.nextCharColors] : [];
        if (cmd.nextColor) {
          textCurrentColorRef.current = cmd.nextColor;
          activeColorRef.current = cmd.nextColor;
          setActiveColor(cmd.nextColor);
        }
        syncTextBackdrop();
      }
      undoStackRef.current.push({
        type: 'textCharColors',
        idx: cmd.idx,
        prevCharColors: cmd.prevCharColors,
        nextCharColors: cmd.nextCharColors,
        prevColor: cmd.prevColor,
        nextColor: cmd.nextColor,
      });
    }

    resetSelection();
    redraw();
    persistStrokes();
  }, [
    stopSpringAnimation,
    strokesRef,
    textInputRef,
    charColorsRef,
    textCurrentColorRef,
    activeColorRef,
    setActiveColor,
    resetSelection,
    redraw,
    persistStrokes,
    syncTextBackdrop,
  ]);

  return {
    undoStackRef,
    redoStackRef,
    pushUndo,
    doUndo,
    doRedo,
  };
}
