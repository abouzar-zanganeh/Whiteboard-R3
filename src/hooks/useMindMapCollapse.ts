import { RefObject, MutableRefObject, useRef, useEffect, useCallback } from 'react';
import { Stroke, TextStroke, UndoRedoCommand, Point, MindMapAnimNode } from '../types';
import {
  isMindMapNodeHidden,
  isPointInMindMapCollapseToggle,
  getMindMapNodeBox,
  getAllMindMapSubtreeIds,
  layoutMindMapTree,
} from '../utils/mindmap';
import { getNodeDepth } from './useSpringPhysics';

export interface UseMindMapCollapseOptions {
  strokesRef: MutableRefObject<Stroke[]>;
  selectedIndicesRef: MutableRefObject<number[]>;
  undoStackRef: MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: MutableRefObject<UndoRedoCommand[]>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  updateSelection: (indices: number[]) => void;
  redraw: () => void;
  persistStrokes: () => void;
}

/**
 * Custom hook managing organic, animated mind map branch collapse and expansion operations.
 */
export function useMindMapCollapse({
  strokesRef,
  selectedIndicesRef,
  undoStackRef,
  redoStackRef,
  canvasRef,
  updateSelection,
  redraw,
  persistStrokes,
}: UseMindMapCollapseOptions) {
  const collapseAnimFrameRef = useRef<number | null>(null);
  const collapseAnimNodesRef = useRef<Map<string, MindMapAnimNode>>(new Map());

  const redrawRef = useRef(redraw);
  const persistStrokesRef = useRef(persistStrokes);
  const updateSelectionRef = useRef(updateSelection);

  useEffect(() => {
    redrawRef.current = redraw;
  }, [redraw]);

  useEffect(() => {
    persistStrokesRef.current = persistStrokes;
  }, [persistStrokes]);

  useEffect(() => {
    updateSelectionRef.current = updateSelection;
  }, [updateSelection]);

  // Clean up any pending animation frame on unmount
  useEffect(() => {
    return () => {
      if (collapseAnimFrameRef.current !== null) {
        cancelAnimationFrame(collapseAnimFrameRef.current);
      }
    };
  }, []);

  /**
   * Immediately stops any running collapse/expand animation and snaps nodes to their target positions.
   */
  const stopCollapseAnimation = useCallback((snapToTarget = true) => {
    if (collapseAnimFrameRef.current !== null) {
      cancelAnimationFrame(collapseAnimFrameRef.current);
      collapseAnimFrameRef.current = null;
    }

    if (collapseAnimNodesRef.current.size > 0) {
      if (snapToTarget) {
        const strokeMap = new Map<string, TextStroke>();
        strokesRef.current.forEach(s => {
          if (s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).id) {
            strokeMap.set((s as TextStroke).id!, s as TextStroke);
          }
        });

        collapseAnimNodesRef.current.forEach(anim => {
          const node = strokeMap.get(anim.id);
          if (node) {
            node.x = anim.targetX;
            node.y = anim.targetY;
          }
        });
      }
      collapseAnimNodesRef.current = new Map();
      const newSelected = selectedIndicesRef.current.filter(
        idx => !isMindMapNodeHidden(strokesRef.current[idx], strokesRef.current)
      );
      updateSelectionRef.current(newSelected);
      redrawRef.current();
    }
  }, [strokesRef, selectedIndicesRef]);

  /**
   * Toggles the collapsed state for a specific mind map node ID with smooth spring physics & blossom animation.
   */
  const toggleCollapseForNode = (nodeId: string) => {
    stopCollapseAnimation(true);

    const strokeMap = new Map<string, TextStroke>();
    strokesRef.current.forEach(s => {
      if (s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).id) {
        strokeMap.set((s as TextStroke).id!, s as TextStroke);
      }
    });

    const parentNode = strokeMap.get(nodeId);
    if (!parentNode || !parentNode.childIds || parentNode.childIds.length === 0) return;

    // Record previous strokes for undo/redo
    const snap = JSON.parse(JSON.stringify(strokesRef.current));
    undoStackRef.current.push({ type: 'clear', strokes: snap });
    redoStackRef.current.length = 0;

    // Record start positions of all nodes in this mind map tree
    const startPositions = new Map<string, { x: number; y: number }>();
    strokeMap.forEach((s, id) => {
      if (s.mindMapId === parentNode.mindMapId) {
        startPositions.set(id, { x: s.x, y: s.y });
      }
    });

    const ctx = canvasRef.current?.getContext('2d');
    const pBox = getMindMapNodeBox(parentNode, ctx);
    const originX = pBox.x + pBox.w;
    const originY = pBox.y + pBox.h / 2;

    const willCollapse = !parentNode.isCollapsed;
    const animMap = new Map<string, MindMapAnimNode>();

    if (willCollapse) {
      // Find all currently visible descendants before collapsing
      const allSubtreeIds = getAllMindMapSubtreeIds(nodeId, strokesRef.current).filter(id => id !== nodeId);
      const activeDescendantIds = allSubtreeIds.filter(id => {
        const n = strokeMap.get(id);
        return n && !isMindMapNodeHidden(n, strokesRef.current, strokeMap);
      });

      // Toggle state and recalculate tree layout
      parentNode.isCollapsed = true;
      if (parentNode.mindMapId) {
        layoutMindMapTree(parentNode.mindMapId, strokesRef.current, ctx);
      }

      // 1. Descendants retract toward parent anchor
      activeDescendantIds.forEach(id => {
        const sPos = startPositions.get(id) || { x: originX, y: originY };
        const depth = getNodeDepth(id, strokeMap);
        animMap.set(id, {
          id,
          currentX: sPos.x,
          currentY: sPos.y,
          scale: 1.0,
          opacity: 1.0,
          startX: sPos.x,
          startY: sPos.y,
          targetX: originX,
          targetY: originY,
          startScale: 1.0,
          targetScale: 0.0,
          startOpacity: 1.0,
          targetOpacity: 0.0,
          depth,
          isCollapsing: true,
        });
      });

      // 2. Siblings & adjacent branches glide smoothly to close the gap
      strokeMap.forEach((node, id) => {
        if (activeDescendantIds.includes(id) || node.mindMapId !== parentNode.mindMapId) return;
        const sPos = startPositions.get(id);
        if (!sPos) return;
        const dist = Math.hypot(node.x - sPos.x, node.y - sPos.y);
        if (dist > 0.5) {
          const depth = getNodeDepth(id, strokeMap);
          animMap.set(id, {
            id,
            currentX: sPos.x,
            currentY: sPos.y,
            scale: 1.0,
            opacity: 1.0,
            startX: sPos.x,
            startY: sPos.y,
            targetX: node.x,
            targetY: node.y,
            startScale: 1.0,
            targetScale: 1.0,
            startOpacity: 1.0,
            targetOpacity: 1.0,
            depth,
            isCollapsing: false,
          });
          node.x = sPos.x;
          node.y = sPos.y;
        }
      });
    } else {
      // Expanding: toggle state and recalculate tree layout
      parentNode.isCollapsed = false;
      if (parentNode.mindMapId) {
        layoutMindMapTree(parentNode.mindMapId, strokesRef.current, ctx);
      }

      // Find all descendants that are now visible
      const allSubtreeIds = getAllMindMapSubtreeIds(nodeId, strokesRef.current).filter(id => id !== nodeId);
      const activeDescendantIds = allSubtreeIds.filter(id => {
        const n = strokeMap.get(id);
        return n && !isMindMapNodeHidden(n, strokesRef.current, strokeMap);
      });

      // 1. Descendants bloom outward from parent anchor
      activeDescendantIds.forEach(id => {
        const node = strokeMap.get(id)!;
        const targetX = node.x;
        const targetY = node.y;
        const depth = getNodeDepth(id, strokeMap);
        animMap.set(id, {
          id,
          currentX: originX,
          currentY: originY,
          scale: 0.1,
          opacity: 0.0,
          startX: originX,
          startY: originY,
          targetX,
          targetY,
          startScale: 0.1,
          targetScale: 1.0,
          startOpacity: 0.0,
          targetOpacity: 1.0,
          depth,
          isCollapsing: false,
        });
        node.x = originX;
        node.y = originY;
      });

      // 2. Siblings & adjacent branches glide to open up space
      strokeMap.forEach((node, id) => {
        if (activeDescendantIds.includes(id) || node.mindMapId !== parentNode.mindMapId) return;
        const sPos = startPositions.get(id);
        if (!sPos) return;
        const dist = Math.hypot(node.x - sPos.x, node.y - sPos.y);
        if (dist > 0.5) {
          const depth = getNodeDepth(id, strokeMap);
          animMap.set(id, {
            id,
            currentX: sPos.x,
            currentY: sPos.y,
            scale: 1.0,
            opacity: 1.0,
            startX: sPos.x,
            startY: sPos.y,
            targetX: node.x,
            targetY: node.y,
            startScale: 1.0,
            targetScale: 1.0,
            startOpacity: 1.0,
            targetOpacity: 1.0,
            depth,
            isCollapsing: false,
          });
          node.x = sPos.x;
          node.y = sPos.y;
        }
      });
    }

    runAnimation(animMap, strokeMap, 240);
  };

  /**
   * Internal reusable runner for mind map tree animations (collapsing, expanding, or blossoming).
   */
  const runAnimation = (
    animMap: Map<string, MindMapAnimNode>,
    strokeMap: Map<string, TextStroke>,
    duration = 260
  ) => {
    if (animMap.size === 0) {
      redrawRef.current();
      persistStrokesRef.current();
      return;
    }

    collapseAnimNodesRef.current = animMap;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1.0, elapsed / duration);

      animMap.forEach(anim => {
        const node = strokeMap.get(anim.id);
        if (!node) return;

        // Depth & sequence stagger factor for wave blossom effect
        const stagger = Math.min(0.35, anim.depth * 0.06);
        const tAdj = Math.max(0, Math.min(1, (t - stagger) / (1 - stagger)));

        if (anim.isCollapsing) {
          // Accelerate inward toward parent anchor
          const easeIn = Math.pow(tAdj, 2.4);
          anim.currentX = anim.startX + (anim.targetX - anim.startX) * easeIn;
          anim.currentY = anim.startY + (anim.targetY - anim.startY) * easeIn;
          anim.scale = Math.max(0, 1.0 - Math.pow(tAdj, 1.8));
          anim.opacity = Math.max(0, 1.0 - Math.pow(tAdj, 1.4));
          node.x = anim.currentX;
          node.y = anim.currentY;
        } else if (anim.startScale < 0.5) {
          // Blooming outward with smooth cubic ease
          const easeOut = 1 - Math.pow(1 - tAdj, 3);
          anim.currentX = anim.startX + (anim.targetX - anim.startX) * easeOut;
          anim.currentY = anim.startY + (anim.targetY - anim.startY) * easeOut;
          anim.scale = anim.startScale + (anim.targetScale - anim.startScale) * easeOut;
          anim.opacity = Math.min(1.0, tAdj * 2.0);
          node.x = anim.currentX;
          node.y = anim.currentY;
        } else {
          // Sibling glide translation
          const easeOut = 1 - Math.pow(1 - tAdj, 3);
          anim.currentX = anim.startX + (anim.targetX - anim.startX) * easeOut;
          anim.currentY = anim.startY + (anim.targetY - anim.startY) * easeOut;
          node.x = anim.currentX;
          node.y = anim.currentY;
        }
      });

      redrawRef.current();

      if (t >= 1.0) {
        // Snap to final resting targets
        animMap.forEach(anim => {
          const node = strokeMap.get(anim.id);
          if (node) {
            node.x = anim.targetX;
            node.y = anim.targetY;
          }
        });
        collapseAnimNodesRef.current = new Map();
        collapseAnimFrameRef.current = null;

        const newSelected = selectedIndicesRef.current.filter(
          idx => !isMindMapNodeHidden(strokesRef.current[idx], strokesRef.current)
        );
        updateSelectionRef.current(newSelected);
        redrawRef.current();
        persistStrokesRef.current();
      } else {
        collapseAnimFrameRef.current = requestAnimationFrame(animate);
      }
    };

    collapseAnimFrameRef.current = requestAnimationFrame(animate);
  };

  /**
   * Animates newly created child nodes blossoming outward from their parent node anchor,
   * while existing sibling/subtree branches glide smoothly to their newly calculated positions.
   */
  const animateMindMapBlossom = (
    parentNodeId: string,
    newChildIds: string[],
    startPositions: Map<string, { x: number; y: number }>
  ) => {
    stopCollapseAnimation(true);

    const strokeMap = new Map<string, TextStroke>();
    strokesRef.current.forEach(s => {
      if (s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).id) {
        strokeMap.set((s as TextStroke).id!, s as TextStroke);
      }
    });

    const parentNode = strokeMap.get(parentNodeId);
    if (!parentNode) {
      redrawRef.current();
      persistStrokesRef.current();
      return;
    }

    const ctx = canvasRef.current?.getContext('2d');
    const pBox = getMindMapNodeBox(parentNode, ctx);
    const originX = pBox.x + pBox.w;
    const originY = pBox.y + pBox.h / 2;

    const animMap = new Map<string, MindMapAnimNode>();

    // Collect all descendants that should bloom out (new children plus any previously collapsed descendants)
    const bloomingIds = new Set<string>(newChildIds);
    if (parentNode.childIds) {
      parentNode.childIds.forEach(cId => {
        if (!startPositions.has(cId)) {
          bloomingIds.add(cId);
        }
      });
    }

    // 1. Blooming nodes animate outward from parent anchor with scale & opacity
    let bloomIndex = 0;
    bloomingIds.forEach(id => {
      const child = strokeMap.get(id);
      if (!child) return;
      const targetX = child.x;
      const targetY = child.y;
      const depth = getNodeDepth(id, strokeMap);
      animMap.set(id, {
        id,
        currentX: originX,
        currentY: originY,
        scale: 0.1,
        opacity: 0.0,
        startX: originX,
        startY: originY,
        targetX,
        targetY,
        startScale: 0.1,
        targetScale: 1.0,
        startOpacity: 0.0,
        targetOpacity: 1.0,
        depth: depth + bloomIndex * 0.45,
        isCollapsing: false,
      });
      child.x = originX;
      child.y = originY;
      bloomIndex++;
    });

    // 2. Siblings & adjacent branches glide smoothly to open up space
    strokeMap.forEach((node, id) => {
      if (bloomingIds.has(id) || node.mindMapId !== parentNode.mindMapId) return;
      const sPos = startPositions.get(id);
      if (!sPos) return;
      const dist = Math.hypot(node.x - sPos.x, node.y - sPos.y);
      if (dist > 0.5) {
        const depth = getNodeDepth(id, strokeMap);
        animMap.set(id, {
          id,
          currentX: sPos.x,
          currentY: sPos.y,
          scale: 1.0,
          opacity: 1.0,
          startX: sPos.x,
          startY: sPos.y,
          targetX: node.x,
          targetY: node.y,
          startScale: 1.0,
          targetScale: 1.0,
          startOpacity: 1.0,
          targetOpacity: 1.0,
          depth,
          isCollapsing: false,
        });
        node.x = sPos.x;
        node.y = sPos.y;
      }
    });

    runAnimation(animMap, strokeMap, 300);
  };

  /**
   * Toggles collapse/expansion on the currently selected single mind map node.
   */
  const handleToggleMindMapCollapse = () => {
    if (selectedIndicesRef.current.length !== 1) return;
    const selIdx = selectedIndicesRef.current[0];
    const node = strokesRef.current[selIdx] as TextStroke;
    if (node && node.id) {
      toggleCollapseForNode(node.id);
    }
  };

  /**
   * Checks if a world position point hits any mind map node's collapse/expand toggle button.
   * If hit, performs the toggle action and returns true.
   */
  const tryToggleCollapseAtPoint = (wp: Point, ctx: CanvasRenderingContext2D): boolean => {
    for (let i = strokesRef.current.length - 1; i >= 0; i--) {
      const s = strokesRef.current[i];
      if (s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).id) {
        if (isMindMapNodeHidden(s, strokesRef.current)) continue;
        if (isPointInMindMapCollapseToggle(s as TextStroke, wp.x, wp.y, ctx, strokesRef.current)) {
          toggleCollapseForNode((s as TextStroke).id!);
          return true;
        }
      }
    }
    return false;
  };

  return {
    collapseAnimNodesRef,
    stopCollapseAnimation,
    toggleCollapseForNode,
    handleToggleMindMapCollapse,
    tryToggleCollapseAtPoint,
    animateMindMapBlossom,
  };
}
