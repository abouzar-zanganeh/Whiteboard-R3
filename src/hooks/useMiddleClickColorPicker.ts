import React, { useEffect } from 'react';
import { Stroke, TextStroke } from '../types';

/**
 * DOM TreeWalker & Caret Range extraction helper for text backdrop elements.
 * Maps client coordinates (x, y) over an active textarea overlay to the exact character index
 * in the rendered backdrop DOM tree.
 */
export function getCharIndexFromPoint(
  x: number,
  y: number,
  textarea: HTMLTextAreaElement | null,
  backdrop: HTMLDivElement | null
): number | null {
  if (!textarea || !backdrop) return null;

  const prevTaPointerEvents = textarea.style.pointerEvents;
  const prevBackdropPointerEvents = backdrop.style.pointerEvents;

  textarea.style.pointerEvents = 'none';
  backdrop.style.pointerEvents = 'auto';

  let range: Range | null = null;
  if (document.caretRangeFromPoint) {
    range = document.caretRangeFromPoint(x, y);
  } else if ((document as any).caretPositionFromPoint) {
    const pos = (document as any).caretPositionFromPoint(x, y);
    if (pos) {
      range = document.createRange();
      range.setStart(pos.offsetNode, pos.offset);
      range.collapse(true);
    }
  }

  textarea.style.pointerEvents = prevTaPointerEvents;
  backdrop.style.pointerEvents = prevBackdropPointerEvents;

  if (!range) return null;

  const node = range.startContainer;
  const offset = range.startOffset;

  if (!backdrop.contains(node) && node !== backdrop) return null;

  let charIdx = 0;
  const walker = document.createTreeWalker(backdrop, NodeFilter.SHOW_TEXT);
  let currentNode = walker.nextNode();
  while (currentNode) {
    if (currentNode === node) {
      charIdx += offset;
      return charIdx;
    }
    charIdx += currentNode.nodeValue?.length || 0;
    currentNode = walker.nextNode();
  }

  if (node.nodeType === Node.ELEMENT_NODE) {
    return charIdx;
  }

  return null;
}

/**
 * Normalizes hex or rgb strings to consistent lowercase hex format.
 */
export function normalizeColor(col: string): string {
  if (!col) return '';
  const c = col.trim().toLowerCase();
  if (c.startsWith('#')) {
    if (c.length === 4) return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
    return c;
  }
  if (c.startsWith('rgb')) {
    const matches = c.match(/\d+/g);
    if (matches && matches.length >= 3) {
      const r = parseInt(matches[0], 10).toString(16).padStart(2, '0');
      const g = parseInt(matches[1], 10).toString(16).padStart(2, '0');
      const b = parseInt(matches[2], 10).toString(16).padStart(2, '0');
      return `#${r}${g}${b}`;
    }
  }
  return c;
}

/**
 * Detects word boundaries surrounding the target caret or selection.
 */
export function getWordBoundaries(
  val: string,
  start: number,
  end: number,
  hasSelection: boolean
): { targetStart: number; targetEnd: number; isPaused: boolean } {
  if (hasSelection) {
    return {
      targetStart: Math.min(start, end),
      targetEnd: Math.max(start, end),
      isPaused: false,
    };
  }

  // Pause color switching when caret is on whitespace (at least 1 space to left & 1 space to right)
  const isLeftSpace = start > 0 && /\s/.test(val[start - 1]);
  const isRightSpace = start < val.length && /\s/.test(val[start]);

  if (isLeftSpace && isRightSpace) {
    return { targetStart: 0, targetEnd: 0, isPaused: true };
  }

  let wStart = start;
  let wEnd = start;

  while (wStart > 0 && !/\s/.test(val[wStart - 1])) {
    wStart--;
  }
  while (wEnd < val.length && !/\s/.test(val[wEnd])) {
    wEnd++;
  }

  if (wStart === wEnd) {
    return { targetStart: 0, targetEnd: 0, isPaused: true };
  }

  return {
    targetStart: wStart,
    targetEnd: wEnd,
    isPaused: false,
  };
}

export interface UseMiddleClickColorPickerParams {
  textInputRef: React.RefObject<HTMLTextAreaElement | null>;
  textBackdropRef: React.RefObject<HTMLDivElement | null>;
  charColorsRef: React.MutableRefObject<string[] | undefined>;
  textCurrentColorRef: React.MutableRefObject<string | null>;
  activeColorRef: React.MutableRefObject<string>;
  swatches: string[];
  syncTextBackdrop: (e?: React.SyntheticEvent | boolean) => void;
  strokesRef: React.MutableRefObject<Stroke[]>;
  redraw: () => void;
  undoStackRef: React.MutableRefObject<any[]>;
  redoStackRef: React.MutableRefObject<any[]>;
  onStepFontSize?: (direction: 'increase' | 'decrease') => void;
}

