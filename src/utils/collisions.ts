import { Stroke, TextStroke, Bounds } from '../types';
import { getBounds, moveShape } from './geometry';
import { isMindMapNodeHidden } from './mindmap';

export interface CollisionEntity {
  id: string; // mindMapId for mindmap trees, groupId for groups, or stroke id/index for standalone text
  type: 'mindmap' | 'group' | 'text';
  strokeIndices: number[];
  bounds: Bounds;
  isPinned: boolean;
}

/**
 * Computes the unified bounding box for a set of stroke indices (e.g. all nodes in a mindmap tree or elements in a group).
 */
export function computeEntityBounds(
  strokes: Stroke[],
  indices: number[],
  ctx2d?: CanvasRenderingContext2D | null
): Bounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  indices.forEach(idx => {
    const s = strokes[idx];
    if (!s) return;
    if (isMindMapNodeHidden(s, strokes)) return;
    const b = getBounds(s, ctx2d);
    if (!b) return;
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
  });

  if (minX === Infinity) return null;
  return {
    x: minX,
    y: minY,
    w: maxX - minX,
    h: maxY - minY,
  };
}

/**
 * Extracts all collision-active entities (Mind Map trees, grouped entities & standalone text elements) from the whiteboard.
 */
export function extractCollisionEntities(
  strokes: Stroke[],
  pinnedIndices: number[] = [],
  ctx2d?: CanvasRenderingContext2D | null
): CollisionEntity[] {
  const pinnedIndexSet = new Set(pinnedIndices);
  const groupClusters = new Map<string, number[]>();
  const mindMapGroups = new Map<string, number[]>();
  const standaloneTextEntities: CollisionEntity[] = [];
  const entities: CollisionEntity[] = [];

  // Group mindmap nodes, group clusters, and collect standalone text elements
  strokes.forEach((s, idx) => {
    if (!s) return;
    if (isMindMapNodeHidden(s, strokes)) return;

    if (s.groupId) {
      if (!groupClusters.has(s.groupId)) {
        groupClusters.set(s.groupId, []);
      }
      groupClusters.get(s.groupId)!.push(idx);
      return;
    }

    if (s.type === 'text') {
      const ts = s as TextStroke;
      if (ts.isMindMap) {
        const mmId = ts.mindMapId || (ts.isRoot ? ts.id : undefined);
        if (mmId) {
          if (!mindMapGroups.has(mmId)) {
            mindMapGroups.set(mmId, []);
          }
          mindMapGroups.get(mmId)!.push(idx);
        }
      } else {
        const bounds = getBounds(ts, ctx2d);
        if (bounds && bounds.w > 0 && bounds.h > 0) {
          standaloneTextEntities.push({
            id: ts.id || `text_${idx}`,
            type: 'text',
            strokeIndices: [idx],
            bounds,
            isPinned: pinnedIndexSet.has(idx),
          });
        }
      }
    }
  });

  // Build collision entities for each group cluster
  groupClusters.forEach((indices, grpId) => {
    const bounds = computeEntityBounds(strokes, indices, ctx2d);
    if (bounds && bounds.w > 0 && bounds.h > 0) {
      const isPinned = indices.some(i => pinnedIndexSet.has(i));
      entities.push({
        id: grpId,
        type: 'group',
        strokeIndices: indices,
        bounds,
        isPinned,
      });
    }
  });

  // Build collision entities for each mindmap tree
  mindMapGroups.forEach((indices, mmId) => {
    const bounds = computeEntityBounds(strokes, indices, ctx2d);
    if (bounds && bounds.w > 0 && bounds.h > 0) {
      const isPinned = indices.some(i => pinnedIndexSet.has(i));
      entities.push({
        id: mmId,
        type: 'mindmap',
        strokeIndices: indices,
        bounds,
        isPinned,
      });
    }
  });

  // Add standalone text entities
  entities.push(...standaloneTextEntities);

  return entities;
}

