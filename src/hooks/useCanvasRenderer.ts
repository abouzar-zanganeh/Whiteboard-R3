import { useEffect, useCallback, MutableRefObject, useRef } from 'react';
import { Stroke, TextStroke, Bounds, MindMapAnimNode } from '../types';
import { getBounds } from '../utils/geometry';
import { getHighlighterInsertIndex } from '../utils/highlighter';
import {
  renderShape,
  drawSelectionBox,
  renderHighlighterLayer,
  drawEraserHoverBox,
  drawEraserTrail,
  EraserTrailPoint,
  ERASER_TRAIL_MAX_AGE_MS,
} from '../utils/renderer';
import { isLightBackgroundColor } from '../utils/textColor';
import {
  layoutMindMapTree,
  renderMindMapConnections,
  getAllMindMapSubtreeIds,
  getMindMapNodeBox,
  isMindMapNodeHidden,
} from '../utils/mindmap';

export interface UseCanvasRendererOptions {
  canvasRef: MutableRefObject<HTMLCanvasElement | null>;
  pdfLayerRef?: MutableRefObject<HTMLDivElement | null>;
  pdfAudioLayerRef?: MutableRefObject<HTMLDivElement | null>;
  videoLayerRef?: MutableRefObject<HTMLDivElement | null>;
  strokesRef: MutableRefObject<Stroke[]>;
  viewport: { w: number; h: number };
  panXRef: MutableRefObject<number>;
  panYRef: MutableRefObject<number>;
  scaleRef: MutableRefObject<number>;
  resolvedDarkRef: MutableRefObject<boolean>;
  flashingIdx: number | null;
  flashOn: boolean;
  selectedIndicesRef: MutableRefObject<number[]>;
  isDraggingSelectionRef: MutableRefObject<boolean>;
  springItemsRef: MutableRefObject<{ id: string; settled: boolean }[]>;
  collapseAnimNodesRef?: MutableRefObject<Map<string, MindMapAnimNode>>;
  floatingMindMapNodeIdRef?: MutableRefObject<string | null>;
  isMindMapPresentingRef?: MutableRefObject<boolean>;
  mmDropTargetIdRef: MutableRefObject<string | null>;
  activeDrawingRef: MutableRefObject<Stroke | null>;
  marqueeBoundsRef: MutableRefObject<Bounds | null>;
  zoomMarqueeBoundsRef?: MutableRefObject<Bounds | null>;
  repositionTextarea: () => void;
  resolvedDark: boolean;
  isPdf?: boolean;
  isVideo?: boolean;
  elementsVisibleRef?: MutableRefObject<boolean>;
  eraserHoverIdxRef?: MutableRefObject<number | null>;
  eraserPendingDeleteRef?: MutableRefObject<Set<number>>;
  eraserTrailRef?: MutableRefObject<EraserTrailPoint[]>;
}

export interface RedrawOptions {
  cameraOnly?: boolean;
}

