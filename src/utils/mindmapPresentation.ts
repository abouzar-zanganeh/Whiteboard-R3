import { Stroke, TextStroke } from '../types';
import { getMindMapNodeBox, NodeBox } from './mindmap';

export type PresentationStepType = 'overview-start' | 'node' | 'overview-end';

export interface PresentationStep {
  id: string;
  type: PresentationStepType;
  title: string;
  breadcrumbs: string[];
  box: NodeBox;
  nodeId?: string;
  strokeId?: string;
  level?: number;
}

/**
 * Calculates panX, panY, and scale to fit and center a world bounding box
 * comfortably within the viewport with safe-area padding.
 */
export function calculateTargetViewport(
  box: NodeBox,
  canvasWidth: number,
  canvasHeight: number,
  paddingRatio: number = 0.22
): { panX: number; panY: number; scale: number } {
  const safeW = Math.max(canvasWidth, 320);
  const safeH = Math.max(canvasHeight, 240);

  const padRatio = Math.max(0.08, Math.min(paddingRatio, 0.4));
  const availW = safeW * (1 - padRatio * 2);
  const availH = safeH * (1 - padRatio * 2);

  const boxW = Math.max(box.w, 60);
  const boxH = Math.max(box.h, 32);

  const scaleX = availW / boxW;
  const scaleY = availH / boxH;

  let scale = Math.min(scaleX, scaleY);
  // Keep scale within sensible educational presentation boundaries
  scale = Math.min(Math.max(scale, 0.2), 2.2);

  const centerX = box.x + box.w / 2;
  const centerY = box.y + box.h / 2;

  const panX = safeW / 2 - centerX * scale;
  const panY = safeH / 2 - centerY * scale;

  return { panX, panY, scale };
}

/**
 * Finds the authoritative root node of a mind map tree given a target stroke or strokes array.
 */
export function findMindMapRoot(strokes: Stroke[], targetStroke?: Stroke | null): TextStroke | null {
  const mindMapStrokes = strokes.filter(
    (s): s is TextStroke => s.type === 'text' && !!(s as TextStroke).isMindMap && !!s.id
  );

  if (mindMapStrokes.length === 0) return null;

  const strokeMap = new Map<string, TextStroke>();
  mindMapStrokes.forEach(s => {
    if (s.id) strokeMap.set(s.id, s);
  });

  if (targetStroke && targetStroke.type === 'text' && (targetStroke as TextStroke).isMindMap) {
    let curr: TextStroke | undefined = targetStroke as TextStroke;
    const visited = new Set<string>();

    while (curr && curr.id && !visited.has(curr.id)) {
      visited.add(curr.id);
      if (curr.isRoot) return curr;
      if (!curr.parentId) break;
      const parent = strokeMap.get(curr.parentId);
      if (!parent) break;
      curr = parent;
    }

    if (curr && curr.mindMapId) {
      const rootCandidate = strokeMap.get(curr.mindMapId);
      if (rootCandidate) return rootCandidate;
    }

    if (curr) return curr;
  }

  // Fallback: search for explicit root, or orphan with no parentId
  const explicitRoot = mindMapStrokes.find(s => s.isRoot);
  if (explicitRoot) return explicitRoot;

  const orphanRoot = mindMapStrokes.find(s => !s.parentId);
  if (orphanRoot) return orphanRoot;

  return mindMapStrokes[0];
}

/**
 * Generates an ordered Depth-First Search (DFS) slide sequence for presenting a mind map.
 * Sequences through:
 * 1. Macro Overview of the whole mind map tree
 * 2. Root Concept
 * 3. Hierarchical branch traversal (deep dive into sub-branches and leaves)
 * 4. Summary Macro Overview consolidating the lesson
 */
