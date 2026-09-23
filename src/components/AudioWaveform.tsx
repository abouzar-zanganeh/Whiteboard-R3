import React, { useEffect, useState, useRef, useCallback } from 'react';
import { type PdfAudioAttachment } from '../utils/pdfAudio';
import { getAudioPeaks, generateFallbackPeaks } from '../utils/audioPeaks';

interface AudioWaveformProps {
  attachment: PdfAudioAttachment;
  currentTime: number;
  duration: number;
  pointA: number | null;
  pointB: number | null;
  onSeek: (time: number) => void;
  onSeekingStateChange?: (isSeeking: boolean) => void;
  audioRef?: React.RefObject<HTMLAudioElement | null>;
  isPlaying?: boolean;
}

function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function AudioWaveform({
  attachment,
  currentTime,
  duration,
  pointA,
  pointB,
  onSeek,
  onSeekingStateChange,
  audioRef,
  isPlaying = false,
}: AudioWaveformProps) {
  const [peaks, setPeaks] = useState<number[]>(() => generateFallbackPeaks(800));
  const [isLoading, setIsLoading] = useState(true);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverX, setHoverX] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const needleRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);

  // High-performance offscreen canvases for zero-overhead 60/120fps GPU blitting
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cachedWidthRef = useRef<number>(0);
  const cachedHeightRef = useRef<number>(0);
  const cachedDprRef = useRef<number>(1);
  const cachedThemeRef = useRef<boolean>(false);
  const cachedPeaksRef = useRef<number[]>([]);

  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const durationRef = useRef(duration);
  durationRef.current = duration;

  // Load high-resolution peaks when attachment changes
  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    getAudioPeaks(attachment.id, attachment.data, 800)
      .then((extracted) => {
        if (isMounted) {
          setPeaks(extracted);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setPeaks(generateFallbackPeaks(800));
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [attachment.id, attachment.data]);

  // Construct cached offscreen unplayed and played waveform envelopes
  const buildOffscreenEnvelopes = useCallback(
    (width: number, height: number, dpr: number, isDark: boolean, currentPeaks: number[]) => {
      let bg = bgCanvasRef.current;
      if (!bg) {
        bg = document.createElement('canvas');
        bgCanvasRef.current = bg;
      }
      bg.width = width * dpr;
      bg.height = height * dpr;

      let fg = fgCanvasRef.current;
      if (!fg) {
        fg = document.createElement('canvas');
        fgCanvasRef.current = fg;
      }
      fg.width = width * dpr;
      fg.height = height * dpr;

      const peakCount = currentPeaks.length;
      const centerY = height / 2;
      const maxAmplitudeH = height * 0.86;

      // 1. Draw Static Unplayed Waveform + Baseline Divider
      const bgCtx = bg.getContext('2d');
      if (bgCtx) {
        bgCtx.save();
        bgCtx.scale(dpr, dpr);
        bgCtx.clearRect(0, 0, width, height);

        bgCtx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
        bgCtx.lineWidth = 1;
        bgCtx.beginPath();
        bgCtx.moveTo(0, centerY);
        bgCtx.lineTo(width, centerY);
        bgCtx.stroke();

        if (peakCount > 0) {
          bgCtx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(100, 116, 139, 0.40)';
          for (let x = 0; x < width; x++) {
            const peakIdx = Math.min(peakCount - 1, Math.floor((x / width) * peakCount));
            const peakVal = currentPeaks[peakIdx] || 0.03;
            const barH = Math.max(2, peakVal * maxAmplitudeH);
            bgCtx.fillRect(x, centerY - barH / 2, 1, barH);
          }
        }
        bgCtx.restore();
      }

      // 2. Draw Static Played Gradient Waveform
      const fgCtx = fg.getContext('2d');
      if (fgCtx && peakCount > 0) {
        fgCtx.save();
        fgCtx.scale(dpr, dpr);
        fgCtx.clearRect(0, 0, width, height);

        const playedGradient = fgCtx.createLinearGradient(0, 0, 0, height);
        if (isDark) {
          playedGradient.addColorStop(0, '#60a5fa');
          playedGradient.addColorStop(0.5, '#3b82f6');
          playedGradient.addColorStop(1, '#60a5fa');
        } else {
          playedGradient.addColorStop(0, '#3b82f6');
          playedGradient.addColorStop(0.5, '#1d4ed8');
          playedGradient.addColorStop(1, '#3b82f6');
        }
        fgCtx.fillStyle = playedGradient;

        for (let x = 0; x < width; x++) {
          const peakIdx = Math.min(peakCount - 1, Math.floor((x / width) * peakCount));
          const peakVal = currentPeaks[peakIdx] || 0.03;
          const barH = Math.max(2, peakVal * maxAmplitudeH);
          fgCtx.fillRect(x, centerY - barH / 2, 1, barH);
        }
        fgCtx.restore();
      }

      cachedWidthRef.current = width;
      cachedHeightRef.current = height;
      cachedDprRef.current = dpr;
      cachedThemeRef.current = isDark;
      cachedPeaksRef.current = currentPeaks;
    },
    []
  );

  // High-Resolution DPI-Aware Canvas Waveform Renderer with GPU Blitting
  const renderCanvas = useCallback(
    (timeToRender?: number) => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const rect = container.getBoundingClientRect();
      const width = Math.floor(rect.width);
      const height = Math.floor(rect.height);
      if (width <= 0 || height <= 0) return;

      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      const isDark = document.documentElement.classList.contains('dark');

      // Verify if offscreen envelope cache requires recreation
      if (
        !bgCanvasRef.current ||
        !fgCanvasRef.current ||
        cachedWidthRef.current !== width ||
        cachedHeightRef.current !== height ||
        cachedDprRef.current !== dpr ||
        cachedThemeRef.current !== isDark ||
        cachedPeaksRef.current !== peaks
      ) {
        buildOffscreenEnvelopes(width, height, dpr, isDark, peaks);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, width * dpr, height * dpr);

      // 1. Blit unplayed background waveform in 1 GPU call
      if (bgCanvasRef.current) {
        ctx.drawImage(bgCanvasRef.current, 0, 0);
      }

      // 2. Blit active played portion clipped precisely to progress in 1 GPU call
      const time = timeToRender !== undefined ? timeToRender : currentTimeRef.current;
      const dur = durationRef.current;
      const progressPercent = dur > 0 ? Math.min(1, Math.max(0, time / dur)) : 0;
      const progressPixels = Math.round(progressPercent * width);

      if (progressPixels > 0 && fgCanvasRef.current) {
        const srcW = Math.round(progressPixels * dpr);
        const srcH = Math.round(height * dpr);
        ctx.drawImage(
          fgCanvasRef.current,
          0,
          0,
          srcW,
          srcH,
          0,
          0,
          srcW,
          srcH
        );
      }
    },
    [peaks, buildOffscreenEnvelopes]
  );

  // Directly update playhead needle DOM position for 60/120fps motion without React delay
  const updateNeedlePosition = useCallback((time: number) => {
    if (!needleRef.current) return;
    const dur = durationRef.current;
    const pct = dur > 0 ? Math.min(100, Math.max(0, (time / dur) * 100)) : 0;
    needleRef.current.style.left = `${pct}%`;
  }, []);

  // Continuous 60/120fps animation loop during active playback
  useEffect(() => {
    if (!isPlaying) {
      renderCanvas(currentTime);
      updateNeedlePosition(currentTime);
      return;
    }

    let animId: number;
    const loop = () => {
      if (!isDraggingRef.current) {
        const audio = audioRef?.current;
        const time = audio && !audio.paused ? audio.currentTime : currentTimeRef.current;
        renderCanvas(time);
        updateNeedlePosition(time);
      }
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(animId);
    };
  }, [isPlaying, audioRef, renderCanvas, updateNeedlePosition, currentTime]);

  // Re-render canvas on resize
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver(() => {
      const audio = audioRef?.current;
      const time = audio && !audio.paused ? audio.currentTime : currentTimeRef.current;
      renderCanvas(time);
      updateNeedlePosition(time);
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, [renderCanvas, updateNeedlePosition, audioRef]);

  // Compute seek time from pointer position
  const getTimeFromPointer = useCallback(
    (clientX: number): number => {
      const container = containerRef.current;
      if (!container) return 0;
      const rect = container.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const fraction = rect.width > 0 ? x / rect.width : 0;
      const maxDur = durationRef.current > 0 ? durationRef.current : 1;
      return fraction * maxDur;
    },
    []
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    isDraggingRef.current = true;
    onSeekingStateChange?.(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    const targetTime = getTimeFromPointer(e.clientX);
    renderCanvas(targetTime);
    updateNeedlePosition(targetTime);
    onSeek(targetTime);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (container) {
      const rect = container.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      setHoverX(x);
      const targetTime = getTimeFromPointer(e.clientX);
      setHoverTime(targetTime);
    }

    if (isDraggingRef.current) {
      e.preventDefault();
      const targetTime = getTimeFromPointer(e.clientX);
      renderCanvas(targetTime);
      updateNeedlePosition(targetTime);
      onSeek(targetTime);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      onSeekingStateChange?.(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }
  };

  const handlePointerLeave = () => {
    if (!isDraggingRef.current) {
      setHoverTime(null);
    }
  };

  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const aPercent = duration > 0 && pointA !== null ? (pointA / duration) * 100 : null;
  const bPercent = duration > 0 && pointB !== null ? (pointB / duration) * 100 : null;

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      className="relative w-full h-14 bg-gray-100/90 dark:bg-black/50 hover:bg-gray-100 dark:hover:bg-black/60 rounded-xl px-1.5 py-1 cursor-pointer touch-none select-none transition-colors border border-black/5 dark:border-white/5 overflow-hidden flex items-center group"
      role="slider"
      aria-label="High Resolution Audio Waveform Scrubber"
      aria-valuemin={0}
      aria-valuemax={duration > 0 ? duration : 100}
      aria-valuenow={currentTime}
      aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
      tabIndex={0}
    >
      {/* High-Resolution DPI Canvas Layer */}
      <canvas
        ref={canvasRef}
        className="w-full h-full pointer-events-none rounded-lg"
      />

      {/* Active A-B Loop Range Shading Overlay */}
      {aPercent !== null && bPercent !== null && bPercent > aPercent && (
        <div
          className="absolute inset-y-0 bg-amber-500/20 dark:bg-amber-400/20 border-x border-amber-500/60 z-10 pointer-events-none rounded-sm transition-all"
          style={{
            left: `${Math.min(100, Math.max(0, aPercent))}%`,
            width: `${Math.min(100 - aPercent, Math.max(0, bPercent - aPercent))}%`,
          }}
        >
          <div className="absolute top-1 left-1 px-1 py-0.5 text-[8px] font-mono font-bold bg-amber-500 text-white rounded">
            A
          </div>
          <div className="absolute top-1 right-1 px-1 py-0.5 text-[8px] font-mono font-bold bg-amber-500 text-white rounded">
            B
          </div>
        </div>
      )}

      {/* Point A Marker Pin if B is not yet set */}
      {aPercent !== null && (bPercent === null || bPercent <= aPercent) && (
        <div
          className="absolute inset-y-0 w-0.5 bg-amber-500 z-15 pointer-events-none"
          style={{ left: `${Math.min(100, Math.max(0, aPercent))}%` }}
        >
          <span className="absolute top-1 -translate-x-1/2 px-1 py-0.5 text-[8px] font-mono font-bold bg-amber-500 text-white rounded shadow-xs">
            A
          </span>
        </div>
      )}

      {/* Live Playhead Needle / Line (GPU Subpixel Animated, Zero Delay) */}
      <div
        ref={needleRef}
        className="absolute inset-y-0 w-[2px] bg-blue-600 dark:bg-blue-400 z-20 pointer-events-none shadow-sm"
        style={!isPlaying ? { left: `${progressPercent}%` } : undefined}
      >
        {/* Playhead Center Dot */}
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-blue-600 dark:bg-blue-400 border border-white dark:border-gray-900 shadow-md" />
      </div>

      {/* Hover Line & Tooltip */}
      {hoverTime !== null && (
        <div
          className="absolute inset-y-0 w-[1px] bg-gray-500/80 dark:bg-gray-300/80 z-25 pointer-events-none"
          style={{ left: `${hoverX}px` }}
        >
          <div className="absolute -top-1 -translate-y-full -translate-x-1/2 bg-gray-900/90 dark:bg-black/90 text-white text-[10px] font-mono px-1.5 py-0.5 rounded shadow-lg whitespace-nowrap">
            {formatTime(hoverTime)}
          </div>
        </div>
      )}

      {/* Subtle Loading Animation Indicator */}
      {isLoading && (
        <div className="absolute right-2 bottom-1 text-[9px] font-mono text-gray-400 dark:text-gray-500 pointer-events-none animate-pulse">
          Analyzing audio...
        </div>
      )}
    </div>
  );
}
