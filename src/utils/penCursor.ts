import { isLightBackgroundColor } from './textColor';

export const PEN_SHIFT_OVERRIDE_COLOR = '#E8602C';
export const PEN_CTRL_OVERRIDE_COLOR = '#22C55E';
export const PEN_DEFAULT_STROKE_COLOR = '#1A1A1A';

const PEN_HALO_DARK = '#1A1A1A';
const PEN_HALO_LIGHT = '#FFFFFF';
const PEN_CURSOR_HOTSPOT_X = 3;
const PEN_CURSOR_HOTSPOT_Y = 15;

export interface PenColorModifiers {
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

/**
 * Single source of truth for resolving the effective pen stroke color
 * given the active color, current swatch palette, and modifier keys.
 */
export function resolvePenStrokeColor(
  activeColor: string,
  swatches: string[],
  modifiers: PenColorModifiers = {}
): string {
  if (modifiers.shiftKey) {
    return (
      swatches.find(c => c.toUpperCase() === PEN_SHIFT_OVERRIDE_COLOR) ||
      PEN_SHIFT_OVERRIDE_COLOR
    );
  }
  if (modifiers.ctrlKey || modifiers.metaKey) {
    return (
      swatches.find(c => c.toUpperCase() === PEN_CTRL_OVERRIDE_COLOR) ||
      PEN_CTRL_OVERRIDE_COLOR
    );
  }
  return activeColor || PEN_DEFAULT_STROKE_COLOR;
}

/**
 * Chooses a contrasting outer halo stroke color using WCAG relative luminance
 * so light pen colors remain visible on light canvases and dark pen colors
 * remain visible on dark canvases.
 */
export function getPenCursorHaloColor(strokeColor: string): string {
  return isLightBackgroundColor(strokeColor) ? PEN_HALO_DARK : PEN_HALO_LIGHT;
}

/**
 * Generates a native browser CSS cursor string using the dual-stroke Tabler
 * pen SVG silhouette colored to match the effective stroke color so movement
 * runs on the OS hardware cursor plane with zero JS tracking lag.
 */
export function buildPenCursorCss(strokeColor: string): string {
  const sanitizedColor = (strokeColor || PEN_DEFAULT_STROKE_COLOR)
    .trim()
    .replace(/['"<>]/g, '');
  const safeStrokeColor = sanitizedColor || PEN_DEFAULT_STROKE_COLOR;
  const haloColor = getPenCursorHaloColor(safeStrokeColor);

  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none'>` +
    `<path d='M4 20h4l10.5-10.5a2.828 2.828 0 1 0-4-4l-10.5 10.5v4' stroke='${haloColor}' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'/>` +
    `<path d='M13.5 6.5l4 4' stroke='${haloColor}' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'/>` +
    `<path d='M4 20h4l10.5-10.5a2.828 2.828 0 1 0-4-4l-10.5 10.5v4' stroke='${safeStrokeColor}' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round' fill='none'/>` +
    `<path d='M13.5 6.5l4 4' stroke='${safeStrokeColor}' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/>` +
    `</svg>`;

  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") ${PEN_CURSOR_HOTSPOT_X} ${PEN_CURSOR_HOTSPOT_Y}, crosshair`;
}
