import { Stroke, TextStroke } from '../types';
import { getBounds } from './geometry';
import { renderShape, renderHighlighterLayer } from './renderer';
import { layoutMindMapTree, renderMindMapConnections, isMindMapNodeHidden } from './mindmap';

export interface ExportConfig {
  strokes: Stroke[];
  format: 'png' | 'jpeg';
  range: 'viewport' | 'auto-crop';
  background: 'transparent' | 'theme' | 'white';
  themeBgColor: string; // e.g., '#F7F7F5' or '#1C1C1E'
  viewportW: number;
  viewportH: number;
  panX: number;
  panY: number;
  scale: number;
  dpi?: number; // Target resolution in DPI (defaults to 300)
  filename?: string;
}

// CRC32 Lookup Table for PNG chunk checksum calculation
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    if (c & 1) {
      c = 0xedb88320 ^ (c >>> 1);
    } else {
      c = c >>> 1;
    }
  }
  crcTable[n] = c;
}

function calculateCrc32(buf: Uint8Array, offset: number, length: number): number {
  let crc = 0xffffffff;
  for (let i = 0; i < length; i++) {
    crc = crcTable[(crc ^ buf[offset + i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Embeds PNG pHYs (physical pixel dimensions) chunk into PNG base64 Data URL to explicitly set DPI.
 */
export function addDpiToPngDataUrl(dataUrl: string, dpi: number): string {
  if (!dataUrl.startsWith('data:image/png;base64,')) return dataUrl;

  const base64Str = dataUrl.split(',')[1];
  if (!base64Str) return dataUrl;

  try {
    const binaryStr = atob(base64Str);
    const len = binaryStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }

    // Check PNG signature: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytes[0] !== 0x89 ||
      bytes[1] !== 0x50 ||
      bytes[2] !== 0x4e ||
      bytes[3] !== 0x47 ||
      bytes[4] !== 0x0d ||
      bytes[5] !== 0x0a ||
      bytes[6] !== 0x1a ||
      bytes[7] !== 0x0a
    ) {
      return dataUrl;
    }

    // Calculate Pixels Per Meter for given DPI (1 inch = 0.0254 meters)
    const ppm = Math.round(dpi / 0.0254);

    const chunkType = new Uint8Array([112, 72, 89, 115]); // pHYs
    const chunkData = new Uint8Array(9);

    // PPM X uint32
    chunkData[0] = (ppm >>> 24) & 0xff;
    chunkData[1] = (ppm >>> 16) & 0xff;
    chunkData[2] = (ppm >>> 8) & 0xff;
    chunkData[3] = ppm & 0xff;

    // PPM Y uint32
    chunkData[4] = (ppm >>> 24) & 0xff;
    chunkData[5] = (ppm >>> 16) & 0xff;
    chunkData[6] = (ppm >>> 8) & 0xff;
    chunkData[7] = ppm & 0xff;

    // Unit = 1 (meters)
    chunkData[8] = 1;

    // Combine type + data for CRC calculation
    const typeAndData = new Uint8Array(13);
    typeAndData.set(chunkType, 0);
    typeAndData.set(chunkData, 4);

    const crc = calculateCrc32(typeAndData, 0, 13);

    // Construct pHYs chunk (21 bytes total)
    const physChunk = new Uint8Array(21);
    physChunk[0] = 0;
    physChunk[1] = 0;
    physChunk[2] = 0;
    physChunk[3] = 9;
    physChunk.set(typeAndData, 4);
    physChunk[17] = (crc >>> 24) & 0xff;
    physChunk[18] = (crc >>> 16) & 0xff;
    physChunk[19] = (crc >>> 8) & 0xff;
    physChunk[20] = crc & 0xff;

    // Find position after IHDR chunk
    const ihdrLen =
      (bytes[8] << 24) | (bytes[9] << 16) | (bytes[10] << 8) | bytes[11];
    const insertPos = 8 + 4 + 4 + ihdrLen + 4; // Signature (8) + len (4) + type (4) + payload + crc (4)

    const newBytes = new Uint8Array(bytes.length + physChunk.length);
    newBytes.set(bytes.subarray(0, insertPos), 0);
    newBytes.set(physChunk, insertPos);
    newBytes.set(bytes.subarray(insertPos), insertPos + physChunk.length);

    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < newBytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(
        null,
        Array.from(newBytes.subarray(i, i + chunkSize))
      );
    }

    return `data:image/png;base64,${btoa(binary)}`;
  } catch (err) {
    console.warn('Could not inject DPI into PNG:', err);
    return dataUrl;
  }
}

/**
 * Embeds JFIF density header into JPEG base64 Data URL to set DPI.
 */
export function addDpiToJpegDataUrl(dataUrl: string, dpi: number): string {
  if (!dataUrl.startsWith('data:image/jpeg;base64,')) return dataUrl;
  const base64Str = dataUrl.split(',')[1];
  if (!base64Str) return dataUrl;

  try {
    const binaryStr = atob(base64Str);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }

    // Check JPEG SOI marker 0xFF, 0xD8
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return dataUrl;

    // Check APP0 marker at offset 2
    if (bytes[2] === 0xff && bytes[3] === 0xe0) {
      bytes[13] = 1; // Density unit = DPI
      bytes[14] = (dpi >>> 8) & 0xff;
      bytes[15] = dpi & 0xff;
      bytes[16] = (dpi >>> 8) & 0xff;
      bytes[17] = dpi & 0xff;
    }

    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(
        null,
        Array.from(bytes.subarray(i, i + chunkSize))
      );
    }

    return `data:image/jpeg;base64,${btoa(binary)}`;
  } catch (err) {
    console.warn('Could not inject DPI into JPEG:', err);
    return dataUrl;
  }
}

