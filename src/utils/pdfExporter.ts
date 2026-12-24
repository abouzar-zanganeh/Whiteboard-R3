import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { Stroke, TableStroke } from '../types';
import { loadPdfDocument, serializeAnnotationsForPdf } from './pdfStorage';
import { PDF_X_OFFSET, computePageLayouts } from './pdfCoordinates';
import { getTableLayout } from './geometry';
import { adaptStrokeForExport, isWhiteOrLightColor } from './exporter';
import { HIGHLIGHTER_LIGHT_ALPHA } from './highlighter';

/**
 * Robust color parser supporting hex (3, 6, 8 chars), rgb(...), rgba(...)
 * with normalized fallback to prevent NaN in PDF operator streams.
 */
export function parseColorToRgb(colorStr?: string): { r: number; g: number; b: number; a: number } {
  if (!colorStr || typeof colorStr !== 'string') {
    return { r: 0.1, g: 0.1, b: 0.1, a: 1 };
  }
  const str = colorStr.trim().toLowerCase();
  if (str.startsWith('#')) {
    const hex = str.slice(1);
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16) / 255;
      const g = parseInt(hex[1] + hex[1], 16) / 255;
      const b = parseInt(hex[2] + hex[2], 16) / 255;
      return { r: isNaN(r) ? 0 : r, g: isNaN(g) ? 0 : g, b: isNaN(b) ? 0 : b, a: 1 };
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.substring(0, 2), 16) / 255;
      const g = parseInt(hex.substring(2, 4), 16) / 255;
      const b = parseInt(hex.substring(4, 6), 16) / 255;
      const a = hex.length === 8 ? parseInt(hex.substring(6, 8), 16) / 255 : 1;
      return { r: isNaN(r) ? 0 : r, g: isNaN(g) ? 0 : g, b: isNaN(b) ? 0 : b, a: isNaN(a) ? 1 : a };
    }
  }
  const rgbaMatch = str.match(/rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/);
  if (rgbaMatch) {
    const r = parseInt(rgbaMatch[1], 10) / 255;
    const g = parseInt(rgbaMatch[2], 10) / 255;
    const b = parseInt(rgbaMatch[3], 10) / 255;
    const a = rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1;
    return { r: isNaN(r) ? 0 : r, g: isNaN(g) ? 0 : g, b: isNaN(b) ? 0 : b, a: isNaN(a) ? 1 : a };
  }
  return { r: 0.1, g: 0.1, b: 0.1, a: 1 };
}

/**
 * Checks whether a stroke spatially overlaps or intersects a given page's bounding box.
 */