export function useCanvasRenderer({
  canvasRef,
  pdfLayerRef,
  pdfAudioLayerRef,
  videoLayerRef,
  strokesRef,
  viewport,
  panXRef,
  panYRef,
  scaleRef,
  resolvedDarkRef,
  flashingIdx,
  flashOn,
  selectedIndicesRef,
  isDraggingSelectionRef,
  springItemsRef,
  collapseAnimNodesRef,
  floatingMindMapNodeIdRef,
  isMindMapPresentingRef,
  mmDropTargetIdRef,
  activeDrawingRef,
  marqueeBoundsRef,
  zoomMarqueeBoundsRef,
  repositionTextarea,
  resolvedDark,
  isPdf,
  isVideo,
  elementsVisibleRef,
  eraserHoverIdxRef,
  eraserPendingDeleteRef,
  eraserTrailRef,
}: UseCanvasRendererOptions) {
  const repositionTextareaRef = useRef(repositionTextarea);
  repositionTextareaRef.current = repositionTextarea;
  const floatingAnimRafRef = useRef<number | null>(null);
  const redrawRafIdRef = useRef<number | null>(null);
  const eraserTrailRafIdRef = useRef<number | null>(null);
  const pendingNeedsLayoutRef = useRef<boolean>(true);
  const hasDoneInitialLayoutRef = useRef<boolean>(false);
  const highlighterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const performRedraw = useCallback((options?: RedrawOptions) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Sync PDF page layer and interactive audio hotspot layer transforms synchronously to prevent dragging/scrolling lag
    if (isPdf) {
      const transformStr = `translate(${panXRef.current}px, ${panYRef.current}px) scale(${scaleRef.current})`;
      if (pdfLayerRef?.current) {
        pdfLayerRef.current.style.transform = transformStr;
      }
      if (pdfAudioLayerRef?.current) {
        pdfAudioLayerRef.current.style.transform = transformStr;
      }
    }

    // Sync Video layer transform synchronously to match canvas viewport
    if (isVideo && videoLayerRef?.current) {
      videoLayerRef.current.style.transform = `translate(${panXRef.current}px, ${panYRef.current}px) scale(${scaleRef.current})`;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const hasActiveSpring = springItemsRef.current.some(item => !item.settled);
    const hasActiveCollapse = !!(collapseAnimNodesRef?.current && collapseAnimNodesRef.current.size > 0);
    const shouldSkipLayout =
      options?.cameraOnly === true &&
      hasDoneInitialLayoutRef.current &&
      !isDraggingSelectionRef.current &&
      !hasActiveSpring &&
      !hasActiveCollapse;

    if (!shouldSkipLayout) {
      // Recalculate mindmap layouts
      const draggedNodeIds = new Set<string>();
      if (isDraggingSelectionRef.current && selectedIndicesRef.current.length > 0) {
        selectedIndicesRef.current.forEach(idx => {
          const s = strokesRef.current[idx];
          if (s && s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).id) {
            const subIds = getAllMindMapSubtreeIds((s as TextStroke).id!, strokesRef.current);
            subIds.forEach(id => draggedNodeIds.add(id));
          }
        });
      }

      if (springItemsRef.current.length > 0) {
        springItemsRef.current.forEach(item => {
          if (!item.settled) {
            draggedNodeIds.add(item.id);
          }
        });
      }

      if (collapseAnimNodesRef?.current && collapseAnimNodesRef.current.size > 0) {
        collapseAnimNodesRef.current.forEach((_, id) => {
          draggedNodeIds.add(id);
        });
      }

      strokesRef.current.forEach(s => {
        if (s.type === 'text' && s.isMindMap && s.isRoot && s.id) {
          layoutMindMapTree(s.id, strokesRef.current, ctx, draggedNodeIds);
        }
      });
      hasDoneInitialLayoutRef.current = true;
    }

    ctx.clearRect(0, 0, viewport.w, viewport.h);

    // Background fill matching theme colors (only if NOT PDF layer and NOT Video layer)
    if (!isPdf && !isVideo) {
      ctx.fillStyle = resolvedDarkRef.current ? '#1C1C1E' : '#F7F7F5';
      ctx.fillRect(0, 0, viewport.w, viewport.h);
    }

    ctx.save();
    ctx.translate(panXRef.current, panYRef.current);
    ctx.scale(scaleRef.current, scaleRef.current);

    const elementsVisible = elementsVisibleRef ? elementsVisibleRef.current : true;

    if (elementsVisible) {
      // Render mindmap curved connecting lines with animated branch positions & opacities
      renderMindMapConnections(ctx, strokesRef.current, !resolvedDarkRef.current, collapseAnimNodesRef?.current);

    const mindMapMap = new Map<string, TextStroke>();
    strokesRef.current.forEach(s => {
      if (s.type === 'text' && s.id && (s as TextStroke).isMindMap) {
        mindMapMap.set(s.id, s as TextStroke);
      }
    });

    // Compute visible viewport bounds in world coordinates for viewport culling
    const vpMargin = 100 / scaleRef.current;
    const vpMinX = -panXRef.current / scaleRef.current - vpMargin;
    const vpMinY = -panYRef.current / scaleRef.current - vpMargin;
    const vpMaxX = (viewport.w - panXRef.current) / scaleRef.current + vpMargin;
    const vpMaxY = (viewport.h - panYRef.current) / scaleRef.current + vpMargin;

    // Render strokes with viewport culling and animation transforms.
    // When highlighters are present, draw them in a middle layer above images/masks
    // and beneath ink/shapes/text so fast source-over blending keeps text crisp.
    const renderStrokeEntry = (s: Stroke, idx: number) => {
      if (s._editing) return;

      const animNode = collapseAnimNodesRef?.current?.get((s as TextStroke).id || '');
      const isHidden = isMindMapNodeHidden(s, strokesRef.current, mindMapMap);

      // If hidden and not currently playing an animation, skip rendering
      if (isHidden && !animNode) return;
      if (animNode && animNode.isCollapsing && animNode.opacity <= 0.001) return;

      // Viewport culling check: skip elements completely outside the visible view
      if (!selectedIndicesRef.current.includes(idx) && !(s.type === 'text' && (s as TextStroke).isMindMap)) {
        const b = getBounds(s, ctx);
        if (b && (b.x + b.w < vpMinX || b.x > vpMaxX || b.y + b.h < vpMinY || b.y > vpMaxY)) {
          return;
        }
      }

      let strokeToRender = s;
      if (idx === flashingIdx && flashOn) {
        strokeToRender = {
          ...s,
          color: '#3b82f6', // Vivid selection blue
          size: s.type === 'text' ? s.size : s.size + 4, // Thicker to highlight lines of non-text elements
        };
      }

      const isFloating =
        !animNode &&
        isMindMapPresentingRef?.current &&
        floatingMindMapNodeIdRef?.current &&
        s.type === 'text' &&
        (s as TextStroke).id === floatingMindMapNodeIdRef.current;

      const isPendingDelete = Boolean(eraserPendingDeleteRef?.current.has(idx));

      if (animNode) {
        ctx.save();
        const box = getMindMapNodeBox(s as TextStroke, ctx);
        const cx = animNode.currentX + box.w / 2;
        const cy = animNode.currentY + box.h / 2;
        ctx.translate(cx, cy);
        ctx.scale(animNode.scale, animNode.scale);
        ctx.translate(-cx, -cy);
        ctx.globalAlpha *= animNode.opacity * (isPendingDelete ? 0.28 : 1);

        renderShape(ctx, strokeToRender, resolvedDarkRef.current, () => {
          redraw();
        });

        if (selectedIndicesRef.current.includes(idx) && !animNode.isCollapsing) {
          const isDragging = isDraggingSelectionRef.current;
          if (!(isDragging && s.groupId)) {
            drawSelectionBox(ctx, s, scaleRef.current, ctx, selectedIndicesRef.current.length === 1);
          }
        }
        ctx.restore();
      } else if (isFloating) {
        // Floating / levitation animation effect on the active presentation node
        const floatY = Math.sin(Date.now() / 320) * 4.5;
        ctx.save();
        ctx.translate(0, floatY);
        if (isPendingDelete) ctx.globalAlpha *= 0.28;

        renderShape(ctx, strokeToRender, resolvedDarkRef.current, () => {
          redraw();
        });

        if (selectedIndicesRef.current.includes(idx)) {
          const isDragging = isDraggingSelectionRef.current;
          if (!(isDragging && s.groupId)) {
            drawSelectionBox(ctx, s, scaleRef.current, ctx, selectedIndicesRef.current.length === 1);
          }
        }
        ctx.restore();
      } else {
        if (isPendingDelete) {
          ctx.save();
          ctx.globalAlpha *= 0.28;
          renderShape(ctx, strokeToRender, resolvedDarkRef.current, () => {
            redraw();
          });
          ctx.restore();
        } else {
          renderShape(ctx, strokeToRender, resolvedDarkRef.current, () => {
            redraw();
          });
        }
        if (selectedIndicesRef.current.includes(idx)) {
          const isDragging = isDraggingSelectionRef.current;
          if (!(isDragging && s.groupId)) {
            drawSelectionBox(ctx, s, scaleRef.current, ctx, selectedIndicesRef.current.length === 1);
          }
        }
      }
    };

    const isActiveHighlighter = activeDrawingRef.current?.type === 'highlighter';
    const hasHighlighters =
      isActiveHighlighter || strokesRef.current.some(s => s && s.type === 'highlighter');
    if (hasHighlighters) {
      if (!highlighterCanvasRef.current) {
        highlighterCanvasRef.current = document.createElement('canvas');
      }
      const activeHlInsertIdx = isActiveHighlighter
        ? getHighlighterInsertIndex(strokesRef.current)
        : -1;
      let activeHlQueued = false;

      let hlEntries: { stroke: Stroke; dimmed: boolean }[] = [];
      let hlSelectedIndices: number[] = [];

      const flushHighlighterRun = () => {
        if (hlEntries.length === 0) return;
        const entriesToDraw = hlEntries;
        const selectedToDraw = hlSelectedIndices;
        hlEntries = [];
        hlSelectedIndices = [];

        const composited = renderHighlighterLayer(
          ctx,
          highlighterCanvasRef.current!,
          resolvedDarkRef.current,
          hlCtx => {
            entriesToDraw.forEach(({ stroke: strokeToRender, dimmed }) => {
              if (dimmed) {
                hlCtx.save();
                hlCtx.globalAlpha *= 0.28;
                renderShape(hlCtx, strokeToRender, resolvedDarkRef.current, undefined, true);
                hlCtx.restore();
              } else {
                renderShape(hlCtx, strokeToRender, resolvedDarkRef.current, undefined, true);
              }
            });
          }
        );

        if (!composited) {
          entriesToDraw.forEach(({ stroke: strokeToRender, dimmed }) => {
            if (dimmed) {
              ctx.save();
              ctx.globalAlpha *= 0.28;
              renderShape(ctx, strokeToRender, resolvedDarkRef.current);
              ctx.restore();
            } else {
              renderShape(ctx, strokeToRender, resolvedDarkRef.current);
            }
          });
        }

        selectedToDraw.forEach(selIdx => {
          const selStroke = strokesRef.current[selIdx];
          const isDragging = isDraggingSelectionRef.current;
          if (selStroke && !(isDragging && selStroke.groupId)) {
            drawSelectionBox(ctx, selStroke, scaleRef.current, ctx, selectedIndicesRef.current.length === 1);
          }
        });
      };

      for (let idx = 0; idx < strokesRef.current.length; idx++) {
        if (isActiveHighlighter && !activeHlQueued && idx === activeHlInsertIdx && activeDrawingRef.current) {
          hlEntries.push({ stroke: activeDrawingRef.current, dimmed: false });
          activeHlQueued = true;
        }

        const s = strokesRef.current[idx];
        if (!s || s._editing) continue;

        if (s.type === 'highlighter') {
          const isSelected = selectedIndicesRef.current.includes(idx);
          const isPendingDelete = Boolean(eraserPendingDeleteRef?.current.has(idx));
          if (!isSelected && !isPendingDelete) {
            const b = getBounds(s, ctx);
            if (b && (b.x + b.w < vpMinX || b.x > vpMaxX || b.y + b.h < vpMinY || b.y > vpMaxY)) {
              continue;
            }
          }
          let strokeToRender = s;
          if (idx === flashingIdx && flashOn) {
            strokeToRender = {
              ...s,
              color: '#3b82f6',
              size: s.size + 4,
            };
          }
          hlEntries.push({ stroke: strokeToRender, dimmed: isPendingDelete });
          if (isSelected) {
            hlSelectedIndices.push(idx);
          }
        } else {
          flushHighlighterRun();
          renderStrokeEntry(s, idx);
        }
      }

      if (isActiveHighlighter && !activeHlQueued && activeDrawingRef.current) {
        hlEntries.push({ stroke: activeDrawingRef.current, dimmed: false });
        activeHlQueued = true;
      }

      flushHighlighterRun();
    } else {
      strokesRef.current.forEach(renderStrokeEntry);
    }

    // Draw Mind Map drop target indicator during drag reparenting
    if (mmDropTargetIdRef.current) {
      const targetStroke = strokesRef.current.find(
        s => s.type === 'text' && (s as TextStroke).id === mmDropTargetIdRef.current && !isMindMapNodeHidden(s, strokesRef.current)
      ) as TextStroke | undefined;
      if (targetStroke) {
        const box = getMindMapNodeBox(targetStroke, ctx);
        ctx.save();
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.shadowColor = 'rgba(34, 197, 94, 0.5)';
        ctx.shadowBlur = 10;
        const r = targetStroke.isRoot ? 12 : 8;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(box.x - 4, box.y - 4, box.w + 8, box.h + 8, r + 2);
        } else {
          ctx.rect(box.x - 4, box.y - 4, box.w + 8, box.h + 8);
        }
        ctx.stroke();

        ctx.font = 'bold 12px sans-serif';
        ctx.fillStyle = '#22c55e';
        ctx.textAlign = 'center';
        ctx.fillText('Drop to connect as child', box.x + box.w / 2, box.y - 10);
        ctx.restore();
      }
    }

    // Render active drawing stroke (active highlighters are already composited inside the highlighter layer)
    if (activeDrawingRef.current && activeDrawingRef.current.type !== 'highlighter') {
      const activeStroke = activeDrawingRef.current;
      renderShape(ctx, activeStroke, resolvedDarkRef.current);

      // Transient dashed guide outline for borderless mask rectangles during active drag
      if (activeStroke.type === 'rect' && activeStroke.filled && activeStroke.noStroke) {
        ctx.save();
        const invScale = 1 / (scaleRef.current || 1);
        ctx.strokeStyle = isLightBackgroundColor(activeStroke.color)
          ? 'rgba(0, 0, 0, 0.45)'
          : 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = invScale;
        ctx.setLineDash([4 * invScale, 4 * invScale]);
        ctx.strokeRect(activeStroke.x, activeStroke.y, activeStroke.w, activeStroke.h);
        ctx.restore();
      }
    }

    // Draw marquee selection box if active
    if (marqueeBoundsRef.current) {
      ctx.save();
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
      ctx.lineWidth = 1.5 / scaleRef.current;
      ctx.setLineDash([4 / scaleRef.current, 4 / scaleRef.current]);
      ctx.fillStyle = 'rgba(59, 130, 246, 0.08)';
      const mb = marqueeBoundsRef.current;
      ctx.beginPath();
      ctx.rect(mb.x, mb.y, mb.w, mb.h);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Draw eraser destructive bounding-box overlays above strokes so targets stay clearly visible
    const pendingDeleteSet = eraserPendingDeleteRef?.current;
    if (pendingDeleteSet && pendingDeleteSet.size > 0) {
      pendingDeleteSet.forEach(idx => {
        const s = strokesRef.current[idx];
        if (s && !s._editing) {
          drawEraserHoverBox(ctx, s, scaleRef.current, ctx, true);
        }
      });
    } else if (eraserHoverIdxRef?.current !== null && eraserHoverIdxRef?.current !== undefined) {
      const hoveredStroke = strokesRef.current[eraserHoverIdxRef.current];
      if (hoveredStroke && !hoveredStroke._editing) {
        drawEraserHoverBox(ctx, hoveredStroke, scaleRef.current, ctx, false);
      }
    }

    // Draw fading drag-eraser trail ribbon and schedule fade frames until fully expired
    if (eraserTrailRef && eraserTrailRef.current.length > 0) {
      const now = performance.now();
      const kept = eraserTrailRef.current.filter(pt => now - pt.t < ERASER_TRAIL_MAX_AGE_MS);
      eraserTrailRef.current = kept;
      if (kept.length > 1) {
        drawEraserTrail(ctx, kept, scaleRef.current, now, ERASER_TRAIL_MAX_AGE_MS);
      }
      if (kept.length > 0) {
        if (eraserTrailRafIdRef.current === null) {
          eraserTrailRafIdRef.current = requestAnimationFrame(() => {
            eraserTrailRafIdRef.current = null;
            performRedrawRef.current({ cameraOnly: true });
          });
        }
      } else if (eraserTrailRafIdRef.current !== null) {
        cancelAnimationFrame(eraserTrailRafIdRef.current);
        eraserTrailRafIdRef.current = null;
      }
    }
    }

    if (zoomMarqueeBoundsRef && zoomMarqueeBoundsRef.current) {
      ctx.save();
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.8)';
      ctx.lineWidth = 2 / scaleRef.current;
      ctx.setLineDash([4 / scaleRef.current, 4 / scaleRef.current]);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.1)';
      const zb = zoomMarqueeBoundsRef.current;
      ctx.beginPath();
      ctx.rect(zb.x, zb.y, zb.w, zb.h);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    repositionTextareaRef.current?.();
  }, [
    canvasRef,
    strokesRef,
    viewport,
    panXRef,
    panYRef,
    scaleRef,
    resolvedDarkRef,
    flashingIdx,
    flashOn,
    selectedIndicesRef,
    isDraggingSelectionRef,
    springItemsRef,
    collapseAnimNodesRef,
    mmDropTargetIdRef,
    activeDrawingRef,
    marqueeBoundsRef,
    elementsVisibleRef,
  ]);

  const performRedrawRef = useRef(performRedraw);
  performRedrawRef.current = performRedraw;

  const redraw = useCallback((options?: RedrawOptions) => {
    if (!options?.cameraOnly) {
      pendingNeedsLayoutRef.current = true;
    }
    if (redrawRafIdRef.current === null) {
      redrawRafIdRef.current = requestAnimationFrame(() => {
        redrawRafIdRef.current = null;
        const needsLayout = pendingNeedsLayoutRef.current;
        pendingNeedsLayoutRef.current = false;
        performRedrawRef.current({ cameraOnly: !needsLayout });
      });
    }
  }, []);

  const redrawNow = useCallback((options?: RedrawOptions) => {
    if (!options?.cameraOnly) {
      pendingNeedsLayoutRef.current = true;
    }
    if (redrawRafIdRef.current !== null) {
      cancelAnimationFrame(redrawRafIdRef.current);
      redrawRafIdRef.current = null;
    }
    const needsLayout = pendingNeedsLayoutRef.current;
    pendingNeedsLayoutRef.current = false;
    performRedrawRef.current({ cameraOnly: !needsLayout });
  }, []);

  // Cancel any pending coalesced redraw and release offscreen buffer on unmount
  useEffect(() => {
    return () => {
      if (redrawRafIdRef.current !== null) {
        cancelAnimationFrame(redrawRafIdRef.current);
        redrawRafIdRef.current = null;
      }
      if (eraserTrailRafIdRef.current !== null) {
        cancelAnimationFrame(eraserTrailRafIdRef.current);
        eraserTrailRafIdRef.current = null;
      }
      if (highlighterCanvasRef.current) {
        highlighterCanvasRef.current.width = 0;
        highlighterCanvasRef.current.height = 0;
        highlighterCanvasRef.current = null;
      }
    };
  }, []);

  // Synchronous redraw on mount and when viewport, resolvedDark, flashingIdx, or flashOn change (prevents blank flash on canvas resize)
  useEffect(() => {
    redrawNow();
  }, [performRedraw, viewport, resolvedDark, flashingIdx, flashOn, redrawNow]);

  // Continuous animation loop for active mind map presentation floating effect
  useEffect(() => {
    let animId: number | null = null;
    const loop = () => {
      if (isMindMapPresentingRef?.current && floatingMindMapNodeIdRef?.current) {
        redrawNow({ cameraOnly: true });
        animId = requestAnimationFrame(loop);
      }
    };

    if (isMindMapPresentingRef?.current && floatingMindMapNodeIdRef?.current) {
      animId = requestAnimationFrame(loop);
    }

    return () => {
      if (animId !== null) {
        cancelAnimationFrame(animId);
      }
    };
  }, [isMindMapPresentingRef?.current, floatingMindMapNodeIdRef?.current, redrawNow]);

  return { redraw, redrawNow };
}
