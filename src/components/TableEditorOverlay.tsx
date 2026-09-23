import React, { useEffect, useRef } from 'react';
import { TableStroke } from '../types';
import { getTableLayout } from '../utils/geometry';

interface TableEditorOverlayProps {
  table: TableStroke | null;
  cell: { r: number; c: number } | null;
  tempText: string;
  setTempText: (val: string) => void;
  scale: number;
  panX: number;
  panY: number;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onKeyDown: (key: string, shiftKey: boolean) => void;
  onCommit: () => void;
  onCancel: () => void;
  onToggleHeader: (type: 'row' | 'col') => void;
  onUpdateTableStructure: (action: 'add-row' | 'add-col' | 'delete-row' | 'delete-col') => void;
  isDark: boolean;
  onBlur: () => void;
}

export const TableEditorOverlay: React.FC<TableEditorOverlayProps> = ({
  table,
  cell,
  tempText,
  setTempText,
  scale,
  panX,
  panY,
  canvasRef,
  onKeyDown,
  onCommit,
  onCancel,
  onToggleHeader,
  onUpdateTableStructure,
  isDark,
  onBlur,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus({ preventScroll: true });
      // Select entire text for fast replacement
      textareaRef.current.select();
      
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [cell]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [tempText]);

  if (!table || !cell) return null;

  const ctx2d = canvasRef.current?.getContext('2d');
  const layout = getTableLayout(table, ctx2d);

  const { r, c } = cell;
  const colWidth = layout.colWidths[c] ?? 120;
  const rowHeight = layout.rowHeights[r] ?? 40;

  // Calculate pixel position on screen
  const wx = table.x + layout.cellX[c];
  const wy = table.y + layout.cellY[r];

  const screenX = wx * scale + panX;
  const screenY = wy * scale + panY;
  const screenW = colWidth * scale;
  const screenH = rowHeight * scale;

  const fontSize = (table.size || 2) * 6 + 10;
  const scaledFontSize = fontSize * scale;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onCommit();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      onCommit(); // Commit current text
      onKeyDown('Tab', e.shiftKey);
    } else if (e.key === 'Enter') {
      if (e.shiftKey) {
        // Allow newline (default behavior)
      } else {
        e.preventDefault();
        onCommit(); // Commit current text
        onKeyDown('Enter', false);
      }
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      // Navigate only if we are at boundary or using navigation
      // To make it super clean, let user navigate cells with simple key
    }
  };

  const handleBlur = () => {
    setTimeout(() => {
      const activeEl = document.activeElement;
      if (!activeEl || activeEl.id !== 'table-cell-editor') {
        onBlur();
      }
    }, 150);
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-40 overflow-hidden">
      {/* Active cell text editor overlay */}
      <div
        className="absolute pointer-events-auto flex items-center justify-center overflow-visible"
        style={{
          left: `${screenX}px`,
          top: `${screenY}px`,
          width: `${screenW}px`,
          height: `${screenH}px`,
          background: 'transparent',
          boxSizing: 'border-box',
          padding: '4px',
        }}
      >
        <textarea
          id="table-cell-editor"
          ref={textareaRef}
          value={tempText}
          onChange={(e) => setTempText(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          className="w-full text-center outline-none border-none resize-none bg-transparent selection:bg-transparent selection:text-transparent"
          style={{
            fontSize: `${Math.max(12, scaledFontSize)}px`,
            fontFamily: '"VazirComicSans", sans-serif',
            color: 'transparent',
            caretColor: 'transparent',
            lineHeight: 1.5,
            height: 'auto',
            maxHeight: '100%',
          }}
        />
      </div>
    </div>
  );
};
