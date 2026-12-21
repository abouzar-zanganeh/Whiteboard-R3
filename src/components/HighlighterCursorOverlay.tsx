import React from 'react';

export interface HighlighterCursorOverlayProps {
  visible: boolean;
  x: number;
  y: number;
  size: number;
  scale: number;
  color: string;
  isDark: boolean;
}

export const HighlighterCursorOverlay: React.FC<HighlighterCursorOverlayProps> = ({
  visible,
  x,
  y,
  size,
  scale,
  color,
  isDark,
}) => {
  if (!visible) return null;

  const barHeight = Math.max(size * scale, 4);
  const contrastOutline = isDark
    ? '0 0 0 1px rgba(0, 0, 0, 0.7), 0 0 2px rgba(255, 255, 255, 0.65)'
    : '0 0 0 1px rgba(255, 255, 255, 0.85), 0 0 1.5px rgba(0, 0, 0, 0.45)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-[115] -translate-x-1/2 -translate-y-1/2"
      style={{
        left: x,
        top: y,
        width: 2.5,
        height: barHeight,
        backgroundColor: color,
        boxShadow: contrastOutline,
      }}
    />
  );
};

export default HighlighterCursorOverlay;
