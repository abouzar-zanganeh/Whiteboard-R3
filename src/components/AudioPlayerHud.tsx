import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  Volume2,
  X,
  RotateCcw,
  RotateCw,
  Repeat,
  Sparkles,
  Download,
  AudioLines,
} from 'lucide-react';
import { type PdfAudioAttachment, downloadAudioAttachment } from '../utils/pdfAudio';
import { AudioWaveform } from './AudioWaveform';
import { getPlayableAudioBlob } from '../utils/audioPeaks';

interface AudioPlayerHudProps {
  key?: React.Key;
  attachment: PdfAudioAttachment;
  initialTime?: number;
  initialVolume?: number;
  initialIsPlaying?: boolean;
  initialLoopA?: number | null;
  initialLoopB?: number | null;
  onSessionUpdate?: (session: {
    currentTime: number;
    duration: number;
    volume: number;
    isPlaying: boolean;
    loopA?: number | null;
    loopB?: number | null;
  }) => void;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function AudioPlayerHud({
  attachment,
  initialTime = 0,
  initialVolume = 1.0,
  initialIsPlaying = true,
  initialLoopA = null,
  initialLoopB = null,
  onSessionUpdate,
  onClose,
  onToast,
}: AudioPlayerHudProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialTime);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(initialVolume);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [showWaveform, setShowWaveform] = useState(false);

  // A-B Repeat state
  const [pointA, setPointA] = useState<number | null>(initialLoopA ?? null);
  const [pointB, setPointB] = useState<number | null>(initialLoopB ?? null);

  const isSeekingRef = useRef(false);
  isSeekingRef.current = isSeeking;

  // Direct DOM refs for 60/120fps smooth playhead animation without React reconciler overhead
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const playheadThumbRef = useRef<HTMLDivElement | null>(null);
  const rangeInputRef = useRef<HTMLInputElement | null>(null);
  const timeDisplayRef = useRef<HTMLDivElement | null>(null);

  const handleSeekingStateChange = useCallback((seeking: boolean) => {
    isSeekingRef.current = seeking;
    setIsSeeking(seeking);
  }, []);

  // Refs for access inside non-reactive animation frames and event listeners
  const pointAValRef = useRef<number | null>(initialLoopA ?? null);
  const pointBValRef = useRef<number | null>(initialLoopB ?? null);
  const currentTimeValRef = useRef<number>(initialTime);
  const isPlayingValRef = useRef<boolean>(false);
  const durationValRef = useRef<number>(0);
  const playbackRateValRef = useRef<number>(1.0);
  const volumeValRef = useRef<number>(initialVolume);
  const intendedPlayingRef = useRef<boolean>(initialIsPlaying);

  pointAValRef.current = pointA;
  pointBValRef.current = pointB;
  currentTimeValRef.current = currentTime;
  isPlayingValRef.current = isPlaying;
  durationValRef.current = duration;
  playbackRateValRef.current = playbackRate;
  volumeValRef.current = volume;

  const currentBlobUrlRef = useRef<string | null>(null);
  const onSessionUpdateRef = useRef(onSessionUpdate);
  onSessionUpdateRef.current = onSessionUpdate;

  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  const showToast = useCallback((msg: string) => {
    onToastRef.current?.(msg);
  }, []);

  // Active play promise tracking to avoid unhandled rejections during pause()
  const activePlayPromiseRef = useRef<Promise<void> | null>(null);

  // Emit session update to parent
  const syncSession = useCallback(
    (curTime: number, dur: number, vol: number, playing: boolean, pA: number | null, pB: number | null) => {
      onSessionUpdateRef.current?.({
        currentTime: curTime,
        duration: dur,
        volume: vol,
        isPlaying: playing,
        loopA: pA,
        loopB: pB,
      });
    },
    []
  );

