import React, { useRef } from 'react';
import { Stroke, ToolType, Bounds, Point, TextStroke, UndoRedoCommand } from '../types';
import {
  getLocalBounds,
  moveShape,
  hitTest,
  hitTestStroke,
  hitTestRotateHandle,
  hitTestCorner,
  cornerCursor,
  strokeOverlapsBounds,
  isRotatableStroke,
  autoGroupStroke,
  getStrokesHitBySegment,
} from '../utils/geometry';
import { getStoredSettings, normalizePenDotIdleTimeout } from '../utils/settings';
import {
  layoutMindMapTree,
  isMindMapNodeHidden,
  generateNodeId,
} from '../utils/mindmap';
import { resolveCollisionPushes } from '../utils/collisions';
import { useMindMapDrag } from './useMindMapDrag';
import { useMindMapCollapse } from './useMindMapCollapse';
import { expandGroupIndices } from './useGrouping';
import { sampleMedianColorAtPoint } from '../utils/colorSampler';
import {
  DEFAULT_HIGHLIGHTER_COLOR,
  DEFAULT_HIGHLIGHTER_SIZE,
  snapHighlighterPoint,
  getHighlighterInsertIndex,
} from '../utils/highlighter';
import { resolvePenStrokeColor } from '../utils/penCursor';
import { EraserTrailPoint, ERASER_TRAIL_MAX_AGE_MS } from '../utils/renderer';

export interface UsePointerHandlersProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  strokesRef: React.MutableRefObject<Stroke[]>;
  selectedIndicesRef: React.MutableRefObject<number[]>;
  updateSelection: (indices: number[]) => void;
  redraw: (options?: { cameraOnly?: boolean }) => void;
  persistStrokes: () => void;

  // Viewport & Pan/Zoom
  scaleRef: React.MutableRefObject<number>;
  panXRef: React.MutableRefObject<number>;
  panYRef: React.MutableRefObject<number>;
  targetPanXRef: React.MutableRefObject<number | null>;
  targetPanYRef: React.MutableRefObject<number | null>;
  panAnimRafIdRef: React.MutableRefObject<number | null>;
  isPanningRef: React.MutableRefObject<boolean>;
  setIsPanningState: (p: boolean) => void;
  panStartXRef: React.MutableRefObject<number>;
  panStartYRef: React.MutableRefObject<number>;
  panDownScreenXRef: React.MutableRefObject<number>;
  panDownScreenYRef: React.MutableRefObject<number>;
  panWasDragRef: React.MutableRefObject<boolean>;
  cancelViewportAnimations?: () => void;

  // Tool & Settings
  activeTool: ToolType;
  strokeSize: number;
  highlighterSize?: number;
  activeColorRef: React.MutableRefObject<string>;
  highlighterColorRef?: React.MutableRefObject<string>;
  swatches: string[];
  settings: { preventOverlap?: boolean; [key: string]: any };
  spaceHeldRef: React.MutableRefObject<boolean>;

  // Drawing state
  isDrawingRef: React.MutableRefObject<boolean>;
  activeDrawingRef: React.MutableRefObject<Stroke | null>;
  middleButtonLineRef: React.MutableRefObject<boolean>;
  setIsCanvasEmpty: (empty: boolean) => void;
  startXRef: React.MutableRefObject<number>;
  startYRef: React.MutableRefObject<number>;
  lastXRef: React.MutableRefObject<number>;
  lastYRef: React.MutableRefObject<number>;
  updateShapePreview: (wx: number, wy: number, e: React.PointerEvent<HTMLCanvasElement>) => void;
  finalizeShapeDraft: (wx: number, wy: number, e: React.PointerEvent<HTMLCanvasElement>) => void;

  // Touch / Pinch / Long press
  isPinchingRef: React.MutableRefObject<boolean>;
  longPressTimerRef: React.MutableRefObject<NodeJS.Timeout | null>;
  longPressStartPosRef: React.MutableRefObject<Point | null>;
  setContextMenuPos: (pos: Point | null) => void;

  // Selection & Marquee
  isDraggingSelectionRef: React.MutableRefObject<boolean>;
  isMarqueeSelectingRef: React.MutableRefObject<boolean>;
  marqueeBoundsRef: React.MutableRefObject<Bounds | null>;
  setMarqueeBounds: (bounds: Bounds | null) => void;
  marqueeStartSelectionRef: React.MutableRefObject<number[]>;
  selDragStartXRef: React.MutableRefObject<number>;
  selDragStartYRef: React.MutableRefObject<number>;
  selectedStrokesSnapshotRef: React.MutableRefObject<{ idx: number; stroke: Stroke }[]>;
  selOverlappingCandidatesRef: React.MutableRefObject<number[]>;
  selHasMovedRef: React.MutableRefObject<boolean>;
  ctrlPressedAtDownRef: React.MutableRefObject<boolean>;
  hasDuplicatedRef: React.MutableRefObject<boolean>;
  isDuplicatingRef: React.MutableRefObject<boolean>;
  strokesSnapshotBeforeDuplicationRef: React.MutableRefObject<Stroke[] | null>;

  // Resizing & Rotating
  isResizingRef: React.MutableRefObject<boolean>;
  tryStartResize: (wp: Point, canvas: HTMLCanvasElement, pointerId: number) => boolean;
  handleResizeMove: (wp: Point, shiftKey: boolean, canvasCtx: CanvasRenderingContext2D | null) => boolean;
  finishResize: () => boolean;
  isRotatingRef?: React.MutableRefObject<boolean>;
  tryStartRotate?: (wp: Point, canvas: HTMLCanvasElement, pointerId: number) => boolean;
  handleRotateMove?: (wp: Point) => boolean;
  finishRotate?: () => boolean;

  // Mindmap
  mmDropTargetIdRef: React.MutableRefObject<string | null>;

  // Spring animation
  stopSpringAnimation: (settle?: boolean) => void;
  startSpringAnimation: (items: any[]) => void;

  // Undo / Redo
  undoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: React.MutableRefObject<UndoRedoCommand[]>;
  selectedIdxRef: React.MutableRefObject<number>;
  setSelectedIdx: (idx: number) => void;

  // Flashing
  setFlashingIdx: (idx: number | null) => void;
  setFlashOn: React.Dispatch<React.SetStateAction<boolean>>;
  flashIntervalRef: React.MutableRefObject<NodeJS.Timeout | null>;

  // Text Overlay
  textPosRef: React.MutableRefObject<any>;
  textInputRef: React.RefObject<HTMLTextAreaElement | null>;
  openTextEdit: (idx: number) => void;
  forceBlurTextarea?: () => void;
  lastTapTimeRef: React.MutableRefObject<number>;
  lastTapIndexRef: React.MutableRefObject<number>;

  // Helpers
  screenToWorld: (sx: number, sy: number) => Point;
  getScreenPos: (e: React.PointerEvent<HTMLCanvasElement>) => Point;
  getNodeDepth: (nodeId: string, currentMap: Map<string, TextStroke>) => number;
  onTableClick?: (wx: number, wy: number) => boolean;

  // Shared collapse handlers
  tryToggleCollapseAtPoint: (wp: Point, ctx: CanvasRenderingContext2D) => boolean;
  stopCollapseAnimation: (snapToTarget?: boolean) => void;
  // Viewport history
  notifyChange?: () => void;
  saveViewportState?: (force?: boolean, stateSnapshot?: { panX: number; panY: number; scale: number }) => void;
  animateToViewport?: (target: { panX: number, panY: number, scale: number }) => void;
  isZoomMarqueeSelectingRef?: React.MutableRefObject<boolean>;
  zoomMarqueeBoundsRef?: React.MutableRefObject<Bounds | null>;
  setZoomMarqueeBounds?: (bounds: Bounds | null) => void;
  onStepFontSize?: (direction: 'increase' | 'decrease') => void;
  textFillModeRef?: React.MutableRefObject<'none' | 'one-shot' | 'persistent'>;
  textBgColorRef?: React.MutableRefObject<string>;
  resolvedDarkRef?: React.MutableRefObject<boolean>;
  suppressNextClickRef?: React.MutableRefObject<boolean>;
  // Eraser hover preview & drag-erase state
  eraserHoverIdxRef?: React.MutableRefObject<number | null>;
  eraserPendingDeleteRef?: React.MutableRefObject<Set<number>>;
  eraserTrailRef?: React.MutableRefObject<EraserTrailPoint[]>;
  isDragErasingRef?: React.MutableRefObject<boolean>;
  eraserLastWorldPosRef?: React.MutableRefObject<Point | null>;
}

