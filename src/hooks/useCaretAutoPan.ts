import React, { useRef, useEffect, useCallback } from 'react';

export interface UseCaretAutoPanOptions {
  panXRef: React.MutableRefObject<number>;
  panYRef: React.MutableRefObject<number>;
  scaleRef?: React.MutableRefObject<number>;
  textBackdropRef: React.RefObject<HTMLDivElement | null>;
  textInputRef?: React.RefObject<HTMLTextAreaElement | null>;
  isPanningRef: React.MutableRefObject<boolean>;
  redraw: (options?: { cameraOnly?: boolean }) => void;
  redrawNow?: (options?: { cameraOnly?: boolean }) => void;
  notifyChange?: () => void;
  saveViewportState?: (force?: boolean, stateSnapshot?: { panX: number; panY: number; scale: number }) => void;
  enableAutoPan?: boolean;
}

const FRAME_MS_60HZ = 1000 / 60;

export function useCaretAutoPan({
  panXRef,
  panYRef,
  scaleRef,
  textBackdropRef,
  textInputRef,
  isPanningRef,
  redraw,
  redrawNow,
  notifyChange,
  saveViewportState,
  enableAutoPan,
}: UseCaretAutoPanOptions) {
  const panAnimRafIdRef = useRef<number | null>(null);
  const targetPanXRef = useRef<number | null>(null);
  const targetPanYRef = useRef<number | null>(null);
  const lastPanTimeRef = useRef<number | null>(null);

  const paintCamera = redrawNow ?? redraw;

  // Transactional viewport waypoint tracking for auto-pan
  const autoPanStartViewportRef = useRef<{ panX: number; panY: number; scale: number } | null>(null);
  const settleTimerRef = useRef<NodeJS.Timeout | null>(null);

  const commitAutoPanViewport = useCallback(() => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (autoPanStartViewportRef.current) {
      const start = autoPanStartViewportRef.current;
      const dx = Math.abs(panXRef.current - start.panX);
      const dy = Math.abs(panYRef.current - start.panY);
      if (dx > 20 || dy > 20) {
        saveViewportState?.(true, start);
      }
      autoPanStartViewportRef.current = null;
    }
  }, [panXRef, panYRef, saveViewportState]);

  const animatePan = useCallback((now: number) => {
    const dtFrames = lastPanTimeRef.current === null
      ? 1
      : Math.min(3.0, Math.max(0.1, (now - lastPanTimeRef.current) / FRAME_MS_60HZ));
    lastPanTimeRef.current = now;

    if (targetPanXRef.current === null || targetPanYRef.current === null) {
      panAnimRafIdRef.current = null;
      lastPanTimeRef.current = null;
      return;
    }
    const dx = targetPanXRef.current - panXRef.current;
    const dy = targetPanYRef.current - panYRef.current;

    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
      panXRef.current = targetPanXRef.current;
      panYRef.current = targetPanYRef.current;
      targetPanXRef.current = null;
      targetPanYRef.current = null;
      panAnimRafIdRef.current = null;
      lastPanTimeRef.current = null;
      paintCamera({ cameraOnly: true });
      notifyChange?.();

      if (settleTimerRef.current !== null) {
        clearTimeout(settleTimerRef.current);
      }
      settleTimerRef.current = setTimeout(() => {
        commitAutoPanViewport();
      }, 500);
      return;
    }

    const alpha = 1 - Math.pow(1 - 0.2, dtFrames);
    panXRef.current += dx * alpha;
    panYRef.current += dy * alpha;
    paintCamera({ cameraOnly: true });
    notifyChange?.();
    panAnimRafIdRef.current = requestAnimationFrame(animatePan);
  }, [panXRef, panYRef, paintCamera, notifyChange, commitAutoPanViewport]);

  const panByAnimated = useCallback(
    (deltaX: number, deltaY: number) => {
      if (settleTimerRef.current !== null) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }

      if (autoPanStartViewportRef.current === null) {
        autoPanStartViewportRef.current = {
          panX: panXRef.current,
          panY: panYRef.current,
          scale: scaleRef?.current ?? 1,
        };
      }

      const currentTargetX =
        targetPanXRef.current !== null ? targetPanXRef.current : panXRef.current;
      const currentTargetY =
        targetPanYRef.current !== null ? targetPanYRef.current : panYRef.current;

      targetPanXRef.current = currentTargetX + deltaX;
      targetPanYRef.current = currentTargetY + deltaY;

      if (!panAnimRafIdRef.current) {
        lastPanTimeRef.current = performance.now();
        panAnimRafIdRef.current = requestAnimationFrame(animatePan);
      }
    },
    [animatePan, panXRef, panYRef, scaleRef]
  );

  const checkCaretAutoPan = useCallback((isExplicitUserAction: boolean = true) => {
    if (!isExplicitUserAction) return;
    if (enableAutoPan === false) return;
    if (targetPanXRef.current !== null || targetPanYRef.current !== null) return;
    if (isPanningRef.current) return;

    const backdrop = textBackdropRef.current;
    if (!backdrop || backdrop.style.display === 'none') return;

    const caretEl = backdrop.querySelector('#text-caret-pivot');
    if (!caretEl) return;

    const rect = caretEl.getBoundingClientRect();
    const caretX = rect.left;
    const caretY = rect.top;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const thresholdXRight = vw * 0.97;
    const thresholdXLeft = vw * 0.03;
    const thresholdYBottom = vh * 0.97;
    
    const targetXRight = vw * 0.90;
    const targetXLeft = vw * 0.10;
    const targetYBottom = vh * 0.90;

    let deltaX = 0;
    let deltaY = 0;

    if (caretX >= thresholdXRight) {
      deltaX = targetXRight - caretX;
    } else if (caretX <= thresholdXLeft) {
      deltaX = targetXLeft - caretX;
    }

    if (caretY >= thresholdYBottom) {
      deltaY = targetYBottom - caretY;
    }

    if (deltaX !== 0 || deltaY !== 0) {
      panByAnimated(deltaX, deltaY);
    }
  }, [enableAutoPan, isPanningRef, panByAnimated, textBackdropRef]);

  // Flush and commit on textarea blur
  useEffect(() => {
    const ta = textInputRef?.current;
    if (!ta) return;
    const handleBlur = () => {
      if (targetPanXRef.current !== null && targetPanYRef.current !== null) {
        if (panAnimRafIdRef.current !== null) {
          cancelAnimationFrame(panAnimRafIdRef.current);
          panAnimRafIdRef.current = null;
        }
        lastPanTimeRef.current = null;
        panXRef.current = targetPanXRef.current;
        panYRef.current = targetPanYRef.current;
        targetPanXRef.current = null;
        targetPanYRef.current = null;
        paintCamera({ cameraOnly: true });
        notifyChange?.();
      }
      commitAutoPanViewport();
    };
    ta.addEventListener('blur', handleBlur);
    return () => {
      ta.removeEventListener('blur', handleBlur);
    };
  }, [textInputRef, commitAutoPanViewport, panXRef, panYRef, paintCamera, notifyChange]);

  // Clean up RAF on unmount, committing pending state if any
  useEffect(() => {
    return () => {
      if (panAnimRafIdRef.current) {
        cancelAnimationFrame(panAnimRafIdRef.current);
      }
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
      }
      if (autoPanStartViewportRef.current) {
        const start = autoPanStartViewportRef.current;
        const dx = Math.abs(panXRef.current - start.panX);
        const dy = Math.abs(panYRef.current - start.panY);
        if (dx > 20 || dy > 20) {
          saveViewportState?.(true, start);
        }
      }
    };
  }, [panXRef, panYRef, saveViewportState]);

  return {
    checkCaretAutoPan,
    panByAnimated,
    commitAutoPanViewport,
    targetPanXRef,
    targetPanYRef,
    panAnimRafIdRef,
  };
}