  // High-precision RAF loop for 60/120fps playhead animation and A-B repeat enforcement
  useEffect(() => {
    let animId: number;
    let lastDisplayedSec = -1;

    const renderLoop = () => {
      const audio = audioRef.current;
      if (audio && !audio.paused && !isSeekingRef.current) {
        const cur = audio.currentTime;
        const pA = pointAValRef.current;
        const pB = pointBValRef.current;

        // A-B Repeat Loop Boundary Check
        if (pA !== null && pB !== null && pB > pA) {
          if (cur >= pB) {
            audio.currentTime = pA;
            setCurrentTime(pA);
            currentTimeValRef.current = pA;
          }
        }

        const dur = durationValRef.current || audio.duration || 0;
        const pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;

        if (progressFillRef.current) {
          progressFillRef.current.style.width = `${pct}%`;
        }
        if (playheadThumbRef.current) {
          playheadThumbRef.current.style.left = `${pct}%`;
        }
        if (rangeInputRef.current) {
          rangeInputRef.current.value = String(cur);
        }

        const curSec = Math.floor(cur);
        if (curSec !== lastDisplayedSec) {
          lastDisplayedSec = curSec;
          if (timeDisplayRef.current) {
            timeDisplayRef.current.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
          }
        }
      }
      animId = requestAnimationFrame(renderLoop);
    };

    animId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Setup sample-accurate audio stream from attachment Uint8Array
  useEffect(() => {
    if (!attachment.data || attachment.data.byteLength === 0) {
      return;
    }

    let isDisposed = false;
    let localAudio: HTMLAudioElement | null = null;
    let localBlobUrl: string | null = null;
    let localPromise: Promise<void> | null = null;

    // Retrieve normalized uncompressed WAV buffer (eliminates Chromium VBR MP3 demuxer silence skipping)
    getPlayableAudioBlob(attachment.id, attachment.data, attachment.mimeType, attachment.filename)
      .then(({ blob, duration: exactDuration }) => {
        if (isDisposed) return;

        if (exactDuration && exactDuration > 0) {
          setDuration(exactDuration);
          durationValRef.current = exactDuration;
        }

        // Revoke previous blob URL if any
        if (currentBlobUrlRef.current) {
          URL.revokeObjectURL(currentBlobUrlRef.current);
          currentBlobUrlRef.current = null;
        }

        const url = URL.createObjectURL(blob);
        localBlobUrl = url;
        currentBlobUrlRef.current = url;

        const audio = new Audio(url);
        localAudio = audio;
        audioRef.current = audio;
        audio.playbackRate = playbackRateValRef.current;
        audio.volume = volumeValRef.current;

        let hasRestoredPosition = false;

        const handleLoadedMetadata = () => {
          if (audio.duration && !isNaN(audio.duration)) {
            setDuration(audio.duration);
            durationValRef.current = audio.duration;
          } else if (exactDuration && exactDuration > 0) {
            setDuration(exactDuration);
            durationValRef.current = exactDuration;
          }
          if (!hasRestoredPosition && initialTime > 0) {
            hasRestoredPosition = true;
            const effectiveDur = audio.duration && !isNaN(audio.duration) ? audio.duration : exactDuration;
            if (effectiveDur && initialTime < effectiveDur) {
              audio.currentTime = initialTime;
              setCurrentTime(initialTime);
            }
          }
          syncSession(
            audio.currentTime,
            durationValRef.current,
            audio.volume,
            !audio.paused,
            pointAValRef.current,
            pointBValRef.current
          );
        };

        const handleTimeUpdate = () => {
          if (!isSeeking) {
            const cur = audio.currentTime;
            const pA = pointAValRef.current;
            const pB = pointBValRef.current;

            // In case timeupdate triggers right past Point B
            if (pA !== null && pB !== null && pB > pA && cur >= pB) {
              audio.currentTime = pA;
              setCurrentTime(pA);
              syncSession(pA, durationValRef.current, audio.volume, !audio.paused, pA, pB);
              return;
            }

            setCurrentTime(cur);
            syncSession(cur, durationValRef.current, audio.volume, !audio.paused, pA, pB);
          }
        };

        const handleEnded = () => {
          const pA = pointAValRef.current;
          const pB = pointBValRef.current;
          if (pA !== null && pB !== null && pB > pA) {
            // If looping, loop back to Point A
            audio.currentTime = pA;
            audio.play().catch(() => {});
            setCurrentTime(pA);
            currentTimeValRef.current = pA;
            setIsPlaying(true);
            syncSession(pA, durationValRef.current, audio.volume, true, pA, pB);
          } else {
            // Reset to zero upon track completion
            audio.currentTime = 0;
            setCurrentTime(0);
            currentTimeValRef.current = 0;
            setIsPlaying(false);
            if (progressFillRef.current) progressFillRef.current.style.width = '0%';
            if (playheadThumbRef.current) playheadThumbRef.current.style.left = '0%';
            if (rangeInputRef.current) rangeInputRef.current.value = '0';
            if (timeDisplayRef.current) {
              timeDisplayRef.current.textContent = `00:00 / ${formatTime(durationValRef.current)}`;
            }
            syncSession(0, durationValRef.current, audio.volume, false, pA, pB);
          }
        };

        const handlePlay = () => {
          setIsPlaying(true);
          syncSession(
            audio.currentTime,
            durationValRef.current,
            audio.volume,
            true,
            pointAValRef.current,
            pointBValRef.current
          );
        };

        const handlePause = () => {
          setIsPlaying(false);
          const cur = audio.currentTime;
          setCurrentTime(cur);
          currentTimeValRef.current = cur;
          const dur = durationValRef.current || audio.duration || 0;
          const pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
          if (progressFillRef.current) progressFillRef.current.style.width = `${pct}%`;
          if (playheadThumbRef.current) playheadThumbRef.current.style.left = `${pct}%`;
          if (rangeInputRef.current) rangeInputRef.current.value = String(cur);
          if (timeDisplayRef.current) {
            timeDisplayRef.current.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
          }
          syncSession(
            audio.currentTime,
            durationValRef.current,
            audio.volume,
            false,
            pointAValRef.current,
            pointBValRef.current
          );
        };

        // Guard against any external browser extensions altering playback speed during silence
        const handleRateChange = () => {
          if (audio.playbackRate !== playbackRateValRef.current) {
            audio.playbackRate = playbackRateValRef.current;
          }
        };

        audio.addEventListener('loadedmetadata', handleLoadedMetadata);
        audio.addEventListener('durationchange', handleLoadedMetadata);
        audio.addEventListener('timeupdate', handleTimeUpdate);
        audio.addEventListener('ended', handleEnded);
        audio.addEventListener('play', handlePlay);
        audio.addEventListener('pause', handlePause);
        audio.addEventListener('ratechange', handleRateChange);

        // Initial play or restore paused playhead
        if (intendedPlayingRef.current) {
          const promise = audio.play();
          if (promise !== undefined && promise !== null) {
            activePlayPromiseRef.current = promise;
            localPromise = promise;
            promise
              .then(() => {
                activePlayPromiseRef.current = null;
                setIsPlaying(true);
              })
              .catch(() => {
                activePlayPromiseRef.current = null;
                setIsPlaying(false);
              });
          }
        } else {
          setIsPlaying(false);
        }
      })
      .catch((err) => {
        console.error('Failed to prepare audio stream:', err);
      });

    return () => {
      isDisposed = true;
      const currentAudio = localAudio || audioRef.current;
      const currentPromise = activePlayPromiseRef.current || localPromise;
      const urlToRevoke = localBlobUrl || currentBlobUrlRef.current;

      // Pause playback safely and release media stream asynchronously without blocking
      if (currentAudio) {
        const releaseAudio = () => {
          try {
            currentAudio.pause();
            currentAudio.src = '';
          } catch {}
        };

        if (currentPromise) {
          currentPromise.then(releaseAudio).catch(releaseAudio);
        } else {
          releaseAudio();
        }
      }

      if (audioRef.current === currentAudio) {
        audioRef.current = null;
      }

      // Revoke Blob Object URL
      if (urlToRevoke) {
        URL.revokeObjectURL(urlToRevoke);
        if (currentBlobUrlRef.current === urlToRevoke) {
          currentBlobUrlRef.current = null;
        }
      }
    };
  }, [attachment, initialTime, syncSession]);

  // Synchronize volume updates
  useEffect(() => {
    volumeValRef.current = volume;
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  // Synchronize playback rate
  useEffect(() => {
    playbackRateValRef.current = playbackRate;
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Play / Pause toggle with synchronized Promise tracking
  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) {
      intendedPlayingRef.current = !intendedPlayingRef.current;
      setIsPlaying(intendedPlayingRef.current);
      return;
    }

    if (!audio.paused) {
      intendedPlayingRef.current = false;
      if (activePlayPromiseRef.current) {
        activePlayPromiseRef.current
          .then(() => {
            audio.pause();
            setIsPlaying(false);
          })
          .catch(() => {
            audio.pause();
            setIsPlaying(false);
          });
      } else {
        audio.pause();
        setIsPlaying(false);
      }
    } else {
      intendedPlayingRef.current = true;
      const promise = audio.play();
      if (promise !== undefined && promise !== null) {
        activePlayPromiseRef.current = promise;
        promise
          .then(() => {
            activePlayPromiseRef.current = null;
            setIsPlaying(true);
          })
          .catch(() => {
            activePlayPromiseRef.current = null;
            setIsPlaying(false);
          });
      }
    }
  }, []);

  // Core A-B handlers with strict validation and toast feedback
  const handleSetPointA = useCallback(() => {
    const audio = audioRef.current;
    const cur = audio ? audio.currentTime : currentTimeValRef.current;
    const curB = pointBValRef.current;

    // Rule: Setting A after B is prohibited
    if (curB !== null && cur >= curB) {
      showToast(`Point A (${formatTime(cur)}) must be before Point B (${formatTime(curB)})`);
      return;
    }

    setPointA(cur);
    pointAValRef.current = cur;
    showToast(`Point A set at ${formatTime(cur)}`);
    syncSession(
      cur,
      durationValRef.current,
      volume,
      isPlayingValRef.current,
      cur,
      curB
    );
  }, [showToast, syncSession, volume]);

  const handleClearPointA = useCallback(() => {
    setPointA(null);
    pointAValRef.current = null;
    showToast('Point A cleared');
    syncSession(
      currentTimeValRef.current,
      durationValRef.current,
      volume,
      isPlayingValRef.current,
      null,
      pointBValRef.current
    );
  }, [showToast, syncSession, volume]);

  const handleSetPointB = useCallback(() => {
    const audio = audioRef.current;
    const cur = audio ? audio.currentTime : currentTimeValRef.current;
    const curA = pointAValRef.current;

    // Rule: Setting B before A is set is prohibited
    if (curA === null) {
      showToast('Please set Point A first with [');
      return;
    }

    // Rule: Setting B before/at A is prohibited
    if (cur <= curA) {
      showToast(`Point B (${formatTime(cur)}) must be after Point A (${formatTime(curA)})`);
      return;
    }

    setPointB(cur);
    pointBValRef.current = cur;
    showToast(`Point B set at ${formatTime(cur)} (A–B Loop Active)`);
    syncSession(
      cur,
      durationValRef.current,
      volume,
      isPlayingValRef.current,
      curA,
      cur
    );
  }, [showToast, syncSession, volume]);

  const handleClearPointB = useCallback(() => {
    setPointB(null);
    pointBValRef.current = null;
    showToast('Point B cleared');
    syncSession(
      currentTimeValRef.current,
      durationValRef.current,
      volume,
      isPlayingValRef.current,
      pointAValRef.current,
      null
    );
  }, [showToast, syncSession, volume]);

  const handleClearAllLoops = useCallback(() => {
    setPointA(null);
    setPointB(null);
    pointAValRef.current = null;
    pointBValRef.current = null;
    showToast('A–B loop cleared');
    syncSession(
      currentTimeValRef.current,
      durationValRef.current,
      volume,
      isPlayingValRef.current,
      null,
      null
    );
  }, [showToast, syncSession, volume]);

  // Jump backward / forward 5s with loop bounds checking
  const handleJumpTime = useCallback(
    (offsetSeconds: number) => {
      const audio = audioRef.current;
      const cur = audio ? audio.currentTime : currentTimeValRef.current;
      const maxDur = durationValRef.current > 0 ? durationValRef.current : 3600;
      const targetTime = Math.max(0, Math.min(maxDur, cur + offsetSeconds));

      const pA = pointAValRef.current;
      const pB = pointBValRef.current;
      let newPA = pA;
      let newPB = pB;

      // Rule: If moved outside A-B boundary, clear loop
      if (pA !== null && pB !== null && (targetTime < pA || targetTime > pB)) {
        setPointA(null);
        setPointB(null);
        pointAValRef.current = null;
        pointBValRef.current = null;
        newPA = null;
        newPB = null;
        showToast('A–B loop cleared (playback moved outside range)');
      }

      if (audio) {
        audio.currentTime = targetTime;
      }
      setCurrentTime(targetTime);
      currentTimeValRef.current = targetTime;
      const dur = durationValRef.current || (audio?.duration || 0);
      const pct = dur > 0 ? Math.min(100, Math.max(0, (targetTime / dur) * 100)) : 0;
      if (progressFillRef.current) {
        progressFillRef.current.style.width = `${pct}%`;
      }
      if (playheadThumbRef.current) {
        playheadThumbRef.current.style.left = `${pct}%`;
      }
      if (rangeInputRef.current) {
        rangeInputRef.current.value = String(targetTime);
      }
      if (timeDisplayRef.current) {
        timeDisplayRef.current.textContent = `${formatTime(targetTime)} / ${formatTime(dur)}`;
      }
      syncSession(
        targetTime,
        durationValRef.current,
        volume,
        isPlayingValRef.current,
        newPA,
        newPB
      );
    },
    [showToast, syncSession, volume]
  );

  // Keyboard Shortcuts: Space, [, Shift+[, ], Shift+], \, ArrowLeft, ArrowRight
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }

      // Spacebar: Play / Pause
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
        return;
      }

      // Set / Clear Point A: [ or Shift + [
      if (e.code === 'BracketLeft') {
        e.preventDefault();
        if (e.shiftKey) {
          handleClearPointA();
        } else {
          handleSetPointA();
        }
        return;
      }

      // Set / Clear Point B: ] or Shift + ]
      if (e.code === 'BracketRight') {
        e.preventDefault();
        if (e.shiftKey) {
          handleClearPointB();
        } else {
          handleSetPointB();
        }
        return;
      }

      // Clear A–B Repeat Loop: \
      if (e.code === 'Backslash') {
        e.preventDefault();
        e.stopImmediatePropagation();
        handleClearAllLoops();
        return;
      }

      // ArrowLeft: Step 5s backward
      if (e.code === 'ArrowLeft' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleJumpTime(-5);
        return;
      }

      // ArrowRight: Step 5s forward
      if (e.code === 'ArrowRight' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleJumpTime(5);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    togglePlayPause,
    handleSetPointA,
    handleClearPointA,
    handleSetPointB,
    handleClearPointB,
    handleClearAllLoops,
    handleJumpTime,
  ]);