/**
 * Hook to manage middle-click word boundary detection, caret extraction, and color cycling.
 */
export function useMiddleClickColorPicker({
  textInputRef,
  textBackdropRef,
  charColorsRef,
  textCurrentColorRef,
  activeColorRef,
  swatches,
  syncTextBackdrop,
  strokesRef,
  redraw,
  undoStackRef,
  redoStackRef,
  onStepFontSize,
}: UseMiddleClickColorPickerParams) {
  useEffect(() => {
    const ta = textInputRef.current;
    if (!ta) return;

    const changeWordColor = (clientX: number, clientY: number): boolean => {
      if (ta.style.display === 'none') return false;

      const rect = ta.getBoundingClientRect();
      const isInside =
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom;

      if (!isInside) return false;

      const val = ta.value;
      if (!val) return true;

      const charIdx = getCharIndexFromPoint(clientX, clientY, ta, textBackdropRef.current);

      let start = ta.selectionStart ?? 0;
      let end = ta.selectionEnd ?? 0;
      let hasSelection = start !== end;

      if (charIdx !== null && charIdx >= 0 && charIdx <= val.length) {
        if (!hasSelection || charIdx < start || charIdx > end) {
          ta.focus({ preventScroll: true });
          ta.setSelectionRange(charIdx, charIdx);
          start = charIdx;
          end = charIdx;
          hasSelection = false;
        }
      }

      const { targetStart, targetEnd, isPaused } = getWordBoundaries(val, start, end, hasSelection);
      if (isPaused || targetStart >= targetEnd) return true;

      const colors = charColorsRef.current || [];
      const defaultCol = textCurrentColorRef.current || activeColorRef.current;
      const curCharColor = colors[targetStart] || defaultCol;

      const palette3 = swatches.slice(0, 3);
      let curIdx = palette3.findIndex((s) => normalizeColor(s) === normalizeColor(curCharColor));
      if (curIdx === -1) curIdx = 0;

      // Middle click -> endless cycle (0 -> 1 -> 2 -> 0 ...)
      const nextIdx = (curIdx + 1) % palette3.length;
      const targetColor = palette3[nextIdx];

      const prevCharColors = charColorsRef.current ? [...charColorsRef.current] : [];
      const prevColor = textCurrentColorRef.current || activeColorRef.current;

      const newColors = [...(charColorsRef.current || [])];
      while (newColors.length < val.length) {
        newColors.push(defaultCol);
      }

      for (let i = targetStart; i < targetEnd; i++) {
        newColors[i] = targetColor;
      }

      charColorsRef.current = newColors;

      syncTextBackdrop();

      const editIdx = strokesRef.current.findIndex((s) => s._editing);
      if (editIdx !== -1) {
        (strokesRef.current[editIdx] as TextStroke).charColors = newColors;
        redraw();
      }

      undoStackRef.current.push({
        type: 'textCharColors',
        idx: editIdx !== -1 ? editIdx : undefined,
        prevCharColors,
        nextCharColors: [...newColors],
        prevColor,
        nextColor: prevColor,
      });
      redoStackRef.current = [];

      return true;
    };

    const handleTextareaMouseDown = (e: MouseEvent) => {
      if (e.button !== 1) return; // Middle click only
      if (ta.style.display === 'none') return;
      const rect = ta.getBoundingClientRect();
      const isInside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (isInside) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const handleTextareaMouseUp = (e: MouseEvent) => {
      if (e.button !== 1) return; // Middle click only
      if (ta.style.display === 'none') return;
      const rect = ta.getBoundingClientRect();
      const isInside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (!isInside) return;

      if (e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        onStepFontSize?.('increase');
        return;
      }

      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        e.stopPropagation();
        onStepFontSize?.('decrease');
        return;
      }

      const handled = changeWordColor(e.clientX, e.clientY);
      if (handled) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener('mousedown', handleTextareaMouseDown, { capture: true });
    window.addEventListener('auxclick', handleTextareaMouseUp, { capture: true });

    return () => {
      window.removeEventListener('mousedown', handleTextareaMouseDown, { capture: true });
      window.removeEventListener('auxclick', handleTextareaMouseUp, { capture: true });
    };
  }, [
    textInputRef,
    textBackdropRef,
    charColorsRef,
    textCurrentColorRef,
    activeColorRef,
    swatches,
    syncTextBackdrop,
    strokesRef,
    redraw,
    undoStackRef,
    redoStackRef,
  ]);
}
