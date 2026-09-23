import React, { useRef } from 'react';
import { Stroke, TextStroke, UndoRedoCommand, Point } from '../types';
import { moveShape } from '../utils/geometry';
import {
  getMindMapNodeBox,
  isMindMapDescendant,
  getAllMindMapSubtreeIds,
  layoutMindMapTree,
  reparentMindMapNode,
  reorderMindMapSibling,
} from '../utils/mindmap';
import { resolveCollisionPushes } from '../utils/collisions';

export interface UseMindMapDragProps {
  mmDropTargetIdRef: React.MutableRefObject<string | null>;
  strokesRef: React.MutableRefObject<Stroke[]>;
  settings: { preventOverlap?: boolean; [key: string]: any };
  undoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  selectedStrokesSnapshotRef: React.MutableRefObject<{ idx: number; stroke: Stroke }[]>;
  boardSnapshotBeforeDragRef?: React.MutableRefObject<Stroke[] | null>;
  getNodeDepth: (nodeId: string, currentMap: Map<string, TextStroke>) => number;
  startSpringAnimation: (items: any[]) => void;
  persistStrokes: () => void;
  redraw: () => void;
}

export function useMindMapDrag({
  mmDropTargetIdRef,
  strokesRef,
  settings,
  undoStackRef,
  redoStackRef,
  selectedStrokesSnapshotRef,
  boardSnapshotBeforeDragRef,
  getNodeDepth,
  startSpringAnimation,
  persistStrokes,
  redraw,
}: UseMindMapDragProps) {

  const updateMindMapDragPreview = ({
    draggedStroke,
    wp,
    dx,
    dy,
    canvas,
    altKey,
  }: {
    draggedStroke: TextStroke;
    wp: Point;
    dx: number;
    dy: number;
    canvas: HTMLCanvasElement;
    altKey: boolean;
  }) => {
    let foundDropTarget: string | null = null;
    const ctx = canvas.getContext('2d');
    const strokeMap = new Map<string, TextStroke>();

    strokesRef.current.forEach(s => {
      if (s.type === 'text' && s.id && s.isMindMap) {
        strokeMap.set(s.id, s as TextStroke);
      }
    });

    for (const [sId, sNode] of strokeMap.entries()) {
      if (sId === draggedStroke.id) continue;
      if (isMindMapDescendant(draggedStroke.id, sId, strokeMap)) continue;

      const box = getMindMapNodeBox(sNode, ctx);
      const margin = altKey ? 30 : 14;
      if (
        wp.x >= box.x - margin &&
        wp.x <= box.x + box.w + margin &&
        wp.y >= box.y - margin &&
        wp.y <= box.y + box.h + margin
      ) {
        foundDropTarget = sId;
        break;
      }
    }

    mmDropTargetIdRef.current = foundDropTarget;

    if (draggedStroke.isRoot) {
      selectedStrokesSnapshotRef.current.forEach(({ idx, stroke }) => {
        strokesRef.current[idx] = JSON.parse(JSON.stringify(stroke));
        moveShape(strokesRef.current[idx], dx, dy);
      });
      layoutMindMapTree(draggedStroke.id, strokesRef.current, ctx);
    } else {
      const subtreeIds = new Set(getAllMindMapSubtreeIds(draggedStroke.id, strokesRef.current));
      strokesRef.current.forEach((s, sIdx) => {
        if (s.type === 'text' && (s as TextStroke).id && subtreeIds.has((s as TextStroke).id!)) {
          let snap = selectedStrokesSnapshotRef.current.find(item => item.idx === sIdx);
          if (!snap) {
            snap = { idx: sIdx, stroke: JSON.parse(JSON.stringify(s)) };
            selectedStrokesSnapshotRef.current.push(snap);
          }
          strokesRef.current[sIdx] = JSON.parse(JSON.stringify(snap.stroke));
          moveShape(strokesRef.current[sIdx], dx, dy);
        }
      });
    }
  };

  const finalizeMindMapDrag = ({
    draggedStroke,
    canvas,
    isDuplicatingRef,
    ctrlPressedAtDownRef,
    hasDuplicatedRef,
    strokesSnapshotBeforeDuplicationRef,
    selOverlappingCandidatesRef,
  }: {
    draggedStroke: TextStroke;
    canvas: HTMLCanvasElement;
    isDuplicatingRef: React.MutableRefObject<boolean>;
    ctrlPressedAtDownRef: React.MutableRefObject<boolean>;
    hasDuplicatedRef: React.MutableRefObject<boolean>;
    strokesSnapshotBeforeDuplicationRef: React.MutableRefObject<Stroke[] | null>;
    selOverlappingCandidatesRef: React.MutableRefObject<number[]>;
  }): boolean => {
    const dropTargetId = mmDropTargetIdRef.current;
    mmDropTargetIdRef.current = null;

    const ctx = canvas.getContext('2d');

    const startPositions = new Map<string, { x: number; y: number }>();
    strokesRef.current.forEach(s => {
      if (s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).id) {
        startPositions.set((s as TextStroke).id!, { x: s.x, y: s.y });
      }
    });

    if (dropTargetId) {
      const beforeStrokes = boardSnapshotBeforeDragRef?.current || strokesRef.current.map((s, idx) => {
        const snap = selectedStrokesSnapshotRef.current.find(item => item.idx === idx);
        return snap ? snap.stroke : s;
      });

      reparentMindMapNode(draggedStroke.id!, dropTargetId, strokesRef.current, ctx);
      if (settings.preventOverlap !== false) {
        resolveCollisionPushes(strokesRef.current, [], ctx);
      }

      undoStackRef.current.push({
        type: 'clear',
        strokes: JSON.parse(JSON.stringify(beforeStrokes)),
      });
      redoStackRef.current.length = 0;
    } else if (!draggedStroke.isRoot && draggedStroke.parentId) {
      const strokeMap = new Map<string, TextStroke>();
      strokesRef.current.forEach(s => {
        if (s.type === 'text' && s.id && s.isMindMap) strokeMap.set(s.id, s as TextStroke);
      });
      const parentNode = strokeMap.get(draggedStroke.parentId);

      if (parentNode && parentNode.childIds && parentNode.childIds.length > 1) {
        let closestSiblingId: string | null = null;
        let minDist = Infinity;
        let place: 'before' | 'after' = 'after';

        const dBox = getMindMapNodeBox(draggedStroke, ctx);
        const dCenterY = dBox.y + dBox.h / 2;

        parentNode.childIds.forEach(cId => {
          if (cId === draggedStroke.id) return;
          const siblingNode = strokeMap.get(cId);
          if (!siblingNode) return;
          const sBox = getMindMapNodeBox(siblingNode, ctx);
          const sCenterY = sBox.y + sBox.h / 2;
          const dist = Math.abs(dCenterY - sCenterY);
          if (dist < minDist) {
            minDist = dist;
            closestSiblingId = cId;
            place = dCenterY < sCenterY ? 'before' : 'after';
          }
        });

        if (closestSiblingId) {
          const beforeStrokes = boardSnapshotBeforeDragRef?.current || strokesRef.current.map((s, idx) => {
            const snap = selectedStrokesSnapshotRef.current.find(item => item.idx === idx);
            return snap ? snap.stroke : s;
          });
          reorderMindMapSibling(draggedStroke.id!, closestSiblingId, place, strokesRef.current, ctx);
          if (settings.preventOverlap !== false) {
            resolveCollisionPushes(strokesRef.current, [], ctx);
          }
          undoStackRef.current.push({
            type: 'clear',
            strokes: JSON.parse(JSON.stringify(beforeStrokes)),
          });
          redoStackRef.current.length = 0;
        } else {
          if (draggedStroke.mindMapId) {
            layoutMindMapTree(draggedStroke.mindMapId, strokesRef.current, ctx);
          }
        }
      } else {
        if (draggedStroke.mindMapId) {
          layoutMindMapTree(draggedStroke.mindMapId, strokesRef.current, ctx);
        }
      }
    } else if (draggedStroke.isRoot && draggedStroke.mindMapId) {
      layoutMindMapTree(draggedStroke.mindMapId, strokesRef.current, ctx);
    }

    const currentMap = new Map<string, TextStroke>();
    strokesRef.current.forEach(s => {
      if (s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).id) {
        currentMap.set((s as TextStroke).id!, s as TextStroke);
      }
    });

    const springItems: {
      id: string;
      stroke: TextStroke;
      currentX: number;
      currentY: number;
      targetX: number;
      targetY: number;
      vx: number;
      vy: number;
      depth: number;
      settled: boolean;
    }[] = [];

    startPositions.forEach((startPos, id) => {
      const node = currentMap.get(id);
      if (node) {
        const targetX = node.x;
        const targetY = node.y;
        const dist = Math.hypot(targetX - startPos.x, targetY - startPos.y);
        if (dist > 0.5) {
          const depth = getNodeDepth(id, currentMap);
          springItems.push({
            id,
            stroke: node,
            currentX: startPos.x,
            currentY: startPos.y,
            targetX,
            targetY,
            vx: 0,
            vy: 0,
            depth,
            settled: false,
          });
          node.x = startPos.x;
          node.y = startPos.y;
        }
      }
    });

    isDuplicatingRef.current = false;
    ctrlPressedAtDownRef.current = false;
    hasDuplicatedRef.current = false;
    strokesSnapshotBeforeDuplicationRef.current = null;
    selectedStrokesSnapshotRef.current = [];
    selOverlappingCandidatesRef.current = [];

    if (springItems.length > 0) {
      startSpringAnimation(springItems);
    } else {
      persistStrokes();
      redraw();
    }

    return true;
  };

  return {
    mmDropTargetIdRef,
    updateMindMapDragPreview,
    finalizeMindMapDrag,
  };
}
