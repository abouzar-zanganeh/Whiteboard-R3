import {
  DEFAULT_LIGHT_TEXT,
  DEFAULT_TEXT_BG_COLOR,
  getContrastTextColor,
  isDefaultContrastColor,
  isLightBackgroundColor,
} from './textColor';

const CURSOR_HALO_DARK = '#1A1A1A';
const CURSOR_HALO_LIGHT = '#FFFFFF';

export function sanitizeCursorColor(color: string | undefined, fallback: string): string {
  const sanitized = (color || fallback).trim().replace(/['"<>]/g, '');
  return sanitized || fallback;
}

/**
 * Chooses a contrasting outer halo stroke color using WCAG relative luminance
 * so light tool colors stay visible on light canvases and dark colors stay
 * visible on dark canvases.
 */
export function getCursorHaloColor(color: string): string {
  return isLightBackgroundColor(color) ? CURSOR_HALO_DARK : CURSOR_HALO_LIGHT;
}

/**
 * Single source of truth for resolving the initial/preview text color
 * for plain text vs. filled (highlighted) text.
 */
export function resolveEffectiveTextColor(
  activeColor: string,
  fillBgColor?: string
): string {
  const baseColor = activeColor || DEFAULT_LIGHT_TEXT;
  if (fillBgColor && isDefaultContrastColor(baseColor)) {
    return getContrastTextColor(fillBgColor);
  }
  return baseColor;
}

/**
 * Generates a native browser CSS crosshair cursor SVG colored to match
 * the active shape stroke color with an adaptive contrast halo.
 */
export function buildShapeCursorCss(strokeColor: string): string {
  const safeColor = sanitizeCursorColor(strokeColor, DEFAULT_LIGHT_TEXT);
  const haloColor = getCursorHaloColor(safeColor);

  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 24 24' fill='none'>` +
    `<path d='M12 4v16M4 12h16' stroke='${haloColor}' stroke-width='4' stroke-linecap='round'/>` +
    `<path d='M12 4v16M4 12h16' stroke='${safeColor}' stroke-width='2' stroke-linecap='round'/>` +
    `</svg>`;

  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") 10 10, crosshair`;
}

/**
 * Generates a native browser CSS I-beam cursor SVG for the Text tool.
 * - Plain text: colored Tabler I-beam with an adaptive contrast halo.
 * - Filled (highlighted) text: renders the background highlight pill behind
 *   the I-beam using the effective contrasting text color.
 */
export function buildTextCursorCss(textColor: string, fillBgColor?: string): string {
  const safeTextColor = sanitizeCursorColor(textColor, DEFAULT_LIGHT_TEXT);

  if (fillBgColor) {
    const safeFillBg = sanitizeCursorColor(fillBgColor, DEFAULT_TEXT_BG_COLOR);
    const badgeBorder = getCursorHaloColor(safeFillBg);
    const svg =
      `<svg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='none'>` +
      `<rect x='3' y='2' width='18' height='20' rx='4' fill='${safeFillBg}' stroke='${badgeBorder}' stroke-width='1.5'/>` +
      `<path d='M10 12h4' stroke='${safeTextColor}' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/>` +
      `<path d='M9 5.5a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3' stroke='${safeTextColor}' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' fill='none'/>` +
      `<path d='M15 5.5a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3' stroke='${safeTextColor}' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' fill='none'/>` +
      `</svg>`;

    return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") 11 11, text`;
  }

  const haloColor = getCursorHaloColor(safeTextColor);
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none'>` +
    `<path d='M10 12h4' stroke='${haloColor}' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'/>` +
    `<path d='M9 4a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3' stroke='${haloColor}' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'/>` +
    `<path d='M15 4a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3' stroke='${haloColor}' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'/>` +
    `<path d='M10 12h4' stroke='${safeTextColor}' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/>` +
    `<path d='M9 4a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3' stroke='${safeTextColor}' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round' fill='none'/>` +
    `<path d='M15 4a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3' stroke='${safeTextColor}' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round' fill='none'/>` +
    `</svg>`;

  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") 9 9, text`;
}
