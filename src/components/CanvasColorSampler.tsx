import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Pipette } from 'lucide-react';
import { sampleColorAtPoint } from '../utils/colorSampler';

export interface CanvasColorSamplerProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  resolvedDark: boolean;
  activeColor: string;
  target?: 'foreground' | 'background';
  onSampleColor: (color: string) => void;
  onCancel: () => void;
}

export const CanvasColorSampler: React.FC<CanvasColorSamplerProps> = ({
  canvasRef,
  resolvedDark,
  activeColor,
  target = 'foreground',
  onSampleColor,
  onCancel,
}) => {
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [hoverColor, setHoverColor] = useState<string>(activeColor);
  const hoverColorRef = useRef<string>(activeColor);

  // Synchronous sampling on pointer move
  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const x = e.clientX;
    const y = e.clientY;
    setCursorPos({ x, y });

    const sampled = sampleColorAtPoint(x, y, canvasRef.current, resolvedDark);
    setHoverColor(sampled);
    hoverColorRef.current = sampled;
  }, [canvasRef, resolvedDark]);

  // Commit sampling on click/pointerdown
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    // Only primary button picks
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    const sampled = sampleColorAtPoint(e.clientX, e.clientY, canvasRef.current, resolvedDark);
    onSampleColor(sampled);
  }, [canvasRef, resolvedDark, onSampleColor]);

  // Keyboard shortcut listener (Escape or Q cancels)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [onCancel]);

  // Loupe offset calculations to stay inside viewport boundaries
  const loupeX = cursorPos
    ? cursorPos.x + 20 + 140 > window.innerWidth
      ? cursorPos.x - 150
      : cursorPos.x + 20
    : 0;

  const loupeY = cursorPos
    ? cursorPos.y - 50 < 10
      ? cursorPos.y + 24
      : cursorPos.y - 54
    : 0;

  return (
    <div
      id="canvas-color-sampler-overlay"
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }}
      className="fixed inset-0 z-[150] tool-eyedropper select-none touch-none"
      title="Click to sample color (Esc to cancel)"
    >
      {/* Top Banner Guide */}
      <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[160] pointer-events-none flex items-center gap-2.5 bg-gray-900/90 dark:bg-white/95 text-white dark:text-gray-900 px-4 py-2 rounded-full text-xs font-medium shadow-xl backdrop-blur-md border border-gray-700/50 dark:border-gray-200 animate-in fade-in slide-in-from-top-3 duration-150">
        <Pipette className="w-4 h-4 text-blue-400 dark:text-blue-600 animate-pulse" />
        <span className="font-sans">
          {target === 'background'
            ? 'Eyedropper active: Click canvas to sample text background color'
            : 'Eyedropper active: Click canvas to sample color'}
        </span>
        <span className="text-[10px] font-mono opacity-80 bg-white/20 dark:bg-black/10 px-1.5 py-0.5 rounded ml-1">
          ESC to cancel
        </span>
      </div>

      {/* Floating Loupe Badge */}
      {cursorPos && (
        <div
          className="fixed pointer-events-none z-[160] flex items-center gap-2.5 bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-md px-3 py-2 rounded-xl shadow-xl border border-gray-200/90 dark:border-white/10 select-none animate-in fade-in zoom-in-95 duration-75"
          style={{ left: loupeX, top: loupeY }}
        >
          <div
            className="w-7 h-7 rounded-full shadow-inner border-2 border-white dark:border-[#2C2C2E] ring-1 ring-black/10 shrink-0"
            style={{ backgroundColor: hoverColor }}
          />
          <div className="flex flex-col">
            <span className="font-mono text-xs font-bold text-gray-900 dark:text-gray-100 tracking-wider">
              {hoverColor}
            </span>
            <span className="text-[9px] text-gray-500 dark:text-gray-400 font-medium">
              Click to sample
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
