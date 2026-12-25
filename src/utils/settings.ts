import { ToolType, ToolbarStyle } from '../types';
import { MindMapTheme } from './mindmap';

export type { ToolbarStyle };

export interface ExportDefaults {
  format: 'jpeg' | 'png';
  range: 'viewport' | 'auto-crop';
  dpi: number; // 96 | 150 | 300 | 600
  themeMode: 'current' | 'light' | 'transparent';
  action: 'quick-download' | 'open-modal';
}

export const MIN_PEN_DOT_IDLE_TIMEOUT = 1;
export const MAX_PEN_DOT_IDLE_TIMEOUT = 300;
export const DEFAULT_PEN_DOT_IDLE_TIMEOUT = 10;

export function normalizePenDotIdleTimeout(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return DEFAULT_PEN_DOT_IDLE_TIMEOUT;
  return Math.max(MIN_PEN_DOT_IDLE_TIMEOUT, Math.min(MAX_PEN_DOT_IDLE_TIMEOUT, Math.round(num)));
}

export interface AppSettings {
  defaultTool: ToolType;
  defaultMindMapTheme: MindMapTheme;
  toolbarStyle: ToolbarStyle;
  geminiApiKey: string;
  preventOverlap: boolean;
  enableAutoPan: boolean;
  autoLockAnnotations: boolean;
  autoCinemaMode: boolean;
  ignoreFirstPenDotAfterIdle: boolean;
  penDotIdleTimeoutSeconds: number;
  exportDefaults: ExportDefaults;
}

export const SETTINGS_STORAGE_KEY = 'wb-app-settings';

export const DEFAULT_SETTINGS: AppSettings = {
  defaultTool: 'pen',
  defaultMindMapTheme: 'color-coded',
  toolbarStyle: 'docked',
  geminiApiKey: '',
  preventOverlap: false,
  enableAutoPan: true,
  autoLockAnnotations: false,
  autoCinemaMode: true,
  ignoreFirstPenDotAfterIdle: true,
  penDotIdleTimeoutSeconds: DEFAULT_PEN_DOT_IDLE_TIMEOUT,
  exportDefaults: {
    format: 'jpeg',
    range: 'viewport',
    dpi: 300,
    themeMode: 'current',
    action: 'quick-download',
  },
};

export const TOOLBAR_STYLE_OPTIONS: { value: ToolbarStyle; label: string; description: string }[] = [
  { value: 'docked', label: 'Docked (Flush to Edges)', description: 'Anchors toolbars flush to screen edges to maximize drawing canvas area' },
  { value: 'floating', label: 'Floating (Island HUD)', description: 'Floats toolbars elevated with surrounding perimeter gaps and shadows' },
];

export const TOOL_OPTIONS: { value: ToolType; label: string }[] = [
  { value: 'pen', label: 'Pencil' },
  { value: 'select', label: 'Select Tool' },
  { value: 'pan', label: 'Hand / Pan Tool' },
  { value: 'text', label: 'Text Tool' },
  { value: 'mindmap', label: 'Mind Map Tool' },
  { value: 'rect', label: 'Rectangle' },
  { value: 'circle', label: 'Circle' },
  { value: 'arrow', label: 'Arrow' },
  { value: 'line', label: 'Line' },
  { value: 'eraser', label: 'Eraser' },
];

export const MINDMAP_THEME_OPTIONS: { value: MindMapTheme; label: string; description: string }[] = [
  { value: 'color-coded', label: 'Color-Coded Branching', description: 'Vibrant auto-assigned color per branch' },
  { value: 'classic', label: 'Classic Monochrome', description: 'Clean dark line connectors and neutral borders' },
];

export const EXPORT_FORMAT_OPTIONS: { value: 'jpeg' | 'png'; label: string; description: string }[] = [
  { value: 'jpeg', label: 'JPEG Image', description: 'Optimized compression, crisp rendering, smaller file size' },
  { value: 'png', label: 'PNG Image', description: 'Lossless quality, supports transparent backgrounds' },
];

export const EXPORT_RANGE_OPTIONS: { value: 'viewport' | 'auto-crop'; label: string; description: string }[] = [
  { value: 'viewport', label: 'Current Viewport', description: 'Exports exact canvas view and framing on screen' },
  { value: 'auto-crop', label: 'Smart-crop (All Drawings)', description: 'Auto-bounds and trims around all strokes with margin' },
];

export const EXPORT_DPI_OPTIONS: { value: number; label: string; badge: string }[] = [
  { value: 96, label: '96 DPI', badge: 'Standard Screen' },
  { value: 150, label: '150 DPI', badge: 'Medium Quality' },
  { value: 300, label: '300 DPI', badge: 'High Res (Print)' },
  { value: 600, label: '600 DPI', badge: 'Ultra HD' },
];

export const EXPORT_THEME_OPTIONS: { value: 'current' | 'light' | 'transparent'; label: string; description: string }[] = [
  { value: 'current', label: 'Current Theme', description: 'Matches active canvas theme with adaptive contrast' },
  { value: 'light', label: 'Force Light Mode', description: 'Clean white background with dark strokes' },
  { value: 'transparent', label: 'Transparent', description: 'Transparent background (PNG format)' },
];

export const EXPORT_ACTION_OPTIONS: { value: 'quick-download' | 'open-modal'; label: string; description: string }[] = [
  { value: 'quick-download', label: 'Direct Download', description: 'Instantly saves file to your downloads with a toast' },
  { value: 'open-modal', label: 'Open Export Dialog', description: 'Opens full export popup pre-filled with your defaults' },
];

export function getStoredSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      toolbarStyle: parsed.toolbarStyle === 'floating' ? 'floating' : 'docked',
      autoLockAnnotations: parsed.autoLockAnnotations === true,
      ignoreFirstPenDotAfterIdle: parsed.ignoreFirstPenDotAfterIdle !== false,
      penDotIdleTimeoutSeconds: normalizePenDotIdleTimeout(parsed.penDotIdleTimeoutSeconds),
      exportDefaults: {
        ...DEFAULT_SETTINGS.exportDefaults,
        ...(parsed.exportDefaults || {}),
      },
    };
  } catch (e) {
    console.warn('Failed to parse app settings from localStorage:', e);
    return DEFAULT_SETTINGS;
  }
}

export function saveStoredSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    // Asynchronously dispatch event on microtask queue so listening components (e.g. ExportModal)
    // do not trigger setState during an active render or state reduction phase of another component.
    if (typeof queueMicrotask === 'function') {
      queueMicrotask(() => {
        window.dispatchEvent(new CustomEvent('wb-settings-changed', { detail: settings }));
      });
    } else {
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('wb-settings-changed', { detail: settings }));
      }, 0);
    }
  } catch (e) {
    console.error('Failed to save app settings to localStorage:', e);
  }
}

