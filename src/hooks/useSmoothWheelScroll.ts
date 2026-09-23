import React, { useRef, useEffect, useCallback } from 'react';

export interface UseSmoothWheelScrollOptions {
  /**
   * Target scroll orientation:
   * - 'horizontal': maps standard deltaY or deltaX to scrollLeft (ideal for tab bars and horizontal strips)
   * - 'vertical': maps deltaY to scrollTop
   * - 'both': handles deltaX -> scrollLeft and deltaY -> scrollTop independently
   */
  orientation?: 'horizontal' | 'vertical' | 'both';
  /**
   * Easing factor for linear interpolation (lerp) per frame.
   * Default: 0.18 (silky smooth, responsive feel matching canvas zoom/pan)
   */
  lerpFactor?: number;
  /**
   * Line height multiplier when event.deltaMode === 1 (DOM_DELTA_LINE)
   */
  lineHeight?: number;
  /**
   * Callback invoked when a smooth scroll animation begins or resumes
   */
  onScrollStart?: () => void;
  /**
   * Callback invoked when the smooth scroll settles to its target position
   */
  onScrollEnd?: () => void;
}

export function useSmoothWheelScroll<T extends HTMLElement = HTMLDivElement>(
  containerRef: React.RefObject<T | null>,
  options: UseSmoothWheelScrollOptions = {}
) {
  const {
    orientation = 'horizontal',
    lerpFactor = 0.18,
    lineHeight = 24,
    onScrollStart,
    onScrollEnd,
  } = options;

  const targetLeftRef = useRef<number | null>(null);
  const targetTopRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    targetLeftRef.current = null;
    targetTopRef.current = null;
  }, []);

  const animate = useCallback(() => {
    const el = containerRef.current;
    if (!el || (targetLeftRef.current === null && targetTopRef.current === null)) {
      rafIdRef.current = null;
      onScrollEnd?.();
      return;
    }

    let isStillAnimating = false;

    // Horizontal axis interpolation
    if (targetLeftRef.current !== null) {
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      const target = Math.max(0, Math.min(maxScroll, targetLeftRef.current));
      const current = el.scrollLeft;
      const diff = target - current;

      if (Math.abs(diff) < 0.5) {
        el.scrollLeft = target;
        targetLeftRef.current = null;
      } else {
        el.scrollLeft = current + diff * lerpFactor;
        isStillAnimating = true;
      }
    }

    // Vertical axis interpolation
    if (targetTopRef.current !== null) {
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      const target = Math.max(0, Math.min(maxScroll, targetTopRef.current));
      const current = el.scrollTop;
      const diff = target - current;

      if (Math.abs(diff) < 0.5) {
        el.scrollTop = target;
        targetTopRef.current = null;
      } else {
        el.scrollTop = current + diff * lerpFactor;
        isStillAnimating = true;
      }
    }

    if (isStillAnimating) {
      rafIdRef.current = requestAnimationFrame(animate);
    } else {
      rafIdRef.current = null;
      onScrollEnd?.();
    }
  }, [containerRef, lerpFactor, onScrollEnd]);

  const handleWheel = useCallback(
    (e: React.WheelEvent<T> | WheelEvent) => {
      const el = containerRef.current;
      if (!el) return;

      let deltaX = e.deltaX;
      let deltaY = e.deltaY;

      // Handle deltaMode (pixels, lines, pages)
      if (e.deltaMode === 1) {
        deltaX *= lineHeight;
        deltaY *= lineHeight;
      } else if (e.deltaMode === 2) {
        deltaX *= el.clientWidth;
        deltaY *= el.clientHeight;
      }

      if (orientation === 'horizontal') {
        // Map either primary delta (trackpad horizontal swipe or standard mouse wheel deltaY) to horizontal scroll
        const rawDelta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
        if (rawDelta === 0) return;

        const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
        if (maxScroll <= 0) return;

        const base = targetLeftRef.current !== null ? targetLeftRef.current : el.scrollLeft;
        targetLeftRef.current = Math.max(0, Math.min(maxScroll, base + rawDelta));
      } else if (orientation === 'vertical') {
        if (deltaY === 0) return;
        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        if (maxScroll <= 0) return;

        const base = targetTopRef.current !== null ? targetTopRef.current : el.scrollTop;
        targetTopRef.current = Math.max(0, Math.min(maxScroll, base + deltaY));
      } else {
        // Both dimensions
        if (deltaX !== 0) {
          const maxLeft = Math.max(0, el.scrollWidth - el.clientWidth);
          if (maxLeft > 0) {
            const base = targetLeftRef.current !== null ? targetLeftRef.current : el.scrollLeft;
            targetLeftRef.current = Math.max(0, Math.min(maxLeft, base + deltaX));
          }
        }
        if (deltaY !== 0) {
          const maxTop = Math.max(0, el.scrollHeight - el.clientHeight);
          if (maxTop > 0) {
            const base = targetTopRef.current !== null ? targetTopRef.current : el.scrollTop;
            targetTopRef.current = Math.max(0, Math.min(maxTop, base + deltaY));
          }
        }
      }

      const hasTarget = targetLeftRef.current !== null || targetTopRef.current !== null;
      if (hasTarget && rafIdRef.current === null) {
        onScrollStart?.();
        rafIdRef.current = requestAnimationFrame(animate);
      }
    },
    [containerRef, orientation, lineHeight, animate, onScrollStart]
  );

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const scrollTo = useCallback(
    (targetPosition: { left?: number; top?: number }) => {
      const el = containerRef.current;
      if (!el) return;

      if (targetPosition.left !== undefined) {
        const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
        targetLeftRef.current = Math.max(0, Math.min(maxScroll, targetPosition.left));
      }
      if (targetPosition.top !== undefined) {
        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        targetTopRef.current = Math.max(0, Math.min(maxScroll, targetPosition.top));
      }

      const hasTarget = targetLeftRef.current !== null || targetTopRef.current !== null;
      if (hasTarget && rafIdRef.current === null) {
        onScrollStart?.();
        rafIdRef.current = requestAnimationFrame(animate);
      }
    },
    [containerRef, animate, onScrollStart]
  );

  const scrollBy = useCallback(
    (offset: { left?: number; top?: number }) => {
      const el = containerRef.current;
      if (!el) return;

      if (offset.left !== undefined) {
        const base = targetLeftRef.current !== null ? targetLeftRef.current : el.scrollLeft;
        const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
        targetLeftRef.current = Math.max(0, Math.min(maxScroll, base + offset.left));
      }
      if (offset.top !== undefined) {
        const base = targetTopRef.current !== null ? targetTopRef.current : el.scrollTop;
        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        targetTopRef.current = Math.max(0, Math.min(maxScroll, base + offset.top));
      }

      const hasTarget = targetLeftRef.current !== null || targetTopRef.current !== null;
      if (hasTarget && rafIdRef.current === null) {
        onScrollStart?.();
        rafIdRef.current = requestAnimationFrame(animate);
      }
    },
    [containerRef, animate, onScrollStart]
  );

  return {
    handleWheel,
    stop,
    scrollTo,
    scrollBy,
    targetLeftRef,
    targetTopRef,
  };
}
