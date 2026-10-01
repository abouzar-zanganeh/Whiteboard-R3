import React, { useState, useEffect } from 'react';
import { TimerManagerHook, PRESET_MINUTES, MAX_TIMERS } from '../hooks/useTimerManager';
import { CountdownTimer, StopwatchState } from '../types';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
  Bell,
  Volume2,
  Clock,
  Timer as TimerIcon,
  CheckCircle2,
  Edit2,
  ChevronUp,
  ChevronDown,
  Maximize2,
  Minimize2,
} from 'lucide-react';

interface TimerTabProps {
  key?: React.Key;
  timerManager: TimerManagerHook;
  isDark?: boolean;
}

// Format milliseconds to MM:SS or HH:MM:SS
function formatTime(ms: number) {
  const totalSeconds = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => n.toString().padStart(2, '0');

  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

// Format stopwatch milliseconds to MM:SS.ms (hundredths)
function formatStopwatchTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const hundredths = Math.floor((ms % 1000) / 10);

  const pad = (n: number) => n.toString().padStart(2, '0');

  return {
    time: `${pad(minutes)}:${pad(seconds)}`,
    fraction: `.${pad(hundredths)}`,
  };
}

// Individual Countdown Timer Card Component
function TimerCard({
  timer,
  canDelete,
  onStart,
  onPause,
  onReset,
  onDismiss,
  onDelete,
  onFullscreen,
  onUpdateLabel,
  onSetDuration,
  onAdjustDuration,
}: {
  key?: React.Key;
  timer: CountdownTimer;
  canDelete: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onDismiss: () => void;
  onDelete: () => void;
  onFullscreen: () => void;
  onUpdateLabel: (val: string) => void;
  onSetDuration: (ms: number) => void;
  onAdjustDuration: (deltaMs: number) => void;
}) {
  const [isEditingLabel, setIsEditingLabel] = useState(false);
  const [tempLabel, setTempLabel] = useState(timer.label);
  const [showManualPicker, setShowManualPicker] = useState(false);

  // Manual inputs
  const currentTotalSeconds = Math.floor(timer.durationMs / 1000);
  const [hoursInput, setHoursInput] = useState(Math.floor(currentTotalSeconds / 3600));
  const [minutesInput, setMinutesInput] = useState(Math.floor((currentTotalSeconds % 3600) / 60));
  const [secondsInput, setSecondsInput] = useState(currentTotalSeconds % 60);

  const formattedTime = formatTime(timer.remainingMs);
  const hasHours = formattedTime.length > 5;

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  // Progress fraction (1 when full, 0 when empty)
  const fraction = timer.durationMs > 0 ? Math.max(0, Math.min(1, timer.remainingMs / timer.durationMs)) : 0;
  // Stroke dashoffset: at 1, offset is 0; at 0, offset is circumference
  const strokeDashoffset = circumference * (1 - fraction);

  const isRinging = timer.status === 'ringing';
  const isRunning = timer.status === 'running';
  const isPaused = timer.status === 'paused';
  const isIdle = timer.status === 'idle';

  const handleApplyManual = () => {
    const totalMs = (hoursInput * 3600 + minutesInput * 60 + secondsInput) * 1000;
    if (totalMs > 0) {
      onSetDuration(totalMs);
      setShowManualPicker(false);
    }
  };

  const handleOpenExactTime = () => {
    if (isRinging) return;
    if (showManualPicker) {
      setShowManualPicker(false);
      return;
    }
    if (isRunning) {
      onPause();
    }
    const s = Math.floor(timer.durationMs / 1000);
    setHoursInput(Math.floor(s / 3600));
    setMinutesInput(Math.floor((s % 3600) / 60));
    setSecondsInput(s % 60);
    setShowManualPicker(true);
  };

  return (
    <div
      className={`relative flex flex-col justify-between p-5 rounded-2xl border transition-all duration-300 backdrop-blur-xl w-full max-w-[340px] sm:w-[340px] ${
        isRinging
          ? 'bg-amber-500/15 dark:bg-amber-950/40 border-amber-500/60 shadow-xl shadow-amber-500/10 ring-2 ring-amber-500/40 animate-pulse'
          : isRunning
          ? 'bg-white/95 dark:bg-[#202023]/95 border-orange-500/40 shadow-lg shadow-orange-500/5'
          : 'bg-white/90 dark:bg-[#1E1E21]/90 border-gray-200/80 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20 shadow-md'
      }`}
    >
      {/* Header: Label & Delete */}
      <div className="flex items-center justify-between gap-2 mb-3">
        {isEditingLabel ? (
          <div className="flex items-center gap-1.5 flex-1">
            <input
              type="text"
              value={tempLabel}
              onChange={(e) => setTempLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onUpdateLabel(tempLabel.trim() || timer.label);
                  setIsEditingLabel(false);
                } else if (e.key === 'Escape') {
                  setTempLabel(timer.label);
                  setIsEditingLabel(false);
                }
              }}
              autoFocus
              className="text-sm font-semibold px-2 py-0.5 rounded-lg border border-orange-500/60 bg-white dark:bg-black/40 text-gray-900 dark:text-gray-100 outline-none w-full"
            />
            <button
              onClick={() => {
                onUpdateLabel(tempLabel.trim() || timer.label);
                setIsEditingLabel(false);
              }}
              className="p-1 rounded text-orange-600 dark:text-orange-400 hover:bg-orange-500/10 cursor-pointer"
              title="Save label"
            >
              <CheckCircle2 size={16} />
            </button>
          </div>
        ) : (
          <div
            onClick={() => {
              setTempLabel(timer.label);
              setIsEditingLabel(true);
            }}
            className="group flex items-center gap-1.5 cursor-pointer max-w-[200px]"
            title="Click to rename timer"
          >
            <span className="text-sm font-semibold text-gray-800 dark:text-gray-100 truncate">
              {timer.label}
            </span>
            <Edit2 size={12} className="text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        )}

        <div className="flex items-center gap-1">
          <button
            onClick={onFullscreen}
            className="p-1.5 rounded-lg text-gray-400 hover:text-orange-500 hover:bg-orange-500/10 dark:hover:text-orange-400 transition-colors cursor-pointer"
            title="Minimal Fullscreen mode"
            aria-label="Enter minimal fullscreen"
          >
            <Maximize2 size={14} />
          </button>
          {canDelete && (
            <button
              onClick={onDelete}
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
              title="Delete timer"
              aria-label="Delete timer"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Main Circular Progress Ring and Digital Display */}
      <div className="relative flex flex-col items-center justify-center py-2">
        <div className="relative w-40 h-40 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 160 160">
            {/* Background Track */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              stroke="currentColor"
              strokeWidth="6"
              fill="transparent"
              className="text-gray-200 dark:text-gray-800"
            />
            {/* Depleting Progress Ring */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              stroke="currentColor"
              strokeWidth="6"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              className={`transition-[stroke-dashoffset] duration-200 ${
                isRinging
                  ? 'text-amber-500'
                  : isPaused
                  ? 'text-orange-400/50'
                  : 'text-orange-500'
              }`}
            />
          </svg>

          {/* Tabular Readout inside Circle */}
          <div className="absolute inset-0 flex flex-col items-center justify-center select-none px-3 text-center">
            <button
              type="button"
              onClick={handleOpenExactTime}
              disabled={isRinging}
              className={`group/digits font-mono font-bold [font-variant-numeric:tabular-nums] rounded-xl px-2.5 py-1 transition-all duration-200 cursor-pointer ${
                hasHours
                  ? 'text-[21px] tracking-tight leading-none'
                  : 'text-3xl tracking-tight'
              } ${
                isRinging
                  ? 'text-amber-500 cursor-default'
                  : 'text-gray-900 dark:text-white hover:text-orange-600 dark:hover:text-orange-400 hover:bg-orange-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50'
              }`}
              title={isRinging ? undefined : 'Click to set exact time'}
              aria-label="Set exact timer duration"
            >
              {formattedTime}
            </button>
            {isRinging && (
              <span className="text-[11px] font-medium tracking-wide uppercase mt-0.5 text-amber-500 animate-pulse">
                Alarm Ringing
              </span>
            )}
          </div>
        </div>

        {/* Ringing Alarm Action */}
        {isRinging && (
          <div className="mt-3 flex items-center gap-2 animate-bounce">
            <button
              onClick={onDismiss}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 text-white font-semibold text-xs shadow-lg hover:bg-amber-600 transition-all cursor-pointer"
            >
              <Bell size={14} className="animate-spin" />
              <span>Dismiss Alarm</span>
            </button>
          </div>
        )}
      </div>

      {/* Preset Chips (Visible during Setup or Idle) */}
      {(isIdle || isPaused) && !showManualPicker && (
        <div className="mt-2 mb-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-medium text-gray-400 dark:text-gray-500">
              Quick Presets
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {PRESET_MINUTES.map((m) => {
              const ms = m * 60 * 1000;
              const isSelected = timer.durationMs === ms;
              return (
                <button
                  key={m}
                  onClick={() => onSetDuration(ms)}
                  className={`py-1 rounded-lg text-xs font-mono font-medium transition-all ${
                    isSelected
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/10'
                  }`}
                >
                  {m}m
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Manual Duration Custom Picker */}
      {showManualPicker && (isIdle || isPaused) && (
        <div className="mt-2 mb-3 p-2.5 rounded-xl bg-gray-50 dark:bg-black/30 border border-gray-200 dark:border-white/5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-300">
              Set Custom Duration
            </span>
            <button
              onClick={() => setShowManualPicker(false)}
              className="text-[11px] text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              Cancel
            </button>
          </div>
          <div className="flex items-center justify-center gap-2 mb-2 font-mono">
            <div className="flex flex-col items-center">
              <input
                type="number"
                min="0"
                max="23"
                value={hoursInput}
                onChange={(e) => setHoursInput(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-12 text-center py-1 text-sm font-bold bg-white dark:bg-[#2C2C2E] border border-gray-300 dark:border-gray-700 rounded-lg outline-none"
              />
              <span className="text-[10px] text-gray-400 mt-0.5">hr</span>
            </div>
            <span className="font-bold text-gray-400">:</span>
            <div className="flex flex-col items-center">
              <input
                type="number"
                min="0"
                max="59"
                value={minutesInput}
                onChange={(e) => setMinutesInput(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                className="w-12 text-center py-1 text-sm font-bold bg-white dark:bg-[#2C2C2E] border border-gray-300 dark:border-gray-700 rounded-lg outline-none"
              />
              <span className="text-[10px] text-gray-400 mt-0.5">min</span>
            </div>
            <span className="font-bold text-gray-400">:</span>
            <div className="flex flex-col items-center">
              <input
                type="number"
                min="0"
                max="59"
                value={secondsInput}
                onChange={(e) => setSecondsInput(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                className="w-12 text-center py-1 text-sm font-bold bg-white dark:bg-[#2C2C2E] border border-gray-300 dark:border-gray-700 rounded-lg outline-none"
              />
              <span className="text-[10px] text-gray-400 mt-0.5">sec</span>
            </div>
          </div>
          <button
            onClick={handleApplyManual}
            className="w-full py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs shadow-xs transition-colors"
          >
            Apply Time
          </button>
        </div>
      )}

      {/* Control Actions: Start / Pause / Reset */}
      <div className="flex items-center gap-2 pt-2 border-t border-gray-100 dark:border-white/5">
        {isRunning ? (
          <button
            onClick={onPause}
            className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-semibold text-xs transition-colors cursor-pointer"
          >
            <Pause size={15} />
            <span>Pause</span>
          </button>
        ) : (
          <button
            onClick={onStart}
            disabled={isRinging}
            className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold text-xs shadow-md shadow-orange-500/20 transition-all cursor-pointer disabled:opacity-50"
          >
            <Play size={15} />
            <span>{isPaused ? 'Resume' : 'Start'}</span>
          </button>
        )}

        <button
          onClick={onReset}
          className="p-2 rounded-xl bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
          title="Reset timer"
        >
          <RotateCcw size={15} />
        </button>
      </div>
    </div>
  );
}

// Minimal Fullscreen Mode Component
function MinimalFullscreenTimer({
  timer,
  onClose,
  onStart,
  onPause,
  onReset,
  onDismiss,
  onAdjustDuration,
}: {
  timer: CountdownTimer;
  onClose: () => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onDismiss: () => void;
  onAdjustDuration: (deltaMs: number) => void;
}) {
  const isRinging = timer.status === 'ringing';
  const isRunning = timer.status === 'running';
  const isPaused = timer.status === 'paused';

  const radius = 130;
  const circumference = 2 * Math.PI * radius;
  const fraction = timer.durationMs > 0 ? Math.max(0, Math.min(1, timer.remainingMs / timer.durationMs)) : 0;
  const strokeDashoffset = circumference * (1 - fraction);

  // Keyboard shortcut listener: Space to toggle, R to reset, Esc to exit
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (isRinging) {
          onDismiss();
        } else if (isRunning) {
          onPause();
        } else {
          onStart();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        onReset();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRinging, isRunning, onDismiss, onPause, onStart, onReset, onClose]);

  // Request browser fullscreen if available and restore on unmount
  useEffect(() => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // Ignored if browser restricts automatic fullscreen
    }

    const onFsChange = () => {
      if (!document.fullscreenElement) {
        // Handled gracefully
      }
    };

    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  const hasHours = formatTime(timer.remainingMs).length > 5;
  const timeFormatted = formatTime(timer.remainingMs);

  return (
    <div
      className={`fixed inset-0 z-[300] flex flex-col items-center justify-between p-6 sm:p-10 select-none transition-colors duration-500 ${
        isRinging
          ? 'bg-amber-500/20 dark:bg-amber-950/80 backdrop-blur-3xl animate-pulse'
          : 'bg-[#F7F7F5] dark:bg-[#121214]'
      }`}
    >
      {/* Top Header: Label & Exit */}
      <div className="w-full max-w-4xl flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-500/10 text-orange-600 dark:text-orange-400">
            Timer
          </span>
          <span className="text-base sm:text-lg font-bold text-gray-800 dark:text-gray-100 truncate max-w-xs sm:max-w-md">
            {timer.label}
          </span>
        </div>

        <button
          onClick={onClose}
          className="p-2.5 rounded-xl bg-gray-200/80 hover:bg-gray-300 dark:bg-white/10 dark:hover:bg-white/20 text-gray-700 dark:text-gray-200 transition-all cursor-pointer hover:scale-105 active:scale-95"
          title="Exit fullscreen (Esc)"
          aria-label="Exit fullscreen"
        >
          <Minimize2 size={16} />
        </button>
      </div>

      {/* Main Center Minimalist Content */}
      <div className="relative flex flex-col items-center justify-center my-auto">
        <div className="relative w-[280px] h-[280px] sm:w-[380px] sm:h-[380px] md:w-[440px] md:h-[440px] lg:w-[480px] lg:h-[480px] max-w-[62vh] max-h-[62vh] aspect-square flex items-center justify-center">
          <svg className="w-full h-full -rotate-90 transform drop-shadow-md" viewBox="0 0 300 300">
            {/* Background Track */}
            <circle
              cx="150"
              cy="150"
              r={radius}
              className="stroke-gray-200/80 dark:stroke-white/10"
              strokeWidth="12"
              fill="transparent"
            />
            {/* Active Progress */}
            <circle
              cx="150"
              cy="150"
              r={radius}
              className={`transition-all duration-300 ease-linear ${
                isRinging
                  ? 'stroke-amber-500'
                  : isRunning
                  ? 'stroke-orange-500'
                  : 'stroke-orange-400/60'
              }`}
              strokeWidth="12"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
            />
          </svg>

          {/* Central Digits & Status with padding from ring perimeter */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-8 sm:px-12">
            <span
              className={`font-mono font-bold tracking-tight text-gray-900 dark:text-white [font-variant-numeric:tabular-nums] select-none ${
                hasHours
                  ? 'text-4xl sm:text-5xl md:text-6xl lg:text-7xl'
                  : 'text-5xl sm:text-6xl md:text-7xl lg:text-8xl'
              }`}
            >
              {timeFormatted}
            </span>

            {isRinging && (
              <span className="text-xs sm:text-sm font-semibold tracking-wider uppercase mt-2 sm:mt-3 text-amber-500 animate-pulse">
                Time Up!
              </span>
            )}
          </div>
        </div>

        {/* Ringing Alarm Call-to-action */}
        {isRinging && (
          <div className="mt-8 flex flex-col items-center gap-3">
            <button
              onClick={onDismiss}
              className="flex items-center gap-3 px-8 py-3.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold text-base shadow-xl shadow-amber-500/30 transition-all cursor-pointer hover:scale-105 active:scale-95 animate-bounce"
            >
              <Bell size={20} />
              <span>Dismiss Alarm</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom Minimalist Controls Bar */}
      {!isRinging && (
        <div className="w-full max-w-md flex flex-col items-center gap-4 pb-2">

          {/* Primary Controls */}
          <div className="flex items-center gap-6">
            <button
              onClick={onReset}
              className="p-3.5 rounded-full bg-gray-200/80 hover:bg-gray-300 dark:bg-white/10 dark:hover:bg-white/20 text-gray-700 dark:text-gray-200 transition-all cursor-pointer hover:scale-105 active:scale-95"
              title="Reset (R)"
              aria-label="Reset timer"
            >
              <RotateCcw size={20} />
            </button>

            {isRunning ? (
              <button
                onClick={onPause}
                className="w-16 h-16 rounded-full bg-amber-500 hover:bg-amber-600 text-white shadow-xl shadow-amber-500/25 flex items-center justify-center transition-all cursor-pointer hover:scale-105 active:scale-95"
                title="Pause (Space)"
                aria-label="Pause timer"
              >
                <Pause size={28} />
              </button>
            ) : (
              <button
                onClick={onStart}
                className="w-16 h-16 rounded-full bg-orange-500 hover:bg-orange-600 text-white shadow-xl shadow-orange-500/25 flex items-center justify-center transition-all cursor-pointer hover:scale-105 active:scale-95"
                title="Start (Space)"
                aria-label="Start timer"
              >
                <Play size={28} className="translate-x-0.5" />
              </button>
            )}
          </div>

          <p className="text-[11px] text-gray-400 dark:text-gray-500 text-center">
            Press <kbd className="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-white/10 text-gray-700 dark:text-gray-300 font-mono text-[10px]">Space</kbd> to toggle, <kbd className="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-white/10 text-gray-700 dark:text-gray-300 font-mono text-[10px]">R</kbd> to reset, <kbd className="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-white/10 text-gray-700 dark:text-gray-300 font-mono text-[10px]">Esc</kbd> to exit
          </p>
        </div>
      )}
    </div>
  );
}

// Minimal Fullscreen Mode Component for Stopwatch
function MinimalFullscreenStopwatch({
  stopwatch,
  onClose,
  onStart,
  onPause,
  onReset,
}: {
  stopwatch: StopwatchState;
  onClose: () => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
}) {
  const isRunning = stopwatch.status === 'running';

  // Keyboard shortcut listener: Space to toggle, R to reset, Esc to exit
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (isRunning) {
          onPause();
        } else {
          onStart();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        onReset();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRunning, onPause, onStart, onReset, onClose]);

  // Request browser fullscreen if available and restore on unmount
  useEffect(() => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // Ignored if browser restricts automatic fullscreen
    }

    const onFsChange = () => {
      if (!document.fullscreenElement) {
        // Handled gracefully
      }
    };

    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  const stopwatchFormatted = formatStopwatchTime(stopwatch.elapsedMs);

  return (
    <div className="fixed inset-0 z-[300] flex flex-col items-center justify-between p-6 sm:p-10 select-none bg-[#F7F7F5] dark:bg-[#121214] transition-colors duration-500">
      {/* Top Header: Label & Exit */}
      <div className="w-full max-w-4xl flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-500/10 text-orange-600 dark:text-orange-400">
            Stopwatch
          </span>
        </div>

        <button
          onClick={onClose}
          className="p-2.5 rounded-xl bg-gray-200/80 hover:bg-gray-300 dark:bg-white/10 dark:hover:bg-white/20 text-gray-700 dark:text-gray-200 transition-all cursor-pointer hover:scale-105 active:scale-95"
          title="Exit fullscreen (Esc)"
          aria-label="Exit fullscreen"
        >
          <Minimize2 size={16} />
        </button>
      </div>

      {/* Main Center Minimalist Content */}
      <div className="relative flex flex-col items-center justify-center my-auto">
        <div className="flex items-baseline justify-center select-none py-4">
          <span className="font-mono text-7xl sm:text-8xl md:text-9xl font-bold tracking-tight text-gray-900 dark:text-white [font-variant-numeric:tabular-nums]">
            {stopwatchFormatted.time}
          </span>
          <span className="font-mono text-3xl sm:text-4xl md:text-5xl font-semibold text-orange-500 [font-variant-numeric:tabular-nums] ml-1.5 sm:ml-2">
            {stopwatchFormatted.fraction}
          </span>
        </div>
      </div>

      {/* Bottom Minimalist Controls Bar */}
      <div className="w-full max-w-md flex flex-col items-center gap-4 pb-2">
        {/* Primary Controls */}
        <div className="flex items-center gap-6">
          <button
            onClick={onReset}
            disabled={stopwatch.elapsedMs === 0 && stopwatch.status === 'idle'}
            className="p-3.5 rounded-full bg-gray-200/80 hover:bg-gray-300 dark:bg-white/10 dark:hover:bg-white/20 text-gray-700 dark:text-gray-200 transition-all cursor-pointer hover:scale-105 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
            title="Reset (R)"
            aria-label="Reset stopwatch"
          >
            <RotateCcw size={20} />
          </button>

          {isRunning ? (
            <button
              onClick={onPause}
              className="w-16 h-16 rounded-full bg-amber-500 hover:bg-amber-600 text-white shadow-xl shadow-amber-500/25 flex items-center justify-center transition-all cursor-pointer hover:scale-105 active:scale-95"
              title="Pause (Space)"
              aria-label="Pause stopwatch"
            >
              <Pause size={28} />
            </button>
          ) : (
            <button
              onClick={onStart}
              className="w-16 h-16 rounded-full bg-orange-500 hover:bg-orange-600 text-white shadow-xl shadow-orange-500/25 flex items-center justify-center transition-all cursor-pointer hover:scale-105 active:scale-95"
              title="Start (Space)"
              aria-label="Start stopwatch"
            >
              <Play size={28} className="translate-x-0.5" />
            </button>
          )}
        </div>

        <p className="text-[11px] text-gray-400 dark:text-gray-500 text-center">
          Press <kbd className="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-white/10 text-gray-700 dark:text-gray-300 font-mono text-[10px]">Space</kbd> to toggle, <kbd className="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-white/10 text-gray-700 dark:text-gray-300 font-mono text-[10px]">R</kbd> to reset, <kbd className="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-white/10 text-gray-700 dark:text-gray-300 font-mono text-[10px]">Esc</kbd> to exit
        </p>
      </div>
    </div>
  );
}

export function TimerTab({ timerManager }: TimerTabProps) {
  const {
    timers,
    stopwatch,
    addTimer,
    removeTimer,
    updateTimerLabel,
    setTimerDuration,
    adjustTimerDuration,
    startTimer,
    pauseTimer,
    resetTimer,
    dismissTimerAlarm,
    startStopwatch,
    pauseStopwatch,
    resetStopwatch,
  } = timerManager;

  const [fullscreenTimerId, setFullscreenTimerId] = useState<string | null>(null);
  const [isStopwatchFullscreen, setIsStopwatchFullscreen] = useState(false);

  const activeFullscreenTimer = timers.find((t) => t.id === fullscreenTimerId);

  const stopwatchFormatted = formatStopwatchTime(stopwatch.elapsedMs);
  const isStopwatchRunning = stopwatch.status === 'running';
  const isStopwatchPaused = stopwatch.status === 'paused';

  return (
    <div className="w-full h-full overflow-y-auto bg-[#F7F7F5] dark:bg-[#151517] text-gray-900 dark:text-gray-100 p-4 sm:p-8 flex flex-col items-center">
      {/* Minimal Fullscreen Mode */}
      {activeFullscreenTimer && (
        <MinimalFullscreenTimer
          timer={activeFullscreenTimer}
          onClose={() => setFullscreenTimerId(null)}
          onStart={() => startTimer(activeFullscreenTimer.id)}
          onPause={() => pauseTimer(activeFullscreenTimer.id)}
          onReset={() => resetTimer(activeFullscreenTimer.id)}
          onDismiss={() => dismissTimerAlarm(activeFullscreenTimer.id)}
          onAdjustDuration={(delta) => adjustTimerDuration(activeFullscreenTimer.id, delta)}
        />
      )}

      {/* Minimal Fullscreen Mode for Stopwatch */}
      {isStopwatchFullscreen && (
        <MinimalFullscreenStopwatch
          stopwatch={stopwatch}
          onClose={() => setIsStopwatchFullscreen(false)}
          onStart={startStopwatch}
          onPause={pauseStopwatch}
          onReset={resetStopwatch}
        />
      )}

      <div className="w-full max-w-5xl space-y-8 pb-12">
        {/* Section 1: Concurrent Countdown Multi-Timers */}
        <section className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-orange-500" />
              <h2 className="text-sm font-bold tracking-wide uppercase text-gray-500 dark:text-gray-400">
                Countdown Timers
              </h2>
              <span className="text-xs text-gray-400 font-medium">
                ({timers.length}/{MAX_TIMERS})
              </span>
            </div>

            {/* Compact Add Timer Button */}
            <button
              onClick={() => addTimer()}
              disabled={timers.length >= MAX_TIMERS}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-xs transition-all ${
                timers.length >= MAX_TIMERS
                  ? 'bg-gray-200 dark:bg-white/5 text-gray-400 cursor-not-allowed'
                  : 'bg-orange-500 hover:bg-orange-600 text-white shadow-orange-500/20 cursor-pointer hover:scale-105 active:scale-95'
              }`}
              title={timers.length >= MAX_TIMERS ? `Maximum limit of ${MAX_TIMERS} timers reached` : 'Add another countdown timer'}
            >
              <Plus size={15} />
              <span>Add Timer</span>
            </button>
          </div>

          {/* Centered Timer Cards */}
          <div className="flex flex-wrap items-center justify-center gap-6">
            {timers.map((timer) => (
              <TimerCard
                key={timer.id}
                timer={timer}
                canDelete={timers.length > 1}
                onStart={() => startTimer(timer.id)}
                onPause={() => pauseTimer(timer.id)}
                onReset={() => resetTimer(timer.id)}
                onDismiss={() => dismissTimerAlarm(timer.id)}
                onDelete={() => {
                  if (fullscreenTimerId === timer.id) {
                    setFullscreenTimerId(null);
                  }
                  removeTimer(timer.id);
                }}
                onFullscreen={() => {
                  try {
                    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
                      document.documentElement.requestFullscreen().catch(() => {});
                    }
                  } catch {}
                  setFullscreenTimerId(timer.id);
                }}
                onUpdateLabel={(val) => updateTimerLabel(timer.id, val)}
                onSetDuration={(ms) => setTimerDuration(timer.id, ms)}
                onAdjustDuration={(delta) => adjustTimerDuration(timer.id, delta)}
              />
            ))}
          </div>
        </section>

        {/* Section 2: Stopwatch Engine */}
        <section className="space-y-4 pt-4 border-t border-gray-200 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-orange-500" />
            <h2 className="text-sm font-bold tracking-wide uppercase text-gray-500 dark:text-gray-400">
              Stopwatch
            </h2>
          </div>

          <div className="relative p-6 sm:p-8 rounded-2xl bg-white/90 dark:bg-[#1E1E21]/90 border border-gray-200/80 dark:border-white/10 shadow-md backdrop-blur-xl flex flex-col items-center justify-center">
            {/* Stopwatch Header: Diagonal Expansion Action */}
            <div className="w-full flex items-center justify-end mb-2">
              <button
                onClick={() => {
                  try {
                    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
                      document.documentElement.requestFullscreen().catch(() => {});
                    }
                  } catch {}
                  setIsStopwatchFullscreen(true);
                }}
                className="p-1.5 rounded-lg text-gray-400 hover:text-orange-500 hover:bg-orange-500/10 dark:hover:text-orange-400 transition-colors cursor-pointer"
                title="Minimal Fullscreen mode"
                aria-label="Enter minimal fullscreen"
              >
                <Maximize2 size={14} />
              </button>
            </div>

            {/* Stopwatch High-Precision Readout */}
            <div className="flex items-baseline select-none py-4 mb-4">
              <span className="font-mono text-5xl sm:text-7xl font-bold tracking-tight text-gray-900 dark:text-white [font-variant-numeric:tabular-nums]">
                {stopwatchFormatted.time}
              </span>
              <span className="font-mono text-2xl sm:text-4xl font-semibold text-orange-500 [font-variant-numeric:tabular-nums] ml-1">
                {stopwatchFormatted.fraction}
              </span>
            </div>

            {/* Stopwatch Controls */}
            <div className="flex items-center gap-4">
              {isStopwatchRunning ? (
                <button
                  onClick={pauseStopwatch}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold text-sm shadow-md transition-all cursor-pointer hover:scale-105 active:scale-95"
                >
                  <Pause size={18} />
                  <span>Pause</span>
                </button>
              ) : (
                <button
                  onClick={startStopwatch}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold text-sm shadow-md shadow-orange-500/20 transition-all cursor-pointer hover:scale-105 active:scale-95"
                >
                  <Play size={18} />
                  <span>{isStopwatchPaused ? 'Resume' : 'Start'}</span>
                </button>
              )}

              <button
                onClick={resetStopwatch}
                disabled={stopwatch.elapsedMs === 0 && stopwatch.status === 'idle'}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 font-semibold text-sm transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                title="Reset stopwatch"
              >
                <RotateCcw size={16} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