function strokeIntersectsPage(stroke: Stroke, pageLeft: number, pageTop: number, pageRight: number, pageBottom: number): boolean {
  let minX = 0, minY = 0, maxX = 0, maxY = 0;
  
  if (stroke.type === 'pen' || stroke.type === 'highlighter') {
    if (!stroke.points || stroke.points.length === 0) return false;
    minX = stroke.points[0][0];
    maxX = stroke.points[0][0];
    minY = stroke.points[0][1];
    maxY = stroke.points[0][1];
    for (let i = 1; i < stroke.points.length; i++) {
      const [px, py] = stroke.points[i];
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
  } else if (stroke.type === 'rect' || stroke.type === 'image') {
    minX = Math.min(stroke.x, stroke.x + stroke.w);
    maxX = Math.max(stroke.x, stroke.x + stroke.w);
    minY = Math.min(stroke.y, stroke.y + stroke.h);
    maxY = Math.max(stroke.y, stroke.y + stroke.h);
  } else if (stroke.type === 'circle') {
    const rx = Math.abs(stroke.rx);
    const ry = Math.abs(stroke.ry);
    minX = stroke.cx - rx;
    maxX = stroke.cx + rx;
    minY = stroke.cy - ry;
    maxY = stroke.cy + ry;
  } else if (stroke.type === 'line' || stroke.type === 'arrow') {
    minX = Math.min(stroke.x1, stroke.x2);
    maxX = Math.max(stroke.x1, stroke.x2);
    minY = Math.min(stroke.y1, stroke.y2);
    maxY = Math.max(stroke.y1, stroke.y2);
  } else if (stroke.type === 'text') {
    minX = stroke.x;
    maxX = stroke.x + 800;
    minY = stroke.y;
    maxY = stroke.y + 400;
  } else if (stroke.type === 'table') {
    minX = stroke.x;
    maxX = stroke.x + 1200;
    minY = stroke.y;
    maxY = stroke.y + 800;
  } else {
    return true;
  }

  const margin = Math.max(20, (stroke.size || 2) * 3);
  return !(
    maxX < pageLeft - margin ||
    minX > pageRight + margin ||
    maxY < pageTop - margin ||
    minY > pageBottom + margin
  );
}

export async function exportAnnotatedPdf(pdfDocId: string, strokes: Stroke[], flatten: boolean = true): Promise<void> {
  const storedData = await loadPdfDocument(pdfDocId);
  if (!storedData || !storedData.data) {
    throw new Error('Original PDF data not found in local storage.');
  }

  const pdfDoc = await PDFDocument.load(storedData.data, { ignoreEncryption: true });
  
  // Non-destructive roundtrip annotation embedding in metadata
  const jsonStr = serializeAnnotationsForPdf(strokes);
  const existingKeywords = pdfDoc.getKeywords();
  const newKeywords = `wb-annotations:${jsonStr}`;
  pdfDoc.setKeywords(existingKeywords ? [...existingKeywords.split(' '), newKeywords] : [newKeywords]);

  const pages = pdfDoc.getPages();
  const pageDimensions = pages.map(p => {
    const { width, height } = p.getSize();
    return { width, height };
  });

  const layouts = computePageLayouts(pageDimensions);

  // Default font for text and table cell annotations
  const customFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const layout = layouts[i];
    const { width, height } = page.getSize();
    
    const pageWorldLeft = PDF_X_OFFSET;
    const pageWorldTop = layout.y;
    const pageWorldRight = PDF_X_OFFSET + layout.width;
    const pageWorldBottom = layout.y + layout.height;
    
    for (const rawStroke of strokes) {
      if (!rawStroke) continue;

      // Spatial culling: skip strokes outside this page
      if (!strokeIntersectsPage(rawStroke, pageWorldLeft, pageWorldTop, pageWorldRight, pageWorldBottom)) {
        continue;
      }
      
      // Adapt stroke for light/white PDF background:
      // Invert or adapt default contrast / white-ish colors (#F0F0EE in dark mode) to #1A1A1A
      // so annotations stay crisp and readable on white PDF pages.
      const stroke = adaptStrokeForExport(rawStroke, true);

      const strokeColor = parseColorToRgb(stroke.color);
      const strokeColorRgb = rgb(strokeColor.r, strokeColor.g, strokeColor.b);
      const strokeSize = Math.max(0.5, stroke.size || 2);

      // --- 1. Draw Freehand Pen Strokes ---
      if (stroke.type === 'pen') {
        if (!stroke.points || stroke.points.length === 0) continue;
        const pts = stroke.points;
        const [p0x, p0y] = pts[0];
        const startX = p0x - pageWorldLeft;
        const startY = p0y - pageWorldTop;

        // Handle single-point dot taps
        if (pts.length === 1) {
          page.drawEllipse({
            x: startX,
            y: height - startY,
            xScale: Math.max(strokeSize / 2, 0.75),
            yScale: Math.max(strokeSize / 2, 0.75),
            color: strokeColorRgb,
            opacity: strokeColor.a,
          });
          continue;
        }

        // Check if all points are practically a single dot
        let isSingleDot = true;
        for (let j = 1; j < pts.length; j++) {
          if (Math.hypot(pts[j][0] - p0x, pts[j][1] - p0y) > 0.5) {
            isSingleDot = false;
            break;
          }
        }

        if (isSingleDot) {
          page.drawEllipse({
            x: startX,
            y: height - startY,
            xScale: Math.max(strokeSize / 2, 0.75),
            yScale: Math.max(strokeSize / 2, 0.75),
            color: strokeColorRgb,
            opacity: strokeColor.a,
          });
          continue;
        }

        // Construct standard SVG path with cubic Bézier curve approximation (C)
        // Kept in local page top-down coordinates; anchored at (x: 0, y: height) in drawSvgPath
        let path = `M ${startX.toFixed(2)} ${startY.toFixed(2)}`;
        for (let j = 1; j < pts.length; j++) {
          const pPrev = pts[j - 1];
          const pCurr = pts[j];
          const x0 = pPrev[0] - pageWorldLeft;
          const y0 = pPrev[1] - pageWorldTop;
          const x1 = (pPrev[0] + pCurr[0]) / 2 - pageWorldLeft;
          const y1 = (pPrev[1] + pCurr[1]) / 2 - pageWorldTop;
          const cx = pPrev[0] - pageWorldLeft;
          const cy = pPrev[1] - pageWorldTop;

          // Convert quadratic control point to cubic Bézier control points
          const cp1x = x0 + (2 / 3) * (cx - x0);
          const cp1y = y0 + (2 / 3) * (cy - y0);
          const cp2x = x1 + (2 / 3) * (cx - x1);
          const cp2y = y1 + (2 / 3) * (cy - y1);
          path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)} ${cp2x.toFixed(2)} ${cp2y.toFixed(2)} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
        }

        // Draw last segment to final point
        const lastPt = pts[pts.length - 1];
        path += ` L ${(lastPt[0] - pageWorldLeft).toFixed(2)} ${(lastPt[1] - pageWorldTop).toFixed(2)}`;

        page.drawSvgPath(path, {
          x: 0,
          y: height,
          borderColor: strokeColorRgb,
          borderWidth: strokeSize,
          borderOpacity: strokeColor.a,
        });
      }

      // --- 1b. Draw Translucent Highlighter Strokes ---
      else if (stroke.type === 'highlighter') {
        if (!stroke.points || stroke.points.length === 0) continue;
        const pts = stroke.points;
        const [p0x, p0y] = pts[0];
        const startX = p0x - pageWorldLeft;
        const startY = p0y - pageWorldTop;
        const hlOpacity = strokeColor.a * HIGHLIGHTER_LIGHT_ALPHA;

        let isSingleDot = pts.length === 1;
        if (!isSingleDot) {
          isSingleDot = true;
          for (let j = 1; j < pts.length; j++) {
            if (Math.hypot(pts[j][0] - p0x, pts[j][1] - p0y) > 0.5) {
              isSingleDot = false;
              break;
            }
          }
        }

        if (isSingleDot) {
          const stampW = Math.max(strokeSize * 0.25, 4);
          page.drawRectangle({
            x: startX - stampW / 2,
            y: height - (startY + strokeSize / 2),
            width: stampW,
            height: strokeSize,
            color: strokeColorRgb,
            opacity: hlOpacity,
          });
          continue;
        }

        let path = `M ${startX.toFixed(2)} ${startY.toFixed(2)}`;
        for (let j = 1; j < pts.length; j++) {
          const pPrev = pts[j - 1];
          const pCurr = pts[j];
          const x0 = pPrev[0] - pageWorldLeft;
          const y0 = pPrev[1] - pageWorldTop;
          const x1 = (pPrev[0] + pCurr[0]) / 2 - pageWorldLeft;
          const y1 = (pPrev[1] + pCurr[1]) / 2 - pageWorldTop;
          const cx = pPrev[0] - pageWorldLeft;
          const cy = pPrev[1] - pageWorldTop;

          const cp1x = x0 + (2 / 3) * (cx - x0);
          const cp1y = y0 + (2 / 3) * (cy - y0);
          const cp2x = x1 + (2 / 3) * (cx - x1);
          const cp2y = y1 + (2 / 3) * (cy - y1);
          path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)} ${cp2x.toFixed(2)} ${cp2y.toFixed(2)} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
        }

        const lastPt = pts[pts.length - 1];
        path += ` L ${(lastPt[0] - pageWorldLeft).toFixed(2)} ${(lastPt[1] - pageWorldTop).toFixed(2)}`;

        page.drawSvgPath(path, {
          x: 0,
          y: height,
          borderColor: strokeColorRgb,
          borderWidth: strokeSize,
          borderOpacity: hlOpacity,
        });
      }

      // --- 2. Draw Line & Arrow ---
      else if (stroke.type === 'line' || stroke.type === 'arrow') {
        const start = {
          x: stroke.x1 - pageWorldLeft,
          y: height - (stroke.y1 - pageWorldTop),
        };
        const end = {
          x: stroke.x2 - pageWorldLeft,
          y: height - (stroke.y2 - pageWorldTop),
        };
        
        page.drawLine({
          start,
          end,
          thickness: strokeSize,
          color: strokeColorRgb,
          opacity: strokeColor.a,
        });

        // Direction-accurate vector arrow head
        if (stroke.type === 'arrow') {
          const dx = end.x - start.x;
          const dy = end.y - start.y;
          const angle = Math.atan2(dy, dx);
          const headLen = Math.max(10, strokeSize * 3.5);
          
          page.drawLine({
            start: end,
            end: {
              x: end.x - headLen * Math.cos(angle - 0.4),
              y: end.y - headLen * Math.sin(angle - 0.4),
            },
            thickness: strokeSize,
            color: strokeColorRgb,
            opacity: strokeColor.a,
          });
          
          page.drawLine({
            start: end,
            end: {
              x: end.x - headLen * Math.cos(angle + 0.4),
              y: end.y - headLen * Math.sin(angle + 0.4),
            },
            thickness: strokeSize,
            color: strokeColorRgb,
            opacity: strokeColor.a,
          });
        }
      } 

      // --- 3. Draw Rectangle ---
      else if (stroke.type === 'rect') {
        const minX = Math.min(stroke.x, stroke.x + stroke.w) - pageWorldLeft;
        const minY = Math.min(stroke.y, stroke.y + stroke.h) - pageWorldTop;
        const normW = Math.abs(stroke.w);
        const normH = Math.abs(stroke.h);

        if (normW > 0 && normH > 0) {
          page.drawRectangle({
            x: minX,
            y: height - (minY + normH),
            width: normW,
            height: normH,
            borderColor: strokeColorRgb,
            borderWidth: strokeSize,
            borderOpacity: strokeColor.a,
            ...(stroke.filled ? { color: strokeColorRgb, opacity: strokeColor.a } : {}),
          });
        }
      } 

      // --- 4. Draw Circle / Ellipse ---
      else if (stroke.type === 'circle') {
        const rx = Math.abs(stroke.rx);
        const ry = Math.abs(stroke.ry);

        if (rx > 0 && ry > 0) {
          page.drawEllipse({
            x: stroke.cx - pageWorldLeft,
            y: height - (stroke.cy - pageWorldTop),
            xScale: rx,
            yScale: ry,
            borderColor: strokeColorRgb,
            borderWidth: strokeSize,
            borderOpacity: strokeColor.a,
            ...(stroke.filled ? { color: strokeColorRgb, opacity: strokeColor.a } : {}),
          });
        }
      } 

      // --- 5. Draw Text Annotations ---
      else if (stroke.type === 'text') {
        const fontSize = stroke.fontSize ?? (strokeSize * 6 + 10);
        const lines = (stroke.text || '').split('\n');
        const charColors = stroke.charColors;

        if (!charColors || charColors.length === 0) {
          lines.forEach((line, lineIdx) => {
            if (!line) return;
            page.drawText(line, {
              x: stroke.x - pageWorldLeft,
              y: height - (stroke.y - pageWorldTop + (lineIdx + 1) * fontSize), 
              size: fontSize,
              font: customFont,
              color: strokeColorRgb,
              opacity: strokeColor.a,
            });
          });
        } else {
          let charOffset = 0;
          lines.forEach((line, lineIdx) => {
            if (!line) {
              charOffset += 1;
              return;
            }
            const lineLen = line.length;
            const lineY = height - (stroke.y - pageWorldTop + (lineIdx + 1) * fontSize);

            // Group consecutive characters with identical color into runs
            const runs: { text: string; color: string }[] = [];
            let currentRunText = '';
            let currentRunColor = '';

            for (let j = 0; j < lineLen; j++) {
              const cIndex = charOffset + j;
              const rawCColor = charColors[cIndex] || stroke.color;
              const cColor = isWhiteOrLightColor(rawCColor) ? '#1A1A1A' : rawCColor;

              if (j === 0) {
                currentRunColor = cColor;
                currentRunText = line[j];
              } else if (cColor === currentRunColor) {
                currentRunText += line[j];
              } else {
                runs.push({ text: currentRunText, color: currentRunColor });
                currentRunColor = cColor;
                currentRunText = line[j];
              }
            }
            if (currentRunText) {
              runs.push({ text: currentRunText, color: currentRunColor });
            }
            charOffset += lineLen + 1;

            let curX = stroke.x - pageWorldLeft;
            for (const run of runs) {
              const runColor = parseColorToRgb(run.color);
              page.drawText(run.text, {
                x: curX,
                y: lineY,
                size: fontSize,
                font: customFont,
                color: rgb(runColor.r, runColor.g, runColor.b),
                opacity: runColor.a,
              });
              try {
                curX += customFont.widthOfTextAtSize(run.text, fontSize);
              } catch {
                curX += run.text.length * (fontSize * 0.55);
              }
            }
          });
        }
      }

      // --- 6. Draw Table Grid & Cell Content ---
      else if (stroke.type === 'table') {
        const tableStroke = stroke as TableStroke;
        const tableLayout = getTableLayout(tableStroke);
        const tableX = tableStroke.x - pageWorldLeft;
        const tableY = tableStroke.y - pageWorldTop;
        const totalW = tableLayout.totalWidth;
        const totalH = tableLayout.totalHeight;

        // Draw outer boundary
        page.drawRectangle({
          x: tableX,
          y: height - (tableY + totalH),
          width: totalW,
          height: totalH,
          borderColor: strokeColorRgb,
          borderWidth: strokeSize,
          borderOpacity: strokeColor.a,
        });

        // Vertical column separator lines
        let curX = tableX;
        for (let c = 0; c < tableStroke.cols - 1; c++) {
          curX += tableLayout.colWidths[c];
          page.drawLine({
            start: { x: curX, y: height - tableY },
            end: { x: curX, y: height - (tableY + totalH) },
            thickness: Math.max(1, strokeSize * 0.7),
            color: strokeColorRgb,
            opacity: strokeColor.a * 0.7,
          });
        }

        // Horizontal row separator lines
        let curY = tableY;
        for (let r = 0; r < tableStroke.rows - 1; r++) {
          curY += tableLayout.rowHeights[r];
          page.drawLine({
            start: { x: tableX, y: height - curY },
            end: { x: tableX + totalW, y: height - curY },
            thickness: Math.max(1, strokeSize * 0.7),
            color: strokeColorRgb,
            opacity: strokeColor.a * 0.7,
          });
        }

        // Cell text rendering
        const cellFontSize = Math.max(9, strokeSize * 4 + 4);
        for (let r = 0; r < tableStroke.rows; r++) {
          for (let c = 0; c < tableStroke.cols; c++) {
            const cellText = (tableStroke.cells && tableStroke.cells[r] && tableStroke.cells[r][c]) || '';
            if (!cellText) continue;
            const lines = cellText.split('\n');
            const cellW = tableLayout.colWidths[c];
            const cellH = tableLayout.rowHeights[r];
            const cellStartX = tableX + tableLayout.cellX[c] + 8;
            const cellStartY = tableY + tableLayout.cellY[r] + (cellH / 2) - (lines.length * cellFontSize * 0.6);

            lines.forEach((line, lIdx) => {
              if (!line) return;
              page.drawText(line, {
                x: cellStartX,
                y: height - (cellStartY + (lIdx + 1) * cellFontSize),
                size: cellFontSize,
                font: customFont,
                color: strokeColorRgb,
                opacity: strokeColor.a,
              });
            });
          }
        }
      }

      // --- 7. Draw Embedded Image ---
      else if (stroke.type === 'image') {
        try {
          const isPng = stroke.src.startsWith('data:image/png');
          const bytes = dataUrlToUint8Array(stroke.src);
          const embeddedImg = isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
          const minX = stroke.x - pageWorldLeft;
          const minY = stroke.y - pageWorldTop;
          page.drawImage(embeddedImg, {
            x: minX,
            y: height - (minY + Math.abs(stroke.h)),
            width: Math.abs(stroke.w),
            height: Math.abs(stroke.h),
          });
        } catch (imgErr) {
          console.warn('Could not embed image into PDF:', imgErr);
        }
      }
    }
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  const baseName = storedData.metadata?.filename 
    ? storedData.metadata.filename.replace(/\.pdf$/i, '') 
    : 'document';
  link.download = `annotated-${baseName}.pdf`;
  document.body.appendChild(link);
  link.click();
  
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 100);
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1];
  const binaryStr = atob(base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes;
}
