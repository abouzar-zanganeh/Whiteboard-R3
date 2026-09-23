import React, { useEffect } from 'react';
import { Play, Download, Volume2 } from 'lucide-react';
import type { PdfAudioAttachment } from '../utils/pdfAudio';

export interface PdfAudioContextMenuProps {
  pos: { x: number; y: number } | null;
  attachment: PdfAudioAttachment | null;
  onClose: () => void;
  onPlay: (attachment: PdfAudioAttachment) => void;
  onSave: (attachment: PdfAudioAttachment) => void;
}

const MENU_WIDTH = 192;
const MENU_HEIGHT = 110;
const PADDING = 12;

export const PdfAudioContextMenu: React.FC<PdfAudioContextMenuProps> = React.memo(({
  pos,
  attachment,
  onClose,
  onPlay,
  onSave,
}) => {
  // Handle keyboard escape key dismissal
  useEffect(() => {
    if (!pos) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pos, onClose]);

  if (!pos || !attachment) return null;

  const winW = typeof window !== 'undefined' ? window.innerWidth : 1000;
  const winH = typeof window !== 'undefined' ? window.innerHeight : 800;

  const left = Math.max(PADDING, Math.min(pos.x, winW - MENU_WIDTH - PADDING));
  const top = Math.max(PADDING, Math.min(pos.y, winH - MENU_HEIGHT - PADDING));

  const displayName = attachment.filename || `Audio Track (Page ${(attachment.pageIndex ?? 0) + 1})`;

  return (
    <>
      <div
        className="fixed inset-0 z-[250] bg-transparent"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onClose();
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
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
          onClose();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }}
      />
      <div
        style={{
          left: `${left}px`,
          top: `${top}px`,
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onMouseUp={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        className="fixed z-[260] w-48 bg-white dark:bg-[#1E1E20] border border-gray-200 dark:border-[#2E2E32] shadow-2xl rounded-xl p-1.5 flex flex-col gap-0.5 text-xs select-none animate-in fade-in zoom-in-95 duration-75"
      >
        {/* Track Title Info */}
        <div className="px-2.5 py-1 text-[11px] font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5 border-b border-gray-100 dark:border-[#2A2A2E] pb-1.5 mb-0.5">
          <Volume2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
          <span className="truncate" title={displayName}>
            {displayName}
          </span>
        </div>

        {/* Play Option */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPlay(attachment);
            onClose();
          }}
          className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-blue-500/10 hover:text-blue-600 dark:hover:text-blue-400 font-medium text-left cursor-pointer transition-colors"
        >
          <Play className="w-3.5 h-3.5 text-blue-500 fill-blue-500" />
          <span>Play</span>
        </button>

        {/* Save Audio Option */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSave(attachment);
            onClose();
          }}
          className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400 font-medium text-left cursor-pointer transition-colors"
        >
          <Download className="w-3.5 h-3.5 text-emerald-500" />
          <span>Save Audio</span>
        </button>
      </div>
    </>
  );
});

