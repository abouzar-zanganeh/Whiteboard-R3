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

let patchCanvas: HTMLCanvasElement | null = null;
let patchCtx: CanvasRenderingContext2D | null = null;

function getPatchContext(size: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!patchCanvas) {
    patchCanvas = document.createElement('canvas');
    patchCanvas.width = size;
    patchCanvas.height = size;
    try {
      patchCtx = patchCanvas.getContext('2d', { willReadFrequently: true });
    } catch {
      patchCtx = patchCanvas.getContext('2d');
    }
  } else if (patchCanvas.width !== size || patchCanvas.height !== size) {
    patchCanvas.width = size;
    patchCanvas.height = size;
  }
  return patchCtx;
}

function drawAlignedPatch(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement | HTMLVideoElement,
  sourceWidth: number,
  sourceHeight: number,
  destRect: { left: number; top: number; width: number; height: number },
  clientX: number,
  clientY: number,
  radius: number,
  size: number,
  filter: string
): boolean {
  if (sourceWidth <= 0 || sourceHeight <= 0 || destRect.width <= 0 || destRect.height <= 0) {
    return false;
  }

  const patchLeft = clientX - radius;
  const patchTop = clientY - radius;
  const patchRight = patchLeft + size;
  const patchBottom = patchTop + size;

  const interLeft = Math.max(patchLeft, destRect.left);
  const interTop = Math.max(patchTop, destRect.top);
  const interRight = Math.min(patchRight, destRect.left + destRect.width);
  const interBottom = Math.min(patchBottom, destRect.top + destRect.height);

  if (interRight <= interLeft || interBottom <= interTop) {
    return false;
  }

  const scaleX = sourceWidth / destRect.width;
  const scaleY = sourceHeight / destRect.height;

  const sx = (interLeft - destRect.left) * scaleX;
  const sy = (interTop - destRect.top) * scaleY;
  const sw = Math.max(1e-3, (interRight - interLeft) * scaleX);
  const sh = Math.max(1e-3, (interBottom - interTop) * scaleY);

  const dx = interLeft - patchLeft;
  const dy = interTop - patchTop;
  const dw = interRight - interLeft;
  const dh = interBottom - interTop;

  try {
    ctx.save();
    ctx.filter = filter;
    ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
    ctx.restore();
    return true;
  } catch {
    ctx.restore();
    return false;
  }
}

function medianChannel(values: number[]): number {
  values.sort((a, b) => a - b);
  const mid = values.length >> 1;
  return values.length % 2 === 1
    ? values[mid]
    : (values[mid - 1] + values[mid]) / 2;
}

/**
 * Samples a (2*radius+1)x(2*radius+1) CSS-pixel patch centered on (clientX, clientY)
 * across the visible stack (theme background, underlying PDF/video layer, and main canvas)
 * and returns the per-channel median hex color to resist thin strokes, anti-aliasing, and noise.
 */