export function isWhiteOrLightColor(col: string): boolean {
  if (!col) return false;
  const c = col.trim().toLowerCase();
  if (
    c === '#f0f0ee' ||
    c === '#ffffff' ||
    c === '#fff' ||
    c === 'white' ||
    c === '#e8e8e6' ||
    c === '#f7f7f5' ||
    c === '#f1f5f9' ||
    c === '#e2e8f0'
  ) {
    return true;
  }

  // Parse hex #RRGGBB or #RGB
  if (c.startsWith('#')) {
    let hex = c.slice(1);
    if (hex.length === 3) {
      hex = hex.split('').map(x => x + x).join('');
    }
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return luminance > 0.82;
      }
    }
  }

  // Parse rgb / rgba
  const rgbMatch = c.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (rgbMatch) {
    const r = parseInt(rgbMatch[1], 10);
    const g = parseInt(rgbMatch[2], 10);
    const b = parseInt(rgbMatch[3], 10);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.82;
  }

  return false;
}

export function adaptStrokeForExport(stroke: Stroke, targetBgIsLight: boolean): Stroke {
  if (!targetBgIsLight) return stroke;

  const colorNeedsChange = isWhiteOrLightColor(stroke.color);
  const newColor = colorNeedsChange ? '#1A1A1A' : stroke.color;

  if (stroke.type === 'text') {
    if (stroke.backgroundColor) {
      return stroke;
    }
    let newCharColors = stroke.charColors;
    if (stroke.charColors && stroke.charColors.length > 0) {
      newCharColors = stroke.charColors.map(c => (isWhiteOrLightColor(c) ? '#1A1A1A' : c));
    }
    if (newColor === stroke.color && newCharColors === stroke.charColors) {
      return stroke;
    }
    return {
      ...stroke,
      color: newColor,
      charColors: newCharColors,
    };
  }

  if (stroke.type === 'rect' && stroke.filled && stroke.noStroke) {
    return stroke;
  }

  if (newColor === stroke.color) {
    return stroke;
  }

  return {
    ...stroke,
    color: newColor,
  };
}

