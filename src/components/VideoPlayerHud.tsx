import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Bookmark,
  Repeat,
  X,
} from 'lucide-react';
import { KeyframeBookmark } from '../utils/videoStorage';

interface VideoPlayerHudProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  videoTitle?: string;
  bookmarks: KeyframeBookmark[];
  onAddBookmark: (timestamp: number) => void;
  onSelectBookmark: (bookmark: KeyframeBookmark) => void;
  onDeleteBookmark?: (id: string) => void;
  onExportSnapshot?: () => void;
  onFitVideo?: () => void;
  onToggleFullscreen?: () => void;
  isFullscreen?: boolean;
  onToast?: (msg: string) => void;
  uiVisible?: boolean;
  bookmarksDrawerOpen?: boolean;
  onToggleBookmarksDrawer?: () => void;
  onCloseBookmarksDrawer?: () => void;
  initialLoopA?: number | null;
  initialLoopB?: number | null;
  onLoopChange?: (loopA: number | null, loopB: number | null) => void;
  mediaRevision?: number;
}

function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

const SPEED_PRESETS = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

export function VideoPlayerHud({
  videoRef,
  videoTitle,
  bookmarks,
  onAddBookmark,
  onSelectBookmark,
  onDeleteBookmark,
  onExportSnapshot,
  onFitVideo,
  onToggleFullscreen,
  isFullscreen = false,
  onToast,
  uiVisible = true,
  bookmarksDrawerOpen,
  onToggleBookmarksDrawer,
  onCloseBookmarksDrawer,
  initialLoopA = null,
  initialLoopB = null,
  onLoopChange,
  mediaRevision = 0,
}: VideoPlayerHudProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [volume, setVolume] = useState(1.0);
  const [isMuted, setIsMuted] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [localBookmarksDrawerOpen, setLocalBookmarksDrawerOpen] = useState(false);
  const isDrawerOpen = bookmarksDrawerOpen !== undefined ? bookmarksDrawerOpen : localBookmarksDrawerOpen;

  // A-B Repeat Loop States
  const [pointA, setPointA] = useState<number | null>(initialLoopA ?? null);
  const [pointB, setPointB] = useState<number | null>(initialLoopB ?? null);
  const pointAValRef = useRef<number | null>(initialLoopA ?? null);
  const pointBValRef = useRef<number | null>(initialLoopB ?? null);

  const handleCloseDrawer = useCallback(() => {
    if (onCloseBookmarksDrawer) {
      onCloseBookmarksDrawer();
    } else if (onToggleBookmarksDrawer) {
      onToggleBookmarksDrawer();
    } else {
      setLocalBookmarksDrawerOpen(false);
    }
  }, [onCloseBookmarksDrawer, onToggleBookmarksDrawer]);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPosPercent, setHoverPosPercent] = useState<number>(0);

  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const wasPlayingRef = useRef<boolean>(false);
  const isScrubbingRef = useRef<boolean>(false);

  // Sync state with HTML5 video element and monitor A-B Loop boundaries
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      const cur = video.currentTime;
      const pA = pointAValRef.current;
      const pB = pointBValRef.current;

      // Check A-B loop boundary condition
      if (pA !== null && pB !== null && pB > pA && cur >= pB) {
        video.currentTime = pA;
        setCurrentTime(pA);
        return;
      }

      if (!isScrubbing) {
        setCurrentTime(cur);
      }
      setDuration(video.duration || 0);
    };

    const handleEnded = () => {
      const pA = pointAValRef.current;
      const pB = pointBValRef.current;
      if (pA !== null && pB !== null && pB > pA) {
        video.currentTime = pA;
        video.play().catch(() => {});
        setCurrentTime(pA);
        setIsPlaying(true);
      } else {
        setIsPlaying(false);
      }
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleDurationChange = () => setDuration(video.duration || 0);
    const handleRateChange = () => setPlaybackRate(video.playbackRate);
    const handleVolumeChange = () => {
      setVolume(video.volume);
      setIsMuted(video.muted);
    };

    const handleLoadedMetadata = () => {
      setDuration(video.duration || 0);
      setCurrentTime(video.currentTime);
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('durationchange', handleDurationChange);
    video.addEventListener('ratechange', handleRateChange);
    video.addEventListener('volumechange', handleVolumeChange);

    // Initial read
    setCurrentTime(video.currentTime);
    setDuration(video.duration || 0);
    setIsPlaying(!video.paused);
    setPlaybackRate(video.playbackRate || 1.0);
    setVolume(video.volume);
    setIsMuted(video.muted);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('durationchange', handleDurationChange);
      video.removeEventListener('ratechange', handleRateChange);
      video.removeEventListener('volumechange', handleVolumeChange);
    };
  }, [videoRef, isScrubbing, mediaRevision]);

  // Core A-B Repeat Actions
  const handleSetPointA = useCallback(() => {
    const video = videoRef.current;
    const cur = video ? video.currentTime : currentTime;
    const curB = pointBValRef.current;

    // Rule: Setting A after B is prohibited
    if (curB !== null && cur >= curB) {
      onToast?.(`Point A (${formatTime(cur)}) must be before Point B (${formatTime(curB)})`);
      return;
    }

    setPointA(cur);
    pointAValRef.current = cur;
    onLoopChange?.(cur, curB);
    onToast?.(`Point A set at ${formatTime(cur)}`);
  }, [videoRef, currentTime, onToast, onLoopChange]);

  const handleClearPointA = useCallback(() => {
    setPointA(null);
    pointAValRef.current = null;
    onLoopChange?.(null, pointBValRef.current);
    onToast?.('Point A cleared');
  }, [onToast, onLoopChange]);

  const handleSetPointB = useCallback(() => {
    const video = videoRef.current;
    const cur = video ? video.currentTime : currentTime;
    const curA = pointAValRef.current;

    // Rule: Setting B before A is set is prohibited
    if (curA === null) {
      onToast?.('Please set Point A first with [');
      return;
    }

    // Rule: Setting B before/at A is prohibited
    if (cur <= curA) {
      onToast?.(`Point B (${formatTime(cur)}) must be after Point A (${formatTime(curA)})`);
      return;
    }

    setPointB(cur);
    pointBValRef.current = cur;
    onLoopChange?.(curA, cur);
    onToast?.(`Point B set at ${formatTime(cur)} (A–B Loop Active)`);
  }, [videoRef, currentTime, onToast, onLoopChange]);

  const handleClearPointB = useCallback(() => {
    setPointB(null);
    pointBValRef.current = null;
    onLoopChange?.(pointAValRef.current, null);
    onToast?.('Point B cleared');
  }, [onToast, onLoopChange]);

  const handleClearAllLoops = useCallback(() => {
    setPointA(null);
    setPointB(null);
    pointAValRef.current = null;
    pointBValRef.current = null;
    onLoopChange?.(null, null);
    onToast?.('A–B loop cleared');
  }, [onToast, onLoopChange]);

  const stepFrame = useCallback((direction: -1 | 1) => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    const frameDuration = 1 / 30; // standard 30fps stepping
    const target = Math.max(0, Math.min(video.duration || 0, video.currentTime + direction * frameDuration));

    const pA = pointAValRef.current;
    const pB = pointBValRef.current;
    if (pA !== null && pB !== null && (target < pA || target > pB)) {
      setPointA(null);
      setPointB(null);
      pointAValRef.current = null;
      pointBValRef.current = null;
      onLoopChange?.(null, null);
      onToast?.('A–B loop cleared (playback moved outside range)');
    }

    video.currentTime = target;
    setCurrentTime(target);
  }, [videoRef, onToast, onLoopChange]);

  const seekRelative = useCallback((seconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    const target = Math.max(0, Math.min(video.duration || 0, video.currentTime + seconds));

    const pA = pointAValRef.current;
    const pB = pointBValRef.current;
    if (pA !== null && pB !== null && (target < pA || target > pB)) {
      setPointA(null);
      setPointB(null);
      pointAValRef.current = null;
      pointBValRef.current = null;
      onLoopChange?.(null, null);
      onToast?.('A–B loop cleared (playback moved outside range)');
    }

    video.currentTime = target;
    setCurrentTime(target);
  }, [videoRef, onToast, onLoopChange]);

  // Global keyboard shortcuts for video (Space, Arrows, [, ], \)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is editing text or in an input/textarea
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      ) {
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      const video = videoRef.current;
      if (!video) return;

      if (e.code === 'Space') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (video.paused) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      } else if (e.code === 'BracketLeft') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.shiftKey) {
          handleClearPointA();
        } else {
          handleSetPointA();
        }
      } else if (e.code === 'BracketRight') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.shiftKey) {
          handleClearPointB();
        } else {
          handleSetPointB();
        }
      } else if (e.code === 'Backslash') {
        e.preventDefault();
        e.stopImmediatePropagation();
        handleClearAllLoops();
      } else if (e.code === 'ArrowLeft') {
        e.stopImmediatePropagation();
        if (e.shiftKey) {
          // Frame back (1/30 sec)
          e.preventDefault();
          stepFrame(-1);
        } else {
          // 5s back
          e.preventDefault();
          seekRelative(-5);
        }
      } else if (e.code === 'ArrowRight') {
        e.stopImmediatePropagation();
        if (e.shiftKey) {
          // Frame forward (1/30 sec)
          e.preventDefault();
          stepFrame(1);
        } else {
          // 5s forward
          e.preventDefault();
          seekRelative(5);
        }
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        e.stopImmediatePropagation();
        video.muted = !video.muted;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    videoRef,
    stepFrame,
    seekRelative,
    handleSetPointA,
    handleClearPointA,
    handleSetPointB,
    handleClearPointB,
    handleClearAllLoops,
  ]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [videoRef]);

  const computeScrubTime = useCallback(
    (clientX: number) => {
      if (!scrubberRef.current || duration <= 0) return 0;
      const rect = scrubberRef.current.getBoundingClientRect();
      if (rect.width <= 0) return 0;
      const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return pos * duration;
    },
    [duration]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return; // Primary mouse button or touch only
    e.preventDefault();
    e.stopPropagation();

    const video = videoRef.current;
    if (!video) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    wasPlayingRef.current = !video.paused;
    if (!video.paused) {
      video.pause();
    }

    isScrubbingRef.current = true;
    setIsScrubbing(true);

    const targetTime = computeScrubTime(e.clientX);

    const pA = pointAValRef.current;
    const pB = pointBValRef.current;
    if (pA !== null && pB !== null && (targetTime < pA || targetTime > pB)) {
      setPointA(null);
      setPointB(null);
      pointAValRef.current = null;
      pointBValRef.current = null;
      onLoopChange?.(null, null);
      onToast?.('A–B loop cleared (playback moved outside range)');
    }

    video.currentTime = targetTime;
    setCurrentTime(targetTime);

    if (duration > 0) {
      setHoverPosPercent((targetTime / duration) * 100);
      setHoverTime(targetTime);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isScrubbingRef.current) {
      e.preventDefault();
      const video = videoRef.current;
      if (!video) return;
      const targetTime = computeScrubTime(e.clientX);

      const pA = pointAValRef.current;
      const pB = pointBValRef.current;
      if (pA !== null && pB !== null && (targetTime < pA || targetTime > pB)) {
        setPointA(null);
        setPointB(null);
        pointAValRef.current = null;
        pointBValRef.current = null;
        onLoopChange?.(null, null);
        onToast?.('A–B loop cleared (playback moved outside range)');
      }

      video.currentTime = targetTime;
      setCurrentTime(targetTime);
      if (duration > 0) {
        setHoverPosPercent((targetTime / duration) * 100);
        setHoverTime(targetTime);
      }
    } else {
      if (!scrubberRef.current || duration <= 0) return;
      const rect = scrubberRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      setHoverPosPercent(pos * 100);
      setHoverTime(pos * duration);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isScrubbingRef.current) {
      e.preventDefault();
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }

      isScrubbingRef.current = false;
      setIsScrubbing(false);
      setHoverTime(null);

      const video = videoRef.current;
      if (video && wasPlayingRef.current) {
        video.play().catch(() => {});
      }
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isScrubbingRef.current) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      isScrubbingRef.current = false;
      setIsScrubbing(false);
      setHoverTime(null);

      const video = videoRef.current;
      if (video && wasPlayingRef.current) {
        video.play().catch(() => {});
      }
    }
  };

  const handlePointerLeave = () => {
    if (!isScrubbingRef.current) {
      setHoverTime(null);
    }
  };

  // Global window pointer up fallback
  useEffect(() => {
    const handleGlobalPointerUp = () => {
      if (isScrubbingRef.current) {
        isScrubbingRef.current = false;
        setIsScrubbing(false);
        setHoverTime(null);
        const video = videoRef.current;
        if (video && wasPlayingRef.current) {
          video.play().catch(() => {});
        }
      }
    };
    window.addEventListener('pointerup', handleGlobalPointerUp);
    window.addEventListener('pointercancel', handleGlobalPointerUp);
    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      window.removeEventListener('pointercancel', handleGlobalPointerUp);
    };
  }, [videoRef]);

  const handleSpeedSelect = (rate: number) => {
    const video = videoRef.current;
    if (video) {
      video.playbackRate = rate;
      setPlaybackRate(rate);
    }
    setSpeedMenuOpen(false);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (video) {
      video.muted = !video.muted;
      setIsMuted(video.muted);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    const video = videoRef.current;
    if (video) {
      video.volume = val;
      video.muted = false;
      setVolume(val);
      setIsMuted(false);
    }
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const isLoopActive = pointA !== null && pointB !== null && pointB > pointA;
  const aPercent = pointA !== null && duration > 0 ? (pointA / duration) * 100 : null;
  const bPercent = pointB !== null && duration > 0 ? (pointB / duration) * 100 : null;

  return (
    <div
      id="video-player-hud"
      className={`fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-[105] flex flex-col items-center select-none transition-all duration-300 ease-in-out ${
        uiVisible ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto' : 'opacity-0 translate-y-12 scale-95 pointer-events-none'
      }`}
      style={{ width: 'min(96vw, 680px)' }}
    >
      {/* Bookmarks Flyout Drawer */}
      {isDrawerOpen && (
        <div className="w-full mb-2 bg-[#1C1C1E]/95 backdrop-blur-2xl border border-white/10 rounded-2xl p-3 shadow-2xl text-white">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Bookmark size={15} className="text-amber-400" />
              <span className="text-xs font-semibold tracking-wide uppercase text-white/90">
                Keyframe Bookmarks ({bookmarks.length})
              </span>
            </div>
            <button
              onClick={handleCloseDrawer}
              className="text-xs text-white/50 hover:text-white px-2 py-0.5 rounded cursor-pointer"
            >
              Close
            </button>
          </div>

          {bookmarks.length === 0 ? (
            <p className="text-xs text-white/50 py-3 text-center">
              No bookmarks yet. Right-click the video and select &ldquo;Pin Frame&rdquo; to add keyframes.
            </p>
          ) : (
            <div className="flex gap-2 overflow-x-auto py-1 scrollbar-thin">
              {bookmarks.map((bm, index) => (
                <div
                  key={bm.id}
                  onClick={() => {
                    if (videoRef.current) {
                      videoRef.current.currentTime = bm.timestamp;
                    }
                    onSelectBookmark(bm);
                  }}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-amber-500/20 hover:border-amber-500/40 border border-transparent cursor-pointer transition-all shrink-0"
                >
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  <span className="text-xs font-mono font-medium">{formatTime(bm.timestamp)}</span>
                  <span className="text-xs text-white/70 max-w-[100px] truncate">
                    {bm.label || `Marker ${index + 1}`}
                  </span>
                  {onDeleteBookmark && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteBookmark(bm.id);
                      }}
                      className="text-white/40 hover:text-red-400 text-xs ml-1"
                      title="Delete bookmark"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Glass HUD Container */}
      <div className="w-full bg-[#1A1A1E]/90 hover:bg-[#1A1A1E]/95 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl px-4 py-3 flex flex-col gap-2 transition-all">
        {/* Scrubber Timeline Bar */}
        <div
          ref={scrubberRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onPointerLeave={handlePointerLeave}
          className="relative w-full h-5 flex items-center cursor-pointer group py-1 touch-none select-none"
        >
          {/* Track Background */}
          <div className="w-full h-1.5 group-hover:h-2 group-active:h-2 bg-white/20 rounded-full overflow-hidden relative transition-all">
            {/* A-B Loop Range Band Highlight */}
            {aPercent !== null && bPercent !== null && (
              <div
                className="absolute top-0 bottom-0 bg-amber-400/40 border-x border-amber-300 pointer-events-none z-0"
                style={{
                  left: `${Math.min(100, Math.max(0, aPercent))}%`,
                  width: `${Math.min(100, Math.max(0, bPercent - aPercent))}%`,
                }}
              />
            )}

            {/* Played Fill */}
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full relative z-[1]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Point A Marker Pin along Scrubber */}
          {aPercent !== null && (
            <div
              className="absolute -top-3.5 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center transition-all"
              style={{ left: `${Math.min(100, Math.max(0, aPercent))}%` }}
            >
              <span className="px-1 py-0.2 text-[9px] font-bold font-mono bg-amber-500 text-black rounded shadow-sm">
                A
              </span>
              <div className="w-0.5 h-3 bg-amber-500" />
            </div>
          )}

          {/* Point B Marker Pin along Scrubber */}
          {bPercent !== null && (
            <div
              className="absolute -top-3.5 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center transition-all"
              style={{ left: `${Math.min(100, Math.max(0, bPercent))}%` }}
            >
              <span className="px-1 py-0.2 text-[9px] font-bold font-mono bg-amber-500 text-black rounded shadow-sm">
                B
              </span>
              <div className="w-0.5 h-3 bg-amber-500" />
            </div>
          )}

          {/* Scrubber Thumb Knob (Playhead) */}
          <div
            className={`absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full shadow-lg pointer-events-none transition-transform z-20 ${
              isScrubbing
                ? 'scale-150 bg-amber-300 ring-4 ring-amber-400/40'
                : 'bg-white group-hover:scale-125'
            }`}
            style={{ left: `calc(${progressPercent}% - 7px)` }}
          />

          {/* Keyframe Bookmark Pins along scrubber */}
          {duration > 0 &&
            bookmarks.map((bm) => {
              const pinPct = (bm.timestamp / duration) * 100;
              return (
                <div
                  key={bm.id}
                  title={`Bookmark at ${formatTime(bm.timestamp)}: ${bm.label || 'Keyframe'}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (videoRef.current) {
                      videoRef.current.currentTime = bm.timestamp;
                    }
                    onSelectBookmark(bm);
                  }}
                  className="absolute top-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-amber-300 border border-black shadow hover:scale-150 transition-transform cursor-pointer z-10"
                  style={{ left: `calc(${pinPct}% - 4px)` }}
                />
              );
            })}

          {/* Hover Timecode Tooltip */}
          {hoverTime !== null && (
            <div
              className="absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded bg-black/85 text-[11px] font-mono text-white pointer-events-none shadow-lg border border-white/10"
              style={{ left: `${hoverPosPercent}%` }}
            >
              {formatTime(hoverTime)}
            </div>
          )}
        </div>

        {/* Lower Controls Row */}
        <div className="flex items-center justify-between gap-2 text-white">
          {/* Left: Playback, Relative Seek & A-B Repeat Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
            <button
              onClick={togglePlay}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-black flex items-center justify-center transition-all cursor-pointer shadow-md font-semibold shrink-0"
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            >
              {isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="ml-0.5" />}
            </button>

            <button
              onClick={() => seekRelative(-5)}
              className="w-8 h-8 rounded-lg text-white/80 hover:text-white hover:bg-white/10 active:scale-95 flex items-center justify-center transition-all cursor-pointer shrink-0"
              title="Rewind 5s (Left Arrow)"
            >
              <RotateCcw size={15} />
            </button>

            <button
              onClick={() => seekRelative(5)}
              className="w-8 h-8 rounded-lg text-white/80 hover:text-white hover:bg-white/10 active:scale-95 flex items-center justify-center transition-all cursor-pointer shrink-0"
              title="Forward 5s (Right Arrow)"
            >
              <RotateCw size={15} />
            </button>

            <div className="w-px h-5 bg-white/15 mx-0.5 shrink-0 hidden sm:block" />

            {/* A-B Button Controls Group */}
            <div className="flex items-center gap-1 shrink-0">
              {/* Set / Clear Point A Button */}
              <button
                type="button"
                onClick={pointA !== null ? handleClearPointA : handleSetPointA}
                title={pointA !== null ? `Clear Point A (${formatTime(pointA)}) [Shift+[]` : 'Set Point A ([)'}
                className={`px-2 py-1 text-xs font-mono font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                  pointA !== null
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-xs'
                    : 'border-white/20 text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                <span>[A</span>
                {pointA !== null && <span className="text-[10px] hidden sm:inline">{formatTime(pointA)}</span>}
              </button>

              {/* Set / Clear Point B Button */}
              <button
                type="button"
                onClick={pointB !== null ? handleClearPointB : handleSetPointB}
                title={pointB !== null ? `Clear Point B (${formatTime(pointB)}) [Shift+]]` : 'Set Point B (])'}
                className={`px-2 py-1 text-xs font-mono font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                  pointB !== null
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-xs'
                    : 'border-white/20 text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                {pointB !== null && <span className="text-[10px] hidden sm:inline">{formatTime(pointB)}</span>}
                <span>B]</span>
              </button>

              {/* Active Loop Clear / Status Pill */}
              {isLoopActive && (
                <button
                  type="button"
                  onClick={handleClearAllLoops}
                  title="Clear A–B Repeat Loop (\)"
                  className="px-1.5 py-1 text-[10px] font-medium bg-amber-500 text-black rounded-lg hover:bg-amber-400 active:scale-95 transition-all flex items-center gap-1 shadow-xs cursor-pointer shrink-0 font-mono"
                >
                  <Repeat size={12} />
                  <span className="hidden md:inline">Loop</span>
                  <X size={12} />
                </button>
              )}
            </div>

            {/* Timecode */}
            <div className="text-xs font-mono text-white/80 ml-1 tracking-tight select-none whitespace-nowrap">
              <span>{formatTime(currentTime)}</span>
              <span className="text-white/40 mx-1">/</span>
              <span className="text-white/60">{formatTime(duration)}</span>
            </div>
          </div>

          {/* Center: Title / Status */}
          {videoTitle && (
            <div className="hidden lg:block max-w-[140px] md:max-w-[180px] truncate text-xs text-white/60 text-center font-medium">
              {videoTitle}
            </div>
          )}

          {/* Right: Speed & Volume */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Speed Selector */}
            <div className="relative">
              <button
                onClick={() => setSpeedMenuOpen(!speedMenuOpen)}
                className="px-2 py-1 rounded-lg text-xs font-mono font-medium text-white/80 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                title="Playback Speed"
              >
                {playbackRate}x
              </button>

              {speedMenuOpen && (
                <div className="absolute bottom-9 right-0 bg-[#252528] border border-white/15 rounded-xl shadow-2xl p-1 flex flex-col gap-0.5 z-20 min-w-[70px]">
                  {SPEED_PRESETS.map((rate) => (
                    <button
                      key={rate}
                      onClick={() => handleSpeedSelect(rate)}
                      className={`px-2 py-1 text-xs font-mono text-left rounded-md cursor-pointer transition-colors ${
                        playbackRate === rate
                          ? 'bg-amber-500 text-black font-semibold'
                          : 'text-white/80 hover:bg-white/10'
                      }`}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Volume Control */}
            <div className="flex items-center gap-1 group">
              <button
                onClick={toggleMute}
                className="w-7 h-7 rounded-lg text-white/80 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
                title="Mute / Unmute (M)"
              >
                {isMuted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="w-12 sm:w-16 h-1 accent-amber-400 bg-white/20 rounded-lg cursor-pointer opacity-70 group-hover:opacity-100 transition-opacity"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(VideoPlayerHud);