/**
 * Resolves overlaps between mindmaps and text elements by gently pushing non-pinned entities away.
 * @param strokes Array of whiteboard strokes (mutated in place when entities move)
 * @param pinnedIndices Array of stroke indices that are currently active/pinned (e.g. dragged by user)
 * @param ctx2d Canvas 2D rendering context for text bounds calculation
 * @param margin Safety gap distance in pixels between entities (default: 20px)
 * @returns true if any stroke was shifted
 */
export function resolveCollisionPushes(
  strokes: Stroke[],
  pinnedIndices: number[] = [],
  ctx2d?: CanvasRenderingContext2D | null,
  margin = 20
): boolean {
  const entities = extractCollisionEntities(strokes, pinnedIndices, ctx2d);
  if (entities.length < 2) return false;

  let totalMoved = false;
  const maxIterations = 6;

  for (let iter = 0; iter < maxIterations; iter++) {
    let movedInIter = false;

    for (let i = 0; i < entities.length; i++) {
      for (let j = i + 1; j < entities.length; j++) {
        const e1 = entities[i];
        const e2 = entities[j];

        const b1 = e1.bounds;
        const b2 = e2.bounds;

        const left1 = b1.x - margin / 2;
        const right1 = b1.x + b1.w + margin / 2;
        const top1 = b1.y - margin / 2;
        const bottom1 = b1.y + b1.h + margin / 2;

        const left2 = b2.x - margin / 2;
        const right2 = b2.x + b2.w + margin / 2;
        const top2 = b2.y - margin / 2;
        const bottom2 = b2.y + b2.h + margin / 2;

        // Check if bounding boxes overlap with safety cushion
        if (left1 < right2 && right1 > left2 && top1 < bottom2 && bottom1 > top2) {
          const overlapX = Math.min(right1 - left2, right2 - left1);
          const overlapY = Math.min(bottom1 - top2, bottom2 - top1);

          if (overlapX <= 0 || overlapY <= 0) continue;

          let dx1 = 0, dy1 = 0;
          let dx2 = 0, dy2 = 0;

          const center1X = b1.x + b1.w / 2;
          const center1Y = b1.y + b1.h / 2;
          const center2X = b2.x + b2.w / 2;
          const center2Y = b2.y + b2.h / 2;

          // Push along axis of smaller overlap distance
          if (overlapX < overlapY) {
            const dirX = center1X < center2X ? 1 : -1;
            const pushX = overlapX * dirX;

            if (e1.isPinned && !e2.isPinned) {
              dx2 = pushX;
            } else if (!e1.isPinned && e2.isPinned) {
              dx1 = -pushX;
            } else if (!e1.isPinned && !e2.isPinned) {
              dx1 = -pushX * 0.5;
              dx2 = pushX * 0.5;
            }
          } else {
            const dirY = center1Y < center2Y ? 1 : -1;
            const pushY = overlapY * dirY;

            if (e1.isPinned && !e2.isPinned) {
              dy2 = pushY;
            } else if (!e1.isPinned && e2.isPinned) {
              dy1 = -pushY;
            } else if (!e1.isPinned && !e2.isPinned) {
              dy1 = -pushY * 0.5;
              dy2 = pushY * 0.5;
            }
          }

          if (dx1 !== 0 || dy1 !== 0) {
            e1.strokeIndices.forEach(idx => {
              if (strokes[idx]) moveShape(strokes[idx], dx1, dy1);
            });
            e1.bounds.x += dx1;
            e1.bounds.y += dy1;
            movedInIter = true;
            totalMoved = true;
          }

          if (dx2 !== 0 || dy2 !== 0) {
            e2.strokeIndices.forEach(idx => {
              if (strokes[idx]) moveShape(strokes[idx], dx2, dy2);
            });
            e2.bounds.x += dx2;
            e2.bounds.y += dy2;
            movedInIter = true;
            totalMoved = true;
          }
        }
      }
    }

    if (!movedInIter) break;
  }

  return totalMoved;
}