export function exportCanvas(config: ExportConfig): void {
  const {
    strokes,
    format,
    range,
    background,
    themeBgColor,
    viewportW,
    viewportH,
    panX,
    panY,
    scale,
    dpi = 300,
  } = config;

  const tempCanvas = document.createElement('canvas');
  const tempCtx = tempCanvas.getContext('2d');
  if (!tempCtx) {
    alert('Could not export: Browser does not support 2D canvas context.');
    return;
  }

  let exportW = viewportW;
  let exportH = viewportH;
  let renderPanX = panX;
  let renderPanY = panY;
  let renderScale = scale;

  if (range === 'auto-crop') {
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    let hasStrokes = false;

    // Lay out mindmap tree nodes on export context first
    strokes.forEach(s => {
      if (s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).isRoot && (s as TextStroke).id) {
        layoutMindMapTree((s as TextStroke).id!, strokes, tempCtx);
      }
    });

    strokes.forEach(s => {
      if (isMindMapNodeHidden(s, strokes)) return;
      const b = getBounds(s, tempCtx);
      if (b) {
        x0 = Math.min(x0, b.x);
        y0 = Math.min(y0, b.y);
        x1 = Math.max(x1, b.x + b.w);
        y1 = Math.max(y1, b.y + b.h);
        hasStrokes = true;
      }
    });

    if (hasStrokes) {
      // Add padding
      const padding = 24;
      x0 -= padding;
      y0 -= padding;
      x1 += padding;
      y1 += padding;

      exportW = x1 - x0;
      exportH = y1 - y0;
      renderScale = 1; // Render at 1:1 crisp native scale
      renderPanX = -x0;
      renderPanY = -y0;
    } else {
      // fallback for empty drawings
      exportW = 600;
      exportH = 400;
      renderScale = 1;
      renderPanX = 300;
      renderPanY = 200;
    }
  }

  // Calculate DPI scale multiplier relative to standard 96 DPI CSS screen resolution
  const dpiScale = dpi / 96;

  // Max dimension safety limit (16,384px) to avoid HTML5 canvas buffer overflow
  const maxCanvasDim = 16384;
  let canvasW = Math.round(exportW * dpiScale);
  let canvasH = Math.round(exportH * dpiScale);

  let actualDpiScale = dpiScale;
  if (canvasW > maxCanvasDim || canvasH > maxCanvasDim) {
    const clampRatio = Math.min(maxCanvasDim / canvasW, maxCanvasDim / canvasH);
    canvasW = Math.floor(canvasW * clampRatio);
    canvasH = Math.floor(canvasH * clampRatio);
    actualDpiScale = dpiScale * clampRatio;
  }

  // Set physical pixel output dimensions on temp canvas
  tempCanvas.width = canvasW;
  tempCanvas.height = canvasH;

  let isLightBg = false;

  // Fill background
  if (background === 'transparent' && format === 'png') {
    tempCtx.clearRect(0, 0, canvasW, canvasH);
    isLightBg = isWhiteOrLightColor(themeBgColor);
  } else {
    let bgColor = '#ffffff';
    if (background === 'theme') {
      bgColor = themeBgColor;
    } else if (background === 'white') {
      bgColor = '#ffffff';
    } else if (background === 'transparent' && format === 'jpeg') {
      bgColor = themeBgColor;
    }
    tempCtx.fillStyle = bgColor;
    tempCtx.fillRect(0, 0, canvasW, canvasH);
    isLightBg = isWhiteOrLightColor(bgColor);
  }

  // Render shapes onto temp canvas with DPI multiplier scale
  tempCtx.save();
  tempCtx.scale(actualDpiScale, actualDpiScale);
  tempCtx.translate(renderPanX, renderPanY);
  tempCtx.scale(renderScale, renderScale);

  // Recalculate mindmap tree layouts on export canvas
  strokes.forEach(s => {
    if (s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).isRoot && (s as TextStroke).id) {
      layoutMindMapTree((s as TextStroke).id!, strokes, tempCtx);
    }
  });

  // Render mindmap curved connecting lines
  renderMindMapConnections(tempCtx, strokes, isLightBg);

  const visibleStrokes = strokes
    .filter(s => !s._editing && !isMindMapNodeHidden(s, strokes))
    .map(s => adaptStrokeForExport(s, isLightBg));

  const hasHighlighters = visibleStrokes.some(s => s.type === 'highlighter');
  if (hasHighlighters) {
    const baseStrokes: Stroke[] = [];
    const hlStrokes: Stroke[] = [];
    const topStrokes: Stroke[] = [];
    visibleStrokes.forEach(s => {
      if (s.type === 'image' || (s.type === 'rect' && s.filled && s.noStroke)) {
        baseStrokes.push(s);
      } else if (s.type === 'highlighter') {
        hlStrokes.push(s);
      } else {
        topStrokes.push(s);
      }
    });

    baseStrokes.forEach(s => renderShape(tempCtx, s, !isLightBg));

    const hlCanvas = document.createElement('canvas');
    const composited = renderHighlighterLayer(tempCtx, hlCanvas, !isLightBg, hlCtx => {
      hlStrokes.forEach(s => renderShape(hlCtx, s, !isLightBg, undefined, true));
    });
    if (!composited) {
      hlStrokes.forEach(s => renderShape(tempCtx, s, !isLightBg));
    }
    hlCanvas.width = 0;
    hlCanvas.height = 0;

    topStrokes.forEach(s => renderShape(tempCtx, s, !isLightBg));
  } else {
    visibleStrokes.forEach(s => {
      renderShape(tempCtx, s, !isLightBg);
    });
  }

  tempCtx.restore();

  // Convert to image URL
  const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
  const quality = format === 'jpeg' ? 0.95 : undefined;
  let dataUrl = tempCanvas.toDataURL(mimeType, quality);

  // Inject DPI metadata headers into PNG / JPEG stream
  if (format === 'png') {
    dataUrl = addDpiToPngDataUrl(dataUrl, dpi);
  } else {
    dataUrl = addDpiToJpegDataUrl(dataUrl, dpi);
  }

  // Generate date-based filename
  const dateStr = new Date().toISOString().slice(0, 10);
  const ext = format === 'png' ? 'png' : 'jpg';
  const fileName = config.filename || `whiteboard-${dateStr}-${dpi}dpi.${ext}`;

  // Download directly to device
  const link = document.createElement('a');
  link.download = fileName;
  link.href = dataUrl;
  link.click();
}

