import React from 'react';
import { getEffectiveStrokeColor } from '../utils/textColor';

export interface StrokeSizePreviewDotProps {
  visible: boolean;
  x: number;
  y: number;
  size: number;
  scale: number;
  color: string;
  isDark: boolean;
  viewportWidth: number;
  viewportHeight: number;
}

const CURSOR_OFFSET = 16;

export const StrokeSizePreviewDot: React.FC<StrokeSizePreviewDotProps> = ({
  visible,
  x,
  y,
  size,
  scale,
  color,
  isDark,
  viewportWidth,
  viewportHeight,
}) => {
  if (!visible) return null;

  // Match exact world-space diameter of a single-dot pen stroke (renderer.ts: Math.max(size / 2, 0.5) radius)
  const worldRadius = Math.max(size / 2, 0.5);
  const diameter = Math.max(worldRadius * 2 * scale, 1);
  const radius = diameter / 2;

  // Offset diagonally from cursor tip, flipping away from viewport edges so the dot stays visible
  let centerX = x + CURSOR_OFFSET + radius;
  if (viewportWidth > 0 && centerX + radius + 4 > viewportWidth) {
    centerX = x - CURSOR_OFFSET - radius;
  }

  let centerY = y - CURSOR_OFFSET - radius;
  if (centerY - radius - 4 < 0 && viewportHeight > 0) {
    centerY = y + CURSOR_OFFSET + radius;
  }

  const effectiveColor = getEffectiveStrokeColor(color, isDark);
  const ringShadow = isDark
    ? '0 0 0 1px rgba(255, 255, 255, 0.5), 0 0 0 2px rgba(0, 0, 0, 0.45)'
    : '0 0 0 1px rgba(0, 0, 0, 0.3), 0 0 0 2px rgba(255, 255, 255, 0.7)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-[120] rounded-full -translate-x-1/2 -translate-y-1/2"
      style={{
        left: centerX,
        top: centerY,
        width: diameter,
        height: diameter,
        backgroundColor: effectiveColor,
        boxShadow: ringShadow,
      }}
    />
  );
};
