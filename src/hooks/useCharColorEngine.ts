import React, { useCallback } from 'react';
import { Stroke, TextStroke, ToolType } from '../types';
import { getEffectiveTextColor, getEffectiveCharColor } from '../utils/textColor';
import { getLocalBounds, SELECTION_PAD } from '../utils/geometry';

export interface UseCharColorEngineOptions {
  textBgRef?: React.RefObject<HTMLDivElement | null>;
  canvasRef?: React.RefObject<HTMLCanvasElement | null>;
  scaleRef?: React.MutableRefObject<number>;
  worldToScreen?: (wx: number, wy: number) => { x: number; y: number };
  textInputRef: React.RefObject<HTMLTextAreaElement | null>;
  textBackdropRef: React.RefObject<HTMLDivElement | null>;
  charColorsRef: React.MutableRefObject<string[] | undefined>;
  textCurrentColorRef: React.MutableRefObject<string | undefined>;
  activeColorRef: React.MutableRefObject<string>;
  resolvedDarkRef: React.MutableRefObject<boolean>;
  strokesRef: React.MutableRefObject<Stroke[]>;
  textPosRef: React.MutableRefObject<{ x: number; y: number; dir: string; _screenX: number; _fontSize: number; isMindMap?: boolean; rotation?: number; backgroundColor?: string } | null>;
  activeTool: ToolType;
  defaultMindMapTheme: string;
  swatches: string[];
  checkCaretAutoPan: (isExplicitAction?: boolean) => void;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function useCharColorEngine({
  textBgRef,
  canvasRef,
  scaleRef,
  worldToScreen,
  textInputRef,
  textBackdropRef,
  charColorsRef,
  textCurrentColorRef,
  activeColorRef,
  resolvedDarkRef,
  strokesRef,
  textPosRef,
  activeTool,
  defaultMindMapTheme,
  swatches,
  checkCaretAutoPan,
}: UseCharColorEngineOptions) {
  const updateCharColorsOnInput = useCallback((oldText: string, newText: string) => {
    if (newText === oldText) return;

    const defaultCol = textCurrentColorRef.current || activeColorRef.current || swatches[0] || '#1A1A1A';
    const existingColors = charColorsRef.current || [];
    const oldColors: string[] = new Array(oldText.length);
    for (let i = 0; i < oldText.length; i++) {
      oldColors[i] = existingColors[i] || defaultCol;
    }

    let prefix = 0;
    while (
      prefix < oldText.length &&
      prefix < newText.length &&
      oldText[prefix] === newText[prefix]
    ) {
      prefix++;
    }

    let oldSuffix = oldText.length;
    let newSuffix = newText.length;
    while (
      oldSuffix > prefix &&
      newSuffix > prefix &&
      oldText[oldSuffix - 1] === newText[newSuffix - 1]
    ) {
      oldSuffix--;
      newSuffix--;
    }

    const insertedCount = newSuffix - prefix;
    const inheritColor = textCurrentColorRef.current || (prefix > 0 ? (oldColors[prefix - 1] || defaultCol) : defaultCol);
    const insertedColors = new Array(insertedCount).fill(inheritColor);

    const newColors = [
      ...oldColors.slice(0, prefix),
      ...insertedColors,
      ...oldColors.slice(oldSuffix),
    ];

    charColorsRef.current = newColors;
  }, [activeColorRef, charColorsRef, swatches, textCurrentColorRef]);

  const syncTextBackdrop = useCallback((e?: React.SyntheticEvent | boolean) => {
    let isExplicitAction = false;
    if (e && typeof e === 'object' && 'type' in e) {
      if (e.type === 'keyup' || e.type === 'click' || e.type === 'input') {
        isExplicitAction = true;
      }
    } else if (e === true) {
      isExplicitAction = true;
    }

    const ta = textInputRef.current;
    const backdrop = textBackdropRef.current;
    const bgLayer = textBgRef?.current;
    if (!ta || !backdrop) return;

    if (ta.style.display === 'none') {
      backdrop.style.display = 'none';
      if (bgLayer) bgLayer.style.display = 'none';
      ta.style.borderColor = '';
      return;
    }

    backdrop.style.display = 'block';
    backdrop.style.left = ta.style.left;
    backdrop.style.top = ta.style.top;
    backdrop.style.width = ta.style.width;
    backdrop.style.height = ta.style.height;
    backdrop.style.fontSize = ta.style.fontSize;
    backdrop.dir = ta.dir;
    backdrop.style.textAlign = ta.style.textAlign;
    backdrop.style.transformOrigin = ta.style.transformOrigin;
    backdrop.style.transform = ta.style.transform;

    const text = ta.value;
    const colors = charColorsRef.current || [];
    const isDark = resolvedDarkRef.current;

    const editIdx = strokesRef.current.findIndex(s => s._editing);
    const editingStroke = editIdx !== -1 ? (strokesRef.current[editIdx] as TextStroke) : null;
    const isMindMapEditing = editingStroke ? !!editingStroke.isMindMap : (activeTool === 'mindmap' || !!textPosRef.current?.isMindMap);
    const editingTheme = editingStroke?.mindMapTheme || defaultMindMapTheme;

    const editingBgColor = editingStroke ? editingStroke.backgroundColor : textPosRef.current?.backgroundColor;
    const effectiveBgColor = !isMindMapEditing ? editingBgColor : undefined;

    backdrop.style.backgroundColor = '';
    backdrop.style.borderRadius = '';
    ta.style.borderColor = effectiveBgColor ? 'transparent' : '';

    if (bgLayer) {
      const pos = textPosRef.current;
      const scale = scaleRef?.current;
      if (effectiveBgColor && pos && scale && worldToScreen) {
        const ctx = canvasRef?.current ? canvasRef.current.getContext('2d') : null;
        const syntheticStroke: TextStroke = {
          type: 'text',
          text,
          x: pos.x,
          y: pos.y,
          dir: pos.dir === 'rtl' ? 'rtl' : 'ltr',
          fontSize: pos._fontSize,
          size: 1,
          color: '',
        };
        const b = getLocalBounds(syntheticStroke, ctx);
        if (b) {
          const padLeft = b.x - SELECTION_PAD;
          const padTop = b.y - SELECTION_PAD;
          const padW = b.w + SELECTION_PAD * 2;
          const padH = b.h + SELECTION_PAD * 2;
          const screenTopLeft = worldToScreen(padLeft, padTop);

          bgLayer.style.display = 'block';
          bgLayer.style.backgroundColor = effectiveBgColor;
          bgLayer.style.left = `${screenTopLeft.x}px`;
          bgLayer.style.top = `${screenTopLeft.y}px`;
          bgLayer.style.width = `${padW * scale}px`;
          bgLayer.style.height = `${padH * scale}px`;

          const rot = pos.rotation || 0;
          if (rot) {
            const originX = (pos.x - padLeft) * scale;
            const originY = (pos.y - padTop) * scale;
            bgLayer.style.transformOrigin = `${originX}px ${originY}px`;
            bgLayer.style.transform = `rotate(${rot}rad)`;
          } else {
            bgLayer.style.transformOrigin = '';
            bgLayer.style.transform = '';
          }
        } else {
          bgLayer.style.display = 'none';
        }
      } else {
        bgLayer.style.display = 'none';
      }
    }

    const subject = editingStroke || {
      isMindMap: isMindMapEditing,
      mindMapTheme: editingTheme,
      backgroundColor: effectiveBgColor,
      color: textCurrentColorRef.current || activeColorRef.current || swatches[0] || (isDark ? '#F0F0EE' : '#1A1A1A'),
    };

    const defaultColor = getEffectiveTextColor(subject, isDark);

    const isFocused = document.activeElement === ta;
    const selStart = ta.selectionStart ?? text.length;
    const selEnd = ta.selectionEnd ?? text.length;
    const showCaret = isFocused && selStart === selEnd;

    let rawCaretColor = defaultColor;
    if (textCurrentColorRef.current) {
      rawCaretColor = textCurrentColorRef.current;
    } else if (selStart > 0 && colors[selStart - 1]) {
      rawCaretColor = colors[selStart - 1];
    } else if (colors[selStart]) {
      rawCaretColor = colors[selStart];
    }
    const caretColor = getEffectiveCharColor(rawCaretColor, subject, isDark);

    const caretHtml = `<span id="text-caret-pivot" style="display:inline-block; width:0; height:0; position:relative; vertical-align:baseline;"><span style="position:absolute; left:-1px; bottom:-0.15em; width:2.5px; height:1.15em; background-color:${escapeHtml(caretColor)}; pointer-events:none; border-radius:1px;"></span></span>`;

    let html = '';
    let runText = '';
    let runColor = '';

    const flushRun = () => {
      if (runText) {
        html += `<span style="color: ${escapeHtml(runColor)}">${escapeHtml(runText)}</span>`;
        runText = '';
      }
    };

    for (let i = 0; i < text.length; i++) {
      if (showCaret && i === selStart) {
        flushRun();
        html += caretHtml;
      }
      const cColor = getEffectiveCharColor(colors[i], subject, isDark);
      if (runText === '') {
        runColor = cColor;
        runText = text[i];
      } else if (cColor === runColor) {
        runText += text[i];
      } else {
        flushRun();
        runColor = cColor;
        runText = text[i];
      }
    }
    flushRun();

    if (showCaret && selStart >= text.length) {
      html += caretHtml;
    }

    if (text.endsWith('\n') || text === '') {
      html += '<span style="visibility:hidden">&nbsp;</span>';
    }

    backdrop.innerHTML = html;
    checkCaretAutoPan(isExplicitAction);
  }, [
    activeColorRef,
    activeTool,
    canvasRef,
    charColorsRef,
    checkCaretAutoPan,
    defaultMindMapTheme,
    resolvedDarkRef,
    scaleRef,
    strokesRef,
    swatches,
    textBackdropRef,
    textBgRef,
    textCurrentColorRef,
    textInputRef,
    textPosRef,
    worldToScreen,
  ]);

  return {
    syncTextBackdrop,
    updateCharColorsOnInput,
  };
}
