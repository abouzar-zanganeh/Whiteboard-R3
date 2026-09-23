import React, { useRef, useCallback, useEffect } from 'react';
import { Stroke, TextStroke, ImageStroke, UndoRedoCommand, ToolType } from '../types';
import { getBounds, moveShape } from '../utils/geometry';
import {
  getAllMindMapSubtreeIds,
  exportMindMapToMarkdown,
  generateNodeId,
  layoutMindMapTree,
  importMarkdownToMindMap,
} from '../utils/mindmap';
import { AppSettings } from '../utils/settings';

export interface UseClipboardProps {
  strokesRef: React.MutableRefObject<Stroke[]>;
  selectedIndicesRef: React.MutableRefObject<number[]>;
  undoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  viewport: { w: number; h: number };
  panXRef: React.MutableRefObject<number>;
  panYRef: React.MutableRefObject<number>;
  scaleRef: React.MutableRefObject<number>;
  activeTool: ToolType;
  activeColorRef: React.MutableRefObject<string>;
  strokeSize: number;
  settings: AppSettings;
  updateSelection: (indices: number[]) => void;
  redraw: () => void;
  persistStrokes: () => void;
  triggerToast: (msg: string) => void;
  handleClearAction: () => void;
}

export function useClipboard({
  strokesRef,
  selectedIndicesRef,
  undoStackRef,
  redoStackRef,
  canvasRef,
  viewport,
  panXRef,
  panYRef,
  scaleRef,
  activeTool,
  activeColorRef,
  strokeSize,
  settings,
  updateSelection,
  redraw,
  persistStrokes,
  triggerToast,
  handleClearAction,
}: UseClipboardProps) {
  const clipboardRef = useRef<{ strokes: Stroke[]; copiedAt: number } | null>(null);
  const externalClipboardActivityRef = useRef<boolean>(false);

  // Track window blur/focus to know when user might have copied externally (e.g. Snipping Tool / external app)
  useEffect(() => {
    const handleBlur = () => {
      externalClipboardActivityRef.current = true;
    };
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  const pasteImageBlob = useCallback(async (blob: Blob, targetWorldPos?: { x: number; y: number }): Promise<boolean> => {
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = reject;
        img.src = dataUrl;
      });

      if (!dimensions.width || !dimensions.height) {
        return false;
      }

      const snap = JSON.parse(JSON.stringify(strokesRef.current));
      undoStackRef.current.push({ type: 'clear', strokes: snap });
      redoStackRef.current.length = 0;

      // Scale to comfortably fit within 75% of current viewport size if larger
      const maxW = Math.max(200, (viewport.w * 0.75) / scaleRef.current);
      const maxH = Math.max(200, (viewport.h * 0.75) / scaleRef.current);
      let renderW = dimensions.width;
      let renderH = dimensions.height;

      if (renderW > maxW || renderH > maxH) {
        const factor = Math.min(maxW / renderW, maxH / renderH);
        renderW = Math.round(renderW * factor);
        renderH = Math.round(renderH * factor);
      }

      let posX: number;
      let posY: number;

      if (targetWorldPos) {
        posX = targetWorldPos.x;
        posY = targetWorldPos.y;
      } else {
        const cx = (viewport.w / 2 - panXRef.current) / scaleRef.current;
        const cy = (viewport.h / 2 - panYRef.current) / scaleRef.current;
        posX = cx - renderW / 2;
        posY = cy - renderH / 2;
      }

      const imageStroke: ImageStroke = {
        type: 'image',
        id: 'img_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9),
        x: posX,
        y: posY,
        w: renderW,
        h: renderH,
        src: dataUrl,
        naturalWidth: dimensions.width,
        naturalHeight: dimensions.height,
        aspectRatio: dimensions.width / dimensions.height,
        color: '#000000',
        size: 2,
      };

      strokesRef.current.push(imageStroke);
      const newIdx = strokesRef.current.length - 1;
      updateSelection([newIdx]);
      redraw();
      persistStrokes();
      triggerToast('Pasted image onto canvas');
      return true;
    } catch (err) {
      console.warn('Failed to parse or paste image blob:', err);
      return false;
    }
  }, [
    strokesRef,
    undoStackRef,
    redoStackRef,
    viewport,
    panXRef,
    panYRef,
    scaleRef,
    updateSelection,
    redraw,
    persistStrokes,
    triggerToast,
  ]);

  const doCopy = useCallback(async () => {
    const selectedIndices = [...selectedIndicesRef.current].sort((a, b) => a - b);
    if (selectedIndices.length === 0) return;

    const strokeIndicesToCopy = new Set<number>(selectedIndices);

    // Expand to include all Mind Map subtree descendants for any selected Mind Map nodes
    selectedIndices.forEach(idx => {
      const s = strokesRef.current[idx];
      if (s && s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).id) {
        const subtreeIds = getAllMindMapSubtreeIds((s as TextStroke).id!, strokesRef.current);
        subtreeIds.forEach(id => {
          const subIdx = strokesRef.current.findIndex(st => st.type === 'text' && (st as TextStroke).id === id);
          if (subIdx !== -1) strokeIndicesToCopy.add(subIdx);
        });
      }
    });

    const sortedCopyIndices = Array.from(strokeIndicesToCopy).sort((a, b) => a - b);
    const strokesToCopy = sortedCopyIndices.map(i => strokesRef.current[i]).filter(Boolean);

    if (strokesToCopy.length === 0) return;

    const copiedStrokesCloned: Stroke[] = JSON.parse(JSON.stringify(strokesToCopy));

    clipboardRef.current = {
      strokes: copiedStrokesCloned,
      copiedAt: Date.now(),
    };
    // Internal copy is authoritative until next blur/external copy
    externalClipboardActivityRef.current = false;

    // System clipboard formatting
    let systemText = '';
    const mmRoots = copiedStrokesCloned.filter(s => s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).isRoot);
    if (mmRoots.length > 0) {
      systemText = mmRoots.map(r => exportMindMapToMarkdown((r as TextStroke).id!, copiedStrokesCloned)).join('\n\n');
    } else {
      const textItems = copiedStrokesCloned.filter(s => s.type === 'text').map(s => (s as TextStroke).text);
      if (textItems.length > 0) {
        systemText = textItems.join('\n');
      }
    }

    if (systemText) {
      try {
        await navigator.clipboard.writeText(systemText);
      } catch (e) {
        console.warn('Clipboard write failed:', e);
      }
    }

    triggerToast(`Copied ${copiedStrokesCloned.length} item${copiedStrokesCloned.length > 1 ? 's' : ''}`);
  }, [selectedIndicesRef, strokesRef, triggerToast]);

  const doCut = useCallback(async () => {
    if (selectedIndicesRef.current.length === 0) return;
    await doCopy();
    handleClearAction();
  }, [selectedIndicesRef, doCopy, handleClearAction]);

  // Helper to paste internal whiteboard strokes
  const pasteInternalStrokes = useCallback((targetWorldPos?: { x: number; y: number }): boolean => {
    if (!clipboardRef.current || clipboardRef.current.strokes.length === 0) {
      return false;
    }

    const before = JSON.parse(JSON.stringify(strokesRef.current));
    const rawStrokesToPaste: Stroke[] = JSON.parse(JSON.stringify(clipboardRef.current.strokes));

    let dx = 25;
    let dy = 25;

    if (targetWorldPos) {
      let minX = Infinity;
      let minY = Infinity;
      const ctx = canvasRef.current?.getContext('2d') || null;
      rawStrokesToPaste.forEach(s => {
        const b = getBounds(s, ctx);
        if (b) {
          if (b.x < minX) minX = b.x;
          if (b.y < minY) minY = b.y;
        }
      });
      if (minX !== Infinity && minY !== Infinity) {
        dx = targetWorldPos.x - minX;
        dy = targetWorldPos.y - minY;
      }
    }

    // Remap mindmap node IDs
    const idMap = new Map<string, string>();
    const mmNodes = rawStrokesToPaste.filter(s => s.type === 'text' && (s as TextStroke).isMindMap) as TextStroke[];

    mmNodes.forEach(node => {
      if (node.id) {
        idMap.set(node.id, generateNodeId());
      }
    });

    // Remap group IDs
    const groupMap = new Map<string, string>();

    const pastedStrokes: Stroke[] = rawStrokesToPaste.map(s => {
      const copy: Stroke = JSON.parse(JSON.stringify(s));

      if (copy.groupId) {
        if (!groupMap.has(copy.groupId)) {
          groupMap.set(copy.groupId, 'grp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9));
        }
        copy.groupId = groupMap.get(copy.groupId);
      }

      moveShape(copy, dx, dy);
      return copy;
    });

    // Update mindmap properties using idMap
    const pastedMMNodes = pastedStrokes.filter(s => s.type === 'text' && (s as TextStroke).isMindMap) as TextStroke[];
    const oldNodeIdsInBatch = new Set(mmNodes.map(n => n.id!));

    pastedMMNodes.forEach(node => {
      const oldId = node.id;
      if (oldId && idMap.has(oldId)) {
        const newId = idMap.get(oldId)!;
        const oldNode = mmNodes.find(n => n.id === oldId);

        if (oldNode) {
          node.id = newId;

          const parentWasInBatch = oldNode.parentId && oldNodeIdsInBatch.has(oldNode.parentId);

          if (!parentWasInBatch) {
            node.isRoot = true;
            node.parentId = undefined;
            node.mindMapId = newId;
          } else {
            node.parentId = idMap.get(oldNode.parentId!);
          }

          if (oldNode.childIds) {
            node.childIds = oldNode.childIds
              .map(cid => idMap.get(cid))
              .filter((cid): cid is string => !!cid);
          } else {
            node.childIds = [];
          }
        }
      }
    });

    // Propagate mindMapId down to children for newly created roots
    pastedMMNodes.forEach(node => {
      if (node.isRoot && node.id) {
        const setSubtreeMindMapId = (nId: string, rootMindMapId: string) => {
          const child = pastedMMNodes.find(n => n.id === nId);
          if (child) {
            child.mindMapId = rootMindMapId;
            if (child.childIds) {
              child.childIds.forEach(cid => setSubtreeMindMapId(cid, rootMindMapId));
            }
          }
        };
        if (node.childIds) {
          node.childIds.forEach(cid => setSubtreeMindMapId(cid, node.id!));
        }
      }
    });

    const newIndices: number[] = [];
    pastedStrokes.forEach(s => {
      strokesRef.current.push(s);
      newIndices.push(strokesRef.current.length - 1);
    });

    // Re-layout pasted mindmaps
    const ctx = canvasRef.current?.getContext('2d') || null;
    pastedMMNodes.forEach(node => {
      if (node.isRoot && node.id) {
        layoutMindMapTree(node.id, strokesRef.current, ctx);
      }
    });

    undoStackRef.current.push({
      type: 'clear',
      strokes: before,
    });
    redoStackRef.current.length = 0;

    clipboardRef.current = {
      strokes: pastedStrokes,
      copiedAt: Date.now(),
    };

    updateSelection(newIndices);
    redraw();
    persistStrokes();
    triggerToast(`Pasted ${pastedStrokes.length} item${pastedStrokes.length > 1 ? 's' : ''}`);
    return true;
  }, [
    strokesRef,
    canvasRef,
    undoStackRef,
    redoStackRef,
    updateSelection,
    redraw,
    persistStrokes,
    triggerToast,
  ]);

  const doPaste = useCallback(async (targetWorldPos?: { x: number; y: number }, clipboardEvent?: ClipboardEvent) => {
    // 1. Direct Inspection of native ClipboardEvent payload (e.g. from Windows+V, right-click paste, or OS paste events)
    if (clipboardEvent?.clipboardData?.items) {
      const items = clipboardEvent.clipboardData.items;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            const handled = await pasteImageBlob(file, targetWorldPos);
            if (handled) return;
          }
        }
      }
    }

    // 2. Direct Inspection of OS Clipboard for Image Blob (Snipping Tool, copied image, Windows+V)
    // Internal canvas strokes are NEVER stored in the OS clipboard as image blobs.
    // If the OS clipboard contains an image, it was explicitly created/chosen by the user.
    try {
      if (navigator.clipboard && navigator.clipboard.read) {
        const clipboardItems = await navigator.clipboard.read();
        for (const item of clipboardItems) {
          const imageType = item.types.find(t => t.startsWith('image/'));
          if (imageType) {
            const blob = await item.getType(imageType);
            if (blob) {
              const handled = await pasteImageBlob(blob, targetWorldPos);
              if (handled) {
                return;
              }
            }
          }
        }
      }
    } catch (clipboardErr) {
      // Non-blocking: standard permissions or format rejection, proceed to next options
      console.warn('System clipboard image inspection skipped or denied:', clipboardErr);
    }

    // 3. If no image is present in the OS clipboard, check internal whiteboard strokes
    const hasInternalStrokes = !!(clipboardRef.current && clipboardRef.current.strokes.length > 0);
    if (hasInternalStrokes) {
      if (pasteInternalStrokes(targetWorldPos)) {
        return;
      }
    }

    // 4. System text paste fallback (plain text, markdown outline, or Mind Map)
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim().length > 0) {
        const snap = JSON.parse(JSON.stringify(strokesRef.current));
        undoStackRef.current.push({ type: 'clear', strokes: snap });
        redoStackRef.current.length = 0;

        const ctx = canvasRef.current?.getContext('2d') || null;
        const startX = targetWorldPos ? targetWorldPos.x : (viewport.w / 2 - panXRef.current) / scaleRef.current;
        const startY = targetWorldPos ? targetWorldPos.y : (viewport.h / 2 - panYRef.current) / scaleRef.current;

        const isMarkdownOutline = text.includes('\n') || text.trim().startsWith('-') || text.trim().startsWith('*') || activeTool === 'mindmap';

        if (isMarkdownOutline) {
          const newRoot = importMarkdownToMindMap(
            text,
            startX,
            startY,
            activeColorRef.current,
            strokeSize,
            strokesRef.current,
            ctx,
            settings.defaultMindMapTheme
          );
          if (newRoot) {
            redraw();
            persistStrokes();
            triggerToast('Pasted Mind Map from clipboard text');
            externalClipboardActivityRef.current = false;
            return;
          }
        }

        const textStroke: TextStroke = {
          type: 'text',
          text: text.trim(),
          x: startX,
          y: startY,
          dir: 'ltr',
          color: activeColorRef.current,
          size: strokeSize,
        };
        strokesRef.current.push(textStroke);
        const newIdx = strokesRef.current.length - 1;
        updateSelection([newIdx]);
        redraw();
        persistStrokes();
        triggerToast('Pasted text from clipboard');
        externalClipboardActivityRef.current = false;
      }
    } catch (err) {
      console.warn('System clipboard read failed:', err);
    }
  }, [
    pasteInternalStrokes,
    pasteImageBlob,
    strokesRef,
    undoStackRef,
    redoStackRef,
    canvasRef,
    viewport,
    panXRef,
    panYRef,
    scaleRef,
    activeTool,
    activeColorRef,
    strokeSize,
    settings,
    updateSelection,
    redraw,
    persistStrokes,
    triggerToast,
  ]);

  const doDuplicate = useCallback(async () => {
    if (selectedIndicesRef.current.length === 0) return;
    await doCopy();
    await doPaste();
  }, [selectedIndicesRef, doCopy, doPaste]);

  return {
    clipboardRef,
    pasteImageBlob,
    doCopy,
    doCut,
    doPaste,
    doDuplicate,
  };
}
