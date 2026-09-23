import { Stroke } from '../types';

export interface TextColorSubject {
  isMindMap?: boolean;
  mindMapTheme?: string;
  color?: string;
}

export const DEFAULT_DARK_TEXT = '#F0F0EE';
export const DEFAULT_LIGHT_TEXT = '#1A1A1A';

export const PRESET_FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72];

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
    c === '#000000' ||
    c === 'black' ||
    c === '#f0f0ee' ||
    c === '#ffffff' ||
    c === '#f8fafc' ||
    c === 'white'
  );
}

/**
 * Single source of truth for resolving effective text color
 * considering dark mode, standard text elements, and mind map node styling conventions.
 */
export function getEffectiveTextColor(
  subject: TextColorSubject | null | undefined,
  isDark: boolean
): string {
  if (!subject) return isDark ? DEFAULT_DARK_TEXT : DEFAULT_LIGHT_TEXT;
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
 * considering dark mode, standard text elements, and mind map node styling conventions.
 */
export function getEffectiveCharColor(
  charColor: string | undefined,
  subject: TextColorSubject | null | undefined,
  isDark: boolean
): string {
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
