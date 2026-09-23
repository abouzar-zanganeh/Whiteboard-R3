import { Stroke, TextStroke, MindMapAnimNode } from '../types';

export const DEFAULT_BRANCH_PALETTE = [
  '#3b82f6', // Blue
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#8b5cf6', // Purple
  '#06b6d4', // Cyan
  '#ef4444', // Red
  '#84cc16', // Lime
  '#d97706', // Yellow-orange
  '#6366f1', // Indigo
];

export function getBranchColorForIndex(index: number): string {
  return DEFAULT_BRANCH_PALETTE[index % DEFAULT_BRANCH_PALETTE.length];
}

export function hexToRgba(col: string, alpha: number): string {
  if (!col) return `rgba(59, 130, 246, ${alpha})`;
  let c = col.trim().toLowerCase();
  if (c.startsWith('#')) c = c.slice(1);
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  if (c.length === 6) {
    const r = parseInt(c.slice(0, 2), 16);
    const g = parseInt(c.slice(2, 4), 16);
    const b = parseInt(c.slice(4, 6), 16);
    if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  const rgbMatch = c.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (rgbMatch) {
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${alpha})`;
  }
  return `rgba(59, 130, 246, ${alpha})`;
}

export function isWhiteOrLightColor(col: string): boolean {
  if (!col) return false;
  const c = col.trim().toLowerCase();
  if (
    c === '#f0f0ee' ||
    c === '#ffffff' ||
    c === '#fff' ||
    c === 'white' ||
    c === '#e8e8e6' ||
    c === '#f7f7f5' ||
    c === '#f1f5f9' ||
    c === '#e2e8f0'
  ) {
    return true;
  }
  if (c.startsWith('#')) {
    let hex = c.slice(1);
    if (hex.length === 3) {
      hex = hex.split('').map(x => x + x).join('');
    }
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return luminance > 0.82;
      }
    }
  }
  const rgbMatch = c.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (rgbMatch) {
    const r = parseInt(rgbMatch[1], 10);
    const g = parseInt(rgbMatch[2], 10);
    const b = parseInt(rgbMatch[3], 10);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.82;
  }
  return false;
}

export function generateNodeId(): string {
  return 'mm_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
}

export interface NodeBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Get bounding box of a mindmap node box (including padding around text)
export function getMindMapNodeBox(
  stroke: TextStroke,
  ctx2d?: CanvasRenderingContext2D | null
): NodeBox {
  const fontSize = stroke.fontSize ?? (stroke.size * 6 + 10);
  const lines = stroke.text.split('\n');
  const lineH = fontSize * 1.5;

  let maxTextWidth = 10;
  if (ctx2d) {
    ctx2d.save();
    ctx2d.font = `${fontSize}px "VazirComicSans", sans-serif`;
    maxTextWidth = Math.max(...lines.map(l => ctx2d.measureText(l || ' ').width), 10);
    ctx2d.restore();
  } else {
    const longestLine = lines.reduce((a, b) => (a.length > b.length ? a : b), '');
    maxTextWidth = Math.max(longestLine.length * (fontSize * 0.6), 10);
  }

  const ascender = fontSize * 0.75;
  const descender = fontSize * 0.2;
  const totalTextH = (lines.length - 1) * lineH + ascender + descender;

  // Node box padding
  const padX = stroke.isRoot ? 18 : 14;
  const padY = stroke.isRoot ? 10 : 7;

  // Text origin (mind map nodes are always anchored on the left at stroke.x)
  const textLeft = stroke.x;
  const textTop = stroke.y - ascender;

  const boxX = textLeft - padX;
  const boxY = textTop - padY;
  const boxW = maxTextWidth + padX * 2;
  const boxH = totalTextH + padY * 2;

  return {
    x: boxX,
    y: boxY,
    w: boxW,
    h: boxH,
  };
}

// Layout engine: arranges all nodes in a mindmap tree rooted at rootId
export function layoutMindMapTree(
  rootId: string,
  strokes: Stroke[],
  ctx2d?: CanvasRenderingContext2D | null,
  skipNodeIds?: Set<string>
): void {
  const strokeMap = new Map<string, TextStroke>();
  strokes.forEach(s => {
    if (s.type === 'text' && s.id && s.isMindMap) {
      strokeMap.set(s.id, s as TextStroke);
    }
  });

  const root = strokeMap.get(rootId);
  if (!root) return;

  // Auto-assign & propagate branch colors for top-level main branches if needed
  const effectiveTheme = root.mindMapTheme || 'color-coded';
  root.mindMapTheme = effectiveTheme;

  if (effectiveTheme === 'classic') {
    function ensureClassicTheme(id: string) {
      const n = strokeMap.get(id);
      if (!n) return;
      n.mindMapTheme = 'classic';
      if (n.childIds) n.childIds.forEach(ensureClassicTheme);
    }
    ensureClassicTheme(rootId);
  } else if (effectiveTheme === 'color-coded') {
    if (root.childIds && root.childIds.length > 0) {
      root.childIds.forEach((bId, idx) => {
        const branchHead = strokeMap.get(bId);
        if (branchHead) {
          branchHead.mindMapTheme = 'color-coded';
          if (
            !branchHead.color ||
            branchHead.color === root.color ||
            branchHead.color === '#1A1A1A' ||
            branchHead.color === '#111827' ||
            branchHead.color === '#F0F0EE'
          ) {
            branchHead.color = getBranchColorForIndex(idx);
          }
          function propagateBranchColor(nodeId: string, bColor: string) {
            const n = strokeMap.get(nodeId);
            if (!n) return;
            n.mindMapTheme = 'color-coded';
            if (!n.childIds) return;
            n.childIds.forEach(cId => {
              const child = strokeMap.get(cId);
              if (child) {
                child.mindMapTheme = 'color-coded';
                if (
                  !child.color ||
                  child.color === '#1A1A1A' ||
                  child.color === '#111827' ||
                  child.color === '#F0F0EE'
                ) {
                  child.color = bColor;
                }
                propagateBranchColor(cId, child.color || bColor);
              }
            });
          }
          propagateBranchColor(bId, branchHead.color);
        }
      });
    }
  }

  // Hierarchy-aware vertical and horizontal gaps
  function getVGap(depth: number): number {
    if (depth === 0) return 28; // Gap between Level 1 main branches under Root
    if (depth === 1) return 20; // Gap between Level 2 sub-branches
    return 14;                  // Gap between deeper sub-branches
  }

  function getHGap(depth: number): number {
    if (depth === 0) return 60; // Root to Level 1
    if (depth === 1) return 50; // Level 1 to Level 2
    return 44;                  // Deeper
  }

  // Helper to get total height required for a node's subtree
  function getSubtreeHeight(nodeId: string, depth = 0): number {
    const node = strokeMap.get(nodeId);
    if (!node) return 0;

    const box = getMindMapNodeBox(node, ctx2d);

    if (!node.childIds || node.childIds.length === 0 || node.isCollapsed) {
      return box.h;
    }

    const vGap = getVGap(depth);
    let childrenTotalH = 0;
    node.childIds.forEach((childId, idx) => {
      if (idx > 0) {
        const prevChild = strokeMap.get(node.childIds![idx - 1]);
        const currChild = strokeMap.get(childId);
        const prevHasKids =
          prevChild && prevChild.childIds && prevChild.childIds.length > 0 && !prevChild.isCollapsed;
        const currHasKids =
          currChild && currChild.childIds && currChild.childIds.length > 0 && !currChild.isCollapsed;

        // Extra cushion margin when adjacent sibling subtrees are expanded
        const extraSubtreePadding = prevHasKids || currHasKids ? (depth === 0 ? 18 : 12) : 0;
        childrenTotalH += vGap + extraSubtreePadding;
      }
      childrenTotalH += getSubtreeHeight(childId, depth + 1);
    });

    return Math.max(box.h, childrenTotalH);
  }

  // Helper to recursively position nodes
  function positionSubtree(nodeId: string, startBoxX: number, startCenterY: number, depth = 0): void {
    const node = strokeMap.get(nodeId);
    if (!node) return;

    const box = getMindMapNodeBox(node, ctx2d);
    const boxY = startCenterY - box.h / 2;

    const padX = node.isRoot ? 18 : 14;
    const padY = node.isRoot ? 10 : 7;
    const fontSize = node.fontSize ?? (node.size * 6 + 10);
    const ascender = fontSize * 0.75;

    // Reposition text origin (node.x, node.y) based on box unless skipped
    if (!skipNodeIds || !skipNodeIds.has(nodeId)) {
      node.x = startBoxX + padX;
      node.y = boxY + padY + ascender;
    }

    if (!node.childIds || node.childIds.length === 0 || node.isCollapsed) return;

    const currentBox = getMindMapNodeBox(node, ctx2d);
    const hGap = getHGap(depth);
    const childrenX = currentBox.x + currentBox.w + hGap;

    const vGap = getVGap(depth);

    let totalChildH = 0;
    const childHeights = node.childIds.map((cId, idx) => {
      const h = getSubtreeHeight(cId, depth + 1);
      totalChildH += h;
      if (idx > 0) {
        const prevChild = strokeMap.get(node.childIds![idx - 1]);
        const currChild = strokeMap.get(cId);
        const prevHasKids =
          prevChild && prevChild.childIds && prevChild.childIds.length > 0 && !prevChild.isCollapsed;
        const currHasKids =
          currChild && currChild.childIds && currChild.childIds.length > 0 && !currChild.isCollapsed;
        const extraSubtreePadding = prevHasKids || currHasKids ? (depth === 0 ? 18 : 12) : 0;
        totalChildH += vGap + extraSubtreePadding;
      }
      return h;
    });

    let currentTop = startCenterY - totalChildH / 2;

    node.childIds.forEach((childId, idx) => {
      const childH = childHeights[idx];
      const childCenterY = currentTop + childH / 2;
      positionSubtree(childId, childrenX, childCenterY, depth + 1);

      currentTop += childH;
      if (idx < node.childIds!.length - 1) {
        const currChild = strokeMap.get(childId);
        const nextChild = strokeMap.get(node.childIds![idx + 1]);
        const currHasKids =
          currChild && currChild.childIds && currChild.childIds.length > 0 && !currChild.isCollapsed;
        const nextHasKids =
          nextChild && nextChild.childIds && nextChild.childIds.length > 0 && !nextChild.isCollapsed;
        const extraSubtreePadding = currHasKids || nextHasKids ? (depth === 0 ? 18 : 12) : 0;
        currentTop += vGap + extraSubtreePadding;
      }
    });
  }

  const rootBox = getMindMapNodeBox(root, ctx2d);
  const rootCenterY = rootBox.y + rootBox.h / 2;
  positionSubtree(root.id!, rootBox.x, rootCenterY, 0);
}

// Helper to collect a node and all of its descendant IDs in the mindmap tree
export function getAllMindMapSubtreeIds(
  nodeId: string,
  strokes: Stroke[]
): string[] {
  const strokeMap = new Map<string, TextStroke>();
  strokes.forEach(s => {
    if (s.type === 'text' && s.id && s.isMindMap) {
      strokeMap.set(s.id, s as TextStroke);
    }
  });

  const result: string[] = [];
  function collect(id: string) {
    result.push(id);
    const n = strokeMap.get(id);
    if (n && n.childIds) {
      n.childIds.forEach(cId => collect(cId));
    }
  }
  collect(nodeId);
  return result;
}

// Helper to check if a mind map node is hidden because any ancestor is collapsed
export function isMindMapNodeHidden(
  stroke: Stroke,
  strokes: Stroke[],
  strokeMapCache?: Map<string, TextStroke>
): boolean {
  if (stroke.type !== 'text' || !stroke.isMindMap || !stroke.id) {
    return false;
  }

  const map = strokeMapCache || new Map<string, TextStroke>(
    strokes
      .filter(s => s.type === 'text' && s.id && (s as TextStroke).isMindMap)
      .map(s => [(s as TextStroke).id!, s as TextStroke])
  );

  let current = stroke as TextStroke;
  while (current) {
    let parent: TextStroke | undefined;
    if (current.parentId) {
      parent = map.get(current.parentId);
    } else {
      for (const s of map.values()) {
        if (s.childIds && s.childIds.includes(current.id!)) {
          parent = s;
          break;
        }
      }
    }

    if (!parent) break;
    if (parent.isCollapsed) {
      return true;
    }
    current = parent;
  }

  return false;
}

// Helper to get exact, theme-adjusted connection anchor points of a node (whether it is animating or not)
export function getMindMapNodeAnchor(
  node: TextStroke,
  ctx: CanvasRenderingContext2D,
  collapseAnimNodes?: Map<string, MindMapAnimNode>
): { leftX: number; rightX: number; centerY: number } {
  const box = getMindMapNodeBox(node, ctx);
  const anim = collapseAnimNodes?.get(node.id || '');

  if (!anim) {
    // Static node
    return {
      leftX: box.x,
      rightX: box.x + box.w,
      centerY: box.y + box.h / 2,
    };
  }

  // Animating node: It is scaled and translated from its center.
  // The pivot of the scale transform is:
  const cx = anim.currentX + box.w / 2;
  const cy = anim.currentY + box.h / 2;

  // Since we set node.x = anim.currentX and node.y = anim.currentY during the animation,
  // the unscaled bounding box of the node during the animation would be:
  const padX = node.isRoot ? 18 : 14;
  const padY = node.isRoot ? 10 : 7;
  const fontSize = node.fontSize ?? (node.size * 6 + 10);
  const ascender = fontSize * 0.75;
  
  const unscaledBoxX = anim.currentX - padX;
  const unscaledBoxY = anim.currentY - ascender - padY;

  // Scale the anchor coordinates about the pivot point (cx, cy)
  const leftX = cx + anim.scale * (unscaledBoxX - cx);
  const rightX = cx + anim.scale * (unscaledBoxX + box.w - cx);
  const centerY = cy + anim.scale * (unscaledBoxY + box.h / 2 - cy);

  return { leftX, rightX, centerY };
}

// Render curved connections between parents and children
export function renderMindMapConnections(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  targetBgIsLight?: boolean,
  collapseAnimNodes?: Map<string, MindMapAnimNode>
): void {
  const strokeMap = new Map<string, TextStroke>();
  strokes.forEach(s => {
    if (s.type === 'text' && s.id && s.isMindMap) {
      strokeMap.set(s.id, s as TextStroke);
    }
  });

  strokeMap.forEach(parent => {
    if (!parent.childIds || parent.childIds.length === 0) return;

    // Check if parent or any of its children are currently in an active animated transition
    const hasAnimatingChildren = collapseAnimNodes && parent.childIds.some(cid => collapseAnimNodes.has(cid));
    if (parent.isCollapsed && !hasAnimatingChildren) return;
    if (isMindMapNodeHidden(parent, strokes, strokeMap) && !collapseAnimNodes?.has(parent.id!)) return;

    const parentAnchor = getMindMapNodeAnchor(parent, ctx, collapseAnimNodes);
    const pRightX = parentAnchor.rightX;
    const pCenterY = parentAnchor.centerY;

    const isRoot = parent.isRoot;

    parent.childIds.forEach(childId => {
      const child = strokeMap.get(childId);
      if (!child) return;
      const childAnim = collapseAnimNodes?.get(childId);

      const isChildHidden = isMindMapNodeHidden(child, strokes, strokeMap);
      if (isChildHidden && !childAnim) return;

      const childAnchor = getMindMapNodeAnchor(child, ctx, collapseAnimNodes);
      const cLeftX = childAnchor.leftX;
      const cCenterY = childAnchor.centerY;
      const childOpacity = childAnim ? childAnim.opacity : 1.0;

      if (childOpacity <= 0.001) return;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pRightX, pCenterY);

      const dx = cLeftX - pRightX;
      const cp1x = pRightX + Math.max(dx * 0.45, 15);
      const cp1y = pCenterY;
      const cp2x = cLeftX - Math.max(dx * 0.45, 15);
      const cp2y = cCenterY;

      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, cLeftX, cCenterY);

      // Connection line color from child or parent branch color
      let strokeColor = child.color || parent.color || '#3b82f6';
      if (child.mindMapTheme === 'classic' || parent.mindMapTheme === 'classic') {
        strokeColor = targetBgIsLight ? '#64748b' : '#94a3b8';
      } else if (targetBgIsLight && isWhiteOrLightColor(strokeColor)) {
        strokeColor = '#1A1A1A';
      }
      ctx.strokeStyle = strokeColor;

      const baseAlpha = isRoot ? 0.8 : 0.65;
      ctx.globalAlpha = baseAlpha * childOpacity;
      ctx.lineWidth = isRoot ? Math.max(2.5, (parent.size || 2) * 0.9) : Math.max(1.75, (parent.size || 2) * 0.7);

      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    });
  });
}

// Render rounded node box border and subtle section card fill
export function renderMindMapNodeBox(
  ctx: CanvasRenderingContext2D,
  stroke: TextStroke,
  isSelected: boolean,
  isDark: boolean
): void {
  const box = getMindMapNodeBox(stroke, ctx);
  ctx.save();

  const radius = stroke.isRoot ? 12 : 8;

  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(box.x, box.y, box.w, box.h, radius);
  } else {
    const r = radius;
    ctx.moveTo(box.x + r, box.y);
    ctx.lineTo(box.x + box.w - r, box.y);
    ctx.arcTo(box.x + box.w, box.y, box.x + box.w, box.y + r, r);
    ctx.lineTo(box.x + box.w, box.y + box.h - r);
    ctx.arcTo(box.x + box.w, box.y + box.h, box.x + box.w - r, box.y + box.h, r);
    ctx.lineTo(box.x + r, box.y + box.h);
    ctx.arcTo(box.x, box.y + box.h, box.x, box.y + box.h - r, r);
    ctx.lineTo(box.x, box.y + r);
    ctx.arcTo(box.x, box.y, box.x + r, box.y, r);
    ctx.closePath();
  }

  const isClassic = stroke.mindMapTheme === 'classic';
  const branchColor = stroke.color || '#3b82f6';

  // Fill node box background for clear readability and section framing
  if (stroke.isRoot || isClassic) {
    ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
    ctx.fill();
  } else {
    // Fill subtle tint of the branch color
    ctx.fillStyle = isDark
      ? hexToRgba(branchColor, 0.15)
      : hexToRgba(branchColor, 0.025);
    ctx.fill();
  }

  // Border style
  if (isSelected) {
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = 'rgba(59, 130, 246, 0.4)';
    ctx.shadowBlur = 6;
  } else if (isClassic) {
    ctx.strokeStyle = stroke.isRoot ? (isDark ? '#94a3b8' : '#334155') : (isDark ? '#475569' : '#cbd5e1');
    ctx.lineWidth = stroke.isRoot ? 2.5 : 1.5;
    ctx.shadowBlur = 0;
  } else {
    ctx.strokeStyle = stroke.isRoot
      ? (stroke.color && stroke.color !== '#111827' && stroke.color !== '#1A1A1A'
          ? stroke.color
          : (isDark ? '#94a3b8' : '#334155'))
      : branchColor;
    ctx.lineWidth = stroke.isRoot ? 2.5 : 1.5;
    ctx.shadowBlur = 0;
  }

  ctx.stroke();

  // Draw a colored left accent indicator bar on main branch nodes (Level 1) if not classic
  if (!stroke.isRoot && stroke.parentId && !isClassic) {
    ctx.save();
    ctx.beginPath();
    const barW = 4;
    const barX = box.x;
    const barY = box.y + radius / 2;
    const barH = box.h - radius;
    ctx.fillStyle = branchColor;
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(barX, barY, barW, barH, 2);
    } else {
      ctx.rect(barX, barY, barW, barH);
    }
    ctx.fill();
    ctx.restore();
  }

  // Draw collapse/expand toggle handle if node has children
  if (stroke.childIds && stroke.childIds.length > 0) {
    const toggleX = box.x + box.w + 10;
    const toggleY = box.y + box.h / 2;
    const toggleR = stroke.isCollapsed ? 10 : 8;

    ctx.beginPath();
    ctx.arc(toggleX, toggleY, toggleR, 0, Math.PI * 2);
    ctx.fillStyle = stroke.isCollapsed ? '#3b82f6' : (isDark ? '#374151' : '#e5e7eb');
    ctx.fill();
    ctx.strokeStyle = stroke.isCollapsed ? '#2563eb' : (isDark ? '#6b7280' : '#9ca3af');
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = stroke.isCollapsed ? '#ffffff' : (isDark ? '#f3f4f6' : '#1f2937');
    ctx.font = stroke.isCollapsed ? 'bold 11px sans-serif' : 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (stroke.isCollapsed) {
      ctx.fillText(`+${stroke.childIds.length}`, toggleX, toggleY);
    } else {
      ctx.fillText('-', toggleX, toggleY);
    }
  }

  ctx.restore();
}

// Helper to create a new Mind Map root node
export function createMindMapRoot(
  x: number,
  y: number,
  color: string,
  size: number,
  theme?: MindMapTheme,
  fontSize?: number
): TextStroke {
  const rootId = generateNodeId();
  return {
    type: 'text',
    text: 'Central Idea',
    x,
    y,
    dir: 'ltr',
    color: color || '#1A1A1A',
    size: size || 3,
    fontSize: fontSize || 24,
    id: rootId,
    isMindMap: true,
    mindMapId: rootId,
    isRoot: true,
    childIds: [],
    mindMapTheme: theme || 'color-coded',
  };
}

// Helper to convert an existing text stroke to a Mind Map root
export function convertTextToMindMapRoot(stroke: TextStroke, theme?: MindMapTheme): TextStroke {
  const rootId = stroke.id || generateNodeId();
  stroke.id = rootId;
  stroke.isMindMap = true;
  stroke.mindMapId = rootId;
  stroke.isRoot = true;
  if (!stroke.childIds) stroke.childIds = [];
  stroke.mindMapTheme = theme || 'color-coded';
  return stroke;
}

// Create a child node under a parent mindmap node
export function createChildNode(
  parent: TextStroke,
  strokes: Stroke[],
  ctx2d?: CanvasRenderingContext2D | null,
  initialText = '',
  color?: string,
  size?: number
): { child: TextStroke; index: number } {
  // If parent is currently collapsed, expand it when adding a child so the new child is visible
  if (parent.isCollapsed) {
    parent.isCollapsed = false;
  }

  const childId = generateNodeId();
  if (!parent.childIds) parent.childIds = [];

  const theme = parent.mindMapTheme;
  let assignedColor = color;
  if (theme === 'classic') {
    assignedColor = '#111827';
  } else if (!assignedColor) {
    if (parent.isRoot) {
      assignedColor = getBranchColorForIndex(parent.childIds.length);
    } else {
      assignedColor = parent.color || '#3b82f6';
    }
  }

  const childNode: TextStroke = {
    type: 'text',
    text: initialText,
    x: parent.x + 100,
    y: parent.y,
    dir: parent.dir || 'ltr',
    color: assignedColor,
    size: size || parent.size || 2,
    fontSize: parent.fontSize || (parent.size ? parent.size * 6 + 10 : 20),
    id: childId,
    isMindMap: true,
    mindMapId: parent.mindMapId,
    parentId: parent.id,
    childIds: [],
    mindMapTheme: theme,
  };

  parent.childIds.push(childId);
  strokes.push(childNode);

  if (parent.mindMapId) {
    layoutMindMapTree(parent.mindMapId, strokes, ctx2d);
  }

  return { child: childNode, index: strokes.length - 1 };
}

// Create a sibling node directly after a given mindmap node
export function createSiblingNode(
  node: TextStroke,
  strokes: Stroke[],
  ctx2d?: CanvasRenderingContext2D | null,
  initialText = '',
  color?: string,
  size?: number
): { sibling: TextStroke; index: number } | null {
  const strokeMap = new Map<string, TextStroke>();
  strokes.forEach(s => {
    if (s.type === 'text' && s.id && s.isMindMap) {
      strokeMap.set(s.id, s as TextStroke);
    }
  });

  if (node.isRoot || !node.parentId) {
    const res = createChildNode(node, strokes, ctx2d, initialText, color, size);
    return { sibling: res.child, index: res.index };
  }

  const parent = strokeMap.get(node.parentId);
  if (!parent) {
    const res = createChildNode(node, strokes, ctx2d, initialText, color, size);
    return { sibling: res.child, index: res.index };
  }

  const siblingId = generateNodeId();
  const theme = parent.mindMapTheme || node.mindMapTheme;

  let assignedColor = color;
  if (theme === 'classic') {
    assignedColor = '#111827';
  } else if (!assignedColor) {
    if (parent.isRoot) {
      assignedColor = getBranchColorForIndex(parent.childIds ? parent.childIds.length : 0);
    } else {
      assignedColor = parent.color || node.color || '#3b82f6';
    }
  }

  const siblingNode: TextStroke = {
    type: 'text',
    text: initialText,
    x: node.x,
    y: node.y + 40,
    dir: node.dir || 'ltr',
    color: assignedColor,
    size: size || node.size || 2,
    fontSize: node.fontSize || (node.size ? node.size * 6 + 10 : 20),
    id: siblingId,
    isMindMap: true,
    mindMapId: node.mindMapId,
    parentId: parent.id,
    childIds: [],
    mindMapTheme: theme,
  };

  if (!parent.childIds) parent.childIds = [];
  const currIndex = parent.childIds.indexOf(node.id!);
  if (currIndex !== -1) {
    parent.childIds.splice(currIndex + 1, 0, siblingId);
  } else {
    parent.childIds.push(siblingId);
  }

  strokes.push(siblingNode);

  if (node.mindMapId) {
    layoutMindMapTree(node.mindMapId, strokes, ctx2d);
  }

  return { sibling: siblingNode, index: strokes.length - 1 };
}

// Recursively delete a node and all its descendants
export function deleteMindMapNodeAndDescendants(
  nodeId: string,
  strokes: Stroke[]
): void {
  const strokeMap = new Map<string, TextStroke>();
  strokes.forEach(s => {
    if (s.type === 'text' && s.id && s.isMindMap) {
      strokeMap.set(s.id, s as TextStroke);
    }
  });

  const nodeToDelete = strokeMap.get(nodeId);
  if (!nodeToDelete) return;

  const idsToDelete = new Set<string>();
  function collect(id: string) {
    idsToDelete.add(id);
    const item = strokeMap.get(id);
    if (item && item.childIds) {
      item.childIds.forEach(cId => collect(cId));
    }
  }
  collect(nodeId);

  if (nodeToDelete.parentId) {
    const parent = strokeMap.get(nodeToDelete.parentId);
    if (parent && parent.childIds) {
      parent.childIds = parent.childIds.filter(cId => cId !== nodeId);
    }
  }

  const remaining = strokes.filter(s => {
    if (s.type === 'text' && s.id && idsToDelete.has(s.id)) {
      return false;
    }
    return true;
  });

  strokes.length = 0;
  strokes.push(...remaining);

  const rootId = nodeToDelete.mindMapId;
  if (rootId && !idsToDelete.has(rootId)) {
    layoutMindMapTree(rootId, strokes);
  }
}

// Get node navigation targets (parent, child, prevSibling, nextSibling)
export function getMindMapNavigation(
  currentNodeId: string,
  direction: 'parent' | 'child' | 'prevSibling' | 'nextSibling',
  strokes: Stroke[]
): { node: TextStroke; index: number } | null {
  const strokeMap = new Map<string, { stroke: TextStroke; index: number }>();
  strokes.forEach((s, idx) => {
    if (s.type === 'text' && s.id && s.isMindMap) {
      strokeMap.set(s.id, { stroke: s as TextStroke, index: idx });
    }
  });

  const current = strokeMap.get(currentNodeId);
  if (!current) return null;
  const node = current.stroke;

  if (direction === 'parent') {
    if (node.parentId) {
      const parentEntry = strokeMap.get(node.parentId);
      return parentEntry ? { node: parentEntry.stroke, index: parentEntry.index } : null;
    }
    return null;
  }

  if (direction === 'child') {
    if (node.isCollapsed) return null;
    if (node.childIds && node.childIds.length > 0) {
      const firstChildId = node.childIds[Math.floor(node.childIds.length / 2)] || node.childIds[0];
      const childEntry = strokeMap.get(firstChildId);
      return childEntry ? { node: childEntry.stroke, index: childEntry.index } : null;
    }
    return null;
  }

  if (direction === 'prevSibling' || direction === 'nextSibling') {
    if (!node.parentId) return null;
    const parentEntry = strokeMap.get(node.parentId);
    if (!parentEntry || !parentEntry.stroke.childIds) return null;

    const childIds = parentEntry.stroke.childIds;
    const idxInParent = childIds.indexOf(node.id!);
    if (idxInParent === -1) return null;

    const targetIdx = direction === 'prevSibling' ? idxInParent - 1 : idxInParent + 1;
    if (targetIdx >= 0 && targetIdx < childIds.length) {
      const sibEntry = strokeMap.get(childIds[targetIdx]);
      return sibEntry ? { node: sibEntry.stroke, index: sibEntry.index } : null;
    }
    return null;
  }

  return null;
}

// Helper to check if targetId is ancestorId itself or a descendant of ancestorId
export function isMindMapDescendant(
  ancestorId: string,
  targetId: string,
  strokeMap: Map<string, TextStroke>
): boolean {
  if (ancestorId === targetId) return true;
  const ancestor = strokeMap.get(ancestorId);
  if (!ancestor || !ancestor.childIds) return false;

  for (const childId of ancestor.childIds) {
    if (isMindMapDescendant(childId, targetId, strokeMap)) {
      return true;
    }
  }
  return false;
}

// Reparent a mindmap node under a new parent node
export function reparentMindMapNode(
  nodeId: string,
  newParentId: string,
  strokes: Stroke[],
  ctx2d?: CanvasRenderingContext2D | null
): boolean {
  const strokeMap = new Map<string, TextStroke>();
  strokes.forEach(s => {
    if (s.type === 'text' && s.id && s.isMindMap) {
      strokeMap.set(s.id, s as TextStroke);
    }
  });

  const node = strokeMap.get(nodeId);
  const newParent = strokeMap.get(newParentId);
  if (!node || !newParent) return false;

  // Prevent reparenting to itself or its descendants
  if (isMindMapDescendant(nodeId, newParentId, strokeMap)) {
    return false;
  }

  // Remove from old parent if any
  if (node.parentId) {
    const oldParent = strokeMap.get(node.parentId);
    if (oldParent && oldParent.childIds) {
      oldParent.childIds = oldParent.childIds.filter(id => id !== nodeId);
    }
  }

  // Set new parent
  node.parentId = newParentId;
  node.isRoot = false;
  node.mindMapId = newParent.mindMapId;

  if (!newParent.childIds) newParent.childIds = [];
  if (!newParent.childIds.includes(nodeId)) {
    newParent.childIds.push(nodeId);
  }

  // Update mindMapId for all descendants
  function updateDescendantMindMapId(id: string, mmId: string) {
    const n = strokeMap.get(id);
    if (n) {
      n.mindMapId = mmId;
      if (n.childIds) {
        n.childIds.forEach(cId => updateDescendantMindMapId(cId, mmId));
      }
    }
  }
  updateDescendantMindMapId(nodeId, newParent.mindMapId!);

  if (newParent.mindMapId) {
    layoutMindMapTree(newParent.mindMapId, strokes, ctx2d);
  }

  return true;
}

// Reorder a node among its siblings
export function reorderMindMapSibling(
  nodeId: string,
  targetSiblingId: string,
  place: 'before' | 'after',
  strokes: Stroke[],
  ctx2d?: CanvasRenderingContext2D | null
): boolean {
  const strokeMap = new Map<string, TextStroke>();
  strokes.forEach(s => {
    if (s.type === 'text' && s.id && s.isMindMap) {
      strokeMap.set(s.id, s as TextStroke);
    }
  });

  const node = strokeMap.get(nodeId);
  const targetSibling = strokeMap.get(targetSiblingId);
  if (!node || !targetSibling || !node.parentId || node.parentId !== targetSibling.parentId) {
    return false;
  }

  const parent = strokeMap.get(node.parentId);
  if (!parent || !parent.childIds) return false;

  parent.childIds = parent.childIds.filter(id => id !== nodeId);
  const targetIdx = parent.childIds.indexOf(targetSiblingId);

  if (targetIdx === -1) {
    parent.childIds.push(nodeId);
  } else {
    const insertIdx = place === 'before' ? targetIdx : targetIdx + 1;
    parent.childIds.splice(insertIdx, 0, nodeId);
  }

  if (parent.mindMapId) {
    layoutMindMapTree(parent.mindMapId, strokes, ctx2d);
  }

  return true;
}

// Automatically clean up non-root empty mindmap leaf nodes
export function cleanEmptyMindMapNodes(strokes: Stroke[]): boolean {

  const strokeMap = new Map<string, TextStroke>();
  strokes.forEach(s => {
    if (s.type === 'text' && s.id && s.isMindMap) {
      strokeMap.set(s.id, s as TextStroke);
    }
  });

  const emptyNodesToDelete: string[] = [];
  strokeMap.forEach(node => {
    if (!node.isRoot && !node._editing && node.text.trim() === '' && (!node.childIds || node.childIds.length === 0)) {
      emptyNodesToDelete.push(node.id!);
    }
  });

  if (emptyNodesToDelete.length === 0) return false;

  emptyNodesToDelete.forEach(id => {
    deleteMindMapNodeAndDescendants(id, strokes);
  });

  return true;
}

// Check if a point (px, py) is inside the collapse toggle handle
export function isPointInMindMapCollapseToggle(
  stroke: TextStroke,
  px: number,
  py: number,
  ctx2d?: CanvasRenderingContext2D | null,
  strokes?: Stroke[]
): boolean {
  if (!stroke.childIds || stroke.childIds.length === 0) return false;
  if (strokes && isMindMapNodeHidden(stroke, strokes)) return false;
  const box = getMindMapNodeBox(stroke, ctx2d);
  const toggleX = box.x + box.w + 10;
  const toggleY = box.y + box.h / 2;
  const toggleR = stroke.isCollapsed ? 12 : 10;
  const distSq = (px - toggleX) ** 2 + (py - toggleY) ** 2;
  return distSq <= (toggleR + 4) ** 2;
}

// Toggle collapse state for a node and re-layout
export function toggleMindMapCollapse(
  nodeId: string,
  strokes: Stroke[],
  ctx2d?: CanvasRenderingContext2D | null
): boolean {
  const node = strokes.find(s => s.type === 'text' && (s as TextStroke).id === nodeId) as TextStroke | undefined;
  if (!node || !node.childIds || node.childIds.length === 0) return false;

  node.isCollapsed = !node.isCollapsed;
  if (node.mindMapId) {
    layoutMindMapTree(node.mindMapId, strokes, ctx2d);
  }
  return true;
}

export type MindMapTheme = 'color-coded' | 'classic';

// Apply mind map color themes
export function applyMindMapTheme(
  rootId: string,
  theme: MindMapTheme,
  strokes: Stroke[],
  ctx2d?: CanvasRenderingContext2D | null
): void {
  const strokeMap = new Map<string, TextStroke>();
  strokes.forEach(s => {
    if (s.type === 'text' && s.id && s.isMindMap) {
      strokeMap.set(s.id, s as TextStroke);
    }
  });

  const root = strokeMap.get(rootId);
  if (!root) return;

  const allNodeIds = getAllMindMapSubtreeIds(rootId, strokes);

  allNodeIds.forEach(id => {
    const n = strokeMap.get(id);
    if (!n) return;
    n.mindMapTheme = theme;
    delete n.charColors;

    if (theme === 'classic') {
      n.color = '#111827';
    }
  });

  if (theme === 'color-coded') {
    root.color = '#111827';
    if (root.childIds) {
      root.childIds.forEach((bId, bIdx) => {
        const bColor = getBranchColorForIndex(bIdx);
        function applyBranchColor(id: string) {
          const n = strokeMap.get(id);
          if (!n) return;
          n.mindMapTheme = 'color-coded';
          n.color = bColor;
          if (n.childIds) n.childIds.forEach(applyBranchColor);
        }
        applyBranchColor(bId);
      });
    }
  }

  if (root.mindMapId) {
    layoutMindMapTree(root.mindMapId, strokes, ctx2d);
  }
}

// Export a Mind Map to structured Markdown text
export function exportMindMapToMarkdown(rootId: string, strokes: Stroke[]): string {
  const strokeMap = new Map<string, TextStroke>();
  strokes.forEach(s => {
    if (s.type === 'text' && s.id && s.isMindMap) {
      strokeMap.set(s.id, s as TextStroke);
    }
  });

  const root = strokeMap.get(rootId);
  if (!root) return '';

  const lines: string[] = [];
  function traverse(id: string, indentLevel: number) {
    const node = strokeMap.get(id);
    if (!node) return;
    const indent = '  '.repeat(indentLevel);
    lines.push(`${indent}- ${node.text.replace(/\n/g, ' ')}`);
    if (node.childIds) {
      node.childIds.forEach(cId => traverse(cId, indentLevel + 1));
    }
  }
  traverse(rootId, 0);
  return lines.join('\n');
}

// Import a Markdown text outline into a full Mind Map tree
export function importMarkdownToMindMap(
  markdownText: string,
  startX: number,
  startY: number,
  defaultColor: string,
  defaultSize: number,
  strokes: Stroke[],
  ctx2d?: CanvasRenderingContext2D | null,
  theme?: MindMapTheme
): TextStroke | null {
  const rawLines = markdownText.split('\n').filter(l => l.trim().length > 0);
  if (rawLines.length === 0) return null;

  interface ParsedItem {
    text: string;
    level: number;
    node: TextStroke;
  }

  const items: ParsedItem[] = [];
  const effectiveTheme = theme || 'color-coded';

  rawLines.forEach((line, idx) => {
    const indentMatch = line.match(/^(\s*)/);
    const spaces = indentMatch ? indentMatch[1].length : 0;
    const level = Math.floor(spaces / 2);

    const cleanText = line.replace(/^[\s\-*#\d\.\>]+/, '').trim() || `Item ${idx + 1}`;

    const id = generateNodeId();
    const isRoot = idx === 0 || items.length === 0;

    const node: TextStroke = {
      type: 'text',
      text: cleanText,
      x: startX,
      y: startY,
      dir: 'ltr',
      color: defaultColor || '#1A1A1A',
      size: defaultSize || 3,
      id,
      isMindMap: true,
      mindMapId: isRoot ? id : items[0].node.id,
      isRoot,
      childIds: [],
      mindMapTheme: effectiveTheme,
    };

    items.push({ text: cleanText, level, node });
  });

  if (items.length === 0) return null;

  const rootItem = items[0];
  rootItem.node.isRoot = true;
  rootItem.node.mindMapId = rootItem.node.id;

  const stack: ParsedItem[] = [rootItem];
  strokes.push(rootItem.node);

  for (let i = 1; i < items.length; i++) {
    const item = items[i];
    item.node.mindMapId = rootItem.node.id;

    while (stack.length > 1 && stack[stack.length - 1].level >= item.level) {
      stack.pop();
    }

    const parent = stack[stack.length - 1];
    item.node.parentId = parent.node.id;
    if (!parent.node.childIds) parent.node.childIds = [];
    parent.node.childIds.push(item.node.id!);

    strokes.push(item.node);
    stack.push(item);
  }

  layoutMindMapTree(rootItem.node.id!, strokes, ctx2d);
  return rootItem.node;
}