export function sampleMedianColorAtPoint(
  clientX: number,
  clientY: number,
  canvas: HTMLCanvasElement | null,
  resolvedDark: boolean,
  radius = 2
): string {
  const defaultBg = resolvedDark ? '#1C1C1E' : '#F7F7F5';
  if (!canvas) return defaultBg;

  const safeRadius = Math.max(0, Math.floor(radius));
  const size = safeRadius * 2 + 1;
  const ctx = getPatchContext(size);
  if (!ctx) return sampleColorAtPoint(clientX, clientY, canvas, resolvedDark);

  ctx.save();
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = defaultBg;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // 1. Composite underlying PDF canvas or video frame first
  if (typeof document !== 'undefined') {
    let drewUnderlay = false;

    const pdfCanvases = Array.from(
      document.querySelectorAll<HTMLCanvasElement>('canvas[data-pdf-canvas="true"]')
    );
    const candidateCanvases =
      pdfCanvases.length > 0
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
        const isDarkFiltered =
          el.getAttribute('data-dark-filtered') === 'true' ||
          (resolvedDark && (el.closest('[style*="invert"]') !== null || el.style.filter?.includes('invert')));

        // White PDF page fallback beneath possibly transparent PDF regions
        ctx.save();
        ctx.filter = 'none';
        ctx.fillStyle = isDarkFiltered ? '#1C1C1E' : '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        ctx.restore();

        const filter = isDarkFiltered ? 'invert(0.9) hue-rotate(180deg) brightness(0.9)' : 'none';
        drewUnderlay = drawAlignedPatch(
          ctx,
          el,
          el.width,
          el.height,
          subRect,
          clientX,
          clientY,
          safeRadius,
          size,
          filter
        );
        if (drewUnderlay) break;
      }
    }

    if (!drewUnderlay) {
      const videos = Array.from(document.querySelectorAll<HTMLVideoElement>('video'));
      for (const el of videos) {
        if (el.videoWidth > 0 && el.videoHeight > 0) {
          const vRect = el.getBoundingClientRect();
          if (
            clientX >= vRect.left &&
            clientX <= vRect.right &&
            clientY >= vRect.top &&
            clientY <= vRect.bottom &&
            vRect.width > 0 &&
            vRect.height > 0
          ) {
            const elemAspect = vRect.width / vRect.height;
            const videoAspect = el.videoWidth / el.videoHeight;
            let renderW = vRect.width;
            let renderH = vRect.height;
            let offsetX = 0;
            let offsetY = 0;

            if (elemAspect > videoAspect) {
              renderW = vRect.height * videoAspect;
              offsetX = (vRect.width - renderW) / 2;
            } else {
              renderH = vRect.width / videoAspect;
              offsetY = (vRect.height - renderH) / 2;
            }

            const videoRect = {
              left: vRect.left + offsetX,
              top: vRect.top + offsetY,
              width: renderW,
              height: renderH,
            };

            // Letterbox/pillarbox area background
            ctx.save();
            ctx.filter = 'none';
            ctx.fillStyle = '#0F0F11';
            ctx.fillRect(0, 0, size, size);
            ctx.restore();

            drewUnderlay = drawAlignedPatch(
              ctx,
              el,
              el.videoWidth,
              el.videoHeight,
              videoRect,
              clientX,
              clientY,
              safeRadius,
              size,
              'none'
            );
            break;
          }
        }
      }
    }

    if (!drewUnderlay) {
      const elements = document.elementsFromPoint(clientX, clientY);
      for (const el of elements) {
        if (el instanceof HTMLCanvasElement && el !== canvas) {
          const subRect = el.getBoundingClientRect();
          if (
            drawAlignedPatch(
              ctx,
              el,
              el.width,
              el.height,
              subRect,
              clientX,
              clientY,
              safeRadius,
              size,
              'none'
            )
          ) {
            break;
          }
        }
      }
    }
  }

  // 2. Composite the main annotation canvas on top
  const rect = canvas.getBoundingClientRect();
  drawAlignedPatch(
    ctx,
    canvas,
    canvas.width,
    canvas.height,
    rect,
    clientX,
    clientY,
    safeRadius,
    size,
    'none'
  );

  // 3. Read the patch once and compute per-channel median
  try {
    const data = ctx.getImageData(0, 0, size, size).data;
    const rs: number[] = [];
    const gs: number[] = [];
    const bs: number[] = [];

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 0) {
        rs.push(data[i]);
        gs.push(data[i + 1]);
        bs.push(data[i + 2]);
      }
    }

    if (rs.length === 0) return defaultBg;
    return rgbToHex(medianChannel(rs), medianChannel(gs), medianChannel(bs));
  } catch (err) {
    console.warn('Median patch pixel sampling failed:', err);
    return sampleColorAtPoint(clientX, clientY, canvas, resolvedDark);
  }
}