export interface QuickExportOptions {
  strokes: Stroke[];
  viewportW: number;
  viewportH: number;
  panX: number;
  panY: number;
  scale: number;
  resolvedDark: boolean;
  tabTitle?: string;
  exportDefaults?: import('./settings').ExportDefaults;
}

/**
 * Performs a fast, one-key (Ctrl+S) quick export according to user preferences.
 */
export function performQuickExport(options: QuickExportOptions): {
  filename: string;
  format: string;
  dpi: number;
  rangeLabel: string;
} {
  const {
    strokes,
    viewportW,
    viewportH,
    panX,
    panY,
    scale,
    resolvedDark,
    tabTitle,
    exportDefaults = {
      format: 'jpeg',
      range: 'viewport',
      dpi: 300,
      themeMode: 'current',
      action: 'quick-download',
    },
  } = options;

  const { format, range, dpi, themeMode } = exportDefaults;

  // Determine background styling based on theme mode preference
  let background: 'transparent' | 'theme' | 'white' = 'theme';
  let themeBgColor = resolvedDark ? '#1C1C1E' : '#F7F7F5';

  if (themeMode === 'light') {
    background = 'white';
    themeBgColor = '#FFFFFF';
  } else if (themeMode === 'transparent') {
    background = format === 'png' ? 'transparent' : 'theme';
  } else {
    background = 'theme';
  }

  // Format a clean filename
  const dateStr = new Date().toISOString().slice(0, 10);
  const sanitizedTitle = (tabTitle || '')
    .trim()
    .replace(/[^\w\u0600-\u06FF\s-]/g, '')
    .replace(/\s+/g, '-');
  const ext = format === 'png' ? 'png' : 'jpg';
  const customFileName = sanitizedTitle
    ? `whiteboard-${sanitizedTitle}-${dateStr}-${dpi}dpi.${ext}`
    : `whiteboard-${dateStr}-${dpi}dpi.${ext}`;

  exportCanvas({
    strokes,
    format,
    range,
    background,
    themeBgColor,
    viewportW,
    viewportH,
    panX,
    panY,
    scale,
    dpi,
    filename: customFileName,
  });

  return {
    filename: customFileName,
    format: format.toUpperCase(),
    dpi,
    rangeLabel: range === 'viewport' ? 'Current Viewport' : 'Smart-crop',
  };
}

export interface WorkspaceBackupTab {
  id: string;
  title: string;
  strokes: Stroke[];
}

export interface WorkspaceBackup {
  type: 'whiteboard-workspace';
  version: 1;
  exportedAt: string;
  tabs: WorkspaceBackupTab[];
}

/**
 * Export whiteboard vector strokes data as a formatted JSON project file.
 */
export function exportJSON(strokes: Stroke[], filename?: string) {
  const jsonStr = JSON.stringify(strokes, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dateStr = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.download = filename || `whiteboard-board-${dateStr}.json`;
  link.href = url;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Export all boards (entire workspace) as a consolidated JSON backup file.
 */
export function exportWorkspaceJSON(tabsData: WorkspaceBackupTab[], filename?: string) {
  const workspaceData: WorkspaceBackup = {
    type: 'whiteboard-workspace',
    version: 1,
    exportedAt: new Date().toISOString(),
    tabs: tabsData,
  };
  const jsonStr = JSON.stringify(workspaceData, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dateStr = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.download = filename || `whiteboard-workspace-backup-${dateStr}.json`;
  link.href = url;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Export Markdown text content as a download file (.md).
 */
export function exportMarkdownFile(content: string, filename?: string) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const name = filename || `mindmap-outline-${dateStr}.md`;
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = name;
  link.href = url;
  link.click();
  URL.revokeObjectURL(url);
}