  // Scrubber Seek change
  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    const pA = pointAValRef.current;
    const pB = pointBValRef.current;
    let newPA = pA;
    let newPB = pB;

    // Rule: Seeking outside active loop clears repeat
    if (pA !== null && pB !== null && (val < pA || val > pB)) {
      setPointA(null);
      setPointB(null);
      pointAValRef.current = null;
      pointBValRef.current = null;
      newPA = null;
      newPB = null;
      showToast('A–B loop cleared (playback moved outside range)');
    }

    setCurrentTime(val);
    currentTimeValRef.current = val;
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
    const dur = durationValRef.current || (audioRef.current?.duration || 0);
    const pct = dur > 0 ? Math.min(100, Math.max(0, (val / dur) * 100)) : 0;
    if (progressFillRef.current) {
      progressFillRef.current.style.width = `${pct}%`;
    }
    if (playheadThumbRef.current) {
      playheadThumbRef.current.style.left = `${pct}%`;
    }
    if (rangeInputRef.current) {
      rangeInputRef.current.value = String(val);
    }
    if (timeDisplayRef.current) {
      timeDisplayRef.current.textContent = `${formatTime(val)} / ${formatTime(dur)}`;
    }
    syncSession(
      val,
      duration || (audioRef.current?.duration || 0),
      volume,
      isPlaying,
      newPA,
      newPB
    );
  };

  // Waveform direct scrubber handler
  const handleWaveformSeek = (val: number) => {
    const pA = pointAValRef.current;
    const pB = pointBValRef.current;
    let newPA = pA;
    let newPB = pB;

    // Rule: Seeking outside active loop clears repeat
    if (pA !== null && pB !== null && (val < pA || val > pB)) {
      setPointA(null);
      setPointB(null);
      pointAValRef.current = null;
      pointBValRef.current = null;
      newPA = null;
      newPB = null;
      showToast('A–B loop cleared (playback moved outside range)');
    }

    setCurrentTime(val);
    currentTimeValRef.current = val;
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
    const dur = durationValRef.current || (audioRef.current?.duration || 0);
    const pct = dur > 0 ? Math.min(100, Math.max(0, (val / dur) * 100)) : 0;
    if (progressFillRef.current) {
      progressFillRef.current.style.width = `${pct}%`;
    }
    if (playheadThumbRef.current) {
      playheadThumbRef.current.style.left = `${pct}%`;
    }
    if (rangeInputRef.current) {
      rangeInputRef.current.value = String(val);
    }
    if (timeDisplayRef.current) {
      timeDisplayRef.current.textContent = `${formatTime(val)} / ${formatTime(dur)}`;
    }
    syncSession(
      val,
      duration || (audioRef.current?.duration || 0),
      volume,
      isPlaying,
      newPA,
      newPB
    );
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    syncSession(
      currentTime,
      duration,
      val,
      isPlaying,
      pointAValRef.current,
      pointBValRef.current
    );
  };

  const cyclePlaybackRate = () => {
    const rates = [0.75, 1.0, 1.25, 1.5, 2.0];
    const nextIdx = (rates.indexOf(playbackRate) + 1) % rates.length;
    const nextRate = rates[nextIdx] || 1.0;
    setPlaybackRate(nextRate);
    showToast(`Speed: ${nextRate}x`);
  };

  const handleClose = () => {
    const audio = audioRef.current;
    if (audio) {
      if (activePlayPromiseRef.current) {
        activePlayPromiseRef.current
          .then(() => {
            audio.pause();
          })
          .catch(() => {
            audio.pause();
          });
      } else {
        audio.pause();
      }
    }
    onClose();
  };

  const isLoopActive = pointA !== null && pointB !== null && pointB > pointA;
  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const aPercent = duration > 0 && pointA !== null ? (pointA / duration) * 100 : null;
  const bPercent = duration > 0 && pointB !== null ? (pointB / duration) * 100 : null;

  return (
    <div className="flex flex-col items-center gap-1.5 w-auto max-w-[min(900px,95vw)] select-none">
      {/* Primary Player HUD Toolbar */}
      <div
        className="pointer-events-auto flex items-center gap-1.5 sm:gap-2.5 bg-white/95 dark:bg-[#202023]/95 shadow-2xl border border-black/10 dark:border-white/10 rounded-2xl px-3 sm:px-4 py-2 backdrop-blur-md transition-[max-width,width] duration-200 select-none w-full"
        role="region"
        aria-label="Embedded Audio Player"
      >
      {/* Play / Pause Toggle Button */}
      <button
        type="button"
        onClick={togglePlayPause}
        title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
        className="w-8 h-8 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white transition-all shadow-md flex items-center justify-center cursor-pointer shrink-0"
        aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
      >
        {isPlaying ? (
          <Pause size={15} fill="currentColor" />
        ) : (
          <Play size={15} fill="currentColor" className="translate-x-0.5" />
        )}
      </button>

      {/* Jump 5s Backward */}
      <button
        type="button"
        onClick={() => handleJumpTime(-5)}
        title="Jump 5s Backward (←)"
        className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-600 dark:text-gray-300 transition-colors flex items-center justify-center cursor-pointer shrink-0"
        aria-label="Seek 5 seconds backward"
      >
        <RotateCcw size={15} />
      </button>

      {/* Jump 5s Forward */}
      <button
        type="button"
        onClick={() => handleJumpTime(5)}
        title="Jump 5s Forward (→)"
        className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-600 dark:text-gray-300 transition-colors flex items-center justify-center cursor-pointer shrink-0"
        aria-label="Seek 5 seconds forward"
      >
        <RotateCw size={15} />
      </button>

      {/* Time Elapsed / Duration Display */}
      <div
        ref={timeDisplayRef}
        className="text-xs font-mono font-medium text-gray-700 dark:text-gray-300 min-w-[76px] sm:min-w-[84px] text-center select-none shrink-0"
      >
        {formatTime(currentTime)} / {formatTime(duration)}
      </div>

      {/* Expanded Progress Scrubber with Loop Range Highlight & Marker Pins */}
      <div className="relative flex-1 flex items-center h-6 mx-1 min-w-[60px] sm:min-w-[100px]">
        {/* Custom Track Background */}
        <div className="absolute left-0 right-0 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden pointer-events-none">
          {/* Played Progress Fill */}
          <div
            ref={progressFillRef}
            className="h-full bg-blue-500/60 dark:bg-blue-500/50"
            style={!isPlaying ? { width: `${Math.min(100, Math.max(0, progressPercent))}%` } : undefined}
          />
        </div>

        {/* Active A-B Loop Range Highlight Overlay */}
        {aPercent !== null && bPercent !== null && bPercent > aPercent && (
          <div
            className="absolute h-2 bg-amber-500/40 dark:bg-amber-400/40 border-y border-amber-500/70 z-10 pointer-events-none rounded-sm transition-all"
            style={{
              left: `${Math.min(100, Math.max(0, aPercent))}%`,
              width: `${Math.min(100 - aPercent, Math.max(0, bPercent - aPercent))}%`,
            }}
          />
        )}

        {/* Point A Marker Pin */}
        {aPercent !== null && (
          <div
            className="absolute -top-3.5 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center transition-all"
            style={{ left: `${Math.min(100, Math.max(0, aPercent))}%` }}
          >
            <span className="px-1 py-0.2 text-[9px] font-bold font-mono bg-amber-500 text-white rounded shadow-sm">
              A
            </span>
            <div className="w-0.5 h-3 bg-amber-500" />
          </div>
        )}

        {/* Point B Marker Pin */}
        {bPercent !== null && (
          <div
            className="absolute -top-3.5 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center transition-all"
            style={{ left: `${Math.min(100, Math.max(0, bPercent))}%` }}
          >
            <span className="px-1 py-0.2 text-[9px] font-bold font-mono bg-amber-500 text-white rounded shadow-sm">
              B
            </span>
            <div className="w-0.5 h-3 bg-amber-500" />
          </div>
        )}

        {/* Interactive Range Input */}
        <input
          ref={rangeInputRef}
          type="range"
          min={0}
          max={duration > 0 ? duration : 100}
          step={0.05}
          value={currentTime}
          onChange={handleSeekChange}
          onMouseDown={() => handleSeekingStateChange(true)}
          onMouseUp={() => handleSeekingStateChange(false)}
          onTouchStart={() => handleSeekingStateChange(true)}
          onTouchEnd={() => handleSeekingStateChange(false)}
          className="w-full h-2 opacity-0 hover:opacity-10 focus:opacity-20 cursor-pointer z-30 accent-blue-600 dark:accent-blue-500"
          title="Seek playback position"
          aria-label="Seek playback position"
        />

        {/* Interactive Visible Playhead Thumb */}
        <div
          ref={playheadThumbRef}
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-blue-600 border-2 border-white dark:border-neutral-900 shadow-md pointer-events-none z-20 transition-transform hover:scale-125"
          style={!isPlaying ? { left: `${Math.min(100, Math.max(0, progressPercent))}%` } : undefined}
        />
      </div>

      {/* A-B Button Controls Group */}
      <div className="flex items-center gap-1 shrink-0">
        {/* Set / Clear Point A Button */}
        <button
          type="button"
          onClick={pointA !== null ? handleClearPointA : handleSetPointA}
          title={pointA !== null ? `Clear Point A (${formatTime(pointA)}) [Shift+[]` : 'Set Point A ([)'}
          className={`px-2 py-1 text-xs font-mono font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
            pointA !== null
              ? 'bg-amber-500/15 border-amber-500 text-amber-600 dark:text-amber-400 shadow-xs'
              : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-black/5 dark:hover:bg-white/5'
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
              ? 'bg-amber-500/15 border-amber-500 text-amber-600 dark:text-amber-400 shadow-xs'
              : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-black/5 dark:hover:bg-white/5'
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
            className="px-1.5 py-1 text-[10px] font-medium bg-amber-500 text-white rounded-lg hover:bg-amber-600 active:scale-95 transition-all flex items-center gap-1 shadow-xs cursor-pointer shrink-0"
          >
            <Repeat size={12} />
            <span className="hidden md:inline">Loop</span>
            <X size={12} />
          </button>
        )}
      </div>

      <div className="w-px h-5 bg-gray-200 dark:bg-gray-700 mx-0.5 shrink-0 hidden sm:block" />

      {/* Playback Rate Toggle */}
      <button
        type="button"
        onClick={cyclePlaybackRate}
        title="Toggle Playback Speed"
        className="text-xs font-mono font-semibold px-2 py-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 transition-colors cursor-pointer shrink-0 hidden sm:flex items-center"
      >
        {playbackRate}x
      </button>

      <div className="w-px h-5 bg-gray-200 dark:bg-gray-700 mx-0.5 shrink-0 hidden sm:block" />

      {/* Volume Slider */}
      <div className="flex items-center gap-1.5 shrink-0">
        <Volume2 size={16} className="text-gray-500 dark:text-gray-400 shrink-0" />
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={handleVolumeChange}
          className="w-12 sm:w-16 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-600 dark:accent-blue-500"
          title={`Volume: ${Math.round(volume * 100)}%`}
          aria-label="Volume slider"
        />
      </div>

      <div className="w-px h-5 bg-gray-200 dark:bg-gray-700 mx-0.5 shrink-0" />

      {/* Waveform Drawer Toggle Button */}
      <button
        type="button"
        onClick={() => {
          setShowWaveform((prev) => !prev);
          showToast(!showWaveform ? 'Waveform view enabled' : 'Waveform view hidden');
        }}
        title={showWaveform ? 'Hide Waveform' : 'Show Waveform'}
        aria-label={showWaveform ? 'Hide Waveform' : 'Show Waveform'}
        className={`p-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center shrink-0 ${
          showWaveform
            ? 'bg-blue-600/15 border-blue-500 text-blue-600 dark:text-blue-400 shadow-xs'
            : 'border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-black/5 dark:hover:bg-white/10'
        }`}
      >
        <AudioLines size={16} />
      </button>

      {/* Save / Download Audio Button */}
      <button
        type="button"
        onClick={() => {
          const ok = downloadAudioAttachment(attachment);
          if (ok) {
            showToast(attachment.filename ? `Saved audio: ${attachment.filename}` : 'Saved audio file');
          } else {
            showToast('Failed to save audio file');
          }
        }}
        title={attachment.filename ? `Save Audio (${attachment.filename})` : 'Save Audio File'}
        aria-label="Save Audio File"
        className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-500 hover:text-emerald-600 dark:text-gray-400 dark:hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
      >
        <Download size={16} />
      </button>

      {/* Close Button */}
      <button
        type="button"
        onClick={handleClose}
        title={attachment.filename ? `Close (${attachment.filename})` : 'Close Audio Player'}
        aria-label="Close Audio Player"
        className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 transition-colors cursor-pointer shrink-0"
      >
        <X size={16} />
      </button>
    </div>

    {/* Scrubbable Waveform Visualizer Drawer (Placed directly under HUD) */}
    {showWaveform && (
      <div className="pointer-events-auto w-full bg-white/95 dark:bg-[#202023]/95 shadow-2xl border border-black/10 dark:border-white/10 rounded-2xl p-2 sm:p-2.5 backdrop-blur-md transition-all duration-200 animate-in fade-in slide-in-from-top-1">
        <AudioWaveform
          attachment={attachment}
          currentTime={currentTime}
          duration={duration}
          pointA={pointA}
          pointB={pointB}
          onSeek={handleWaveformSeek}
          onSeekingStateChange={handleSeekingStateChange}
          audioRef={audioRef}
          isPlaying={isPlaying}
        />
      </div>
    )}
  </div>
  );
}
