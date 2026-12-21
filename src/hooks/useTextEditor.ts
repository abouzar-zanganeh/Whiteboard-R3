import React, { RefObject, useRef } from 'react';
import { Stroke, TextStroke, ToolType, Point } from '../types';
import { 
  createMindMapRoot, 
  convertTextToMindMapRoot, 
  createChildNode, 
  createSiblingNode, 
  getMindMapNavigation, 
  cleanEmptyMindMapNodes, 
  layoutMindMapTree 
} from '../utils/mindmap';
import { resolveCollisionPushes } from '../utils/collisions';
import { hitTest, getLocalBounds, getBoundsCenter, rotatePoint } from '../utils/geometry';
import { DEFAULT_TEXT_BG_COLOR, getContrastTextColor, isDefaultContrastColor } from '../utils/textColor';

export interface UseTextEditorProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  scaleRef: RefObject<number>;
  panXRef: RefObject<number>;
  panYRef: RefObject<number>;
  strokesRef: RefObject<Stroke[]>;
  undoStackRef: RefObject<any[]>;
  redoStackRef: RefObject<any[]>;
  activeTool: ToolType;
  setActiveTool: (tool: ToolType) => void;
  activeColor: string;
  setActiveColor: (col: string) => void;
  activeColorRef: RefObject<string>;
  strokeSize: number;
  fontSize: number;
  setFontSize?: (size: number) => void;
  swatches: string[];
  settings: any;
  charColorsRef: RefObject<string[]>;
  textCurrentColorRef: RefObject<string | null>;
  syncTextBackdrop: (e?: React.SyntheticEvent | boolean) => void;
  updateCharColorsOnInput: (prev: string, curr: string) => void;
  persistStrokes: () => void;
  redraw: () => void;
  updateSelection: (sel: number[]) => void;
  pushUndo: (entry: any) => void;
  getScreenPos: (e: React.MouseEvent | React.PointerEvent | MouseEvent | PointerEvent | TouchEvent) => Point;
  screenToWorld: (sx: number, sy: number) => Point;
  worldToScreen: (wx: number, wy: number) => Point;
  doUndo: () => void;
  doRedo: () => void;
  textInputRef: RefObject<HTMLTextAreaElement | null>;
  textBgRef?: RefObject<HTMLDivElement | null>;
  textBackdropRef: RefObject<HTMLDivElement | null>;
  textPosRef: RefObject<{ x: number; y: number; dir: 'ltr' | 'rtl'; _screenX: number; _fontSize: number; isMindMap?: boolean; rotation?: number; backgroundColor?: string } | null>;
  updateTextPos: (pos: any) => void;
  previousTextRef: RefObject<string>;
  editingStrokeSnapshotRef: RefObject<TextStroke | null>;
  onQuickExport?: () => void;
  onStepFontSize?: (direction: 'increase' | 'decrease') => void;
  onChangeFontSize?: (newSize: number) => void;
  onCommitText?: () => void;
  textBgColorRef?: RefObject<string>;
  nextTextFillModeRef?: RefObject<'none' | 'one-shot' | 'persistent'>;
  onConsumeFilledTextMode?: () => void;
}

