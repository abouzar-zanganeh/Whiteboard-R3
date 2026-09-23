import React, { useEffect, useState } from 'react';

interface LoadingProgressProps {
  loading: boolean;
  progress: number;
  label?: string;
  error?: string | null;
  id?: string;
  resolvedDark?: boolean;
}

export function LoadingProgress({
  loading,
  progress,
  label,
  error,
  id = 'app-loading-indicator',
}: LoadingProgressProps) {
  const [visible, setVisible] = useState(loading);
  const [displayPercent, setDisplayPercent] = useState(progress);

  // Keep display percent monotonically increasing during active load
  useEffect(() => {
    if (loading) {
      setVisible(true);
      setDisplayPercent((prev) => {
        if (progress > prev) return progress;
        if (progress === 0) return 0;
        return prev;
      });
    } else {
      // Complete to 100% and smoothly fade out
      setDisplayPercent(100);
      const timer = setTimeout(() => {
        setVisible(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [loading, progress]);

  if (!visible && !loading) {
    return null;
  }

  const rounded = Math.min(100, Math.max(0, Math.round(displayPercent)));

  return (
    <div
      id={id}
      className={`absolute inset-0 z-50 flex flex-col items-center justify-center pointer-events-none select-none transition-opacity duration-300 ${
        loading ? 'opacity-100' : 'opacity-0'
      }`}
      aria-live="polite"
      aria-label={`${label || 'Loading'}: ${rounded}%`}
    >
      <div className="flex flex-col items-center justify-center">
        {/* Classical Minimalist Tabular Percentage Display */}
        <div className="flex items-baseline space-x-1 font-mono tabular-nums text-2xl md:text-3xl font-light text-neutral-800 dark:text-neutral-200 tracking-tight">
          <span>{rounded}</span>
          <span className="text-sm md:text-base font-normal text-neutral-400 dark:text-neutral-500 font-sans">%</span>
        </div>

        {/* Minimal Underbar Progress hairline */}
        <div className="w-36 md:w-44 h-[2px] bg-neutral-900/10 dark:bg-white/15 rounded-full overflow-hidden mt-3">
          <div
            className="h-full bg-blue-500 dark:bg-blue-400 rounded-full transition-all duration-150 ease-out"
            style={{ width: `${rounded}%` }}
          />
        </div>

        {error && (
          <p className="mt-4 text-xs font-medium text-red-500 dark:text-red-400 max-w-xs text-center">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
