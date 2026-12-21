export type ToolType = 'pen' | 'highlighter' | 'line' | 'rect' | 'circle' | 'arrow' | 'text' | 'eraser' | 'select' | 'pan' | 'mindmap' | 'table' | 'zoom';

export interface BaseStroke {
  color: string;
  size: number;
  rotation?: number;
  _editing?: boolean;
  groupId?: string;
  id?: string;
  pageIndex?: number;
  pageCoords?: { x: number; y: number };
}

export interface PenStroke extends BaseStroke {
  type: 'pen';
  points: [number, number][];
}

export interface HighlighterStroke extends BaseStroke {
  type: 'highlighter';
  points: [number, number][];
  opacity?: number;
}

export interface EraserStroke extends BaseStroke {
  type: 'eraser';
  points: [number, number][];
}

export interface LineStroke extends BaseStroke {
  type: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ArrowStroke extends BaseStroke {
  type: 'arrow';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface RectStroke extends BaseStroke {
  type: 'rect';
  x: number;
  y: number;
  w: number;
  h: number;
  filled?: boolean;
  noStroke?: boolean;
}

export interface CircleStroke extends BaseStroke {
  type: 'circle';
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  filled?: boolean;
}

export interface TextStroke extends BaseStroke {
  type: 'text';
  text: string;
  x: number;
  y: number;
  dir: 'ltr' | 'rtl';
  fontSize?: number;
  charColors?: string[];
  backgroundColor?: string;
  isMindMap?: boolean;
  mindMapId?: string;
  parentId?: string;
  childIds?: string[];
  isRoot?: boolean;
  isCollapsed?: boolean;
  collapsedCount?: number;
  mindMapTheme?: 'color-coded' | 'classic';
}

export interface TableStroke extends BaseStroke {
  type: 'table';
  x: number;
  y: number;
  rows: number;
  cols: number;
  cells: string[][];         // 2D grid of cell contents [row][col]
  colWidths: number[];       // Widths of columns
  rowHeights: number[];      // Heights of rows
  hasHeaderRow?: boolean;    // Highlight first row as header
  hasHeaderCol?: boolean;    // Highlight first column as header
  _editingCell?: { r: number; c: number } | null;
}

export interface ImageStroke extends BaseStroke {
  type: 'image';
  x: number;
  y: number;
  w: number;
  h: number;
  src: string;               // Base64 Data URL or object URL
  naturalWidth: number;
  naturalHeight: number;
  aspectRatio: number;
}

export type Stroke =
  | PenStroke
  | HighlighterStroke
  | EraserStroke
  | LineStroke
  | ArrowStroke
  | RectStroke
  | CircleStroke
  | TextStroke
  | TableStroke
  | ImageStroke;

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface MindMapAnimNode {
  id: string;
  currentX: number;
  currentY: number;
  scale: number;
  opacity: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  startScale: number;
  targetScale: number;
  startOpacity: number;
  targetOpacity: number;
  depth: number;
  isCollapsing: boolean;
}

export interface Shortcuts {
  pen: string;
  highlighter?: string;
  line: string;
  rect: string;
  circle: string;
  arrow: string;
  text: string;
  eraser: string;
  pan: string;
  select: string;
  undo: string;
  redo?: string;
  clear: string;
  zoom: string;
  eyedropper?: string;
  resetColors?: string;
  fullscreen?: string;
  toggleElements?: string;
  bookmarks?: string;
}

export const COLOR_CAPABLE_TOOLS: ToolType[] = [
  'pen',
  'highlighter',
  'line',
  'rect',
  'circle',
  'arrow',
  'text',
  'mindmap',
  'table',
];

export const isColorCapableTool = (tool: ToolType): boolean => {
  return COLOR_CAPABLE_TOOLS.includes(tool);
};

export interface EyeDropperOpenResult {
  sRGBHex: string;
}

export interface EyeDropperInstance {
  open: (options?: { signal?: AbortSignal }) => Promise<EyeDropperOpenResult>;
}

export interface UndoRedoCommand {
  type: 'add' | 'delete' | 'edit' | 'move' | 'clear' | 'textCharColors';
  idx?: number;
  stroke?: Stroke;
  before?: Stroke;
  after?: Stroke;
  strokes?: Stroke[];
  prevCharColors?: string[];
  nextCharColors?: string[];
  prevColor?: string;
  nextColor?: string;
}

export interface ClosedTab {
  id: string;
  title: string;
  closedAt: number;
}

export interface ViewportState {
  panX: number;
  panY: number;
  scale: number;
}

export interface CountdownTimer {
  id: string;
  label: string;
  durationMs: number;
  remainingMs: number;
  targetTimestamp: number | null; // target wall-clock timestamp when running
  status: 'idle' | 'running' | 'paused' | 'ringing';
}

export interface StopwatchState {
  status: 'idle' | 'running' | 'paused';
  elapsedMs: number;
  startTimestamp: number | null;
}

export type ToolbarStyle = 'docked' | 'floating';

