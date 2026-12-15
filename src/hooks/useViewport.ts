import React, { useRef, useCallback, useEffect } from 'react';
import { ViewportState } from '../types';

export interface RedrawOptions {
  cameraOnly?: boolean;
}

export interface UseViewportProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  redraw?: (options?: RedrawOptions) => void;
  redrawNow?: (options?: RedrawOptions) => void;
  setScaleState?: (scale: number) => void;
  initialViewport?: ViewportState;
  onViewportChange?: (viewport: ViewportState) => void;
}

const FRAME_MS_60HZ = 1000 / 60;
const SCALE_UI_THROTTLE_MS = 100;

export function useViewport({ canvasRef, redraw, redrawNow, setScaleState, initialViewport, onViewportChange }: UseViewportProps) {
  // Coordinate math Refs to avoid React render delays
  const panXRef = useRef(initialViewport?.panX ?? 0);
  const panYRef = useRef(initialViewport?.panY ?? 0);
  const scaleRef = useRef(initialViewport?.scale ?? 1);
  const targetScaleRef = useRef(initialViewport?.scale ?? 1);
  const zoomOriginXRef = useRef(0);
  const zoomOriginYRef = useRef(0);

  // Animation frame handlers, inertia vectors, and frame-timing refs
  const zoomRafIdRef = useRef<number | null>(null);
  const scrollRafIdRef = useRef<number | null>(null);
  const scrollVXRef = useRef(0);
  const scrollVYRef = useRef(0);
  const lastScrollTimeRef = useRef<number | null>(null);
  const lastZoomTimeRef = useRef<number | null>(null);
  const lastScaleUiUpdateRef = useRef<number>(0);

  // Gesture start snapshots for settle-based history tracking
  const scrollStartViewportRef = useRef<ViewportState | null>(null);
  const zoomStartViewportRef = useRef<ViewportState | null>(null);

  // Viewport history stack
  const viewportHistoryRef = useRef<ViewportState[]>([]);
  const viewportFutureRef = useRef<ViewportState[]>([]);
  const lastSavedViewportRef = useRef<ViewportState | null>(initialViewport || null);
  const lastSaveTimeRef = useRef<number>(0);

  const paintCamera = redrawNow ?? redraw;

  const updateScaleUiThrottled = useCallback((scale: number, now: number, force: boolean = false) => {
    if (!setScaleState) return;
    if (force || now - lastScaleUiUpdateRef.current >= SCALE_UI_THROTTLE_MS) {
      lastScaleUiUpdateRef.current = now;
      setScaleState(scale);
    }
  }, [setScaleState]);

  useEffect(() => {
    return () => {
      if (zoomRafIdRef.current !== null) {
        cancelAnimationFrame(zoomRafIdRef.current);
        zoomRafIdRef.current = null;
      }
      if (scrollRafIdRef.current !== null) {
        cancelAnimationFrame(scrollRafIdRef.current);
        scrollRafIdRef.current = null;
      }
    };
  }, []);

  const saveViewportState = useCallback((force: boolean = false, customSnapshot?: ViewportState) => {
    const targetState: ViewportState = customSnapshot ? { ...customSnapshot } : {
      panX: panXRef.current,
      panY: panYRef.current,
      scale: scaleRef.current,
    };
    
    // Don't save if it's practically identical to the last saved state or top of history
    const len = viewportHistoryRef.current.length;
    if (len > 0) {
      const top = viewportHistoryRef.current[len - 1];
      if (Math.abs(top.panX - targetState.panX) < 1 &&
          Math.abs(top.panY - targetState.panY) < 1 &&
          Math.abs(top.scale - targetState.scale) < 0.005) {
        return;
      }
    } else if (lastSavedViewportRef.current && !customSnapshot) {
      const last = lastSavedViewportRef.current;
      if (Math.abs(last.panX - targetState.panX) < 1 &&
          Math.abs(last.panY - targetState.panY) < 1 &&
          Math.abs(last.scale - targetState.scale) < 0.005) {
        return;
      }
    }

    const now = Date.now();
    if (!force && now - lastSaveTimeRef.current < 500 && !customSnapshot) {
      // Rapid sequence without explicit snapshot: update top of history
      if (viewportHistoryRef.current.length > 0) {
        viewportHistoryRef.current[viewportHistoryRef.current.length - 1] = targetState;
      }
      lastSavedViewportRef.current = targetState;
      lastSaveTimeRef.current = now;
      return;
    }
    
    viewportHistoryRef.current.push(targetState);
    if (viewportHistoryRef.current.length > 50) {
      viewportHistoryRef.current.shift();
    }
    viewportFutureRef.current = [];
    lastSavedViewportRef.current = targetState;
    lastSaveTimeRef.current = now;
  }, []);

  const notifyChange = useCallback(() => {
    onViewportChange?.({
      panX: panXRef.current,
      panY: panYRef.current,
      scale: scaleRef.current,
    });
  }, [onViewportChange]);

  const getScreenPos = useCallback(
    (e: PointerEvent | React.PointerEvent | MouseEvent | Touch | { clientX: number; clientY: number }) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    },
    [canvasRef]
  );

  const screenToWorld = useCallback((sx: number, sy: number) => {
    return {
      x: (sx - panXRef.current) / scaleRef.current,
      y: (sy - panYRef.current) / scaleRef.current,
    };
  }, []);

  const worldToScreen = useCallback((wx: number, wy: number) => {
    return {
      x: wx * scaleRef.current + panXRef.current,
      y: wy * scaleRef.current + panYRef.current,
    };
  }, []);

  // ── Smooth scrolling animation (delta-time normalized) ──
  const animateScroll = useCallback((now: number) => {
    const dtFrames = lastScrollTimeRef.current === null
      ? 1
      : Math.min(3.0, Math.max(0.1, (now - lastScrollTimeRef.current) / FRAME_MS_60HZ));
    lastScrollTimeRef.current = now;

    if (Math.abs(scrollVXRef.current) < 0.1 && Math.abs(scrollVYRef.current) < 0.1) {
      scrollRafIdRef.current = null;
      lastScrollTimeRef.current = null;
      scrollVXRef.current = 0;
      scrollVYRef.current = 0;
      notifyChange();

      // Settle scroll history checkpoint
      if (scrollStartViewportRef.current) {
        const start = scrollStartViewportRef.current;
        const dx = Math.abs(panXRef.current - start.panX);
        const dy = Math.abs(panYRef.current - start.panY);
        if (dx > 20 || dy > 20) {
          saveViewportState(true, start);
        }
        scrollStartViewportRef.current = null;
      }
      return;
    }

    const decay = Math.pow(0.88, dtFrames);
    const stepFactor = (1 - decay) / (1 - 0.88);
    panXRef.current -= scrollVXRef.current * stepFactor;
    panYRef.current -= scrollVYRef.current * stepFactor;
    scrollVXRef.current *= decay;
    scrollVYRef.current *= decay;
    paintCamera?.({ cameraOnly: true });
    notifyChange();
    scrollRafIdRef.current = requestAnimationFrame(animateScroll);
  }, [paintCamera, notifyChange, saveViewportState]);

  // ── Start wheel / trackpad scroll gesture ──
  const startScroll = useCallback(
    (dx: number, dy: number) => {
      if (zoomRafIdRef.current !== null) {
        cancelAnimationFrame(zoomRafIdRef.current);
        zoomRafIdRef.current = null;
        lastZoomTimeRef.current = null;
        targetScaleRef.current = scaleRef.current;
        updateScaleUiThrottled(scaleRef.current, performance.now(), true);
        if (zoomStartViewportRef.current) {
          const start = zoomStartViewportRef.current;
          const ds = Math.abs(scaleRef.current - start.scale);
          const px = Math.abs(panXRef.current - start.panX);
          const py = Math.abs(panYRef.current - start.panY);
          if (ds > 0.03 || px > 20 || py > 20) {
            saveViewportState(true, start);
          }
          zoomStartViewportRef.current = null;
        }
      }

      if (scrollStartViewportRef.current === null) {
        scrollStartViewportRef.current = {
          panX: panXRef.current,
          panY: panYRef.current,
          scale: scaleRef.current,
        };
      }

      scrollVXRef.current += dx * 0.05;
      scrollVYRef.current += dy * 0.05;
      if (!scrollRafIdRef.current) {
        lastScrollTimeRef.current = performance.now();
        scrollRafIdRef.current = requestAnimationFrame(animateScroll);
      }
    },
    [animateScroll, updateScaleUiThrottled, saveViewportState]
  );

  // ── Instant cancellation of viewport animations (Zoom & Inertia Scroll) ──
  const cancelViewportAnimations = useCallback(() => {
    let canceled = false;
    if (zoomRafIdRef.current !== null) {
      cancelAnimationFrame(zoomRafIdRef.current);
      zoomRafIdRef.current = null;
      lastZoomTimeRef.current = null;
      targetScaleRef.current = scaleRef.current;
      updateScaleUiThrottled(scaleRef.current, performance.now(), true);
      if (zoomStartViewportRef.current) {
        const start = zoomStartViewportRef.current;
        const ds = Math.abs(scaleRef.current - start.scale);
        const dx = Math.abs(panXRef.current - start.panX);
        const dy = Math.abs(panYRef.current - start.panY);
        if (ds > 0.03 || dx > 20 || dy > 20) {
          saveViewportState(true, start);
        }
        zoomStartViewportRef.current = null;
      }
      canceled = true;
    }
    if (scrollRafIdRef.current !== null) {
      cancelAnimationFrame(scrollRafIdRef.current);
      scrollRafIdRef.current = null;
      lastScrollTimeRef.current = null;
      scrollVXRef.current = 0;
      scrollVYRef.current = 0;
      if (scrollStartViewportRef.current) {
        const start = scrollStartViewportRef.current;
        const dx = Math.abs(panXRef.current - start.panX);
        const dy = Math.abs(panYRef.current - start.panY);
        if (dx > 20 || dy > 20) {
          saveViewportState(true, start);
        }
        scrollStartViewportRef.current = null;
      }
      canceled = true;
    }
    if (canceled) {
      notifyChange();
    }
  }, [notifyChange, updateScaleUiThrottled, saveViewportState]);

  // ── Smooth zoom at point ──
  const zoomAt = useCallback((sx: number, sy: number, newScale: number) => {
    const wx = (sx - panXRef.current) / scaleRef.current;
    const wy = (sy - panYRef.current) / scaleRef.current;
    scaleRef.current = newScale;
    panXRef.current = sx - wx * scaleRef.current;
    panYRef.current = sy - wy * scaleRef.current;
    notifyChange();
  }, [notifyChange]);

  const animateZoom = useCallback((now: number) => {
    const dtFrames = lastZoomTimeRef.current === null
      ? 1
      : Math.min(3.0, Math.max(0.1, (now - lastZoomTimeRef.current) / FRAME_MS_60HZ));
    lastZoomTimeRef.current = now;

    const diff = targetScaleRef.current - scaleRef.current;
    if (Math.abs(diff) < 0.0003) {
      zoomAt(zoomOriginXRef.current, zoomOriginYRef.current, targetScaleRef.current);
      paintCamera?.({ cameraOnly: true });
      updateScaleUiThrottled(targetScaleRef.current, now, true);
      zoomRafIdRef.current = null;
      lastZoomTimeRef.current = null;
      notifyChange();

      // Settle zoom history checkpoint
      if (zoomStartViewportRef.current) {
        const start = zoomStartViewportRef.current;
        const ds = Math.abs(scaleRef.current - start.scale);
        const dx = Math.abs(panXRef.current - start.panX);
        const dy = Math.abs(panYRef.current - start.panY);
        if (ds > 0.03 || dx > 20 || dy > 20) {
          saveViewportState(true, start);
        }
        zoomStartViewportRef.current = null;
      }
      return;
    }

    const alpha = 1 - Math.pow(1 - 0.16, dtFrames);
    zoomAt(zoomOriginXRef.current, zoomOriginYRef.current, scaleRef.current + diff * alpha);
    paintCamera?.({ cameraOnly: true });
    updateScaleUiThrottled(scaleRef.current, now, false);
    zoomRafIdRef.current = requestAnimationFrame(animateZoom);
  }, [zoomAt, paintCamera, updateScaleUiThrottled, notifyChange, saveViewportState]);

  const animateToViewport = useCallback((target: ViewportState) => {
    // Stop ongoing animations
    cancelViewportAnimations();
    
    if (!target || !Number.isFinite(target.panX) || !Number.isFinite(target.panY) || !Number.isFinite(target.scale)) {
      console.warn('animateToViewport received invalid target:', target);
      return;
    }
    
    targetScaleRef.current = target.scale;
    let lastTime: number | null = performance.now();
    
    const animateTransition = (now: number) => {
      const dtFrames = lastTime === null
        ? 1
        : Math.min(3.0, Math.max(0.1, (now - lastTime) / FRAME_MS_60HZ));
      lastTime = now;

      const diffX = target.panX - panXRef.current;
      const diffY = target.panY - panYRef.current;
      const diffScale = target.scale - scaleRef.current;
      
      if (Math.abs(diffX) < 0.5 && Math.abs(diffY) < 0.5 && Math.abs(diffScale) < 0.001) {
        panXRef.current = target.panX;
        panYRef.current = target.panY;
        scaleRef.current = target.scale;
        paintCamera?.({ cameraOnly: true });
        updateScaleUiThrottled(target.scale, now, true);
        zoomRafIdRef.current = null;
        notifyChange();
        return;
      }
      
      const alpha = 1 - Math.pow(1 - 0.2, dtFrames);
      panXRef.current += diffX * alpha;
      panYRef.current += diffY * alpha;
      scaleRef.current += diffScale * alpha;
      
      paintCamera?.({ cameraOnly: true });
      updateScaleUiThrottled(scaleRef.current, now, false);
      zoomRafIdRef.current = requestAnimationFrame(animateTransition);
    };
    
    zoomRafIdRef.current = requestAnimationFrame(animateTransition);
  }, [cancelViewportAnimations, paintCamera, updateScaleUiThrottled, notifyChange]);

  const undoViewport = useCallback(() => {
    cancelViewportAnimations();
    if (viewportHistoryRef.current.length === 0) return;
    
    // Save current state to future before moving back
    const currentState: ViewportState = {
      panX: panXRef.current,
      panY: panYRef.current,
      scale: scaleRef.current,
    };
    viewportFutureRef.current.push(currentState);
    
    const prevState = viewportHistoryRef.current.pop()!;
    lastSavedViewportRef.current = prevState;
    lastSaveTimeRef.current = Date.now();
    animateToViewport(prevState);
  }, [cancelViewportAnimations, animateToViewport]);

  const redoViewport = useCallback(() => {
    cancelViewportAnimations();
    if (viewportFutureRef.current.length === 0) return;
    
    // Save current state to history before moving forward
    const currentState: ViewportState = {
      panX: panXRef.current,
      panY: panYRef.current,
      scale: scaleRef.current,
    };
    viewportHistoryRef.current.push(currentState);
    
    const nextState = viewportFutureRef.current.pop()!;
    lastSavedViewportRef.current = nextState;
    lastSaveTimeRef.current = Date.now();
    animateToViewport(nextState);
  }, [cancelViewportAnimations, animateToViewport]);

  const startZoom = useCallback(
    (sx: number, sy: number, delta: number) => {
      // Settle any active momentum scrolling immediately so it doesn't fight zoom
      if (scrollRafIdRef.current !== null) {
        cancelAnimationFrame(scrollRafIdRef.current);
        scrollRafIdRef.current = null;
        lastScrollTimeRef.current = null;
        scrollVXRef.current = 0;
        scrollVYRef.current = 0;
        if (scrollStartViewportRef.current) {
          const start = scrollStartViewportRef.current;
          const dx = Math.abs(panXRef.current - start.panX);
          const dy = Math.abs(panYRef.current - start.panY);
          if (dx > 20 || dy > 20) {
            saveViewportState(true, start);
          }
          scrollStartViewportRef.current = null;
        }
      }

      if (zoomStartViewportRef.current === null) {
        zoomStartViewportRef.current = {
          panX: panXRef.current,
          panY: panYRef.current,
          scale: scaleRef.current,
        };
      }

      zoomOriginXRef.current = sx;
      zoomOriginYRef.current = sy;
      const factor = Math.exp(-delta * 0.001);
      targetScaleRef.current = Math.min(30, Math.max(0.05, targetScaleRef.current * factor));
      if (!zoomRafIdRef.current) {
        lastZoomTimeRef.current = performance.now();
        zoomRafIdRef.current = requestAnimationFrame(animateZoom);
      }
    },
    [animateZoom, saveViewportState]
  );

  return {
    panXRef,
    panYRef,
    scaleRef,
    targetScaleRef,
    zoomOriginXRef,
    zoomOriginYRef,
    zoomRafIdRef,
    scrollRafIdRef,
    scrollVXRef,
    scrollVYRef,
    getScreenPos,
    screenToWorld,
    worldToScreen,
    zoomAt,
    animateZoom,
    startZoom,
    startScroll,
    animateScroll,
    cancelViewportAnimations,
    notifyChange,
    saveViewportState,
    undoViewport,
    redoViewport,
    animateToViewport,
  };
}
