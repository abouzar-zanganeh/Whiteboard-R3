import { Stroke } from '../types';

export interface TextColorSubject {
  isMindMap?: boolean;
  mindMapTheme?: string;
  color?: string;
  backgroundColor?: string;
}

export const DEFAULT_DARK_TEXT = '#F0F0EE';
export const DEFAULT_LIGHT_TEXT = '#1A1A1A';
export const DEFAULT_TEXT_BG_COLOR = '#FFFFFF';

export const PRESET_FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72];

/**
 * Computes whether a CSS hex or rgb(a) color is visually light using WCAG relative luminance.
 */
export function isLightBackgroundColor(color: string | undefined): boolean {
  if (!color) return true;
  const c = color.trim().toLowerCase();

  let r = 255;
  let g = 255;
  let b = 255;

  const shortHex = c.match(/^#([0-9a-f]{3})$/);
  if (shortHex) {
    r = parseInt(shortHex[1][0] + shortHex[1][0], 16);
    g = parseInt(shortHex[1][1] + shortHex[1][1], 16);
    b = parseInt(shortHex[1][2] + shortHex[1][2], 16);
  } else {
    const fullHex = c.match(/^#([0-9a-f]{6})/);
    if (fullHex) {
      r = parseInt(fullHex[1].slice(0, 2), 16);
      g = parseInt(fullHex[1].slice(2, 4), 16);
      b = parseInt(fullHex[1].slice(4, 6), 16);
    } else {
      const rgbMatch = c.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/);
      if (rgbMatch) {
        r = Number(rgbMatch[1]);
        g = Number(rgbMatch[2]);
        b = Number(rgbMatch[3]);
      } else {
        return true;
      }
    }
  }

  const toLinear = (v: number) => {
    const s = Math.max(0, Math.min(255, v)) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };

  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.45;
}

/**
 * Single source of truth for picking a readable default text color against a filled background.
 */
export function getContrastTextColor(bgColor: string | undefined): string {
  return isLightBackgroundColor(bgColor) ? DEFAULT_LIGHT_TEXT : DEFAULT_DARK_TEXT;
}

/**
 * Single source of truth helper to step up font size according to preset scale.
 */
export function getNextLargerFontSize(current: number): number {
  const larger = PRESET_FONT_SIZES.filter(s => s > current);
  if (larger.length > 0) {
    return larger[0];
  }
  return Math.min(144, current + 2);
}

/**
 * Single source of truth helper to step down font size according to preset scale.
 */
export function getNextSmallerFontSize(current: number): number {
  const smaller = PRESET_FONT_SIZES.filter(s => s < current);
  if (smaller.length > 0) {
    return smaller[smaller.length - 1];
  }
  return Math.max(8, current - 2);
}

export function isDefaultContrastColor(color: string | undefined): boolean {
  if (!color) return true;
  const c = color.trim().toLowerCase();
  return (
    c === '#1a1a1a' ||
    c === '#111827' ||
    c === '#f0f0ee' ||
    c === '#f8fafc'
  );
}

/**
 * Single source of truth for resolving effective text color
 * considering dark mode, filled text backgrounds, standard text elements, and mind map node styling conventions.
 */
export function getEffectiveTextColor(
  subject: TextColorSubject | null | undefined,
  isDark: boolean
): string {
  if (!subject) return isDark ? DEFAULT_DARK_TEXT : DEFAULT_LIGHT_TEXT;
  if (subject.backgroundColor) {
    const color = subject.color || getContrastTextColor(subject.backgroundColor);
    if (isDefaultContrastColor(color)) {
      return getContrastTextColor(subject.backgroundColor);
    }
    return color;
  }
  const color = subject.color || (isDark ? DEFAULT_DARK_TEXT : DEFAULT_LIGHT_TEXT);
  if (subject.isMindMap) {
    // If color is a default neutral/contrast color (e.g. uncolored or classic default), adapt to background theme
    if (isDefaultContrastColor(color)) {
      return isDark ? DEFAULT_DARK_TEXT : DEFAULT_LIGHT_TEXT;
    }
    return color;
  } else {
    // For regular canvas text elements: default dark/light colors adapt to theme
    if (isDark && isDefaultContrastColor(color)) {
      return DEFAULT_DARK_TEXT;
    } else if (!isDark && isDefaultContrastColor(color)) {
      return DEFAULT_LIGHT_TEXT;
    }
  }
  return color;
}

/**
 * Single source of truth for resolving effective stroke/shape color
 * considering dark mode and default contrast colors.
 */
export function getEffectiveStrokeColor(color: string | undefined, isDark: boolean): string {
  if (!color) return isDark ? DEFAULT_DARK_TEXT : DEFAULT_LIGHT_TEXT;
  if (isDefaultContrastColor(color)) {
    return isDark ? DEFAULT_DARK_TEXT : DEFAULT_LIGHT_TEXT;
  }
  return color;
}

/**
 * Single source of truth for resolving character-level colors
 * considering dark mode, filled text backgrounds, standard text elements, and mind map node styling conventions.
 */
export function getEffectiveCharColor(
  charColor: string | undefined,
  subject: TextColorSubject | null | undefined,
  isDark: boolean
): string {
  if (subject && subject.backgroundColor) {
    const raw = charColor || subject.color || getContrastTextColor(subject.backgroundColor);
    if (isDefaultContrastColor(raw)) {
      return getContrastTextColor(subject.backgroundColor);
    }
    return raw;
  }
  const fallback = subject ? subject.color : undefined;
  const raw = charColor || fallback || (isDark ? DEFAULT_DARK_TEXT : DEFAULT_LIGHT_TEXT);
  if (subject && subject.isMindMap) {
    // If the resolved character color is a default contrast color, adapt to dark/light theme;
    // otherwise preserve the custom swatch color selected by the user.
    if (isDefaultContrastColor(raw)) {
      return isDark ? DEFAULT_DARK_TEXT : DEFAULT_LIGHT_TEXT;
    }
    return raw;
  } else {
    // For regular canvas text elements: default dark/light colors adapt to theme
    if (isDark && isDefaultContrastColor(raw)) {
      return DEFAULT_DARK_TEXT;
    } else if (!isDark && isDefaultContrastColor(raw)) {
      return DEFAULT_LIGHT_TEXT;
    }
  }
  return raw;
}
