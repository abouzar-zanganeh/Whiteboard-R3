import { Stroke, Bounds, Point, TextStroke, TableStroke } from '../types';
import { getMindMapNodeBox, isMindMapNodeHidden } from './mindmap';

export interface TableLayout {
  colWidths: number[];
  rowHeights: number[];
  totalWidth: number;
  totalHeight: number;
  cellX: number[];
  cellY: number[];
}

export function getTableLayout(s: TableStroke, ctx2d?: CanvasRenderingContext2D | null): TableLayout {
  const fontSize = (s.size || 2) * 6 + 10;
  const lineH = fontSize * 1.5;
  const padX = 14;
  const padY = 10;

  const colWidths = Array(s.cols).fill(120);
  const rowHeights = Array(s.rows).fill(40);

  // Content-driven dynamic layout computation
  for (let c = 0; c < s.cols; c++) {
    let maxColW = 120;
    for (let r = 0; r < s.rows; r++) {
      const text = (s.cells && s.cells[r] && s.cells[r][c]) || '';
      const lines = text.split('\n');
      let textW = 0;
      if (ctx2d) {
        ctx2d.save();
        ctx2d.font = `${fontSize}px "VazirComicSans", sans-serif`;
        textW = Math.max(...lines.map(l => ctx2d.measureText(l).width), 0);
        ctx2d.restore();
      } else {
        const longestLine = lines.reduce((a, b) => (a.length > b.length ? a : b), '');
        textW = longestLine.length * (fontSize * 0.55);
      }
      maxColW = Math.max(maxColW, textW + padX * 2);
    }
    colWidths[c] = maxColW;
  }

  for (let r = 0; r < s.rows; r++) {
    let maxRowH = 40;
    for (let c = 0; c < s.cols; c++) {
      const text = (s.cells && s.cells[r] && s.cells[r][c]) || '';
      const lines = text.split('\n');
      const textH = lines.length * lineH;
      maxRowH = Math.max(maxRowH, textH + padY * 2);
    }
    rowHeights[r] = maxRowH;
  }

  const cellX: number[] = [];
  let currentX = 0;
  for (let c = 0; c < s.cols; c++) {
    cellX.push(currentX);
    currentX += colWidths[c];
  }
  const totalWidth = currentX;

  const cellY: number[] = [];
  let currentY = 0;
  for (let r = 0; r < s.rows; r++) {
    cellY.push(currentY);
    currentY += rowHeights[r];
  }
  const totalHeight = currentY;

  return {
    colWidths,
    rowHeights,
    totalWidth,
    totalHeight,
    cellX,
    cellY,
  };
}

