import type { Stroke } from '../types';
import { isLightBackgroundColor } from './textColor';

export const DEFAULT_HIGHLIGHTER_COLOR = '#F59E0B';
export const DEFAULT_HIGHLIGHTER_SIZE = 24;
export const MIN_HIGHLIGHTER_SIZE = 8;
export const MAX_HIGHLIGHTER_SIZE = 72;

export const HIGHLIGHTER_LIGHT_ALPHA = 0.36;
export const HIGHLIGHTER_DARK_ALPHA = 0.42;

const CURSOR_SVG_WIDTH = 12;
const CURSOR_INNER_STROKE = 2;
const CURSOR_HALO_STROKE = 4;
export const MAX_NATIVE_CURSOR_HEIGHT = 128;

const HIGHLIGHTER_COLOR_STORAGE_KEY = 'wb-highlighter-color';
const HIGHLIGHTER_SIZE_STORAGE_KEY = 'wb-highlighter-size';

export interface HighlighterRenderStyle {
  alpha: number;
  compositeOperation: GlobalCompositeOperation;
}

export function clampHighlighterSize(size: number): number {
  if (!Number.isFinite(size)) return DEFAULT_HIGHLIGHTER_SIZE;
  return Math.max(MIN_HIGHLIGHTER_SIZE, Math.min(MAX_HIGHLIGHTER_SIZE, Math.round(size)));
}

export function getHighlighterCursorHeightPx(size: number, scale: number): number {
  const renderedHeight = Math.round(Math.max(size * (scale || 1), 8));
  return Math.min(MAX_NATIVE_CURSOR_HEIGHT, Math.max(10, renderedHeight + CURSOR_INNER_STROKE));
}

/**
 * Generates a native browser CSS cursor string using the dual-stroke Tabler
 * minus-vertical SVG silhouette so movement runs on the OS hardware cursor plane
 * with zero CPU overhead and zero DOM/compositor lag.
 */
export function buildHighlighterCursorCss(
  size: number,
  scale: number,
  color: string = DEFAULT_HIGHLIGHTER_COLOR
): string {
  const svgHeight = getHighlighterCursorHeightPx(size, scale);
  const centerX = CURSOR_SVG_WIDTH / 2;
  const y1 = CURSOR_HALO_STROKE / 2;
  const y2 = Math.max(y1, svgHeight - CURSOR_HALO_STROKE / 2);
  const hotspotX = centerX;
  const hotspotY = Math.round(svgHeight / 2);

  const sanitizedColor = (color || DEFAULT_HIGHLIGHTER_COLOR)
    .trim()
    .replace(/['"<>]/g, '');
  const safeColor = sanitizedColor || DEFAULT_HIGHLIGHTER_COLOR;
  const haloColor = isLightBackgroundColor(safeColor) ? '#1A1A1A' : '#FFFFFF';

  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${CURSOR_SVG_WIDTH}' height='${svgHeight}' viewBox='0 0 ${CURSOR_SVG_WIDTH} ${svgHeight}' fill='none'>` +
    `<path d='M${centerX} ${y1}v${y2 - y1}' stroke='${haloColor}' stroke-width='${CURSOR_HALO_STROKE}' stroke-linecap='round' stroke-linejoin='round'/>` +
    `<path d='M${centerX} ${y1}v${y2 - y1}' stroke='${safeColor}' stroke-width='${CURSOR_INNER_STROKE}' stroke-linecap='round' stroke-linejoin='round'/>` +
    `</svg>`;

  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") ${hotspotX} ${hotspotY}, text`;
}

export function getHighlighterRenderStyle(isDark: boolean): HighlighterRenderStyle {
  return {
    alpha: isDark ? HIGHLIGHTER_DARK_ALPHA : HIGHLIGHTER_LIGHT_ALPHA,
    compositeOperation: 'source-over',
  };
}

/**
 * Snaps a highlighter end point to a perfectly horizontal or vertical line
 * relative to the drag start point (bypassed when holding Alt for freeform).
 */
export function snapHighlighterPoint(
  start: [number, number],
  current: [number, number]
): [number, number] {
  const dx = Math.abs(current[0] - start[0]);
  const dy = Math.abs(current[1] - start[1]);
  if (dx >= dy) {
    return [current[0], start[1]];
  }
  return [start[0], current[1]];
}

/**
 * Computes the default array insertion index for a newly drawn highlighter stroke
 * so it appears above images, filled borderless masks, and existing highlighters
 * while staying beneath ink, shapes, and text.
 */
export function getHighlighterInsertIndex(strokes: Stroke[]): number {
  for (let i = strokes.length - 1; i >= 0; i--) {
    const s = strokes[i];
    if (!s) continue;
    if (
      s.type === 'highlighter' ||
      s.type === 'image' ||
      (s.type === 'rect' && s.filled && s.noStroke)
    ) {
      return i + 1;
    }
  }
  return 0;
}

export function loadStoredHighlighterColor(): string {
  if (typeof window === 'undefined') return DEFAULT_HIGHLIGHTER_COLOR;
  try {
    const saved = localStorage.getItem(HIGHLIGHTER_COLOR_STORAGE_KEY);
    if (saved && /^#[0-9a-fA-F]{3,8}$/.test(saved.trim())) {
      return saved.trim().toUpperCase();
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_HIGHLIGHTER_COLOR;
}

export function saveStoredHighlighterColor(color: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(HIGHLIGHTER_COLOR_STORAGE_KEY, color.toUpperCase());
  } catch {
    // Ignore storage write errors
  }
}

export function loadStoredHighlighterSize(): number {
  if (typeof window === 'undefined') return DEFAULT_HIGHLIGHTER_SIZE;
  try {
    const raw = localStorage.getItem(HIGHLIGHTER_SIZE_STORAGE_KEY);
    if (raw !== null) {
      const parsed = parseInt(raw, 10);
      if (!Number.isNaN(parsed)) {
        return clampHighlighterSize(parsed);
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_HIGHLIGHTER_SIZE;
}

export function saveStoredHighlighterSize(size: number): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(HIGHLIGHTER_SIZE_STORAGE_KEY, String(clampHighlighterSize(size)));
  } catch {
    // Ignore storage write errors
  }
}