export function usePointerHandlers({
  canvasRef,
  strokesRef,
  selectedIndicesRef,
  updateSelection,
  redraw,
  persistStrokes,
  scaleRef,
  panXRef,
  panYRef,
  targetPanXRef,
  targetPanYRef,
  panAnimRafIdRef,
  isPanningRef,
  setIsPanningState,
  panStartXRef,
  panStartYRef,
  panDownScreenXRef,
  panDownScreenYRef,
  panWasDragRef,
  cancelViewportAnimations,
  activeTool,
  strokeSize,
  highlighterSize = DEFAULT_HIGHLIGHTER_SIZE,
  activeColorRef,
  highlighterColorRef,
  swatches,
  settings,
  spaceHeldRef,
  isDrawingRef,
  activeDrawingRef,
  middleButtonLineRef,
  setIsCanvasEmpty,
  startXRef,
  startYRef,
  lastXRef,
  lastYRef,
  updateShapePreview,
  finalizeShapeDraft,
  isPinchingRef,
  longPressTimerRef,
  longPressStartPosRef,
  setContextMenuPos,
  isDraggingSelectionRef,
  isMarqueeSelectingRef,
  marqueeBoundsRef,
  setMarqueeBounds,
  marqueeStartSelectionRef,
  selDragStartXRef,
  selDragStartYRef,
  selectedStrokesSnapshotRef,
  selOverlappingCandidatesRef,
  selHasMovedRef,
  ctrlPressedAtDownRef,
  hasDuplicatedRef,
  isDuplicatingRef,
  strokesSnapshotBeforeDuplicationRef,
  isResizingRef,
  tryStartResize,
  handleResizeMove,
  finishResize,
  isRotatingRef,
  tryStartRotate,
  handleRotateMove,
  finishRotate,
  mmDropTargetIdRef,
  stopSpringAnimation,
  startSpringAnimation,
  undoStackRef,
  redoStackRef,
  selectedIdxRef,
  setSelectedIdx,
  setFlashingIdx,
  setFlashOn,
  flashIntervalRef,
  textPosRef,
  textInputRef,
  openTextEdit,
  forceBlurTextarea,
  lastTapTimeRef,
  lastTapIndexRef,
  screenToWorld,
  getScreenPos,
  getNodeDepth,
  onTableClick,
  tryToggleCollapseAtPoint,
  stopCollapseAnimation,
  notifyChange,
  saveViewportState,
  animateToViewport,
  isZoomMarqueeSelectingRef,
  zoomMarqueeBoundsRef,
  setZoomMarqueeBounds,
  onStepFontSize,
  textFillModeRef,
  textBgColorRef,
  resolvedDarkRef,
  suppressNextClickRef,
  eraserHoverIdxRef,
  eraserPendingDeleteRef,
  eraserTrailRef,
  isDragErasingRef,
  eraserLastWorldPosRef,
}: UsePointerHandlersProps) {

  const boardSnapshotBeforeDragRef = useRef<Stroke[] | null>(null);
  const pendingSelectIndicesRef = useRef<number[] | null>(null);
  const isPendingSelectionRef = useRef<boolean>(false);
  const panStartViewportRef = useRef<{ panX: number; panY: number; scale: number } | null>(null);
  // Starts at 0 so the idle pen-dot guard is armed immediately on app/tab open
  const lastPenActivityAtRef = useRef<number>(0);
  const dragAutoPanStartViewportRef = useRef<{ panX: number; panY: number; scale: number } | null>(null);

  const autoPanRafIdRef = useRef<number | null>(null);
  const lastPointerScreenPosRef = useRef<{ x: number; y: number; altKey: boolean } | null>(null);
  const isMaskDragPendingRef = useRef<boolean>(false);
  const isMaskDraggingRef = useRef<boolean>(false);
  const maskDragStartScreenRef = useRef<Point>({ x: 0, y: 0 });
  const maskDragStartWorldRef = useRef<Point>({ x: 0, y: 0 });
  const maskDragColorRef = useRef<string | null>(null);

  React.useEffect(() => {
    return () => {
      if (autoPanRafIdRef.current !== null) {
        cancelAnimationFrame(autoPanRafIdRef.current);
      }
    };
  }, []);

  const runAutoPanLoop = () => {
    if (!isDraggingSelectionRef.current || selectedStrokesSnapshotRef.current.length === 0) {
      if (autoPanRafIdRef.current !== null) {
        cancelAnimationFrame(autoPanRafIdRef.current);
        autoPanRafIdRef.current = null;
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || !lastPointerScreenPosRef.current) {
      autoPanRafIdRef.current = requestAnimationFrame(runAutoPanLoop);
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const { x: sx, y: sy, altKey } = lastPointerScreenPosRef.current;

    const EDGE_MARGIN = 60;
    const MAX_SPEED = 11.2;

    let panDx = 0;
    let panDy = 0;

    if (sx < EDGE_MARGIN) {
      const pct = Math.max(0, Math.min(1, (EDGE_MARGIN - sx) / EDGE_MARGIN));
      panDx = MAX_SPEED * Math.pow(pct, 1.5);
    } else if (sx > rect.width - EDGE_MARGIN) {
      const pct = Math.max(0, Math.min(1, (sx - (rect.width - EDGE_MARGIN)) / EDGE_MARGIN));
      panDx = -MAX_SPEED * Math.pow(pct, 1.5);
    }

    if (sy < EDGE_MARGIN) {
      const pct = Math.max(0, Math.min(1, (EDGE_MARGIN - sy) / EDGE_MARGIN));
      panDy = MAX_SPEED * Math.pow(pct, 1.5);
    } else if (sy > rect.height - EDGE_MARGIN) {
      const pct = Math.max(0, Math.min(1, (sy - (rect.height - EDGE_MARGIN)) / EDGE_MARGIN));
      panDy = -MAX_SPEED * Math.pow(pct, 1.5);
    }

    if (panDx !== 0 || panDy !== 0) {
      if (!dragAutoPanStartViewportRef.current) {
        dragAutoPanStartViewportRef.current = {
          panX: panXRef.current,
          panY: panYRef.current,
          scale: scaleRef.current,
        };
      }
      panXRef.current += panDx;
      panYRef.current += panDy;

      const wp = screenToWorld(sx, sy);
      const dx = wp.x - selDragStartXRef.current;
      const dy = wp.y - selDragStartYRef.current;

      if (Math.hypot(dx, dy) > 2) {
        selHasMovedRef.current = true;
        isPendingSelectionRef.current = false;
        pendingSelectIndicesRef.current = null;
      }

      let singleIdx = -1;
      if (selectedIndicesRef.current.length === 1) {
        singleIdx = selectedIndicesRef.current[0];
      } else if (selectedIndicesRef.current.length === 0 && selectedStrokesSnapshotRef.current.length === 1) {
        singleIdx = selectedStrokesSnapshotRef.current[0].idx;
      }
      const draggedStroke = singleIdx !== -1 ? (strokesRef.current[singleIdx] as TextStroke) : null;

      if (draggedStroke && draggedStroke.type === 'text' && draggedStroke.isMindMap && draggedStroke.id) {
        updateMindMapDragPreview({
          draggedStroke,
          wp,
          dx,
          dy,
          canvas,
          altKey,
        });
      } else {
        mmDropTargetIdRef.current = null;
        selectedStrokesSnapshotRef.current.forEach(({ idx, stroke }) => {
          strokesRef.current[idx] = JSON.parse(JSON.stringify(stroke));
          moveShape(strokesRef.current[idx], dx, dy);
        });
      }

      if (settings.preventOverlap !== false && !altKey) {
        const ctx = canvas.getContext('2d');
        const dragIndices = selectedStrokesSnapshotRef.current.map(item => item.idx);
        resolveCollisionPushes(strokesRef.current, dragIndices, ctx);
      }

      redraw();
      notifyChange?.();
    }

    autoPanRafIdRef.current = requestAnimationFrame(runAutoPanLoop);
  };

  const { updateMindMapDragPreview, finalizeMindMapDrag } = useMindMapDrag({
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
  });

  // ── Pointer down ──
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      const clientX = e.clientX;
      const clientY = e.clientY;
      longPressStartPosRef.current = { x: clientX, y: clientY };

      longPressTimerRef.current = setTimeout(() => {
        if (isPinchingRef.current) return;
        const c = canvasRef.current;
        if (!c) return;

        const rect = c.getBoundingClientRect();
        const spX = clientX - rect.left;
        const spY = clientY - rect.top;
        const wpPos = screenToWorld(spX, spY);
        const hitIdx = hitTest(strokesRef.current, wpPos.x, wpPos.y, c.getContext('2d'));

        if (hitIdx !== -1) {
          if (!selectedIndicesRef.current.includes(hitIdx)) {
            updateSelection([hitIdx]);
            redraw();
          }
        }

        // Cancel any active drawing, drag or pan started by this touch down
        if (isDrawingRef.current) {
          isDrawingRef.current = false;
          activeDrawingRef.current = null;
          redraw();
        }
        if (isMaskDragPendingRef.current || isMaskDraggingRef.current) {
          isMaskDragPendingRef.current = false;
          isMaskDraggingRef.current = false;
          maskDragColorRef.current = null;
          activeDrawingRef.current = null;
          redraw();
        }
        isPanningRef.current = false;
        setIsPanningState(false);
        isDraggingSelectionRef.current = false;
        isMarqueeSelectingRef.current = false;
        if (isZoomMarqueeSelectingRef) isZoomMarqueeSelectingRef.current = false;
        isResizingRef.current = false;
        if (isRotatingRef) isRotatingRef.current = false;
        marqueeBoundsRef.current = null;
        if (zoomMarqueeBoundsRef) zoomMarqueeBoundsRef.current = null;
        setMarqueeBounds(null);
        if (setZoomMarqueeBounds) setZoomMarqueeBounds(null);

        // Haptic feedback
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try { navigator.vibrate(40); } catch (_) {}
        }

        setContextMenuPos({ x: clientX, y: clientY });
        longPressTimerRef.current = null;
      }, 450);
    }

    if (isPinchingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Settle any active spring or collapse animation immediately on new user interaction
    stopSpringAnimation(true);
    stopCollapseAnimation(true);

    // Cancel any active viewport animations (smooth zoom or inertia wheel scroll) immediately
    cancelViewportAnimations?.();

    if (e.button === 2) {
      // Right mouse button pans
      cancelViewportAnimations?.();
      if (panAnimRafIdRef.current) {
        cancelAnimationFrame(panAnimRafIdRef.current);
        panAnimRafIdRef.current = null;
        targetPanXRef.current = null;
        targetPanYRef.current = null;
      }
      if (textPosRef.current || document.activeElement === textInputRef.current) {
        e.preventDefault();
      }
      isPanningRef.current = true;
      setIsPanningState(true);
      panStartViewportRef.current = {
        panX: panXRef.current,
        panY: panYRef.current,
        scale: scaleRef.current,
      };
      const s = getScreenPos(e);
      panStartXRef.current = s.x - panXRef.current;
      panStartYRef.current = s.y - panYRef.current;
      panDownScreenXRef.current = s.x;
      panDownScreenYRef.current = s.y;
      panWasDragRef.current = false;
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    if (e.button === 1) {
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const sp = getScreenPos(e);
        const wp = screenToWorld(sp.x, sp.y);
        const hitIdx = hitTest(strokesRef.current, wp.x, wp.y, canvas.getContext('2d'));
        if (hitIdx !== -1 && strokesRef.current[hitIdx]?.type === 'text') {
          updateSelection([hitIdx]);
          onStepFontSize?.(e.shiftKey ? 'increase' : 'decrease');
          return;
        }
      }

      // Middle mouse button: temporary Line tool draw when Pencil is active
      e.preventDefault();
      if (activeTool === 'pen') {
        const sp = getScreenPos(e);
        const wp = screenToWorld(sp.x, sp.y);

        middleButtonLineRef.current = true;
        isDrawingRef.current = true;
        setIsCanvasEmpty(false);

        startXRef.current = wp.x;
        startYRef.current = wp.y;
        lastXRef.current = wp.x;
        lastYRef.current = wp.y;

        updateShapePreview(wp.x, wp.y, e);
        canvas.setPointerCapture(e.pointerId);
      }
      return;
    }

    if (suppressNextClickRef) {
      suppressNextClickRef.current = false;
    }

    if (activeTool === 'text' && (!textFillModeRef?.current || textFillModeRef.current === 'none')) {
      if (textPosRef.current || document.activeElement === textInputRef.current) {
        return;
      }
      const sp = getScreenPos(e);
      const wp = screenToWorld(sp.x, sp.y);
      maskDragColorRef.current = sampleMedianColorAtPoint(
        e.clientX,
        e.clientY,
        canvas,
        resolvedDarkRef?.current ?? false,
        2
      );
      isMaskDragPendingRef.current = true;
      isMaskDraggingRef.current = false;
      maskDragStartScreenRef.current = sp;
      maskDragStartWorldRef.current = wp;
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    if (activeTool === 'text' || activeTool === 'mindmap' || activeTool === 'table') return;

    const sp = getScreenPos(e);
    const wp = screenToWorld(sp.x, sp.y);

    if (spaceHeldRef.current || activeTool === 'pan') {
      if (eraserHoverIdxRef && eraserHoverIdxRef.current !== null) {
        eraserHoverIdxRef.current = null;
      }
      cancelViewportAnimations?.();
      if (panAnimRafIdRef.current) {
        cancelAnimationFrame(panAnimRafIdRef.current);
        panAnimRafIdRef.current = null;
        targetPanXRef.current = null;
        targetPanYRef.current = null;
      }
      if (textPosRef.current || document.activeElement === textInputRef.current) {
        e.preventDefault();
      }
      isPanningRef.current = true;
      setIsPanningState(true);
      panStartViewportRef.current = {
        panX: panXRef.current,
        panY: panYRef.current,
        scale: scaleRef.current,
      };
      panStartXRef.current = sp.x - panXRef.current;
      panStartYRef.current = sp.y - panYRef.current;
      panDownScreenXRef.current = sp.x;
      panDownScreenYRef.current = sp.y;
      panWasDragRef.current = false;
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    if (activeTool === 'eraser') {
      if (e.button === 2) return;
      const ctx = canvas.getContext('2d');
      const hit = hitTest(strokesRef.current, wp.x, wp.y, ctx);

      if (eraserPendingDeleteRef && isDragErasingRef && eraserLastWorldPosRef && eraserTrailRef) {
        isDragErasingRef.current = true;
        eraserLastWorldPosRef.current = wp;
        eraserPendingDeleteRef.current.clear();
        if (eraserHoverIdxRef) eraserHoverIdxRef.current = null;
        if (hit !== -1) {
          eraserPendingDeleteRef.current.add(hit);
        }
        eraserTrailRef.current = [{ x: wp.x, y: wp.y, t: performance.now() }];
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic events without an active pointer ID
        }
        redraw({ cameraOnly: true });
        return;
      }

      if (hit !== -1) {
        const originalStrokes = JSON.parse(JSON.stringify(strokesRef.current));
        strokesRef.current.splice(hit, 1);
        undoStackRef.current.push({ type: 'clear', strokes: originalStrokes });
        redoStackRef.current = [];
        const remapped = selectedIndicesRef.current
          .filter(i => i !== hit)
          .map(i => (i > hit ? i - 1 : i));
        updateSelection(remapped);
        redraw();
        persistStrokes();
      }
      return;
    }

    if (activeTool === 'zoom') {
      if (isZoomMarqueeSelectingRef && setZoomMarqueeBounds) {
        isZoomMarqueeSelectingRef.current = true;
        startXRef.current = wp.x;
        startYRef.current = wp.y;
        if (zoomMarqueeBoundsRef) {
          zoomMarqueeBoundsRef.current = { x: wp.x, y: wp.y, w: 0, h: 0 };
        }
        setZoomMarqueeBounds({ x: wp.x, y: wp.y, w: 0, h: 0 });
        redraw();
        canvas.setPointerCapture(e.pointerId);
      }
      return;
    }

    if (activeTool === 'select') {
      dragAutoPanStartViewportRef.current = null;
      // Check for mind map collapse toggle click
      const ctx2d = canvas.getContext('2d');
      if (ctx2d && tryToggleCollapseAtPoint(wp, ctx2d)) {
        return;
      }

      // Check for rotation lollipop handle (only if a single rotatable element is selected)
      if (tryStartRotate?.(wp, canvas, e.pointerId)) {
        startXRef.current = wp.x;
        startYRef.current = wp.y;
        canvas.style.cursor = 'grabbing';
        return;
      }

      // Check for resize corners (only if a single element is selected)
      if (tryStartResize(wp, canvas, e.pointerId)) {
        startXRef.current = wp.x;
        startYRef.current = wp.y;
        return;
      }

      // Hit test shapes with support for cyclic selection of overlapping elements
      const ctx = canvas.getContext('2d');
      const candidates: number[] = [];
      for (let i = strokesRef.current.length - 1; i >= 0; i--) {
        const s = strokesRef.current[i];
        if (isMindMapNodeHidden(s, strokesRef.current)) continue;
        if (hitTestStroke(s, wp.x, wp.y, ctx)) {
          candidates.push(i);
        }
      }

      if (candidates.length > 0) {
        let targetIdx = candidates[0];
        if (!e.shiftKey) {
          const selectedCandidate = candidates.find(idx => selectedIndicesRef.current.includes(idx));
          if (selectedCandidate !== undefined) {
            targetIdx = selectedCandidate;
          }
        }
        const isAlreadySelected = selectedIndicesRef.current.includes(targetIdx);
        let nextSelection: number[] = [];

        if (e.shiftKey) {
          if (isAlreadySelected) {
            nextSelection = selectedIndicesRef.current.filter(idx => idx !== targetIdx);
          } else {
            nextSelection = [...selectedIndicesRef.current, targetIdx];
          }
          selOverlappingCandidatesRef.current = [];
          selHasMovedRef.current = false;
        } else {
          if (isAlreadySelected) {
            selOverlappingCandidatesRef.current = candidates;
            selHasMovedRef.current = false;
            nextSelection = selectedIndicesRef.current;
          } else {
            nextSelection = [targetIdx];
            selOverlappingCandidatesRef.current = [];
            selHasMovedRef.current = false;

            if (candidates.length > 1) {
              setFlashingIdx(targetIdx);
              setFlashOn(true);
              if (flashIntervalRef.current) {
                clearInterval(flashIntervalRef.current);
              }
              let flashCount = 0;
              flashIntervalRef.current = setInterval(() => {
                setFlashOn(prev => !prev);
                flashCount++;
                if (flashCount >= 4) {
                  if (flashIntervalRef.current) {
                    clearInterval(flashIntervalRef.current);
                    flashIntervalRef.current = null;
                  }
                  setFlashingIdx(null);
                }
              }, 50);
            }
          }
        }

        ctrlPressedAtDownRef.current = !!(e.ctrlKey || e.metaKey);
        hasDuplicatedRef.current = false;
        isDuplicatingRef.current = false;
        strokesSnapshotBeforeDuplicationRef.current = null;

        if (!isAlreadySelected) {
          isPendingSelectionRef.current = true;
          pendingSelectIndicesRef.current = nextSelection;

          const expandedDragIndices = expandGroupIndices([targetIdx], strokesRef.current);
          selectedStrokesSnapshotRef.current = expandedDragIndices.map(idx => ({
            idx,
            stroke: JSON.parse(JSON.stringify(strokesRef.current[idx]))
          }));
          isDraggingSelectionRef.current = true;

          if (!e.shiftKey) {
            updateSelection([]);
          } else {
            updateSelection(selectedIndicesRef.current);
          }
        } else {
          isPendingSelectionRef.current = false;
          pendingSelectIndicesRef.current = null;
          updateSelection(nextSelection);

          const activeSelection = selectedIndicesRef.current;
          isDraggingSelectionRef.current = activeSelection.length > 0;
          selectedStrokesSnapshotRef.current = activeSelection.map(idx => ({
            idx,
            stroke: JSON.parse(JSON.stringify(strokesRef.current[idx]))
          }));
        }

        selDragStartXRef.current = wp.x;
        selDragStartYRef.current = wp.y;

        boardSnapshotBeforeDragRef.current = JSON.parse(JSON.stringify(strokesRef.current));

        redraw();
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Start marquee selection on empty space
      if (!e.shiftKey) {
        updateSelection([]);
      }
      marqueeStartSelectionRef.current = [...selectedIndicesRef.current];
      isMarqueeSelectingRef.current = true;
      startXRef.current = wp.x;
      startYRef.current = wp.y;
      marqueeBoundsRef.current = { x: wp.x, y: wp.y, w: 0, h: 0 };
      setMarqueeBounds({ x: wp.x, y: wp.y, w: 0, h: 0 });
      selOverlappingCandidatesRef.current = [];
      redraw();

      canvas.setPointerCapture(e.pointerId);
      return;
    }

    // Drawing mode
    isDrawingRef.current = true;
    setIsCanvasEmpty(false);
    startXRef.current = wp.x;
    startYRef.current = wp.y;
    lastXRef.current = wp.x;
    lastYRef.current = wp.y;

    if (activeTool === 'pen') {
      const penColor = resolvePenStrokeColor(activeColorRef.current, swatches, e);
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
      activeDrawingRef.current = {
        type: 'pen',
        color: penColor,
        size: strokeSize,
        points: [[wp.x, wp.y]],
      };
    } else if (activeTool === 'highlighter') {
      const hlBaseColor = highlighterColorRef?.current || DEFAULT_HIGHLIGHTER_COLOR;
      const hlColor = resolvePenStrokeColor(hlBaseColor, swatches, e);
      if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) {
        e.preventDefault();
      }
      activeDrawingRef.current = {
        type: 'highlighter',
        color: hlColor,
        size: highlighterSize,
        points: [[wp.x, wp.y]],
      };
    }
    canvas.setPointerCapture(e.pointerId);
  };

  // ── Pointer move ──
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (longPressTimerRef.current && longPressStartPosRef.current) {
      const dist = Math.hypot(
        e.clientX - longPressStartPosRef.current.x,
        e.clientY - longPressStartPosRef.current.y
      );
      if (dist > 8) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }

    if (isPinchingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const sp = getScreenPos(e);
    const wp = screenToWorld(sp.x, sp.y);

    if (isPanningRef.current) {
      if (Math.hypot(sp.x - panDownScreenXRef.current, sp.y - panDownScreenYRef.current) > 3) {
        panWasDragRef.current = true;
      }
      panXRef.current = sp.x - panStartXRef.current;
      panYRef.current = sp.y - panStartYRef.current;
      redraw({ cameraOnly: true });
      return;
    }

    if (handleRotateMove?.(wp)) {
      canvas.style.cursor = 'grabbing';
      return;
    }

    if (handleResizeMove(wp, e.shiftKey, canvas ? canvas.getContext('2d') : null)) {
      return;
    }

    if (isMaskDragPendingRef.current || isMaskDraggingRef.current) {
      const dist = Math.hypot(
        sp.x - maskDragStartScreenRef.current.x,
        sp.y - maskDragStartScreenRef.current.y
      );
      if (isMaskDragPendingRef.current && dist >= 5) {
        isMaskDragPendingRef.current = false;
        isMaskDraggingRef.current = true;
        setIsCanvasEmpty(false);
      }
      if (isMaskDraggingRef.current) {
        const sx0 = maskDragStartWorldRef.current.x;
        const sy0 = maskDragStartWorldRef.current.y;
        activeDrawingRef.current = {
          type: 'rect',
          color: maskDragColorRef.current ?? (resolvedDarkRef?.current ? '#1C1C1E' : '#F7F7F5'),
          size: 1,
          x: Math.min(sx0, wp.x),
          y: Math.min(sy0, wp.y),
          w: Math.abs(wp.x - sx0),
          h: Math.abs(wp.y - sy0),
          filled: true,
          noStroke: true,
        };
        redraw();
      }
      return;
    }

    if (activeTool === 'zoom') {
      if (isZoomMarqueeSelectingRef?.current && zoomMarqueeBoundsRef && setZoomMarqueeBounds) {
        const x0 = Math.min(startXRef.current, wp.x);
        const y0 = Math.min(startYRef.current, wp.y);
        const w0 = Math.abs(wp.x - startXRef.current);
        const h0 = Math.abs(wp.y - startYRef.current);
        zoomMarqueeBoundsRef.current = { x: x0, y: y0, w: w0, h: h0 };
        setZoomMarqueeBounds(zoomMarqueeBoundsRef.current);
        redraw();
      }
      return;
    }

    if (activeTool === 'eraser') {
      const ctx = canvas.getContext('2d');
      if (isDragErasingRef?.current && eraserPendingDeleteRef && eraserLastWorldPosRef) {
        const prev = eraserLastWorldPosRef.current || wp;
        const hits = getStrokesHitBySegment(strokesRef.current, prev, wp, ctx);
        hits.forEach(idx => eraserPendingDeleteRef.current.add(idx));
        eraserLastWorldPosRef.current = wp;

        if (eraserTrailRef) {
          const now = performance.now();
          const pts = eraserTrailRef.current.filter(pt => now - pt.t < ERASER_TRAIL_MAX_AGE_MS);
          const lastPt = pts[pts.length - 1];
          const minDistWorld = 1.5 / Math.max(scaleRef.current || 1, 0.25);
          if (!lastPt || Math.hypot(wp.x - lastPt.x, wp.y - lastPt.y) >= minDistWorld) {
            pts.push({ x: wp.x, y: wp.y, t: now });
          }
          eraserTrailRef.current = pts;
        }
        redraw({ cameraOnly: true });
        return;
      }

      if (eraserHoverIdxRef) {
        if (spaceHeldRef.current) {
          if (eraserHoverIdxRef.current !== null) {
            eraserHoverIdxRef.current = null;
            redraw({ cameraOnly: true });
          }
        } else {
          const hit = hitTest(strokesRef.current, wp.x, wp.y, ctx);
          const nextHover = hit !== -1 ? hit : null;
          if (eraserHoverIdxRef.current !== nextHover) {
            eraserHoverIdxRef.current = nextHover;
            redraw({ cameraOnly: true });
          }
        }
      }
      return;
    }

    if (activeTool === 'select') {
      if (isMarqueeSelectingRef.current) {
        const x0 = Math.min(startXRef.current, wp.x);
        const y0 = Math.min(startYRef.current, wp.y);
        const w0 = Math.abs(wp.x - startXRef.current);
        const h0 = Math.abs(wp.y - startYRef.current);
        marqueeBoundsRef.current = { x: x0, y: y0, w: w0, h: h0 };
        setMarqueeBounds(marqueeBoundsRef.current);

        const overlapped: number[] = [];
        const ctx = canvas.getContext('2d');
        strokesRef.current.forEach((stroke, idx) => {
          if (stroke._editing) return;
          if (isMindMapNodeHidden(stroke, strokesRef.current)) return;
          if (strokeOverlapsBounds(stroke, marqueeBoundsRef.current!, ctx)) {
            overlapped.push(idx);
          }
        });
        if (e.shiftKey) {
          const combined = Array.from(new Set([...marqueeStartSelectionRef.current, ...overlapped]));
          updateSelection(combined);
        } else {
          updateSelection(overlapped);
        }
        redraw();
        return;
      }

      if (isDraggingSelectionRef.current && selectedStrokesSnapshotRef.current.length > 0) {
        lastPointerScreenPosRef.current = { x: sp.x, y: sp.y, altKey: e.altKey };
        if (autoPanRafIdRef.current === null) {
          autoPanRafIdRef.current = requestAnimationFrame(runAutoPanLoop);
        }

        const dx = wp.x - selDragStartXRef.current;
        const dy = wp.y - selDragStartYRef.current;

        if (Math.hypot(dx, dy) > 2) {
          selHasMovedRef.current = true;
          isPendingSelectionRef.current = false;
          pendingSelectIndicesRef.current = null;

          if (ctrlPressedAtDownRef.current && !hasDuplicatedRef.current) {
            hasDuplicatedRef.current = true;
            isDuplicatingRef.current = true;

            strokesSnapshotBeforeDuplicationRef.current = JSON.parse(JSON.stringify(strokesRef.current));

            selectedStrokesSnapshotRef.current.forEach(({ idx, stroke }) => {
              strokesRef.current[idx] = JSON.parse(JSON.stringify(stroke));
            });

            const newIndices: number[] = [];
            const newSnapshots: { idx: number; stroke: Stroke }[] = [];

            const clonedStrokes: Stroke[] = selectedStrokesSnapshotRef.current.map(({ stroke }) => {
              const clone = JSON.parse(JSON.stringify(stroke));
              if (clone._editing) {
                delete clone._editing;
              }
              return clone;
            });

            const selectedMMNodes = selectedStrokesSnapshotRef.current
              .map(({ stroke }) => stroke)
              .filter(s => s.type === 'text' && (s as TextStroke).isMindMap) as TextStroke[];

            if (selectedMMNodes.length > 0) {
              const mmIdMap = new Map<string, string>();
              selectedMMNodes.forEach(node => {
                if (node.id) {
                  mmIdMap.set(node.id, generateNodeId());
                }
              });

              const oldNodeIdsInBatch = new Set(selectedMMNodes.map(n => n.id!));
              const duplicatedMMNodes = clonedStrokes.filter(s => s.type === 'text' && (s as TextStroke).isMindMap) as TextStroke[];

              duplicatedMMNodes.forEach(node => {
                const oldId = node.id;
                if (oldId && mmIdMap.has(oldId)) {
                  const newId = mmIdMap.get(oldId)!;
                  const oldNode = selectedMMNodes.find(n => n.id === oldId);

                  if (oldNode) {
                    node.id = newId;

                    const parentWasInBatch = oldNode.parentId && oldNodeIdsInBatch.has(oldNode.parentId);

                    if (!parentWasInBatch) {
                      node.isRoot = true;
                      node.parentId = undefined;
                      node.mindMapId = newId;
                    } else {
                      node.isRoot = false;
                      node.parentId = mmIdMap.get(oldNode.parentId!);
                    }

                    if (oldNode.childIds) {
                      node.childIds = oldNode.childIds
                        .map(cid => mmIdMap.get(cid))
                        .filter((cid): cid is string => !!cid);
                    } else {
                      node.childIds = [];
                    }
                  }
                }
              });

              duplicatedMMNodes.forEach(node => {
                if (node.isRoot && node.id) {
                  const setSubtreeMindMapId = (nId: string, rootMindMapId: string) => {
                    const child = duplicatedMMNodes.find(n => n.id === nId);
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
            }

            clonedStrokes.forEach(clone => {
              strokesRef.current.push(clone);
              const newIdx = strokesRef.current.length - 1;
              newIndices.push(newIdx);
              newSnapshots.push({
                idx: newIdx,
                stroke: JSON.parse(JSON.stringify(clone))
              });
            });

            updateSelection(newIndices);
            selectedStrokesSnapshotRef.current = newSnapshots;
          }
        }

        let singleIdx = -1;
        if (selectedIndicesRef.current.length === 1) {
          singleIdx = selectedIndicesRef.current[0];
        } else if (selectedIndicesRef.current.length === 0 && selectedStrokesSnapshotRef.current.length === 1) {
          singleIdx = selectedStrokesSnapshotRef.current[0].idx;
        }
        const draggedStroke = singleIdx !== -1 ? (strokesRef.current[singleIdx] as TextStroke) : null;

        if (draggedStroke && draggedStroke.type === 'text' && draggedStroke.isMindMap && draggedStroke.id) {
          updateMindMapDragPreview({
            draggedStroke,
            wp,
            dx,
            dy,
            canvas,
            altKey: e.altKey,
          });
        } else {
          mmDropTargetIdRef.current = null;
          selectedStrokesSnapshotRef.current.forEach(({ idx, stroke }) => {
            strokesRef.current[idx] = JSON.parse(JSON.stringify(stroke));
            moveShape(strokesRef.current[idx], dx, dy);
          });
        }

        if (settings.preventOverlap !== false && !e.altKey) {
          const ctx = canvas.getContext('2d');
          const dragIndices = selectedStrokesSnapshotRef.current.map(item => item.idx);
          resolveCollisionPushes(strokesRef.current, dragIndices, ctx);
        }

        redraw();
        return;
      }

      // Hover cursor feedback for single-selected element handles
      if (selectedIndicesRef.current.length === 1 && !spaceHeldRef.current) {
        const singleStroke = strokesRef.current[selectedIndicesRef.current[0]];
        const ctx = canvas.getContext('2d');
        if (singleStroke && hitTestRotateHandle(wp.x, wp.y, singleStroke, scaleRef.current, ctx)) {
          canvas.style.cursor = 'grab';
        } else if (singleStroke) {
          const lb = getLocalBounds(singleStroke, ctx);
          const rot = isRotatableStroke(singleStroke) ? (singleStroke.rotation || 0) : 0;
          const corner = lb ? hitTestCorner(wp.x, wp.y, lb, scaleRef.current, rot) : -1;
          canvas.style.cursor = corner !== -1 ? cornerCursor(corner, rot) : '';
        } else {
          canvas.style.cursor = '';
        }
      } else if (canvas.style.cursor) {
        canvas.style.cursor = '';
      }
    } else if (canvas.style.cursor) {
      canvas.style.cursor = '';
    }

    if (isDrawingRef.current) {
      if (activeTool === 'pen' && activeDrawingRef.current?.type === 'pen') {
        const redColor = swatches.find(c => c.toUpperCase() === '#E8602C') || '#E8602C';
        const greenColor = swatches.find(c => c.toUpperCase() === '#22C55E') || '#22C55E';
        if (e.shiftKey) {
          activeDrawingRef.current.color = redColor;
        } else if (e.ctrlKey || e.metaKey) {
          activeDrawingRef.current.color = greenColor;
        } else {
          activeDrawingRef.current.color = activeColorRef.current;
        }
        activeDrawingRef.current.points.push([wp.x, wp.y]);
        redraw();
      } else if (activeTool === 'highlighter' && activeDrawingRef.current?.type === 'highlighter') {
        const hlBaseColor = highlighterColorRef?.current || DEFAULT_HIGHLIGHTER_COLOR;
        const prevColor = activeDrawingRef.current.color;
        const nextColor = resolvePenStrokeColor(hlBaseColor, swatches, e);
        activeDrawingRef.current.color = nextColor;
        const colorChanged = nextColor !== prevColor;
        if (!e.altKey) {
          const startPt: [number, number] = [startXRef.current, startYRef.current];
          const snapped = snapHighlighterPoint(startPt, [wp.x, wp.y]);
          activeDrawingRef.current.points = [startPt, snapped];
          redraw();
        } else {
          const pts = activeDrawingRef.current.points;
          const prev = pts[pts.length - 1];
          const minWorldDist = 2 / Math.max(scaleRef.current || 1, 0.25);
          if (!prev || Math.hypot(wp.x - prev[0], wp.y - prev[1]) >= minWorldDist) {
            pts.push([wp.x, wp.y]);
            redraw();
          } else if (colorChanged) {
            redraw();
          }
        }
      } else {
        updateShapePreview(wp.x, wp.y, e);
      }
      lastXRef.current = wp.x;
      lastYRef.current = wp.y;
    }
  };

  // ── Pointer up ──
  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (autoPanRafIdRef.current !== null) {
      cancelAnimationFrame(autoPanRafIdRef.current);
      autoPanRafIdRef.current = null;
    }
    lastPointerScreenPosRef.current = null;

    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    if (isPinchingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (isPanningRef.current) {
      isPanningRef.current = false;
      setIsPanningState(false);
      if (panWasDragRef.current && panStartViewportRef.current) {
        const start = panStartViewportRef.current;
        const dx = Math.abs(panXRef.current - start.panX);
        const dy = Math.abs(panYRef.current - start.panY);
        if (dx > 20 || dy > 20) {
          saveViewportState?.(true, start);
        }
        panStartViewportRef.current = null;
      }
      const wasClick = !panWasDragRef.current && e.button !== 2;
      if (wasClick && textInputRef.current && document.activeElement === textInputRef.current) {
        if (forceBlurTextarea) {
          forceBlurTextarea();
        } else {
          textInputRef.current.blur();
        }
      } else if (textInputRef.current && textPosRef.current) {
        textInputRef.current.focus({ preventScroll: true });
      }
      redraw();
      return;
    }

    if (isDragErasingRef?.current && eraserPendingDeleteRef) {
      isDragErasingRef.current = false;
      if (eraserLastWorldPosRef) eraserLastWorldPosRef.current = null;

      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore if pointer capture is already released
      }

      const toDelete = new Set(eraserPendingDeleteRef.current);
      eraserPendingDeleteRef.current.clear();

      const sp = getScreenPos(e);
      const wp = screenToWorld(sp.x, sp.y);
      const ctx = canvas.getContext('2d');

      if (toDelete.size > 0) {
        const originalStrokes = JSON.parse(JSON.stringify(strokesRef.current));
        const surviving = strokesRef.current.filter((_, idx) => !toDelete.has(idx));

        // Remap surviving selected indices after deletions
        const nextSelected: number[] = [];
        let removedCount = 0;
        const selectedSet = new Set(selectedIndicesRef.current);
        for (let i = 0; i < strokesRef.current.length; i++) {
          if (toDelete.has(i)) {
            removedCount++;
          } else if (selectedSet.has(i)) {
            nextSelected.push(i - removedCount);
          }
        }

        strokesRef.current = surviving;
        undoStackRef.current.push({ type: 'clear', strokes: originalStrokes });
        redoStackRef.current = [];
        updateSelection(nextSelected);

        if (eraserHoverIdxRef && activeTool === 'eraser' && !spaceHeldRef.current) {
          const nextHit = hitTest(strokesRef.current, wp.x, wp.y, ctx);
          eraserHoverIdxRef.current = nextHit !== -1 ? nextHit : null;
        }
        redraw();
        persistStrokes();
      } else {
        if (eraserHoverIdxRef && activeTool === 'eraser' && !spaceHeldRef.current) {
          const nextHit = hitTest(strokesRef.current, wp.x, wp.y, ctx);
          eraserHoverIdxRef.current = nextHit !== -1 ? nextHit : null;
        }
        redraw({ cameraOnly: true });
      }
      return;
    }

    if (finishRotate?.()) {
      canvas.style.cursor = '';
      return;
    }

    if (finishResize()) {
      canvas.style.cursor = '';
      return;
    }

    if (isMaskDragPendingRef.current || isMaskDraggingRef.current) {
      const wasDragging = isMaskDraggingRef.current;
      isMaskDragPendingRef.current = false;
      isMaskDraggingRef.current = false;
      maskDragColorRef.current = null;

      if (wasDragging && activeDrawingRef.current && activeDrawingRef.current.type === 'rect') {
        const rectStroke = activeDrawingRef.current;
        activeDrawingRef.current = null;
        if (rectStroke.w > 1 && rectStroke.h > 1) {
          strokesRef.current.push(rectStroke);
          const newIdx = strokesRef.current.length - 1;
          undoStackRef.current.push({ type: 'add', idx: newIdx });
          redoStackRef.current.length = 0;
          persistStrokes();
        }
        if (suppressNextClickRef) {
          suppressNextClickRef.current = true;
        }
        redraw();
      } else {
        activeDrawingRef.current = null;
      }
      return;
    }

    if (isZoomMarqueeSelectingRef?.current) {
      isZoomMarqueeSelectingRef.current = false;
      const bounds = zoomMarqueeBoundsRef?.current;
      if (zoomMarqueeBoundsRef) zoomMarqueeBoundsRef.current = null;
      if (setZoomMarqueeBounds) setZoomMarqueeBounds(null);
      redraw();

      if (bounds && bounds.w > 10 && bounds.h > 10) {
        // Fit bounds to viewport
        const viewportW = canvas.clientWidth;
        const viewportH = canvas.clientHeight;
        const padding = 40;
        const targetScale = Math.min(30, Math.max(0.05, Math.min((viewportW - padding * 2) / bounds.w, (viewportH - padding * 2) / bounds.h)));
        const targetPanX = -bounds.x * targetScale + (viewportW - bounds.w * targetScale) / 2;
        const targetPanY = -bounds.y * targetScale + (viewportH - bounds.h * targetScale) / 2;
        
        if (saveViewportState) saveViewportState(true);
        if (animateToViewport) animateToViewport({ panX: targetPanX, panY: targetPanY, scale: targetScale });
      } else {
        // Just click to zoom
        if (saveViewportState) saveViewportState(true);
        const factor = e.altKey ? 1/1.5 : 1.5;
        const targetScale = Math.min(30, Math.max(0.05, scaleRef.current * factor));
        const viewportW = canvas.clientWidth;
        const viewportH = canvas.clientHeight;
        const pos = getScreenPos(e);
        const wp = screenToWorld(pos.x, pos.y);
        const targetPanX = -wp.x * targetScale + viewportW / 2;
        const targetPanY = -wp.y * targetScale + viewportH / 2;
        if (animateToViewport) animateToViewport({ panX: targetPanX, panY: targetPanY, scale: targetScale });
      }
      return;
    }

    if (isMarqueeSelectingRef.current) {
      isMarqueeSelectingRef.current = false;
      marqueeBoundsRef.current = null;
      setMarqueeBounds(null);
      redraw();
      return;
    }

    if (isDraggingSelectionRef.current) {
      isDraggingSelectionRef.current = false;

      if (dragAutoPanStartViewportRef.current) {
        const start = dragAutoPanStartViewportRef.current;
        const dx = Math.abs(panXRef.current - start.panX);
        const dy = Math.abs(panYRef.current - start.panY);
        if (dx > 20 || dy > 20) {
          saveViewportState?.(true, start);
        }
        dragAutoPanStartViewportRef.current = null;
      }

      let singleIdx = -1;
      if (selectedIndicesRef.current.length === 1) {
        singleIdx = selectedIndicesRef.current[0];
      } else if (selectedIndicesRef.current.length === 0 && selectedStrokesSnapshotRef.current.length === 1) {
        singleIdx = selectedStrokesSnapshotRef.current[0].idx;
      }
      const draggedStroke = singleIdx !== -1 ? (strokesRef.current[singleIdx] as TextStroke) : null;

      if (
        selHasMovedRef.current &&
        draggedStroke &&
        draggedStroke.type === 'text' &&
        draggedStroke.isMindMap &&
        draggedStroke.id
      ) {
        finalizeMindMapDrag({
          draggedStroke,
          canvas,
          isDuplicatingRef,
          ctrlPressedAtDownRef,
          hasDuplicatedRef,
          strokesSnapshotBeforeDuplicationRef,
          selOverlappingCandidatesRef,
        });
        isPendingSelectionRef.current = false;
        pendingSelectIndicesRef.current = null;
        return;
      }

      if (isPendingSelectionRef.current && !selHasMovedRef.current) {
        updateSelection(pendingSelectIndicesRef.current || []);
      }

      if (selectedStrokesSnapshotRef.current.length > 0) {
        if (isDuplicatingRef.current && strokesSnapshotBeforeDuplicationRef.current) {
          undoStackRef.current.push({
            type: 'clear',
            strokes: strokesSnapshotBeforeDuplicationRef.current,
          });
          redoStackRef.current.length = 0;
        } else {
          if (selHasMovedRef.current) {
            const beforeStrokes = boardSnapshotBeforeDragRef.current || strokesRef.current.map((s, idx) => {
              const snap = selectedStrokesSnapshotRef.current.find(item => item.idx === idx);
              return snap ? snap.stroke : s;
            });
            undoStackRef.current.push({
              type: 'clear',
              strokes: JSON.parse(JSON.stringify(beforeStrokes)),
            });
            redoStackRef.current.length = 0;
          } else {
            const now = Date.now();
            const timeDiff = now - lastTapTimeRef.current;
            const sp = getScreenPos(e);
            const wp = screenToWorld(sp.x, sp.y);

            if (onTableClick && onTableClick(wp.x, wp.y)) {
              isDuplicatingRef.current = false;
              ctrlPressedAtDownRef.current = false;
              hasDuplicatedRef.current = false;
              strokesSnapshotBeforeDuplicationRef.current = null;
              selectedStrokesSnapshotRef.current = [];
              selOverlappingCandidatesRef.current = [];
              isPendingSelectionRef.current = false;
              pendingSelectIndicesRef.current = null;
              redraw();
              persistStrokes();
              return;
            }

            const hitIdx = hitTest(strokesRef.current, wp.x, wp.y, canvas.getContext('2d'));

            if (hitIdx !== -1 && strokesRef.current[hitIdx]?.type === 'text') {
              if (timeDiff < 380 && lastTapIndexRef.current === hitIdx) {
                lastTapTimeRef.current = 0;
                lastTapIndexRef.current = -1;
                openTextEdit(hitIdx);
                isDuplicatingRef.current = false;
                ctrlPressedAtDownRef.current = false;
                hasDuplicatedRef.current = false;
                strokesSnapshotBeforeDuplicationRef.current = null;
                selectedStrokesSnapshotRef.current = [];
                selOverlappingCandidatesRef.current = [];
                isPendingSelectionRef.current = false;
                pendingSelectIndicesRef.current = null;
                return;
              } else {
                lastTapTimeRef.current = now;
                lastTapIndexRef.current = hitIdx;
              }
            } else {
              lastTapTimeRef.current = 0;
              lastTapIndexRef.current = -1;
            }

            if (selectedIndicesRef.current.length === 1 && selOverlappingCandidatesRef.current.length > 1) {
              const candidates = selOverlappingCandidatesRef.current;
              const currentIdx = selectedIndicesRef.current[0];
              const currIdxInCandidates = candidates.indexOf(currentIdx);
              if (currIdxInCandidates !== -1) {
                const nextIdxInCandidates = (currIdxInCandidates + 1) % candidates.length;
                const nextTargetIdx = candidates[nextIdxInCandidates];

                updateSelection([nextTargetIdx]);

                setFlashingIdx(nextTargetIdx);
                setFlashOn(true);
                if (flashIntervalRef.current) {
                  clearInterval(flashIntervalRef.current);
                }
                let flashCount = 0;
                flashIntervalRef.current = setInterval(() => {
                  setFlashOn(prev => !prev);
                  flashCount++;
                  if (flashCount >= 4) {
                    if (flashIntervalRef.current) {
                      clearInterval(flashIntervalRef.current);
                      flashIntervalRef.current = null;
                    }
                    setFlashingIdx(null);
                  }
                }, 50);
              }
            }
          }
        }
      }

      isDuplicatingRef.current = false;
      ctrlPressedAtDownRef.current = false;
      hasDuplicatedRef.current = false;
      strokesSnapshotBeforeDuplicationRef.current = null;
      boardSnapshotBeforeDragRef.current = null;
      selectedStrokesSnapshotRef.current = [];
      selOverlappingCandidatesRef.current = [];
      isPendingSelectionRef.current = false;
      pendingSelectIndicesRef.current = null;
      redraw();
      persistStrokes();
      return;
    }

    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      const wp = screenToWorld(e.clientX - canvas.getBoundingClientRect().left, e.clientY - canvas.getBoundingClientRect().top);

      if (activeTool === 'pen' && activeDrawingRef.current && !middleButtonLineRef.current) {
        const storedSettings = getStoredSettings();
        const now = Date.now();
        const idleGuardEnabled = storedSettings.ignoreFirstPenDotAfterIdle !== false;
        const timeoutMs = normalizePenDotIdleTimeout(storedSettings.penDotIdleTimeoutSeconds) * 1000;
        const isArmed = now - lastPenActivityAtRef.current >= timeoutMs;

        const drawing = activeDrawingRef.current;
        let isSingleDot = false;
        if (drawing.type === 'pen' && drawing.points.length > 0) {
          const [p0x, p0y] = drawing.points[0];
          const maxScreenPx = 2;
          const activeScale = scaleRef.current || 1;
          isSingleDot = drawing.points.every(
            ([px, py]) => Math.hypot(px - p0x, py - p0y) * activeScale <= maxScreenPx
          );
        }

        lastPenActivityAtRef.current = now;

        if (idleGuardEnabled && isArmed && isSingleDot) {
          activeDrawingRef.current = null;
          middleButtonLineRef.current = false;
          redraw();
          return;
        }

        const before = JSON.parse(JSON.stringify(strokesRef.current));
        strokesRef.current.push(activeDrawingRef.current);
        const newIdx = strokesRef.current.length - 1;

        let isGrouped = false;
        if (storedSettings.autoLockAnnotations === true) {
          const ctx = canvas.getContext('2d');
          isGrouped = autoGroupStroke(strokesRef.current, newIdx, ctx);
        }

        if (isGrouped) {
          undoStackRef.current.push({ type: 'clear', strokes: before });
        } else {
          undoStackRef.current.push({ type: 'add', idx: newIdx });
        }
        redoStackRef.current.length = 0;
        activeDrawingRef.current = null;
        persistStrokes();
      } else if (activeTool === 'highlighter' && activeDrawingRef.current?.type === 'highlighter' && !middleButtonLineRef.current) {
        const insertIdx = getHighlighterInsertIndex(strokesRef.current);
        strokesRef.current.splice(insertIdx, 0, activeDrawingRef.current);
        undoStackRef.current.push({ type: 'add', idx: insertIdx });
        redoStackRef.current.length = 0;
        activeDrawingRef.current = null;
        persistStrokes();
      } else {
        finalizeShapeDraft(wp.x, wp.y, e);
      }
      middleButtonLineRef.current = false;
      redraw();
    }
  };

  return {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  };
}
