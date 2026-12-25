import { Stroke, TableStroke, ImageStroke } from '../types';
import {
  getLocalBounds,
  getBoundsCenter,
  getRotateHandlePos,
  getTableLayout,
  isRotatableStroke,
  SELECTION_PAD,
} from './geometry';
import { renderMindMapNodeBox } from './mindmap';
import { getEffectiveTextColor, getEffectiveCharColor, getEffectiveStrokeColor } from './textColor';
import { getHighlighterRenderStyle } from './highlighter';

export const imageCache = new Map<string, HTMLImageElement>();

export function getImageFromCache(src: string, onLoaded?: () => void): HTMLImageElement | null {
  if (!src) return null;
  const cached = imageCache.get(src);
  if (cached) {
    if (cached.complete && cached.naturalWidth > 0) {
      return cached;
    }
    if (onLoaded && !cached.complete) {
      cached.addEventListener('load', () => onLoaded(), { once: true });
    }
    return cached.complete ? cached : null;
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  if (onLoaded) {
    img.addEventListener('load', () => onLoaded(), { once: true });
  }
  img.src = src;
  imageCache.set(src, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function renderImage(
  ctx: CanvasRenderingContext2D,
  s: ImageStroke,
  onLoaded?: () => void
): void {
  const img = getImageFromCache(s.src, onLoaded);
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.save();
    try {
      ctx.drawImage(img, s.x, s.y, s.w, s.h);
    } catch {
      // Ignore if image draw temporarily fails
    }
    ctx.restore();
  } else {
    // Subtle placeholder skeleton while loading
    ctx.save();
    ctx.strokeStyle = 'rgba(156, 163, 175, 0.4)';
    ctx.fillStyle = 'rgba(156, 163, 175, 0.08)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(s.x, s.y, s.w, s.h);
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.restore();
  }
}

export function renderTable(ctx: CanvasRenderingContext2D, s: TableStroke, isDark: boolean = false): void {
  const layout = getTableLayout(s, ctx);
  const strokeColor = getEffectiveStrokeColor(s.color, isDark);
  const fontSize = (s.size || 2) * 6 + 10;
  const lineH = fontSize * 1.5;
  const padX = 14;
  const padY = 10;

  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(1, s.size * 0.5);
  ctx.lineJoin = 'miter';

  // Draw Cell Backgrounds first
  for (let r = 0; r < s.rows; r++) {
    for (let c = 0; c < s.cols; c++) {
      const isHeaderRow = r === 0 && s.hasHeaderRow;
      const isHeaderCol = c === 0 && s.hasHeaderCol;

      let cellBg = '';
      if (isHeaderRow || isHeaderCol) {
        cellBg = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.05)';
      } else {
        cellBg = isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.01)';
      }

      ctx.fillStyle = cellBg;
      ctx.fillRect(
        s.x + layout.cellX[c],
        s.y + layout.cellY[r],
        layout.colWidths[c],
        layout.rowHeights[r]
      );
    }
  }

  // Draw Grid Lines (borders)
  ctx.strokeRect(s.x, s.y, layout.totalWidth, layout.totalHeight);

  // Vertical lines
  for (let c = 1; c < s.cols; c++) {
    ctx.beginPath();
    ctx.moveTo(s.x + layout.cellX[c], s.y);
    ctx.lineTo(s.x + layout.cellX[c], s.y + layout.totalHeight);
    ctx.stroke();
  }

  // Horizontal lines
  for (let r = 1; r < s.rows; r++) {
    ctx.beginPath();
    ctx.moveTo(s.x, s.y + layout.cellY[r]);
    ctx.lineTo(s.x + layout.totalWidth, s.y + layout.cellY[r]);
    ctx.stroke();
  }

  // Draw Text
  ctx.fillStyle = getEffectiveTextColor(s, isDark);
  ctx.font = `${fontSize}px "VazirComicSans", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.direction = 'ltr';

  for (let r = 0; r < s.rows; r++) {
    for (let c = 0; c < s.cols; c++) {
      const text = (s.cells && s.cells[r] && s.cells[r][c]) || '';
      if (!text) continue;

      const lines = text.split('\n');
      const cellW = layout.colWidths[c];
      const cellH = layout.rowHeights[r];

      const centerX = s.x + layout.cellX[c] + cellW / 2;
      const centerY = s.y + layout.cellY[r] + cellH / 2;

      const totalTextH = lines.length * lineH;
      const startY = centerY - totalTextH / 2;

      lines.forEach((line, lineIdx) => {
        ctx.fillText(line, centerX, startY + (lineIdx + 0.5) * lineH);
      });
    }
  }

  // Draw active cell focus outline directly on the canvas using dotted/dashed strokes
  if (s._editingCell) {
    const { r, c } = s._editingCell;
    if (r < s.rows && c < s.cols) {
      ctx.save();
      ctx.strokeStyle = isDark ? '#1C1C1E' : '#F7F7F5';
      ctx.lineWidth = Math.max(1.5, (s.size || 2) * 0.75);
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(
        s.x + layout.cellX[c],
        s.y + layout.cellY[r],
        layout.colWidths[c],
        layout.rowHeights[r]
      );
      ctx.restore();
    }
  }

  ctx.restore();
}

export function renderShape(
  ctx: CanvasRenderingContext2D,
  s: Stroke,
  isDark: boolean = false,
  onLoaded?: () => void,
  opaqueHighlighter: boolean = false
): void {
  const effectiveColor = getEffectiveStrokeColor(s.color, isDark);
  ctx.save();
  if (isRotatableStroke(s) && s.rotation) {
    const lb = getLocalBounds(s, ctx);
    if (lb) {
      const center = getBoundsCenter(lb);
      ctx.translate(center.x, center.y);
      ctx.rotate(s.rotation);
      ctx.translate(-center.x, -center.y);
    }
  }
  ctx.strokeStyle = effectiveColor;
  ctx.fillStyle = effectiveColor;
  ctx.lineWidth = s.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (s.type === 'pen') {
    if (!s.points || s.points.length === 0) {
      ctx.restore();
      return;
    }
    const [p0x, p0y] = s.points[0];
    let isSingleDot = true;
    for (let i = 1; i < s.points.length; i++) {
      if (Math.hypot(s.points[i][0] - p0x, s.points[i][1] - p0y) > 0.1) {
        isSingleDot = false;
        break;
      }
    }

    if (isSingleDot) {
      ctx.beginPath();
      ctx.arc(p0x, p0y, Math.max(s.size / 2, 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    for (let i = 1; i < s.points.length; i++) {
      const mx = (s.points[i - 1][0] + s.points[i][0]) / 2;
      const my = (s.points[i - 1][1] + s.points[i][1]) / 2;
      ctx.quadraticCurveTo(s.points[i - 1][0], s.points[i - 1][1], mx, my);
    }
    ctx.stroke();
  } else if (s.type === 'highlighter') {
    if (!s.points || s.points.length === 0) {
      ctx.restore();
      return;
    }
    const { alpha, compositeOperation } = getHighlighterRenderStyle(isDark);
    if (!opaqueHighlighter) {
      ctx.globalAlpha *= alpha;
      ctx.globalCompositeOperation = compositeOperation;
    }
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';

    const [p0x, p0y] = s.points[0];
    let isSingleDot = true;
    for (let i = 1; i < s.points.length; i++) {
      if (Math.hypot(s.points[i][0] - p0x, s.points[i][1] - p0y) > 0.1) {
        isSingleDot = false;
        break;
      }
    }

    if (isSingleDot) {
      const stampW = Math.max(s.size * 0.25, 4);
      ctx.fillRect(p0x - stampW / 2, p0y - s.size / 2, stampW, s.size);
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    for (let i = 1; i < s.points.length; i++) {
      const mx = (s.points[i - 1][0] + s.points[i][0]) / 2;
      const my = (s.points[i - 1][1] + s.points[i][1]) / 2;
      ctx.quadraticCurveTo(s.points[i - 1][0], s.points[i - 1][1], mx, my);
    }
    const lastPt = s.points[s.points.length - 1];
    ctx.lineTo(lastPt[0], lastPt[1]);
    ctx.stroke();
  } else if (s.type === 'line') {
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  } else if (s.type === 'rect') {
    if (s.filled) {
      if (s.noStroke) {
        ctx.fillStyle = s.color;
      }
      ctx.fillRect(s.x, s.y, s.w, s.h);
    }
    if (!s.noStroke) {
      ctx.strokeRect(s.x, s.y, s.w, s.h);
    }
  } else if (s.type === 'circle') {
    ctx.beginPath();
    ctx.ellipse(s.cx, s.cy, Math.abs(s.rx), Math.abs(s.ry), 0, 0, Math.PI * 2);
    if (s.filled) {
      ctx.fill();
    }
    ctx.stroke();
  } else if (s.type === 'arrow') {
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const angle = Math.atan2(dy, dx);
    const headLen = Math.max(12, s.size * 4);
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(s.x2, s.y2);
    ctx.lineTo(
      s.x2 - headLen * Math.cos(angle - 0.4),
      s.y2 - headLen * Math.sin(angle - 0.4)
    );
    ctx.moveTo(s.x2, s.y2);
    ctx.lineTo(
      s.x2 - headLen * Math.cos(angle + 0.4),
      s.y2 - headLen * Math.sin(angle + 0.4)
    );
    ctx.stroke();
  } else if (s.type === 'text') {
    if (s.isMindMap) {
      renderMindMapNodeBox(ctx, s, false, isDark);
    }
    const fontSize = s.fontSize ?? (s.size * 6 + 10);
    ctx.font = `${fontSize}px "VazirComicSans", sans-serif`;
    ctx.direction = s.dir || 'ltr';
    ctx.textAlign = (s.dir === 'rtl' && !s.isMindMap) ? 'right' : 'left';
    const lineH = fontSize * 1.5;

    const charColors = s.charColors || [];
    const lines = s.text.split('\n');

    // Full bounding-box background fill matching the selection borderlines (getLocalBounds + SELECTION_PAD)
    if (s.backgroundColor && !s.isMindMap) {
      const b = getLocalBounds(s, ctx);
      if (b) {
        ctx.fillStyle = s.backgroundColor;
        ctx.fillRect(
          b.x - SELECTION_PAD,
          b.y - SELECTION_PAD,
          b.w + SELECTION_PAD * 2,
          b.h + SELECTION_PAD * 2
        );
      }
    }

    if (!charColors.length) {
      ctx.fillStyle = getEffectiveTextColor(s, isDark);
      lines.forEach((line, i) => {
        ctx.fillText(line, s.x, s.y + i * lineH);
      });
    } else {
      let charOffset = 0;
      lines.forEach((line, i) => {
        const lineY = s.y + i * lineH;
        const lineLen = line.length;

        const runs: { text: string; color: string }[] = [];
        let currentRunText = '';
        let currentRunColor = '';

        for (let j = 0; j < lineLen; j++) {
          const cIndex = charOffset + j;
          const cColor = getEffectiveCharColor(charColors[cIndex], s, isDark);
          if (j === 0) {
            currentRunColor = cColor;
            currentRunText = line[j];
          } else if (cColor === currentRunColor) {
            currentRunText += line[j];
          } else {
            runs.push({ text: currentRunText, color: currentRunColor });
            currentRunText = line[j];
            currentRunColor = cColor;
          }
        }
        if (currentRunText) {
          runs.push({ text: currentRunText, color: currentRunColor });
        }

        if (s.dir === 'rtl' && !s.isMindMap) {
          const totalWidth = ctx.measureText(line).width;
          let curX = s.x - totalWidth;
          const prevAlign = ctx.textAlign;
          ctx.textAlign = 'left';
          runs.forEach(run => {
            ctx.fillStyle = run.color;
            ctx.fillText(run.text, curX, lineY);
            curX += ctx.measureText(run.text).width;
          });
          ctx.textAlign = prevAlign;
        } else {
          let curX = s.x;
          runs.forEach(run => {
            ctx.fillStyle = run.color;
            ctx.fillText(run.text, curX, lineY);
            curX += ctx.measureText(run.text).width;
          });
        }

        charOffset += lineLen + 1; // +1 for newline character
      });
    }
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
  } else if (s.type === 'table') {
    renderTable(ctx, s as TableStroke, isDark);
  } else if (s.type === 'image') {
    renderImage(ctx, s as ImageStroke, onLoaded);
  }
  ctx.restore();
}

/**
 * Draws all highlighter strokes at full opacity onto a shared offscreen canvas
 * matching targetCtx's pixel dimensions and world transform, then composites
 * the layer once at highlighter opacity so overlaps stay uniform instead of
 * compounding.
 */
export function renderHighlighterLayer(
  targetCtx: CanvasRenderingContext2D,
  offscreenCanvas: HTMLCanvasElement,
  isDark: boolean,
  drawOpaqueStrokes: (hlCtx: CanvasRenderingContext2D) => void
): boolean {
  const width = targetCtx.canvas.width;
  const height = targetCtx.canvas.height;
  if (width <= 0 || height <= 0) return false;

  if (offscreenCanvas.width !== width || offscreenCanvas.height !== height) {
    offscreenCanvas.width = width;
    offscreenCanvas.height = height;
  }

  const hlCtx = offscreenCanvas.getContext('2d');
  if (!hlCtx) return false;

  hlCtx.save();
  hlCtx.setTransform(1, 0, 0, 1, 0, 0);
  hlCtx.clearRect(0, 0, width, height);
  hlCtx.globalAlpha = 1;
  hlCtx.globalCompositeOperation = 'source-over';
  hlCtx.setTransform(targetCtx.getTransform());
  drawOpaqueStrokes(hlCtx);
  hlCtx.restore();

  const { alpha, compositeOperation } = getHighlighterRenderStyle(isDark);
  targetCtx.save();
  targetCtx.setTransform(1, 0, 0, 1, 0, 0);
  targetCtx.globalAlpha *= alpha;
  targetCtx.globalCompositeOperation = compositeOperation;
  targetCtx.drawImage(offscreenCanvas, 0, 0);
  targetCtx.restore();
  return true;
}

export function drawSelectionBox(
  ctx: CanvasRenderingContext2D,
  s: Stroke,
  scale: number,
  ctx2dForBounds?: CanvasRenderingContext2D | null,
  showRotateHandle = false
): void {
  const b = getLocalBounds(s, ctx2dForBounds);
  if (!b) return;
  const pad = SELECTION_PAD;
  ctx.save();
  if (isRotatableStroke(s) && s.rotation) {
    const center = getBoundsCenter(b);
    ctx.translate(center.x, center.y);
    ctx.rotate(s.rotation);
    ctx.translate(-center.x, -center.y);
  }
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
  ctx.lineWidth = 1.5 / scale;
  ctx.setLineDash([5 / scale, 3 / scale]);
  ctx.strokeRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
  ctx.setLineDash([]);

  // Top-center lollipop rotation handle for single-selected rotatable elements
  if (showRotateHandle && isRotatableStroke(s)) {
    const topCenterX = b.x + b.w / 2;
    const topCenterY = b.y - pad;
    const handlePos = getRotateHandlePos(b, scale);

    ctx.strokeStyle = 'rgba(59, 130, 246, 0.55)';
    ctx.lineWidth = 1.5 / scale;
    ctx.beginPath();
    ctx.moveTo(topCenterX, topCenterY);
    ctx.lineTo(handlePos.x, handlePos.y);
    ctx.stroke();

    const rotRadius = 4.5 / scale;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.75)';
    ctx.lineWidth = 1.5 / scale;
    ctx.beginPath();
    ctx.arc(handlePos.x, handlePos.y, rotRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // corner handles
  const radius = 3.5 / scale;
  const TL = [b.x - pad, b.y - pad];
  const TR = [b.x + b.w + pad, b.y - pad];
  const BL = [b.x - pad, b.y + b.h + pad];
  const BR = [b.x + b.w + pad, b.y + b.h + pad];

  [TL, TR, BL, BR].forEach(([hx, hy]) => {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
    ctx.lineWidth = 1.5 / scale;
    ctx.beginPath();
    ctx.arc(hx, hy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

export interface EraserTrailPoint {
  x: number;
  y: number;
  t: number;
}

export const ERASER_TRAIL_MAX_AGE_MS = 260;

/**
 * Draws a dashed destructive-red oriented bounding box for the eraser tool's
 * hover preview or pending-deletion state, sharing getLocalBounds and SELECTION_PAD
 * with drawSelectionBox as the single source of truth.
 */
export function drawEraserHoverBox(
  ctx: CanvasRenderingContext2D,
  s: Stroke,
  scale: number,
  ctx2dForBounds?: CanvasRenderingContext2D | null,
  isPendingDelete = false
): void {
  const b = getLocalBounds(s, ctx2dForBounds);
  if (!b) return;
  const pad = SELECTION_PAD;
  ctx.save();
  if (isRotatableStroke(s) && s.rotation) {
    const center = getBoundsCenter(b);
    ctx.translate(center.x, center.y);
    ctx.rotate(s.rotation);
    ctx.translate(-center.x, -center.y);
  }

  ctx.fillStyle = isPendingDelete
    ? 'rgba(239, 68, 68, 0.12)'
    : 'rgba(239, 68, 68, 0.06)';
  ctx.fillRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);

  ctx.strokeStyle = isPendingDelete
    ? 'rgba(239, 68, 68, 0.85)'
    : 'rgba(239, 68, 68, 0.72)';
  ctx.lineWidth = (isPendingDelete ? 1.75 : 1.5) / scale;
  ctx.setLineDash([5 / scale, 3 / scale]);
  ctx.strokeRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * Draws a soft, fading tapered ribbon along the active eraser drag path in world coordinates.
 */
export function drawEraserTrail(
  ctx: CanvasRenderingContext2D,
  points: EraserTrailPoint[],
  scale: number,
  now: number,
  maxAgeMs = ERASER_TRAIL_MAX_AGE_MS
): void {
  if (points.length < 2) return;
  const invScale = 1 / Math.max(scale || 1, 0.01);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const age = now - curr.t;
    if (age >= maxAgeMs) continue;
    const life = Math.max(0, 1 - age / maxAgeMs);
    const alpha = life * 0.42;
    const width = (2.5 + life * 6.5) * invScale;

    ctx.strokeStyle = `rgba(239, 68, 68, ${alpha.toFixed(3)})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();
  }

  ctx.restore();
}
