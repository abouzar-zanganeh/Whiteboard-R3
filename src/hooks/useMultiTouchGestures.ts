import React, { useEffect, useRef } from 'react';
import { ToolType, Bounds, Stroke } from '../types';

export interface UseMultiTouchGesturesProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  activeTool: ToolType;
  textInputRef: React.RefObject<HTMLTextAreaElement | null>;
  scaleRef: React.MutableRefObject<number>;
  targetScaleRef: React.MutableRefObject<number>;
  panXRef: React.MutableRefObject<number>;
  panYRef: React.MutableRefObject<number>;
  setScaleState: (scale: number) => void;
  redraw: (options?: { cameraOnly?: boolean }) => void;

  // Single-finger interaction states to abort during multi-touch gestures
  isDrawingRef: React.MutableRefObject<boolean>;
  activeDrawingRef: React.MutableRefObject<Stroke | null>;
  isMarqueeSelectingRef: React.MutableRefObject<boolean>;
  marqueeBoundsRef: React.MutableRefObject<Bounds | null>;
  setMarqueeBounds: (bounds: Bounds | null) => void;
  isDraggingSelectionRef: React.MutableRefObject<boolean>;
  isResizingRef: React.MutableRefObject<boolean>;
  isRotatingRef?: React.MutableRefObject<boolean>;
  isPanningRef: React.MutableRefObject<boolean>;
  setIsPanningState: (p: boolean) => void;
  longPressTimerRef?: React.MutableRefObject<NodeJS.Timeout | number | null>;
  longPressStartPosRef?: React.MutableRefObject<{ x: number; y: number } | null>;
  lastTapTimeRef?: React.MutableRefObject<number>;
  lastTapIndexRef?: React.MutableRefObject<number>;
  stopSpringAnimation?: (settle?: boolean) => void;
  cancelViewportAnimations?: () => void;
  saveViewportState?: (force?: boolean, stateSnapshot?: { panX: number; panY: number; scale: number }) => void;
}

