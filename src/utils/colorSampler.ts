/**
 * Zero-latency color sampling utility reading pixels directly from the HTML5 Canvas 2D backing buffer
 * and fallback visual document elements (PDF pages, video frames).
 */

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (c: number) => {
    const hex = Math.max(0, Math.min(255, Math.round(c))).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;

function getScratchContext(): CanvasRenderingContext2D | null {
  if (!scratchCanvas && typeof document !== 'undefined') {
    scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = 1;
    scratchCanvas.height = 1;
    try {
      scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
    } catch {
      scratchCtx = scratchCanvas.getContext('2d');
    }
  }
  return scratchCtx;
}

/**
 * Samples the color at given client viewport coordinates (clientX, clientY)
 * directly from the canvas backing store with sub-millisecond latency,
 * with geometric inspection of underlying PDF pages and video frames.
 */
export function sampleColorAtPoint(
  clientX: number,
  clientY: number,
  canvas: HTMLCanvasElement | null,
  resolvedDark: boolean
): string {
  const defaultBg = resolvedDark ? '#1C1C1E' : '#F7F7F5';
  if (!canvas) return defaultBg;

  const rect = canvas.getBoundingClientRect();
  if (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  ) {
    return defaultBg;
  }

  // Coordinate scaling between CSS layout pixels and canvas buffer dimensions
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const sx = Math.floor((clientX - rect.left) * scaleX);
  const sy = Math.floor((clientY - rect.top) * scaleY);

  const clampedX = Math.max(0, Math.min(canvas.width - 1, sx));
  const clampedY = Math.max(0, Math.min(canvas.height - 1, sy));

  try {
    const scratch = getScratchContext();
    if (scratch) {
      scratch.clearRect(0, 0, 1, 1);
      scratch.filter = 'none';
      scratch.drawImage(canvas, clampedX, clampedY, 1, 1, 0, 0, 1, 1);
      const pixel = scratch.getImageData(0, 0, 1, 1).data;
      // If alpha is non-zero, return the hex color of the stroke/shape/text
      if (pixel[3] > 0) {
        return rgbToHex(pixel[0], pixel[1], pixel[2]);
      }
    }
  } catch (err) {
    console.warn('Canvas pixel sampling failed:', err);
  }

  // Secondary geometric inspection for transparent layers (PDF canvas or Video element underneath)
  if (typeof document !== 'undefined') {
    // 1. Inspect PDF Page Canvases via Direct Spatial Bounds
    const pdfCanvases = Array.from(
      document.querySelectorAll<HTMLCanvasElement>('canvas[data-pdf-canvas="true"]')
    );
    // Fallback: search all other canvas elements if none tagged
    const candidateCanvases = pdfCanvases.length > 0 
      ? pdfCanvases 
      : Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas')).filter(c => c !== canvas);

    for (const el of candidateCanvases) {
      const subRect = el.getBoundingClientRect();
      if (
        clientX >= subRect.left &&
        clientX <= subRect.right &&
        clientY >= subRect.top &&
        clientY <= subRect.bottom &&
        subRect.width > 0 &&
        subRect.height > 0
      ) {
        try {
          const subScaleX = el.width / subRect.width;
          const subScaleY = el.height / subRect.height;
          const px = Math.max(0, Math.min(el.width - 1, Math.floor((clientX - subRect.left) * subScaleX)));
          const py = Math.max(0, Math.min(el.height - 1, Math.floor((clientY - subRect.top) * subScaleY)));
          
          const isDarkFiltered =
            el.getAttribute('data-dark-filtered') === 'true' ||
            (resolvedDark && (el.closest('[style*="invert"]') !== null || el.style.filter?.includes('invert')));

          const scratch = getScratchContext();
          if (scratch) {
            scratch.clearRect(0, 0, 1, 1);
            if (isDarkFiltered) {
              try {
                scratch.filter = 'invert(0.9) hue-rotate(180deg) brightness(0.9)';
              } catch {
                scratch.filter = 'none';
              }
            } else {
              scratch.filter = 'none';
            }

            scratch.drawImage(el, px, py, 1, 1, 0, 0, 1, 1);
            scratch.filter = 'none';

            const data = scratch.getImageData(0, 0, 1, 1).data;
            if (data[3] > 0) {
              return rgbToHex(data[0], data[1], data[2]);
            }
            return isDarkFiltered ? '#1C1C1E' : '#FFFFFF';
          }
        } catch {
          // Handle potential canvas cross-origin or render task race conditions
        }
      }
    }

    // 2. Inspect Video Elements via Direct Spatial Bounds with object-contain aspect scaling
    const videos = Array.from(document.querySelectorAll<HTMLVideoElement>('video'));
    for (const el of videos) {
      if (el.videoWidth > 0 && el.videoHeight > 0) {
        const vRect = el.getBoundingClientRect();
        if (
          clientX >= vRect.left &&
          clientX <= vRect.right &&
          clientY >= vRect.top &&
          clientY <= vRect.bottom
        ) {
          const elemW = vRect.width;
          const elemH = vRect.height;
          if (elemW > 0 && elemH > 0) {
            const elemAspect = elemW / elemH;
            const videoAspect = el.videoWidth / el.videoHeight;
            let renderW = elemW;
            let renderH = elemH;
            let offsetX = 0;
            let offsetY = 0;

            if (elemAspect > videoAspect) {
              // Pillarboxed (bars on left and right)
              renderW = elemH * videoAspect;
              offsetX = (elemW - renderW) / 2;
            } else {
              // Letterboxed (bars on top and bottom)
              renderH = elemW / videoAspect;
              offsetY = (elemH - renderH) / 2;
            }

            const videoLeft = vRect.left + offsetX;
            const videoTop = vRect.top + offsetY;

            if (
              clientX >= videoLeft &&
              clientX <= videoLeft + renderW &&
              clientY >= videoTop &&
              clientY <= videoTop + renderH
            ) {
              const vx = Math.max(0, Math.min(el.videoWidth - 1, Math.floor(((clientX - videoLeft) / renderW) * el.videoWidth)));
              const vy = Math.max(0, Math.min(el.videoHeight - 1, Math.floor(((clientY - videoTop) / renderH) * el.videoHeight)));
              
              const scratch = getScratchContext();
              if (scratch) {
                scratch.clearRect(0, 0, 1, 1);
                scratch.filter = 'none';
                try {
                  scratch.drawImage(el, vx, vy, 1, 1, 0, 0, 1, 1);
                  const data = scratch.getImageData(0, 0, 1, 1).data;
                  if (data[3] > 0) {
                    return rgbToHex(data[0], data[1], data[2]);
                  }
                } catch {
                  // Ignore potential video cross-origin restrictions
                }
              }
            } else {
              // Cursor is within video element bounds but in the cinematic black bar area
              return '#0F0F11';
            }
          }
        }
      }
    }

    // 3. Fallback hit-test for other standard pointer-participating elements
    const elements = document.elementsFromPoint(clientX, clientY);
    for (const el of elements) {
      if (el instanceof HTMLCanvasElement && el !== canvas) {
        try {
          const subRect = el.getBoundingClientRect();
          const subScaleX = el.width / subRect.width;
          const subScaleY = el.height / subRect.height;
          const px = Math.max(0, Math.min(el.width - 1, Math.floor((clientX - subRect.left) * subScaleX)));
          const py = Math.max(0, Math.min(el.height - 1, Math.floor((clientY - subRect.top) * subScaleY)));
          const scratch = getScratchContext();
          if (scratch) {
            scratch.clearRect(0, 0, 1, 1);
            scratch.filter = 'none';
            scratch.drawImage(el, px, py, 1, 1, 0, 0, 1, 1);
            const data = scratch.getImageData(0, 0, 1, 1).data;
            if (data[3] > 0) {
              return rgbToHex(data[0], data[1], data[2]);
            }
          }
        } catch {
          // Handle potential canvas cross-origin restrictions
        }
      }
    }
  }

  return defaultBg;
}
