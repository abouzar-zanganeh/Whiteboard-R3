import { Bounds, Stroke } from '../types';
import { boundsOverlap, getBounds } from './geometry';

export type LayerOrderAction =
  | 'bring-to-front'
  | 'bring-forward'
  | 'send-backward'
  | 'send-to-back';

export interface ReorderResult {
  strokes: Stroke[];
  selectedIndices: number[];
  moved: boolean;
}

const expandGroupIndicesLocal = (indices: number[], strokes: Stroke[]): number[] => {
  const valid = indices.filter(idx => idx >= 0 && idx < strokes.length && !!strokes[idx]);
  if (valid.length === 0) return [];

  const groupIds = new Set<string>();
  valid.forEach(idx => {
    const gId = strokes[idx]?.groupId;
    if (gId) groupIds.add(gId);
  });

  if (groupIds.size === 0) {
    return Array.from(new Set(valid)).sort((a, b) => a - b);
  }

  const expanded = new Set<number>(valid);
  strokes.forEach((stroke, idx) => {
    if (stroke?.groupId && groupIds.has(stroke.groupId)) {
      expanded.add(idx);
    }
  });

  return Array.from(expanded).sort((a, b) => a - b);
};

const arraysEqual = (a: number[], b: number[]): boolean => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
};

const computeReorderedPositions = (
  positions: number[],
  selectedSet: Set<number>,
  action: LayerOrderAction,
  strokes: Stroke[],
  ctx?: CanvasRenderingContext2D | null
): number[] => {
  const selected = positions.filter(idx => selectedSet.has(idx));
  if (selected.length === 0 || selected.length === positions.length) {
    return positions;
  }

  const unselected = positions.filter(idx => !selectedSet.has(idx));

  if (action === 'bring-to-front') {
    return [...unselected, ...selected];
  }

  if (action === 'send-to-back') {
    return [...selected, ...unselected];
  }

  // Overlap-aware step for bring-forward / send-backward, with single-slot fallback
  const selectedBounds: Bounds[] = [];
  for (const idx of selected) {
    const b = getBounds(strokes[idx], ctx);
    if (b) selectedBounds.push(b);
  }

  const overlapsSelection = (candidateIdx: number): boolean => {
    if (selectedBounds.length === 0) return false;
    const candidateBounds = getBounds(strokes[candidateIdx], ctx);
    if (!candidateBounds) return false;
    return selectedBounds.some(sb => boundsOverlap(sb, candidateBounds));
  };

  const firstSelectedPos = positions.findIndex(idx => selectedSet.has(idx));
  const lastSelectedPos = (() => {
    for (let i = positions.length - 1; i >= 0; i--) {
      if (selectedSet.has(positions[i])) return i;
    }
    return -1;
  })();

  if (action === 'bring-forward') {
    let targetUnselectedIdx: number | null = null;
    for (let i = firstSelectedPos + 1; i < positions.length; i++) {
      const idx = positions[i];
      if (!selectedSet.has(idx) && overlapsSelection(idx)) {
        targetUnselectedIdx = idx;
        break;
      }
    }

    if (targetUnselectedIdx !== null) {
      const insertAfterPos = unselected.indexOf(targetUnselectedIdx);
      const next = [
        ...unselected.slice(0, insertAfterPos + 1),
        ...selected,
        ...unselected.slice(insertAfterPos + 1),
      ];
      return arraysEqual(next, positions) ? positions : next;
    }

    if (lastSelectedPos < positions.length - 1) {
      const neighborIdx = positions[lastSelectedPos + 1];
      const insertAfterPos = unselected.indexOf(neighborIdx);
      return [
        ...unselected.slice(0, insertAfterPos + 1),
        ...selected,
        ...unselected.slice(insertAfterPos + 1),
      ];
    }

    return [...unselected, ...selected];
  }

  // send-backward
  let targetUnselectedIdx: number | null = null;
  for (let i = lastSelectedPos - 1; i >= 0; i--) {
    const idx = positions[i];
    if (!selectedSet.has(idx) && overlapsSelection(idx)) {
      targetUnselectedIdx = idx;
      break;
    }
  }

  if (targetUnselectedIdx !== null) {
    const insertBeforePos = unselected.indexOf(targetUnselectedIdx);
    const next = [
      ...unselected.slice(0, insertBeforePos),
      ...selected,
      ...unselected.slice(insertBeforePos),
    ];
    return arraysEqual(next, positions) ? positions : next;
  }

  if (firstSelectedPos > 0) {
    const neighborIdx = positions[firstSelectedPos - 1];
    const insertBeforePos = unselected.indexOf(neighborIdx);
    return [
      ...unselected.slice(0, insertBeforePos),
      ...selected,
      ...unselected.slice(insertBeforePos),
    ];
  }

  return [...selected, ...unselected];
};

/**
 * Computes a new stroke array with selected elements reordered in unified array order
 * so every element type (including pasted images, masks, highlighters, shapes, text,
 * tables, and mind maps) can move freely in front of or behind any other element.
 */
export function reorderStrokes(
  strokes: Stroke[],
  selectedIndices: number[],
  action: LayerOrderAction,
  ctx?: CanvasRenderingContext2D | null
): ReorderResult {
  const expanded = expandGroupIndicesLocal(selectedIndices, strokes);
  if (expanded.length === 0 || strokes.length <= 1) {
    return { strokes, selectedIndices: expanded, moved: false };
  }

  const selectedSet = new Set<number>(expanded);
  const positions: number[] = [];
  for (let i = 0; i < strokes.length; i++) {
    if (strokes[i]) positions.push(i);
  }

  const reordered = computeReorderedPositions(positions, selectedSet, action, strokes, ctx);
  if (arraysEqual(positions, reordered)) {
    return { strokes, selectedIndices: expanded, moved: false };
  }

  const newOrder = strokes.map((_, i) => i);
  for (let k = 0; k < positions.length; k++) {
    newOrder[positions[k]] = reordered[k];
  }

  const nextStrokes = newOrder.map(oldIdx => strokes[oldIdx]);
  const nextSelectedIndices: number[] = [];
  for (let newIdx = 0; newIdx < newOrder.length; newIdx++) {
    if (selectedSet.has(newOrder[newIdx])) {
      nextSelectedIndices.push(newIdx);
    }
  }

  return {
    strokes: nextStrokes,
    selectedIndices: nextSelectedIndices,
    moved: true,
  };
}

/**
 * Returns whether performing `action` would change the stacking order of the selection.
 */
export function canReorderSelection(
  strokes: Stroke[],
  selectedIndices: number[],
  action: LayerOrderAction,
  ctx?: CanvasRenderingContext2D | null
): boolean {
  return reorderStrokes(strokes, selectedIndices, action, ctx).moved;
}
