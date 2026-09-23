import React, { forwardRef } from 'react';
import { Volume2 } from 'lucide-react';
import { PDF_X_OFFSET, PageLayout } from '../utils/pdfCoordinates';
import type { PdfAudioAttachment } from '../utils/pdfAudio';

export interface PdfAudioOverlayLayerProps {
  audioAttachments: PdfAudioAttachment[];
  pageLayouts: PageLayout[];
  panX: number;
  panY: number;
  scale: number;
  onPlay: (att: PdfAudioAttachment) => void;
  onContextMenu: (pos: { x: number; y: number }, att: PdfAudioAttachment) => void;
}

export const PdfAudioOverlayLayer = React.memo(
  forwardRef<HTMLDivElement, PdfAudioOverlayLayerProps>(({
    audioAttachments,
    pageLayouts,
    panX,
    panY,
    scale,
    onPlay,
    onContextMenu,
  }, ref) => {
    if (!audioAttachments || audioAttachments.length === 0) return null;

    return (
      <div
        ref={ref}
        className="absolute top-0 left-0 w-full h-full pointer-events-none origin-top-left z-20"
        style={{
          transform: `translate(${panX}px, ${panY}px) scale(${scale})`,
          willChange: 'transform',
        }}
      >
        {pageLayouts.map((layout) => {
          const pageAtts = audioAttachments.filter((a) => a.pageIndex === layout.pageIndex);
          if (pageAtts.length === 0) return null;

          return (
            <div
              key={`audio-overlay-p-${layout.pageIndex}`}
              className="absolute pointer-events-none"
              style={{
                left: `${PDF_X_OFFSET}px`,
                top: `${layout.y}px`,
                width: `${layout.width}px`,
                height: `${layout.height}px`,
              }}
            >
              {pageAtts.map((att) => (
                <button
                  key={att.id}
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                  }}
                  onMouseUp={(e) => {
                    e.stopPropagation();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onPlay(att);
                  }}
                  onContextMenu={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onContextMenu({ x: e.clientX, y: e.clientY }, att);
                  }}
                  style={{
                    position: 'absolute',
                    left: `${att.rect[0]}px`,
                    top: `${att.rect[1]}px`,
                    width: `${att.rect[2]}px`,
                    height: `${att.rect[3]}px`,
                  }}
                  className="pointer-events-auto cursor-pointer group flex items-center justify-center rounded-lg border-2 border-blue-400 bg-blue-600 hover:bg-blue-700 text-white dark:border-blue-400 dark:bg-blue-600 dark:hover:bg-blue-500 hover:scale-110 active:scale-95 transition-all shadow-md focus:outline-none focus:ring-2 focus:ring-blue-400/80"
                  title={att.filename ? `Audio: ${att.filename} (Click to play, right-click for options)` : "Embedded Audio (Click to play, right-click for options)"}
                  aria-label={att.filename ? `Play Audio ${att.filename}` : "Play Audio"}
                >
                  <Volume2 className="w-5 h-5 text-white drop-shadow-sm group-hover:scale-110 transition-transform pointer-events-none" />
                </button>
              ))}
            </div>
          );
        })}
      </div>
    );
  })
);

PdfAudioOverlayLayer.displayName = 'PdfAudioOverlayLayer';
