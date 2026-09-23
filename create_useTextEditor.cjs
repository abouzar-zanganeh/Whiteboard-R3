const fs = require('fs');

const content = `import React, { RefObject } from 'react';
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
import { hitTest } from '../utils/geometry';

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
  swatches: string[];
  settings: any;
  charColorsRef: RefObject<string[]>;
  textCurrentColorRef: RefObject<string | null>;
  syncTextBackdrop: () => void;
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
  textBackdropRef: RefObject<HTMLDivElement | null>;
  textPosRef: RefObject<{ x: number; y: number; dir: 'ltr' | 'rtl'; _screenX: number; _fontSize: number; isMindMap?: boolean } | null>;
  updateTextPos: (pos: any) => void;
  previousTextRef: RefObject<string>;
  editingStrokeSnapshotRef: RefObject<TextStroke | null>;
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
  textBackdropRef,
  textPosRef,
  updateTextPos,
  previousTextRef,
  editingStrokeSnapshotRef,
}: UseTextEditorProps) => {

  const autoResizeTextarea = (
    allowShrink = false,
    customPos?: { x: number; y: number; dir: string; _screenX: number; _fontSize: number; isMindMap?: boolean }
  ) => {
    const ta = textInputRef.current;
    const activePos = customPos || textPosRef.current;
    if (!ta || !activePos) return;

    if (ta.dir !== activePos.dir) {
      ta.dir = activePos.dir;
      ta.style.textAlign = activePos.dir === 'rtl' ? 'right' : 'left';
    }

    const lines = ta.value.split('\\n');
    const tmp = document.createElement('span');
    tmp.style.cssText = \`font:\${ta.style.fontSize}/1.5 "VazirComicSans", sans-serif;white-space:pre;visibility:hidden;position:fixed\`;
    tmp.textContent = lines.reduce((a, b) => (a.length >= b.length ? a : b), '');
    document.body.appendChild(tmp);
    
    const w = allowShrink
      ? Math.max(tmp.offsetWidth + 16, 120)
      : Math.max(tmp.offsetWidth + 16, ta.offsetWidth, 120);
    document.body.removeChild(tmp);

    const sp = worldToScreen(activePos.x, activePos.y);

    if (activePos.dir === 'rtl' && !activePos.isMindMap) {
      ta.style.left = \`\${sp.x - w}px\`;
    } else {
      ta.style.left = \`\${sp.x}px\`;
    }

    ta.style.width = \`\${w}px\`;
    ta.style.height = 'auto';
    ta.style.height = \`\${ta.scrollHeight}px\`;
    syncTextBackdrop();
  };

  const repositionTextarea = () => {
    const ta = textInputRef.current;
    const currentTextPos = textPosRef.current;
    if (!ta || ta.style.display === 'none' || !currentTextPos) return;

    const fontSize = currentTextPos._fontSize * scaleRef.current!;
    const sp = worldToScreen(currentTextPos.x, currentTextPos.y);

    if (currentTextPos.dir === 'rtl' && !currentTextPos.isMindMap) {
      const w = ta.offsetWidth;
      ta.style.left = \`\${sp.x - w}px\`;
    } else {
      ta.style.left = \`\${sp.x}px\`;
    }

    const lineBoxH = fontSize * 1.5;
    const baselineOffset = (lineBoxH - fontSize) / 2 + fontSize * 0.93 + 3;
    ta.style.top = \`\${sp.y - baselineOffset}px\`;
    ta.style.fontSize = \`\${fontSize}px\`;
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
    const screenAnchor = worldToScreen(s.x, s.y);
    const fontSize = s.size * 6 + 10;
    const screenFontSize = fontSize * scaleRef.current!;

    const lineBoxH = screenFontSize * 1.5;
    const baselineOffset = (lineBoxH - screenFontSize) / 2 + screenFontSize * 0.93 + 3;

    charColorsRef.current = s.charColors ? [...s.charColors] : [];
    if (previousTextRef && previousTextRef.current !== undefined) {
      // previousTextRef.current = s.text;
    }

    if (textInputRef.current) {
      textInputRef.current.style.display = 'block';
      textInputRef.current.style.color = 'transparent';
      
      textInputRef.current.style.fontSize = \`\${screenFontSize}px\`;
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
      } = {
        x: s.x,
        y: s.y,
        dir: s.dir || 'ltr',
        _screenX: screenAnchor.x,
        _fontSize: fontSize,
        isMindMap: s.isMindMap,
      };
      updateTextPos(newPos);
      s._editing = true;

      if (s.dir === 'rtl' && !s.isMindMap) {
        textInputRef.current.style.left = \`\${screenAnchor.x - 120}px\`;
      } else {
        textInputRef.current.style.left = \`\${screenAnchor.x}px\`;
      }
      textInputRef.current.style.top = \`\${screenAnchor.y - baselineOffset}px\`;

      textCurrentColorRef.current = s.color;
      setActiveColor(s.color);

      setActiveTool('pan');

      setTimeout(() => {
        if (textInputRef.current) {
          textInputRef.current.focus();
          const len = textInputRef.current.value.length;
          if (selectAll) {
            textInputRef.current.setSelectionRange(0, len);
          } else {
            textInputRef.current.setSelectionRange(len, len);
          }
          autoResizeTextarea(false, newPos);
        }
      }, 50);
    }
  };

  const commitText = () => {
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

        strokesRef.current![editIdx] = {
          ...strokesRef.current![editIdx],
          text: val,
          charColors: charColorsRef.current ? [...charColorsRef.current] : undefined,
          dir: currentTextPos.dir,
          color: strokesRef.current![editIdx].color,
          size: strokesRef.current![editIdx].size,
        } as TextStroke;
        delete strokesRef.current![editIdx]._editing;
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
          dir: currentTextPos.dir,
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
    }
    if (textBackdropRef.current) {
      textBackdropRef.current.style.display = 'none';
      textBackdropRef.current.innerHTML = '';
    }
    updateTextPos(null);
    cleanEmptyMindMapNodes(strokesRef.current!);
    setActiveTool('select');
    updateSelection([]);
    redraw();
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

    const fontSize = (strokeSize * 6 + 10) * scaleRef.current!;
    const _fs = strokeSize * 6 + 10;

    charColorsRef.current = [];

    const defaultTextColor = swatches[0] || '#1A1A1A';
    textCurrentColorRef.current = defaultTextColor;
    setActiveColor(defaultTextColor);

    textInputRef.current!.style.display = 'block';
    textInputRef.current!.style.fontSize = \`\${fontSize}px\`;
    textInputRef.current!.style.width = '120px';
    textInputRef.current!.style.height = 'auto';
    textInputRef.current!.value = '';

    const textDir = isOneShot ? 'rtl' : 'ltr';

    const newPos: {
      x: number;
      y: number;
      dir: 'ltr' | 'rtl';
      _screenX: number;
      _fontSize: number;
    } = {
      x: wp.x,
      y: wp.y,
      dir: textDir,
      _screenX: sp.x,
      _fontSize: _fs,
    };
    updateTextPos(newPos);

    if (textDir === 'rtl') {
      textInputRef.current!.dir = 'rtl';
      textInputRef.current!.style.textAlign = 'right';
      textInputRef.current!.style.left = \`\${sp.x - 120}px\`;
    } else {
      textInputRef.current!.dir = 'ltr';
      textInputRef.current!.style.textAlign = 'left';
      textInputRef.current!.style.left = \`\${sp.x}px\`;
    }

    const lineBoxH = fontSize * 1.5;
    const baselineOffset = (lineBoxH - fontSize) / 2 + fontSize * 0.93 + 3;
    textInputRef.current!.style.top = \`\${sp.y - baselineOffset}px\`;

    autoResizeTextarea(true, newPos);

    setActiveTool('pan');
    setTimeout(() => {
      if (textInputRef.current) {
        textInputRef.current.focus();
        autoResizeTextarea(false, newPos);
      }
    }, 50);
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
      if (textInputRef.current) textInputRef.current.style.display = 'none';
      if (textBackdropRef.current) textBackdropRef.current.style.display = 'none';
      updateTextPos(null);
      cleanEmptyMindMapNodes(strokesRef.current!);
      redraw();
      textInputRef.current?.blur();
    }
  };

  const handleTextOverlayInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const val = textInputRef.current?.value || '';
    if (previousTextRef.current) {
      updateCharColorsOnInput(previousTextRef.current, val);
    }

    let editIdx = strokesRef.current!.findIndex(s => s._editing);

    if (val.length === 1 && editIdx === -1) {
      const isRtl = /[\\u0591-\\u07ff\\ufb1d\\ufb1e\\ufe70-\\ufeff]/.test(val);
      const dir = isRtl ? 'rtl' : 'ltr';
      textInputRef.current!.dir = dir;
      textInputRef.current!.style.textAlign = isRtl ? 'right' : 'left';
      const currentTextPos = textPosRef.current;
      if (currentTextPos) {
        const nextPos = { ...currentTextPos, dir };
        updateTextPos(nextPos);
        if (isRtl && !currentTextPos.isMindMap) {
          const w = textInputRef.current!.offsetWidth;
          textInputRef.current!.style.left = \`\${currentTextPos._screenX - w}px\`;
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
        dir: textPosRef.current.dir as any,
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

      if (editingStroke.isMindMap && editingStroke.mindMapId) {
        layoutMindMapTree(editingStroke.mindMapId, strokesRef.current!, ctx);
      }

      if (settings.preventOverlap !== false) {
        resolveCollisionPushes(strokesRef.current!, [editIdx], ctx);
      }

      if (textPosRef.current) {
        if (textPosRef.current.x !== editingStroke.x || textPosRef.current.y !== editingStroke.y) {
          textPosRef.current.x = editingStroke.x;
          textPosRef.current.y = editingStroke.y;
          const screenAnchor = worldToScreen(editingStroke.x, editingStroke.y);
          textPosRef.current._screenX = screenAnchor.x;
        }
      }
    }

    autoResizeTextarea();
  };

  return {
    openTextEdit,
    commitText,
    handleDoubleClick,
    handleCanvasClick,
    handleTextOverlayKeyDown,
    handleTextOverlayInput,
    repositionTextarea,
    autoResizeTextarea
  };
};
`;
fs.writeFileSync('src/hooks/useTextEditor.ts', content, 'utf8');