export function getBounds(s: Stroke, ctx2d?: CanvasRenderingContext2D | null): Bounds | null {
  const pad = Math.max((s.size || 2) * 0.5, 6);
  if (s.type === 'pen') {
    if (!s.points || !s.points.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    s.points.forEach(([x, y]) => {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    });
    return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
  }
  if (s.type === 'line' || s.type === 'arrow') {
    const x0 = Math.min(s.x1, s.x2), y0 = Math.min(s.y1, s.y2);
    const x1 = Math.max(s.x1, s.x2), y1 = Math.max(s.y1, s.y2);
    return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
  }
  if (s.type === 'rect') {
    const x0 = Math.min(s.x, s.x + s.w), y0 = Math.min(s.y, s.y + s.h);
    return { x: x0 - pad, y: y0 - pad, w: Math.abs(s.w) + pad * 2, h: Math.abs(s.h) + pad * 2 };
  }
  if (s.type === 'circle') {
    return {
      x: s.cx - Math.abs(s.rx) - pad,
      y: s.cy - Math.abs(s.ry) - pad,
      w: Math.abs(s.rx) * 2 + pad * 2,
      h: Math.abs(s.ry) * 2 + pad * 2,
    };
  }
  if (s.type === 'text') {
    if (s.isMindMap) {
      const box = getMindMapNodeBox(s as TextStroke, ctx2d);
      return { x: box.x, y: box.y, w: box.w, h: box.h };
    }
    const fontSize = s.fontSize ?? (s.size * 6 + 10);
    const lines = s.text.split('\n');
    const lineH = fontSize * 1.5;
    
    let maxW = 10;
    if (ctx2d) {
      ctx2d.save();
      ctx2d.font = `${fontSize}px "VazirComicSans", sans-serif`;
      maxW = Math.max(...lines.map(l => ctx2d.measureText(l).width), 10);
      ctx2d.restore();
    } else {
      // fallback approximation if ctx is not available
      const longestLine = lines.reduce((a, b) => (a.length > b.length ? a : b), '');
      maxW = longestLine.length * (fontSize * 0.6);
    }

    const bx = s.dir === 'rtl' ? s.x - maxW - 2 : s.x - 2;
    const ascender = fontSize * 0.75;
    const descender = fontSize * 0.2;
    const totalH = (lines.length - 1) * lineH + ascender + descender;
    return { x: bx, y: s.y - ascender - 2, w: maxW + 4, h: totalH + 4 };
  }
  if (s.type === 'table') {
    const layout = getTableLayout(s, ctx2d);
    return {
      x: s.x - 2,
      y: s.y - 2,
      w: layout.totalWidth + 4,
      h: layout.totalHeight + 4,
    };
  }
  if (s.type === 'image') {
    const x0 = Math.min(s.x, s.x + s.w);
    const y0 = Math.min(s.y, s.y + s.h);
    return {
      x: x0,
      y: y0,
      w: Math.abs(s.w),
      h: Math.abs(s.h),
    };
  }
  return null;
}

export function moveShape(s: Stroke, dx: number, dy: number): void {
  if (s.type === 'pen') {
    s.points = s.points.map(([x, y]) => [x + dx, y + dy]);
  } else if (s.type === 'line' || s.type === 'arrow') {
    s.x1 += dx;
    s.y1 += dy;
    s.x2 += dx;
    s.y2 += dy;
  } else if (s.type === 'rect') {
    s.x += dx;
    s.y += dy;
  } else if (s.type === 'circle') {
    s.cx += dx;
    s.cy += dy;
  } else if (s.type === 'text') {
    s.x += dx;
    s.y += dy;
  } else if (s.type === 'table') {
    s.x += dx;
    s.y += dy;
  } else if (s.type === 'image') {
    s.x += dx;
    s.y += dy;
  }
}

export function scaleShape(s: Stroke, orig: Stroke, ob: Bounds, nb: Bounds, ctx2d?: CanvasRenderingContext2D | null): void {
  const sx = nb.w / (ob.w || 1);
  const sy = nb.h / (ob.h || 1);
  const tx = (x: number) => nb.x + (x - ob.x) * sx;
  const ty = (y: number) => nb.y + (y - ob.y) * sy;

  if (s.type === 'pen' && orig.type === 'pen') {
    s.points = orig.points.map(([x, y]) => [tx(x), ty(y)]);
  } else if ((s.type === 'line' || s.type === 'arrow') && (orig.type === 'line' || orig.type === 'arrow')) {
    s.x1 = tx(orig.x1);
    s.y1 = ty(orig.y1);
    s.x2 = tx(orig.x2);
    s.y2 = ty(orig.y2);
  } else if (s.type === 'rect' && orig.type === 'rect') {
    s.x = tx(orig.x);
    s.y = ty(orig.y);
    s.w = orig.w * sx;
    s.h = orig.h * sy;
  } else if (s.type === 'circle' && orig.type === 'circle') {
    s.cx = tx(orig.cx);
    s.cy = ty(orig.cy);
    s.rx = orig.rx * sx;
    s.ry = orig.ry * sy;
  } else if (s.type === 'image' && orig.type === 'image') {
    s.x = tx(orig.x);
    s.y = ty(orig.y);
    s.w = orig.w * sx;
    s.h = orig.h * sy;
  } else if (s.type === 'text' && orig.type === 'text') {
    const origFontSize = orig.fontSize ?? (orig.size * 6 + 10);
    const newFontSize = Math.max(8, Math.round(origFontSize * Math.max(sx, sy)));
    s.fontSize = newFontSize;

    const fontSize = newFontSize;
    const lines = s.text.split('\n');
    const lineH = fontSize * 1.5;

    let maxW = 10;
    if (ctx2d) {
      ctx2d.save();
      ctx2d.font = `${fontSize}px "VazirComicSans", sans-serif`;
      maxW = Math.max(...lines.map(l => ctx2d.measureText(l).width), 10);
      ctx2d.restore();
    } else {
      const longestLine = lines.reduce((a, b) => (a.length > b.length ? a : b), '');
      maxW = longestLine.length * (fontSize * 0.6);
    }

    const ascender = fontSize * 0.75;
    const descender = fontSize * 0.2;
    const totalH = (lines.length - 1) * lineH + ascender + descender;

    // Center of the new bounds is:
    const ncx = nb.x + nb.w / 2;
    const ncy = nb.y + nb.h / 2;

    if (s.dir === 'rtl') {
      s.x = ncx + maxW / 2;
    } else {
      s.x = ncx - maxW / 2;
    }
    s.y = ncy + ascender - totalH / 2;
  } else if (s.type === 'table' && orig.type === 'table') {
    const origFontSize = (orig.size || 2) * 6 + 10;
    const newFontSize = origFontSize * Math.max(sx, sy);
    s.size = Math.max(0.1, (newFontSize - 10) / 6);
    s.x = tx(orig.x);
    s.y = ty(orig.y);
  }
}

export function getCorners(b: Bounds, pad: number): Point[] {
  return [
    { x: b.x - pad, y: b.y - pad }, // TL (0)
    { x: b.x + b.w + pad, y: b.y - pad }, // TR (1)
    { x: b.x - pad, y: b.y + b.h + pad }, // BL (2)
    { x: b.x + b.w + pad, y: b.y + b.h + pad }, // BR (3)
  ];
}

export function hitTestCorner(wx: number, wy: number, b: Bounds, scale: number): number {
  const pad = 6;
  const hitR = Math.max(20 / scale, 12);
  const corners = getCorners(b, pad);
  for (let i = 0; i < corners.length; i++) {
    if (Math.hypot(wx - corners[i].x, wy - corners[i].y) <= hitR) {
      return i;
    }
  }
  return -1;
}

export function cornerCursor(handle: number): string {
  return handle === 0 || handle === 3 ? 'nwse-resize' : 'nesw-resize';
}

export function hitTest(strokes: Stroke[], wx: number, wy: number, ctx2d?: CanvasRenderingContext2D | null): number {
  const strokeMap = new Map<string, TextStroke>();
  strokes.forEach(s => {
    if (s.type === 'text' && s.id && (s as TextStroke).isMindMap) {
      strokeMap.set(s.id, s as TextStroke);
    }
  });

  for (let i = strokes.length - 1; i >= 0; i--) {
    const s = strokes[i];
    if (isMindMapNodeHidden(s, strokes, strokeMap)) continue;
    const b = getBounds(s, ctx2d);
    if (b && wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h) {
      return i;
    }
  }
  return -1;
}

export function boundsOverlap(b1: Bounds, b2: Bounds): boolean {
  return (
    b1.x < b2.x + b2.w &&
    b1.x + b1.w > b2.x &&
    b1.y < b2.y + b2.h &&
    b1.y + b1.h > b2.y
  );
}

/**
 * Automatically groups a newly added stroke with overlapping annotations or text/table elements.
 * Returns true if grouping actually occurred and mutated any strokes, false otherwise.
 */
export function autoGroupStroke(
  strokes: Stroke[],
  newStrokeIdx: number,
  ctx2d?: CanvasRenderingContext2D | null
): boolean {
  const newStroke = strokes[newStrokeIdx];
  if (!newStroke) return false;

  // Only auto-group annotation strokes (pen, line, arrow, rect, circle)
  const isAnnotation =
    newStroke.type === 'pen' ||
    newStroke.type === 'line' ||
    newStroke.type === 'arrow' ||
    newStroke.type === 'rect' ||
    newStroke.type === 'circle';

  if (!isAnnotation) return false;

  const bNew = getBounds(newStroke, ctx2d);
  if (!bNew) return false;

  // Add a cushion margin (padding) around the new stroke bounds to make grouping feel more forgiving.
  const pad = 10;
  const bNewPadded: Bounds = {
    x: bNew.x - pad,
    y: bNew.y - pad,
    w: bNew.w + pad * 2,
    h: bNew.h + pad * 2,
  };

  const overlappingStrokes: number[] = [];
  const overlappingNodes: number[] = [];
  const allGroupIds = new Set<string>();

  // Check overlap with all other strokes on the whiteboard
  strokes.forEach((s, idx) => {
    if (idx === newStrokeIdx || !s) return;
    if (s.type === 'eraser') return; // Do not group with erasers

    const bS = getBounds(s, ctx2d);
    if (!bS) return;

    if (boundsOverlap(bNewPadded, bS)) {
      if (
        s.type === 'pen' ||
        s.type === 'line' ||
        s.type === 'arrow' ||
        s.type === 'rect' ||
        s.type === 'circle'
      ) {
        overlappingStrokes.push(idx);
        if (s.groupId) {
          allGroupIds.add(s.groupId);
        }
      } else if (s.type === 'text' || s.type === 'table' || s.type === 'image') {
        overlappingNodes.push(idx);
        if (s.groupId) {
          allGroupIds.add(s.groupId);
        }
      }
    }
  });

  // If there are no overlapping strokes or nodes, nothing to do
  if (overlappingStrokes.length === 0 && overlappingNodes.length === 0) {
    return false;
  }

  let targetGroupId: string;

  if (allGroupIds.size > 0) {
    // Pick the first existing group ID as our canonical target
    targetGroupId = Array.from(allGroupIds)[0];

    // Merge any other groups into this targetGroupId
    strokes.forEach((s, idx) => {
      if (s && s.groupId && allGroupIds.has(s.groupId)) {
        strokes[idx] = {
          ...s,
          groupId: targetGroupId,
        };
      }
    });
  } else {
    // Generate a fresh unique group ID
    targetGroupId = 'grp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9);
  }

  // Update the new stroke
  strokes[newStrokeIdx] = {
    ...newStroke,
    groupId: targetGroupId,
  };

  // Update any overlapping annotation strokes that didn't have the targetGroupId
  overlappingStrokes.forEach(idx => {
    if (strokes[idx] && strokes[idx].groupId !== targetGroupId) {
      strokes[idx] = {
        ...strokes[idx],
        groupId: targetGroupId,
      };
    }
  });

  // Update any overlapping text or table nodes that didn't have the targetGroupId
  overlappingNodes.forEach(idx => {
    if (strokes[idx] && strokes[idx].groupId !== targetGroupId) {
      strokes[idx] = {
        ...strokes[idx],
        groupId: targetGroupId,
      };
    }
  });

  return true;
}


