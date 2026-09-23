import { useRef, useCallback, useEffect } from 'react';
import { TextStroke } from '../types';

export interface SpringItem {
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
}

export const getNodeDepth = (nodeId: string, strokeMap: Map<string, TextStroke>): number => {
  let depth = 0;
  let curr = strokeMap.get(nodeId);
  while (curr && curr.parentId && !curr.isRoot) {
    depth++;
    const parent = strokeMap.get(curr.parentId);
    if (!parent || parent === curr) break;
    curr = parent;
  }
  return depth;
};

interface UseSpringPhysicsOptions {
  redraw: () => void;
  persistStrokes: () => void;
}

export function useSpringPhysics({ redraw, persistStrokes }: UseSpringPhysicsOptions) {
  const springAnimFrameRef = useRef<number | null>(null);
  const springItemsRef = useRef<SpringItem[]>([]);

  const redrawRef = useRef(redraw);
  const persistStrokesRef = useRef(persistStrokes);

  useEffect(() => {
    redrawRef.current = redraw;
  }, [redraw]);

  useEffect(() => {
    persistStrokesRef.current = persistStrokes;
  }, [persistStrokes]);

  const stopSpringAnimation = useCallback((snapToTarget = true) => {
    if (springAnimFrameRef.current !== null) {
      cancelAnimationFrame(springAnimFrameRef.current);
      springAnimFrameRef.current = null;
    }
    if (springItemsRef.current.length > 0) {
      if (snapToTarget) {
        springItemsRef.current.forEach(item => {
          item.stroke.x = item.targetX;
          item.stroke.y = item.targetY;
        });
      }
      springItemsRef.current = [];
    }
  }, []);

  const startSpringAnimation = useCallback(
    (items: SpringItem[]) => {
      stopSpringAnimation(true);
      if (items.length === 0) return;

      springItemsRef.current = items;

      let lastTime = performance.now();
      const stiffness = 260; // Damped harmonic spring stiffness
      const damping = 22; // Damping ratio for smooth elastic snap with minimal oscillation

      const animate = (now: number) => {
        let dt = (now - lastTime) / 1000;
        lastTime = now;
        if (dt > 0.032) dt = 0.032;
        if (dt <= 0) dt = 0.016;

        let allSettled = true;

        springItemsRef.current.forEach(item => {
          if (item.settled) return;

          const dx = item.currentX - item.targetX;
          const dy = item.currentY - item.targetY;

          // Mass increases slightly with tree depth for hierarchical elasticity / subtle whip lag
          const mass = 1.0 + item.depth * 0.12;

          const fx = -stiffness * dx - damping * item.vx;
          const fy = -stiffness * dy - damping * item.vy;

          const ax = fx / mass;
          const ay = fy / mass;

          item.vx += ax * dt;
          item.vy += ay * dt;

          item.currentX += item.vx * dt;
          item.currentY += item.vy * dt;

          item.stroke.x = item.currentX;
          item.stroke.y = item.currentY;

          const distSq = dx * dx + dy * dy;
          const velSq = item.vx * item.vx + item.vy * item.vy;

          if (distSq < 0.15 && velSq < 0.8) {
            item.currentX = item.targetX;
            item.currentY = item.targetY;
            item.stroke.x = item.targetX;
            item.stroke.y = item.targetY;
            item.vx = 0;
            item.vy = 0;
            item.settled = true;
          } else {
            allSettled = false;
          }
        });

        redrawRef.current();

        if (allSettled) {
          springAnimFrameRef.current = null;
          springItemsRef.current = [];
          persistStrokesRef.current();
        } else {
          springAnimFrameRef.current = requestAnimationFrame(animate);
        }
      };

      springAnimFrameRef.current = requestAnimationFrame(animate);
    },
    [stopSpringAnimation]
  );

  return {
    springItemsRef,
    stopSpringAnimation,
    startSpringAnimation,
    getNodeDepth,
  };
}