export function useMultiTouchGestures({
  canvasRef,
  activeTool,
  textInputRef,
  scaleRef,
  targetScaleRef,
  panXRef,
  panYRef,
  setScaleState,
  redraw,
  isDrawingRef,
  activeDrawingRef,
  isMarqueeSelectingRef,
  marqueeBoundsRef,
  setMarqueeBounds,
  isDraggingSelectionRef,
  isResizingRef,
  isRotatingRef,
  isPanningRef,
  setIsPanningState,
  longPressTimerRef,
  longPressStartPosRef,
  lastTapTimeRef,
  lastTapIndexRef,
  stopSpringAnimation,
  cancelViewportAnimations,
  saveViewportState,
}: UseMultiTouchGesturesProps) {
  // Multi-Touch Gesture Tracking Refs (Pinch-to-Zoom & Two-Finger Pan)
  const isPinchingRef = useRef(false);
  const pinchStartDistRef = useRef(0);
  const pinchStartScaleRef = useRef(1);
  const pinchStartPanXRef = useRef(0);
  const pinchStartPanYRef = useRef(0);
  const pinchStartMidXRef = useRef(0);
  const pinchStartMidYRef = useRef(0);
  const lastScaleUiUpdateRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        isPinchingRef.current = true;

        // Cancel any in-flight zoom/momentum scroll loops
        cancelViewportAnimations?.();

        // Abort single-finger drawing or selection interactions
        if (isDrawingRef.current) {
          isDrawingRef.current = false;
          activeDrawingRef.current = null;
        }
        if (isMarqueeSelectingRef.current) {
          isMarqueeSelectingRef.current = false;
          marqueeBoundsRef.current = null;
          setMarqueeBounds(null);
        }
        if (isDraggingSelectionRef.current) {
          isDraggingSelectionRef.current = false;
        }
        if (isResizingRef.current) {
          isResizingRef.current = false;
        }
        if (isRotatingRef?.current) {
          isRotatingRef.current = false;
        }
        if (isPanningRef.current) {
          isPanningRef.current = false;
          setIsPanningState(false);
        }

        // Abort long press context menu timer
        if (longPressTimerRef && longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current as NodeJS.Timeout);
          longPressTimerRef.current = null;
        }
        if (longPressStartPosRef) {
          longPressStartPosRef.current = null;
        }

        // Abort double-tap text edit sequence
        if (lastTapTimeRef) {
          lastTapTimeRef.current = 0;
        }
        if (lastTapIndexRef) {
          lastTapIndexRef.current = -1;
        }

        // Settle any active spring physics
        if (stopSpringAnimation) {
          stopSpringAnimation(true);
        }

        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const rect = canvas.getBoundingClientRect();
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const midX = (t1.clientX + t2.clientX) / 2 - rect.left;
        const midY = (t1.clientY + t2.clientY) / 2 - rect.top;

        pinchStartDistRef.current = Math.max(dist, 1);
        pinchStartScaleRef.current = scaleRef.current;
        pinchStartPanXRef.current = panXRef.current;
        pinchStartPanYRef.current = panYRef.current;
        pinchStartMidXRef.current = midX;
        pinchStartMidYRef.current = midY;
      } else if (e.touches.length === 1) {
        // Allow unhindered user activation for text, mindmap and table tools so mobile inputs can focus/activate
        if (activeTool !== 'text' && activeTool !== 'mindmap' && activeTool !== 'table') {
          if (e.cancelable && document.activeElement !== textInputRef.current) {
            e.preventDefault();
          }
        }
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 || isPinchingRef.current) {
        if (e.cancelable) e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        if (!t1 || !t2) return;

        const rect = canvas.getBoundingClientRect();
        const currentDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const currentMidX = (t1.clientX + t2.clientX) / 2 - rect.left;
        const currentMidY = (t1.clientY + t2.clientY) / 2 - rect.top;

        const factor = currentDist / (pinchStartDistRef.current || 1);
        const newScale = Math.min(Math.max(pinchStartScaleRef.current * factor, 0.05), 30);

        const scaleRatio = newScale / (pinchStartScaleRef.current || 1);
        const dx = currentMidX - pinchStartMidXRef.current;
        const dy = currentMidY - pinchStartMidYRef.current;

        const newPanX = currentMidX - (pinchStartMidXRef.current - pinchStartPanXRef.current) * scaleRatio + dx;
        const newPanY = currentMidY - (pinchStartMidYRef.current - pinchStartPanYRef.current) * scaleRatio + dy;

        scaleRef.current = newScale;
        targetScaleRef.current = newScale;
        panXRef.current = newPanX;
        panYRef.current = newPanY;

        const now = performance.now();
        if (now - lastScaleUiUpdateRef.current >= 100) {
          lastScaleUiUpdateRef.current = now;
          setScaleState(newScale);
        }
        redraw({ cameraOnly: true });
      } else if (e.touches.length === 1 && isDrawingRef.current) {
        if (e.cancelable) e.preventDefault();
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        if (isPinchingRef.current) {
          lastScaleUiUpdateRef.current = performance.now();
          setScaleState(scaleRef.current);
          const ds = Math.abs(scaleRef.current - pinchStartScaleRef.current);
          const dx = Math.abs(panXRef.current - pinchStartPanXRef.current);
          const dy = Math.abs(panYRef.current - pinchStartPanYRef.current);
          if (ds > 0.03 || dx > 20 || dy > 20) {
            saveViewportState?.(true, {
              panX: pinchStartPanXRef.current,
              panY: pinchStartPanYRef.current,
              scale: pinchStartScaleRef.current,
            });
          }
        }
        isPinchingRef.current = false;
      }
    };

    canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', handleTouchEnd, { passive: false });

    return () => {
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
      canvas.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [activeTool]);

  return {
    isPinchingRef,
    pinchStartDistRef,
    pinchStartScaleRef,
    pinchStartPanXRef,
    pinchStartPanYRef,
    pinchStartMidXRef,
    pinchStartMidYRef,
  };
}
