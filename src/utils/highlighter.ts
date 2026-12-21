export const DEFAULT_HIGHLIGHTER_COLOR = '#F59E0B';
export const DEFAULT_HIGHLIGHTER_SIZE = 24;
export const MIN_HIGHLIGHTER_SIZE = 6;
export const MAX_HIGHLIGHTER_SIZE = 80;
export const HIGHLIGHTER_SIZE_STEP = 2;
export const HIGHLIGHTER_OPACITY = 0.35;

export const HIGHLIGHTER_COLOR_STORAGE_KEY = 'wb-highlighter-color';
export const HIGHLIGHTER_SIZE_STORAGE_KEY = 'wb-highlighter-size';

export function clampHighlighterSize(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return DEFAULT_HIGHLIGHTER_SIZE;
  return Math.max(MIN_HIGHLIGHTER_SIZE, Math.min(MAX_HIGHLIGHTER_SIZE, Math.round(num)));
}

export function loadStoredHighlighterColor(): string {
  try {
    return localStorage.getItem(HIGHLIGHTER_COLOR_STORAGE_KEY) || DEFAULT_HIGHLIGHTER_COLOR;
  } catch {
    return DEFAULT_HIGHLIGHTER_COLOR;
  }
}

export function saveStoredHighlighterColor(color: string): void {
  try {
    localStorage.setItem(HIGHLIGHTER_COLOR_STORAGE_KEY, color);
  } catch {
    // Ignore storage write errors
  }
}

export function loadStoredHighlighterSize(): number {
  try {
    const raw = localStorage.getItem(HIGHLIGHTER_SIZE_STORAGE_KEY);
    if (!raw) return DEFAULT_HIGHLIGHTER_SIZE;
    return clampHighlighterSize(Number(raw));
  } catch {
    return DEFAULT_HIGHLIGHTER_SIZE;
  }
}

export function saveStoredHighlighterSize(size: number): void {
  try {
    localStorage.setItem(HIGHLIGHTER_SIZE_STORAGE_KEY, String(clampHighlighterSize(size)));
  } catch {
    // Ignore storage write errors
  }
}