export const useTextEditor = ({
  canvasRef,
  scaleRef,
  panXRef,
  panYRef,
  strokesRef,
  undoStackRef,
  redoStackRef,
  activeTool,
  setActiveTool,
  activeColor,
  setActiveColor,
  activeColorRef,
  strokeSize,
  fontSize: currentFontSize,
  setFontSize,
  swatches,
  settings,
  charColorsRef,
  textCurrentColorRef,
  syncTextBackdrop,
  updateCharColorsOnInput,
  persistStrokes,
  redraw,
  updateSelection,
  pushUndo,
  getScreenPos,
  screenToWorld,
  worldToScreen,
  doUndo,
  doRedo,
  textInputRef,
  textBgRef,
  textBackdropRef,
  textPosRef,
  updateTextPos,
  previousTextRef,
  editingStrokeSnapshotRef,
  onQuickExport,
  onStepFontSize,
  onChangeFontSize,
  onCommitText,
  textBgColorRef,
  nextTextFillModeRef,
  onConsumeFilledTextMode,
}: UseTextEditorProps) => {

  const lastFocusedTimeRef = useRef<number>(0);
  const TEXT_BOX_INSET = 5; // 4px p-1 padding + 1px border

  const hideTextBg = () => {
    if (textBgRef?.current) {
      textBgRef.current.style.display = 'none';
      textBgRef.current.style.transform = '';
      textBgRef.current.style.transformOrigin = '';
    }
  };

  const forceBlurTextarea = () => {
    lastFocusedTimeRef.current = 0;
    textInputRef.current?.blur();
  };

  const autoResizeTextarea = (
    allowShrink = false,
    customPos?: { x: number; y: number; dir: string; _screenX: number; _fontSize: number; isMindMap?: boolean; rotation?: number },
    e?: React.SyntheticEvent
  ) => {
    const ta = textInputRef.current;
    const activePos = customPos || textPosRef.current;
    if (!ta || !activePos) return;

    if (ta.dir !== activePos.dir) {
      ta.dir = activePos.dir;
      ta.style.textAlign = activePos.dir === 'rtl' ? 'right' : 'left';
    }

    const oldWidth = parseFloat(ta.style.width) || ta.offsetWidth;
    
    // Save scroll position to prevent browser scroll-jump when resizing
    const sx = window.scrollX;
    const sy = window.scrollY;
    const container = ta.parentElement;
    const parentScrolls: { el: Element, x: number, y: number }[] = [];
    let curr = container;
    while (curr) {
      parentScrolls.push({ el: curr, x: curr.scrollLeft, y: curr.scrollTop });
      curr = curr.parentElement;
    }
    
    if (allowShrink) {
      ta.style.width = '0px';
    }
    ta.style.height = '0px';

    const contentWidth = ta.scrollWidth;
    const contentHeight = ta.scrollHeight;
    
    const w = allowShrink
      ? Math.max(contentWidth + 2, 120)
      : Math.max(contentWidth + 2, oldWidth, 120);

    const sp = worldToScreen(activePos.x, activePos.y);
    const fontSize = activePos._fontSize * scaleRef.current!;
    const lineBoxH = fontSize * 1.5;
    const baselineOffset = (lineBoxH - fontSize) / 2 + fontSize * 0.93 + 3;

    if (activePos.dir === 'rtl' && !activePos.isMindMap) {
      ta.style.left = `${sp.x - w + TEXT_BOX_INSET}px`;
    } else {
      ta.style.left = `${sp.x - TEXT_BOX_INSET}px`;
    }
    ta.style.top = `${sp.y - baselineOffset}px`;

    ta.style.width = `${w}px`;
    ta.style.height = `${contentHeight}px`;

    const rot = activePos.rotation || 0;
    if (rot) {
      const originX =
        activePos.dir === 'rtl' && !activePos.isMindMap
          ? w - TEXT_BOX_INSET
          : TEXT_BOX_INSET;
      ta.style.transformOrigin = `${originX}px ${baselineOffset}px`;
      ta.style.transform = `rotate(${rot}rad)`;
    } else {
      ta.style.transformOrigin = '';
      ta.style.transform = '';
    }
    
    // Restore scroll immediately
    window.scrollTo(sx, sy);
    parentScrolls.forEach(({ el, x, y }) => {
      el.scrollLeft = x;
      el.scrollTop = y;
    });
    
    syncTextBackdrop(e);
  };

  const repositionTextarea = () => {
    const ta = textInputRef.current;
    const currentTextPos = textPosRef.current;
    if (!ta || ta.style.display === 'none' || !currentTextPos) return;

    const fontSize = currentTextPos._fontSize * scaleRef.current!;
    const sp = worldToScreen(currentTextPos.x, currentTextPos.y);

    if (currentTextPos.dir === 'rtl' && !currentTextPos.isMindMap) {
      const w = ta.offsetWidth;
      ta.style.left = `${sp.x - w + TEXT_BOX_INSET}px`;
    } else {
      ta.style.left = `${sp.x - TEXT_BOX_INSET}px`;
    }

    const lineBoxH = fontSize * 1.5;
    const baselineOffset = (lineBoxH - fontSize) / 2 + fontSize * 0.93 + 3;
    ta.style.top = `${sp.y - baselineOffset}px`;
    ta.style.fontSize = `${fontSize}px`;
    autoResizeTextarea(true);
  };

  const openTextEdit = (hitIndex: number, selectAll = false) => {
    if (hitIndex < 0 || hitIndex >= strokesRef.current!.length) return;
    if (strokesRef.current![hitIndex].type !== 'text') return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const s = strokesRef.current![hitIndex] as TextStroke;
    editingStrokeSnapshotRef.current = JSON.parse(JSON.stringify(s));
    delete (editingStrokeSnapshotRef.current as any)._editing;

    const rot = !s.isMindMap ? (s.rotation || 0) : 0;
    const ctx2d = canvas.getContext('2d');
    const lb = rot ? getLocalBounds(s, ctx2d) : null;
    const anchorWorld =
      rot && lb
        ? rotatePoint({ x: s.x, y: s.y }, getBoundsCenter(lb), rot)
        : { x: s.x, y: s.y };

    const screenAnchor = worldToScreen(anchorWorld.x, anchorWorld.y);
    const strokeFontSize = s.fontSize ?? (s.size * 6 + 10);
    const screenFontSize = strokeFontSize * scaleRef.current!;
    setFontSize?.(strokeFontSize);

    const lineBoxH = screenFontSize * 1.5;
    const baselineOffset = (lineBoxH - screenFontSize) / 2 + screenFontSize * 0.93 + 3;

    charColorsRef.current = s.charColors ? [...s.charColors] : [];
    if (previousTextRef) {
      previousTextRef.current = s.text || '';
    }

    if (textInputRef.current) {
      textInputRef.current.style.display = 'block';
      textInputRef.current.style.color = 'transparent';
      
      textInputRef.current.style.fontSize = `${screenFontSize}px`;
      textInputRef.current.style.height = 'auto';
      textInputRef.current.value = s.text;
      textInputRef.current.dir = s.dir || 'ltr';
      textInputRef.current.style.textAlign = s.dir === 'rtl' ? 'right' : 'left';
      
      const newPos: {
        x: number;
        y: number;
        dir: 'ltr' | 'rtl';
        _screenX: number;
        _fontSize: number;
        isMindMap?: boolean;
        rotation?: number;
        backgroundColor?: string;
      } = {
        x: anchorWorld.x,
        y: anchorWorld.y,
        dir: s.dir || 'ltr',
        _screenX: screenAnchor.x,
        _fontSize: strokeFontSize,
        isMindMap: s.isMindMap,
        rotation: rot || undefined,
        backgroundColor: s.backgroundColor,
      };
      updateTextPos(newPos);
      s._editing = true;

      if (s.dir === 'rtl' && !s.isMindMap) {
        textInputRef.current.style.left = `${screenAnchor.x - 120 + TEXT_BOX_INSET}px`;
      } else {
        textInputRef.current.style.left = `${screenAnchor.x - TEXT_BOX_INSET}px`;
      }
      textInputRef.current.style.top = `${screenAnchor.y - baselineOffset}px`;

      textCurrentColorRef.current = s.color;
      setActiveColor(s.color);

      setActiveTool('pan');

      if (textInputRef.current) {
        textInputRef.current.focus({ preventScroll: true });
        lastFocusedTimeRef.current = Date.now();
        const len = textInputRef.current.value.length;
        if (selectAll) {
          textInputRef.current.setSelectionRange(0, len);
        } else {
          textInputRef.current.setSelectionRange(len, len);
        }
        autoResizeTextarea(false, newPos);
      }

      redraw();
    }
  };

  const commitText = () => {
    if (Date.now() - lastFocusedTimeRef.current < 450) {
      if (textInputRef.current) {
        textInputRef.current.focus({ preventScroll: true });
      }
      return;
    }
    const val = textInputRef.current?.value || '';
    let targetSelectionIdx: number | null = null;
    const currentTextPos = textPosRef.current;

    if (val.trim() && currentTextPos) {
      const editIdx = strokesRef.current!.findIndex(s => s._editing);
      if (editIdx !== -1) {
        if (editingStrokeSnapshotRef.current) {
          const oldStroke = { ...editingStrokeSnapshotRef.current };
          delete (oldStroke as any)._editing;
          pushUndo({ type: 'edit', idx: editIdx, stroke: oldStroke });
        } else {
          pushUndo({ type: 'add', idx: editIdx });
        }

        const existingFontSize = (strokesRef.current![editIdx] as TextStroke).fontSize ?? ((strokesRef.current![editIdx] as TextStroke).size * 6 + 10);
        const updatedStroke: TextStroke = {
          ...(strokesRef.current![editIdx] as TextStroke),
          text: val,
          charColors: charColorsRef.current ? [...charColorsRef.current] : undefined,
          dir: currentTextPos.dir,
          color: strokesRef.current![editIdx].color,
          size: strokesRef.current![editIdx].size,
          fontSize: currentTextPos._fontSize || existingFontSize,
        };
        delete updatedStroke._editing;

        const rot = !updatedStroke.isMindMap ? (updatedStroke.rotation || 0) : 0;
        if (rot) {
          const ctx2d = canvasRef.current?.getContext('2d') || undefined;
          const lbNew = getLocalBounds(updatedStroke, ctx2d);
          if (lbNew) {
            const currAnchor = rotatePoint(
              { x: updatedStroke.x, y: updatedStroke.y },
              getBoundsCenter(lbNew),
              rot
            );
            updatedStroke.x += currentTextPos.x - currAnchor.x;
            updatedStroke.y += currentTextPos.y - currAnchor.y;
          }
        }

        strokesRef.current![editIdx] = updatedStroke;
        targetSelectionIdx = editIdx;
      } else {
        const newTextStroke: TextStroke = {
          type: 'text',
          text: val,
          charColors: charColorsRef.current ? [...charColorsRef.current] : undefined,
          x: currentTextPos.x,
          y: currentTextPos.y,
          color: textCurrentColorRef.current || swatches[0] || activeColor,
          size: strokeSize,
          fontSize: currentTextPos._fontSize || currentFontSize || 24,
          dir: currentTextPos.dir,
          ...(currentTextPos.backgroundColor ? { backgroundColor: currentTextPos.backgroundColor } : {}),
        };
        strokesRef.current!.push(newTextStroke);
        const newIdx = strokesRef.current!.length - 1;
        pushUndo({ type: 'add', idx: newIdx });
        targetSelectionIdx = newIdx;
      }
      if (settings.preventOverlap !== false) {
        const ctx = canvasRef.current?.getContext('2d') || undefined;
        const pinned = targetSelectionIdx !== null ? [targetSelectionIdx] : [];
        resolveCollisionPushes(strokesRef.current!, pinned, ctx);
      }
      persistStrokes();
    } else {
      const editIdx = strokesRef.current!.findIndex(s => s._editing);
      if (editIdx !== -1) {
        const s = strokesRef.current![editIdx] as TextStroke;
        if (!s.isMindMap) {
          strokesRef.current!.splice(editIdx, 1);
        }
      }
    }

    strokesRef.current!.forEach(s => delete s._editing);
    if (textInputRef.current) {
      textInputRef.current.style.display = 'none';
      textInputRef.current.value = '';
      textInputRef.current.style.transform = '';
      textInputRef.current.style.transformOrigin = '';
    }
    if (textBackdropRef.current) {
      textBackdropRef.current.style.display = 'none';
      textBackdropRef.current.innerHTML = '';
      textBackdropRef.current.style.transform = '';
      textBackdropRef.current.style.transformOrigin = '';
    }
    hideTextBg();
    updateTextPos(null);
    cleanEmptyMindMapNodes(strokesRef.current!);
    setActiveTool('select');
    updateSelection([]);
    redraw();
    onCommitText?.();
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (activeTool !== 'pan' && activeTool !== 'select') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const sp = getScreenPos(e);
    const wp = screenToWorld(sp.x, sp.y);

    const hit = hitTest(strokesRef.current!, wp.x, wp.y, canvas.getContext('2d') || undefined);
    if (hit === -1 || strokesRef.current![hit].type !== 'text') return;

    e.preventDefault();
    openTextEdit(hit);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (activeTool === 'mindmap') {
      const sp = getScreenPos(e);
      const wp = screenToWorld(sp.x, sp.y);
      const defaultTextColor = activeColorRef.current || swatches[0] || '#1A1A1A';
      const rootNode = createMindMapRoot(wp.x, wp.y, defaultTextColor, strokeSize, settings.defaultMindMapTheme);
      strokesRef.current!.push(rootNode);
      const newIdx = strokesRef.current!.length - 1;
      undoStackRef.current!.push({ type: 'add', idx: newIdx });
      redoStackRef.current!.length = 0;
      persistStrokes();
      redraw();
      openTextEdit(newIdx, true);
      return;
    }
    if (activeTool !== 'text') return;
    const isOneShot = e.ctrlKey || e.metaKey;

    const sp = getScreenPos(e);
    const wp = screenToWorld(sp.x, sp.y);

    const targetFs = currentFontSize || 24;
    const fontSize = targetFs * scaleRef.current!;
    const _fs = targetFs;

    charColorsRef.current = [];
    if (previousTextRef) {
      previousTextRef.current = '';
    }

    const fillMode = nextTextFillModeRef?.current || 'none';
    const isFilledText = fillMode !== 'none';
    const fillBgColor = isFilledText
      ? (textBgColorRef?.current || DEFAULT_TEXT_BG_COLOR)
      : undefined;

    if (fillMode === 'one-shot') {
      onConsumeFilledTextMode?.();
    }

    const baseTextColor = activeColorRef.current || activeColor || swatches[0] || '#1A1A1A';
    const defaultTextColor =
      fillBgColor && isDefaultContrastColor(baseTextColor)
        ? getContrastTextColor(fillBgColor)
        : baseTextColor;
    textCurrentColorRef.current = defaultTextColor;
    setActiveColor(defaultTextColor);

    textInputRef.current!.style.display = 'block';
    textInputRef.current!.style.fontSize = `${fontSize}px`;
    textInputRef.current!.style.width = '120px';
    textInputRef.current!.style.height = 'auto';
    textInputRef.current!.style.transform = '';
    textInputRef.current!.style.transformOrigin = '';
    textInputRef.current!.value = '';

    const textDir = isOneShot ? 'rtl' : 'ltr';

    const newPos: {
      x: number;
      y: number;
      dir: 'ltr' | 'rtl';
      _screenX: number;
      _fontSize: number;
      rotation?: number;
      backgroundColor?: string;
    } = {
      x: wp.x,
      y: wp.y,
      dir: textDir,
      _screenX: sp.x,
      _fontSize: _fs,
      ...(fillBgColor ? { backgroundColor: fillBgColor } : {}),
    };
    updateTextPos(newPos);

    if (textDir === 'rtl') {
      textInputRef.current!.dir = 'rtl';
      textInputRef.current!.style.textAlign = 'right';
      textInputRef.current!.style.left = `${sp.x - 120 + TEXT_BOX_INSET}px`;
    } else {
      textInputRef.current!.dir = 'ltr';
      textInputRef.current!.style.textAlign = 'left';
      textInputRef.current!.style.left = `${sp.x - TEXT_BOX_INSET}px`;
    }

    const lineBoxH = fontSize * 1.5;
    const baselineOffset = (lineBoxH - fontSize) / 2 + fontSize * 0.93 + 3;
    textInputRef.current!.style.top = `${sp.y - baselineOffset}px`;

    autoResizeTextarea(true, newPos);

    setActiveTool('pan');
    if (textInputRef.current) {
      textInputRef.current.focus({ preventScroll: true });
      lastFocusedTimeRef.current = Date.now();
      autoResizeTextarea(false, newPos);
    }
  };

  const handleTextOverlayKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    let editIdx = strokesRef.current!.findIndex(s => s._editing);
    let editingNode = editIdx !== -1 ? (strokesRef.current![editIdx] as TextStroke) : null;
    let isMindMapEditing = editingNode && editingNode.isMindMap;

    if (e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();

      const snapBefore = JSON.parse(JSON.stringify(strokesRef.current));
      const val = textInputRef.current?.value || '';

      if (!editingNode && textPosRef.current && val.trim()) {
        const newNode: TextStroke = {
          type: 'text',
          text: val,
          charColors: charColorsRef.current ? [...charColorsRef.current] : undefined,
          x: textPosRef.current!.x,
          y: textPosRef.current!.y,
          color: textCurrentColorRef.current || swatches[0] || activeColor,
          size: strokeSize,
          fontSize: textPosRef.current!._fontSize || currentFontSize || 24,
          dir: textPosRef.current!.dir,
        };
        strokesRef.current!.push(newNode);
        editIdx = strokesRef.current!.length - 1;
        editingNode = strokesRef.current![editIdx] as TextStroke;
        isMindMapEditing = false;
      }

      if (editingNode && editingNode.type === 'text') {
        const val = textInputRef.current?.value || '';
        editingNode.text = val;
        delete editingNode._editing;

        if (!isMindMapEditing) {
          convertTextToMindMapRoot(editingNode, settings.defaultMindMapTheme);
        }

        undoStackRef.current!.push({ type: 'clear', strokes: snapBefore });
        redoStackRef.current!.length = 0;

        if (e.shiftKey) {
          if (textInputRef.current) textInputRef.current.style.display = 'none';
          if (textBackdropRef.current) textBackdropRef.current.style.display = 'none';
          hideTextBg();
          updateTextPos(null);
          cleanEmptyMindMapNodes(strokesRef.current!);

          const navRes = getMindMapNavigation(editingNode.id!, 'parent', strokesRef.current!);
          setActiveTool('select');
          if (navRes) {
            updateSelection([navRes.index]);
          } else {
            updateSelection([]);
          }
          redraw();
          persistStrokes();
        } else {
          if (textInputRef.current) textInputRef.current.style.display = 'none';
          if (textBackdropRef.current) textBackdropRef.current.style.display = 'none';
          hideTextBg();
          updateTextPos(null);

          const ctx = canvasRef.current?.getContext('2d') || undefined;
          const res = createChildNode(editingNode, strokesRef.current!, ctx);
          persistStrokes();
          redraw();
          openTextEdit(res.index);
        }
      }
      return;
    }

    if (e.key === 'Enter') {
      if (isMindMapEditing && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();

        const val = textInputRef.current?.value || '';
        editingNode!.text = val;
        delete editingNode!._editing;

        if (textInputRef.current) textInputRef.current.style.display = 'none';
        if (textBackdropRef.current) textBackdropRef.current.style.display = 'none';
        hideTextBg();
        updateTextPos(null);

        const ctx = canvasRef.current?.getContext('2d') || undefined;
        const res = createSiblingNode(editingNode!, strokesRef.current!, ctx);
        if (res) {
          undoStackRef.current!.push({ type: 'add', idx: res.index });
          redoStackRef.current!.length = 0;
          persistStrokes();
          redraw();
          openTextEdit(res.index);
        } else {
          cleanEmptyMindMapNodes(strokesRef.current!);
          redraw();
          persistStrokes();
        }
        return;
      }
    }

    if (e.ctrlKey || e.metaKey) {
      if (e.key.toLowerCase() === 's' || e.code === 'KeyS') {
        e.preventDefault();
        commitText();
        onQuickExport?.();
        return;
      }
      if (e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        e.stopPropagation();

        const first3 = swatches.slice(0, 3);
        const curr = textCurrentColorRef.current || activeColorRef.current || first3[0] || '#1A1A1A';
        const currIdx = first3.indexOf(curr);
        const nextIdx = currIdx === -1 ? 0 : (currIdx + 1) % first3.length;
        const nextColor = first3[nextIdx];

        textCurrentColorRef.current = nextColor;
        setActiveColor(nextColor);

        syncTextBackdrop();
        return;
      }
      if (e.key === ']' || e.code === 'BracketRight') {
        e.preventDefault();
        e.stopPropagation();
        onStepFontSize?.('increase');
        return;
      }
      if (e.key === '[' || e.code === 'BracketLeft') {
        e.preventDefault();
        e.stopPropagation();
        onStepFontSize?.('decrease');
        return;
      }
      if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) doRedo();
        else doUndo();
        return;
      }
      if (e.key.toLowerCase() === 'y') {
        e.preventDefault();
        doRedo();
        return;
      }
    }
    if (e.key === 'Escape') {
      const editIdx = strokesRef.current!.findIndex(s => s._editing);
      if (editIdx !== -1) {
        if (editingStrokeSnapshotRef.current) {
          strokesRef.current![editIdx] = { ...editingStrokeSnapshotRef.current };
        } else {
          const s = strokesRef.current![editIdx] as TextStroke;
          if (!s.isMindMap && (!s.text || !s.text.trim())) {
            strokesRef.current!.splice(editIdx, 1);
          }
        }
      }
      strokesRef.current!.forEach(s => delete s._editing);
      if (textInputRef.current) {
        textInputRef.current.style.display = 'none';
        textInputRef.current.style.transform = '';
        textInputRef.current.style.transformOrigin = '';
      }
      if (textBackdropRef.current) {
        textBackdropRef.current.style.display = 'none';
        textBackdropRef.current.style.transform = '';
        textBackdropRef.current.style.transformOrigin = '';
      }
      hideTextBg();
      updateTextPos(null);
      cleanEmptyMindMapNodes(strokesRef.current!);
      redraw();
      textInputRef.current?.blur();
    }
  };

  const handleTextOverlayInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const val = textInputRef.current?.value || '';
    const prevText = previousTextRef?.current ?? '';
    updateCharColorsOnInput(prevText, val);
    if (previousTextRef) {
      previousTextRef.current = val;
    }

    let editIdx = strokesRef.current!.findIndex(s => s._editing);

    // Dynamic Direction Detection based on the first non-whitespace character
    const trimmedVal = val.trim();
    if (trimmedVal.length > 0) {
      const firstChar = trimmedVal.charAt(0);
      const isRtl = /[\u0591-\u07ff\ufb1d\ufb1e\ufe70-\ufeff]/.test(firstChar);
      const dir = isRtl ? 'rtl' : 'ltr';
      
      const currentTextPos = textPosRef.current;
      if (currentTextPos && currentTextPos.dir !== dir) {
        const nextPos = { ...currentTextPos, dir };
        updateTextPos(nextPos);
        
        textInputRef.current!.dir = dir;
        textInputRef.current!.style.textAlign = dir === 'rtl' ? 'right' : 'left';
        
        if (editIdx !== -1) {
          const editingStroke = strokesRef.current![editIdx] as TextStroke;
          editingStroke.dir = dir;
        }
      }
    } else if (val === '') {
      // Completely cleared: reset direction to 'ltr'
      const currentTextPos = textPosRef.current;
      if (currentTextPos && currentTextPos.dir !== 'ltr') {
        const nextPos = { ...currentTextPos, dir: 'ltr' };
        updateTextPos(nextPos);
        
        textInputRef.current!.dir = 'ltr';
        textInputRef.current!.style.textAlign = 'left';
        
        if (editIdx !== -1) {
          const editingStroke = strokesRef.current![editIdx] as TextStroke;
          editingStroke.dir = 'ltr';
        }
      }
    }

    if (editIdx === -1 && textPosRef.current && val.trim()) {
      const newTextStroke: TextStroke = {
        type: 'text',
        text: val,
        charColors: charColorsRef.current ? [...charColorsRef.current] : undefined,
        x: textPosRef.current.x,
        y: textPosRef.current.y,
        color: textCurrentColorRef.current || swatches[0] || activeColor,
        size: strokeSize,
        fontSize: textPosRef.current._fontSize || currentFontSize || 24,
        dir: textPosRef.current.dir as any,
        ...(textPosRef.current.backgroundColor ? { backgroundColor: textPosRef.current.backgroundColor } : {}),
        _editing: true,
      };
      strokesRef.current!.push(newTextStroke);
      editIdx = strokesRef.current!.length - 1;
    } else if (editIdx !== -1) {
      const editingStroke = strokesRef.current![editIdx] as TextStroke;
      editingStroke.text = val;
      editingStroke.charColors = charColorsRef.current ? [...charColorsRef.current] : undefined;
      if (textPosRef.current?.dir) {
        editingStroke.dir = textPosRef.current.dir as any;
      }
    }

    const ctx = canvasRef.current?.getContext('2d') || undefined;

    if (editIdx !== -1) {
      const editingStroke = strokesRef.current![editIdx] as TextStroke;
      const rot = !editingStroke.isMindMap ? (editingStroke.rotation || 0) : 0;

      if (rot && textPosRef.current) {
        const lbNew = getLocalBounds(editingStroke, ctx);
        if (lbNew) {
          const currAnchor = rotatePoint(
            { x: editingStroke.x, y: editingStroke.y },
            getBoundsCenter(lbNew),
            rot
          );
          editingStroke.x += textPosRef.current.x - currAnchor.x;
          editingStroke.y += textPosRef.current.y - currAnchor.y;
        }
      }

      if (editingStroke.isMindMap && editingStroke.mindMapId) {
        layoutMindMapTree(editingStroke.mindMapId, strokesRef.current!, ctx);
      }

      if (settings.preventOverlap !== false) {
        resolveCollisionPushes(strokesRef.current!, [editIdx], ctx);
      }

      if (textPosRef.current) {
        const lbAfter = rot ? getLocalBounds(editingStroke, ctx) : null;
        const nextAnchor =
          rot && lbAfter
            ? rotatePoint({ x: editingStroke.x, y: editingStroke.y }, getBoundsCenter(lbAfter), rot)
            : { x: editingStroke.x, y: editingStroke.y };

        if (textPosRef.current.x !== nextAnchor.x || textPosRef.current.y !== nextAnchor.y) {
          textPosRef.current.x = nextAnchor.x;
          textPosRef.current.y = nextAnchor.y;
          const screenAnchor = worldToScreen(nextAnchor.x, nextAnchor.y);
          textPosRef.current._screenX = screenAnchor.x;
        }
      }
    }

    autoResizeTextarea(false, undefined, e);
    redraw();
  };

  return {
    openTextEdit,
    commitText,
    handleDoubleClick,
    handleCanvasClick,
    handleTextOverlayKeyDown,
    handleTextOverlayInput,
    repositionTextarea,
    autoResizeTextarea,
    forceBlurTextarea,
  };
};
