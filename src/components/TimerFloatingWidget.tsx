import React from 'react';
import { TimerManagerHook } from '../hooks/useTimerManager';
import { Play, Pause, Bell, Clock, Timer as TimerIcon, ExternalLink } from 'lucide-react';

interface TimerFloatingWidgetProps {
  timerManager: TimerManagerHook;
  onNavigateToTimerTab: () => void;
  isDark?: boolean;
}

function formatWidgetTime(ms: number) {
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

function formatWidgetStopwatch(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function TimerFloatingWidget({
  timerManager,
  onNavigateToTimerTab,
}: TimerFloatingWidgetProps) {
  const {
    timers,
    stopwatch,
    pauseTimer,
    startTimer,
    dismissTimerAlarm,
    pauseStopwatch,
    startStopwatch,
  } = timerManager;

  // Active timers: currently running or ringing
  const activeTimers = timers.filter(t => t.status === 'running' || t.status === 'ringing');
  const isStopwatchActive = stopwatch.status === 'running';

  // Only surface when at least one timer or stopwatch is running or ringing
  if (activeTimers.length === 0 && !isStopwatchActive) {
    return null;
  }

  return (
    <div
      onClick={onNavigateToTimerTab}
      className="fixed bottom-16 right-4 sm:bottom-6 sm:right-6 z-[80] cursor-pointer group flex flex-col gap-2 p-3 rounded-2xl bg-white/90 dark:bg-[#1E1E21]/90 backdrop-blur-xl border border-gray-200/80 dark:border-white/10 shadow-2xl shadow-black/15 transition-all duration-300 hover:scale-[1.02] hover:border-orange-500/50 max-w-xs sm:max-w-sm select-none"
      title="Click to switch directly to Timer & Stopwatch tab"
    >
      {/* Header bar */}
      <div className="flex items-center justify-between gap-2 border-b border-gray-100 dark:border-white/5 pb-1.5">
        <div className="flex items-center gap-1.5">
          <div className="w-5 h-5 rounded-md bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center text-white shadow-xs">
            <TimerIcon size={12} />
          </div>
          <span className="text-[11px] font-bold tracking-tight text-gray-800 dark:text-gray-200">
            Active Timers
          </span>
        </div>
        <div className="flex items-center gap-1 text-[10px] text-gray-400 group-hover:text-orange-500 transition-colors">
          <span>Jump to tab</span>
          <ExternalLink size={10} />
        </div>
      </div>

      {/* Timers List */}
      <div className="flex flex-col gap-1.5">
        {activeTimers.map((timer) => {
          const isRinging = timer.status === 'ringing';
          return (
            <div
              key={timer.id}
              onClick={(e) => e.stopPropagation()}
              className={`flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-xl border transition-all ${
                isRinging
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-900 dark:text-amber-200 animate-pulse'
                  : 'bg-gray-50/80 dark:bg-black/20 border-transparent hover:border-gray-200 dark:hover:border-white/5'
              }`}
            >
              <div className="flex flex-col min-w-0 pr-1">
                <span className="text-[11px] font-medium text-gray-700 dark:text-gray-300 truncate max-w-[120px]">
                  {timer.label}
                </span>
                <span className="font-mono text-sm font-bold text-gray-900 dark:text-white [font-variant-numeric:tabular-nums] leading-tight">
                  {formatWidgetTime(timer.remainingMs)}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {isRinging ? (
                  <button
                    onClick={() => dismissTimerAlarm(timer.id)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500 text-white font-semibold text-[10px] shadow-sm hover:bg-amber-600 transition-colors cursor-pointer"
                    title="Dismiss alarm"
                  >
                    <Bell size={12} className="animate-spin" />
                    <span>Dismiss</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      if (timer.status === 'running') {
                        pauseTimer(timer.id);
                      } else {
                        startTimer(timer.id);
                      }
                    }}
                    className="p-1.5 rounded-lg bg-gray-200/80 dark:bg-white/10 hover:bg-orange-500 hover:text-white text-gray-700 dark:text-gray-200 transition-colors cursor-pointer"
                    title={timer.status === 'running' ? 'Pause' : 'Start'}
                  >
                    {timer.status === 'running' ? <Pause size={12} /> : <Play size={12} />}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {/* Stopwatch widget indicator if running */}
        {isStopwatchActive && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-xl bg-gray-50/80 dark:bg-black/20 border border-transparent hover:border-gray-200 dark:hover:border-white/5"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Clock size={12} className="text-orange-500 shrink-0" />
              <div className="flex flex-col">
                <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400">
                  Stopwatch
                </span>
                <span className="font-mono text-sm font-bold text-gray-900 dark:text-white [font-variant-numeric:tabular-nums] leading-tight">
                  {formatWidgetStopwatch(stopwatch.elapsedMs)}
                </span>
              </div>
            </div>

            <button
              onClick={pauseStopwatch}
              className="p-1.5 rounded-lg bg-gray-200/80 dark:bg-white/10 hover:bg-orange-500 hover:text-white text-gray-700 dark:text-gray-200 transition-colors cursor-pointer"
              title="Pause stopwatch"
            >
              <Pause size={12} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