export function generateMindMapPresentationSteps(
  strokes: Stroke[],
  targetStroke?: Stroke | null
): { steps: PresentationStep[]; rootStroke: TextStroke | null } {
  const root = findMindMapRoot(strokes, targetStroke);
  if (!root || !root.id) {
    return { steps: [], rootStroke: null };
  }

  const mindMapStrokes = strokes.filter(
    (s): s is TextStroke => s.type === 'text' && !!(s as TextStroke).isMindMap && !!s.id
  );

  const strokeMap = new Map<string, TextStroke>();
  mindMapStrokes.forEach(s => {
    if (s.id) strokeMap.set(s.id, s);
  });

  // Calculate bounding box for every node in the mindmap
  const nodeBoxes = new Map<string, NodeBox>();
  mindMapStrokes.forEach(s => {
    if (s.id) {
      nodeBoxes.set(s.id, getMindMapNodeBox(s));
    }
  });

  // Compute union bounding box for the entire tree
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const treeNodeIds = new Set<string>();
  function collectTreeIds(nodeId: string) {
    if (treeNodeIds.has(nodeId)) return;
    treeNodeIds.add(nodeId);
    const node = strokeMap.get(nodeId);
    if (!node) return;

    const box = nodeBoxes.get(nodeId);
    if (box) {
      minX = Math.min(minX, box.x);
      minY = Math.min(minY, box.y);
      maxX = Math.max(maxX, box.x + box.w);
      maxY = Math.max(maxY, box.y + box.h);
    }

    if (node.childIds && node.childIds.length > 0) {
      node.childIds.forEach(cId => collectTreeIds(cId));
    }
  }

  collectTreeIds(root.id);

  if (!isFinite(minX) || !isFinite(minY)) {
    const rootBox = nodeBoxes.get(root.id) || { x: root.x, y: root.y, w: 150, h: 50 };
    minX = rootBox.x;
    minY = rootBox.y;
    maxX = rootBox.x + rootBox.w;
    maxY = rootBox.y + rootBox.h;
  }

  // Margin cushion around complete mind map
  const margin = 40;
  const overallTreeBox: NodeBox = {
    x: minX - margin,
    y: minY - margin,
    w: (maxX - minX) + margin * 2,
    h: (maxY - minY) + margin * 2,
  };

  const steps: PresentationStep[] = [];
  const cleanRootTitle = root.text.replace(/\n/g, ' ').trim() || 'Mind Map';

  // 1. Initial Overview Slide
  steps.push({
    id: 'step-overview-start',
    type: 'overview-start',
    title: cleanRootTitle,
    breadcrumbs: ['Overview', cleanRootTitle],
    box: overallTreeBox,
    nodeId: root.id,
    strokeId: root.id,
    level: 0,
  });

  // 2. Root Concept Slide
  const rootBox = nodeBoxes.get(root.id) || { x: root.x, y: root.y, w: 120, h: 40 };
  steps.push({
    id: `step-node-${root.id}`,
    type: 'node',
    title: cleanRootTitle,
    breadcrumbs: [cleanRootTitle],
    box: rootBox,
    nodeId: root.id,
    strokeId: root.id,
    level: 0,
  });

  // 3. DFS Recursive Traversal of branches
  const visitedTraversal = new Set<string>([root.id]);

  function traverseBranch(nodeId: string, parentBreadcrumbs: string[], currentLevel: number) {
    const node = strokeMap.get(nodeId);
    if (!node || !node.id || visitedTraversal.has(node.id)) return;
    visitedTraversal.add(node.id);

    const cleanTitle = node.text.replace(/\n/g, ' ').trim() || `Topic ${currentLevel}`;
    const breadcrumbs = [...parentBreadcrumbs, cleanTitle];
    const box = nodeBoxes.get(node.id) || { x: node.x, y: node.y, w: 100, h: 36 };

    steps.push({
      id: `step-node-${node.id}`,
      type: 'node',
      title: cleanTitle,
      breadcrumbs,
      box,
      nodeId: node.id,
      strokeId: node.id,
      level: currentLevel,
    });

    if (node.childIds && node.childIds.length > 0) {
      node.childIds.forEach(cId => {
        traverseBranch(cId, breadcrumbs, currentLevel + 1);
      });
    }
  }

  if (root.childIds && root.childIds.length > 0) {
    root.childIds.forEach(cId => {
      traverseBranch(cId, [cleanRootTitle], 1);
    });
  }

  // 4. Final Overview Summary Slide
  steps.push({
    id: 'step-overview-end',
    type: 'overview-end',
    title: 'Lesson Summary',
    breadcrumbs: ['Summary', cleanRootTitle],
    box: overallTreeBox,
    nodeId: root.id,
    strokeId: root.id,
    level: 0,
  });

  return { steps, rootStroke: root };
}
