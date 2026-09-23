import React, { useEffect, useRef, useState, useMemo, forwardRef } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { PDF_X_OFFSET, PageLayout } from '../utils/pdfCoordinates';

interface PdfLayerProps {
  pdfDoc: PDFDocumentProxy;
  pageLayouts: PageLayout[];
  panX: number;
  panY: number;
  scale: number;
  viewportW: number;
  viewportH: number;
  resolvedDark: boolean;
}

const PdfLayer = forwardRef<HTMLDivElement, PdfLayerProps>(({ 
  pdfDoc, 
  pageLayouts, 
  panX, 
  panY, 
  scale, 
  viewportW, 
  viewportH, 
  resolvedDark 
}, ref) => {
  if (!pdfDoc) return null;

  // Debounce the target rasterization scale so active pan/zoom gestures stay locked at 60fps on GPU
  const [debouncedScale, setDebouncedScale] = useState(scale);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedScale(scale);
    }, 250);
    return () => clearTimeout(timer);
  }, [scale]);

  // Parent-level windowing / virtualization: only mount visible and near-visible pages
  const visibleLayouts = useMemo(() => {
    if (!pageLayouts || pageLayouts.length === 0) return [];
    
    const safeScale = Math.max(scale, 0.05);
    const screenTopWorld = -panY / safeScale;
    const screenBottomWorld = (-panY + viewportH) / safeScale;
    
    // Generous buffer (1.5x viewport height or 1500 world units) to prevent pop-in during scrolling
    const verticalBuffer = Math.max(1500, (viewportH / safeScale) * 1.5);
    const visibleMinY = screenTopWorld - verticalBuffer;
    const visibleMaxY = screenBottomWorld + verticalBuffer;

    return pageLayouts.filter(
      layout => layout.y + layout.height >= visibleMinY && layout.y <= visibleMaxY
    );
  }, [pageLayouts, panY, scale, viewportH]);

  return (
    <div 
      ref={ref}
      className="absolute top-0 left-0 w-full h-full pointer-events-none origin-top-left z-0"
      style={{
        transform: `translate(${panX}px, ${panY}px) scale(${scale})`,
        willChange: 'transform',
      }}
    >
      {visibleLayouts.map((layout) => (
        <PdfPage 
          key={layout.pageIndex} 
          pdfDoc={pdfDoc} 
          pageIndex={layout.pageIndex} 
          layout={layout} 
          targetScale={debouncedScale}
          resolvedDark={resolvedDark}
        />
      ))}
    </div>
  );
});

PdfLayer.displayName = 'PdfLayer';
export default React.memo(PdfLayer);

interface PdfPageProps {
  pdfDoc: PDFDocumentProxy; 
  pageIndex: number; 
  layout: PageLayout; 
  targetScale: number;
  resolvedDark: boolean;
}

const PdfPage = React.memo<PdfPageProps>(({ 
  pdfDoc, 
  pageIndex, 
  layout, 
  targetScale,
  resolvedDark
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendered, setRendered] = useState(false);
  const renderTaskRef = useRef<any>(null);
  const lastRenderedScaleRef = useRef<number>(0);

  useEffect(() => {
    let isCancelled = false;

    // Check if re-render is necessary
    const currentRendered = lastRenderedScaleRef.current;
    const scaleRatio = currentRendered > 0 ? targetScale / currentRendered : 0;
    const needsRender = currentRendered === 0 || scaleRatio > 1.25 || scaleRatio < 0.8;

    if (!needsRender && rendered) {
      return;
    }

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageIndex);
        if (isCancelled) return;

        // Cap devicePixelRatio to 2 to prevent excessive VRAM consumption on Retina/4K displays
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        const renderScale = Math.min(Math.max(targetScale, 0.5), 3) * pixelRatio;
        
        const viewport = page.getViewport({ scale: renderScale });
        
        // Double-buffer via offscreen canvas to avoid white flashing during background re-rasterization
        const offscreen = document.createElement('canvas');
        offscreen.width = viewport.width;
        offscreen.height = viewport.height;
        const offCtx = offscreen.getContext('2d');
        if (!offCtx || isCancelled) return;

        const renderTask = page.render({
          canvasContext: offCtx,
          viewport: viewport,
        });
        renderTaskRef.current = renderTask;
        await renderTask.promise;
        
        if (isCancelled) return;

        const canvas = canvasRef.current;
        if (canvas) {
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(offscreen, 0, 0);
          lastRenderedScaleRef.current = targetScale;
          setRendered(true);
        }
      } catch (err: any) {
        if (!isCancelled && err?.name !== 'RenderingCancelledException') {
          console.error(`Page ${pageIndex} render error:`, err);
        }
      }
    };

    renderPage();

    return () => {
      isCancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pageIndex, targetScale, rendered]);

  // Teardown GPU canvas memory buffer on unmount
  useEffect(() => {
    return () => {
      if (canvasRef.current) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
    };
  }, []);

  return (
    <div 
      className={`absolute shadow-md ${resolvedDark ? 'bg-[#1C1C1E]' : 'bg-white'}`}
      style={{
        left: PDF_X_OFFSET,
        top: layout.y,
        width: layout.width,
        height: layout.height,
        filter: resolvedDark ? 'invert(0.9) hue-rotate(180deg) brightness(0.9)' : 'none',
        contain: 'paint layout',
      }}
    >
      <canvas 
        ref={canvasRef}
        data-pdf-canvas="true"
        data-dark-filtered={resolvedDark ? 'true' : 'false'}
        style={{ width: '100%', height: '100%', display: 'block' }}
      />
    </div>
  );
});

PdfPage.displayName = 'PdfPage';
