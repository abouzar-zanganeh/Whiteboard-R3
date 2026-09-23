import { useState, useEffect, useRef, useCallback } from 'react';
import { CountdownTimer, StopwatchState } from '../types';
import { timerAudio } from '../utils/timerAudio';
import { get, set } from 'idb-keyval';
import { v4 as uuidv4 } from 'uuid';

const STORAGE_TIMERS_KEY = 'wb-countdown-timers';
const STORAGE_STOPWATCH_KEY = 'wb-stopwatch-state';

export const MAX_TIMERS = 5;

// Default initial timer presets
export const PRESET_MINUTES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const createDefaultTimer = (index: number = 1): CountdownTimer => {
  const defaultDuration = 5 * 60 * 1000; // 5 minutes default
  return {
    id: uuidv4(),
    label: `Timer ${index}`,
    durationMs: defaultDuration,
    remainingMs: defaultDuration,
    targetTimestamp: null,
    status: 'idle',
  };
};

export const defaultStopwatch: StopwatchState = {
  status: 'idle',
  elapsedMs: 0,
  startTimestamp: null,
};

export function useTimerManager() {
  const [timers, setTimers] = useState<CountdownTimer[]>(() => [createDefaultTimer(1)]);
  const [stopwatch, setStopwatch] = useState<StopwatchState>(defaultStopwatch);
  const [isInitialized, setIsInitialized] = useState(false);

  const timersRef = useRef<CountdownTimer[]>(timers);
  timersRef.current = timers;

  const stopwatchRef = useRef<StopwatchState>(stopwatch);
  stopwatchRef.current = stopwatch;

  // 1. Initial Load from IndexedDB
  useEffect(() => {
    let mounted = true;
    Promise.all([
      get<CountdownTimer[]>(STORAGE_TIMERS_KEY),
      get<StopwatchState>(STORAGE_STOPWATCH_KEY),
    ]).then(([savedTimers, savedStopwatch]) => {
      if (!mounted) return;

      const now = Date.now();

      if (savedTimers && Array.isArray(savedTimers) && savedTimers.length > 0) {
        // Re-calculate drift-compensated remaining time
        const recomputed = savedTimers.slice(0, MAX_TIMERS).map(t => {
          if (t.status === 'running' && t.targetTimestamp) {
            const rem = Math.max(0, t.targetTimestamp - now);
            if (rem <= 0) {
              return { ...t, remainingMs: 0, status: 'ringing' as const };
            } else {
              return { ...t, remainingMs: rem };
            }
          }
          return t;
        });
        setTimers(recomputed);
      }

      if (savedStopwatch) {
        if (savedStopwatch.status === 'running' && savedStopwatch.startTimestamp) {
          const added = Math.max(0, now - savedStopwatch.startTimestamp);
          setStopwatch({
            ...savedStopwatch,
            elapsedMs: (savedStopwatch.elapsedMs || 0) + added,
            startTimestamp: now,
          });
        } else {
          setStopwatch(savedStopwatch);
        }
      }

      setIsInitialized(true);
    });

    return () => {
      mounted = false;
    };
  }, []);

  // 2. Persist to storage whenever timers or stopwatch change (debounced to avoid excessive writes during tick animation)
  useEffect(() => {
    if (!isInitialized) return;
    const timeout = setTimeout(() => {
      set(STORAGE_TIMERS_KEY, timers).catch(err => {
        console.warn('Failed to persist timers:', err);
      });
    }, 1000);
    return () => clearTimeout(timeout);
  }, [timers, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    const timeout = setTimeout(() => {
      set(STORAGE_STOPWATCH_KEY, stopwatch).catch(err => {
        console.warn('Failed to persist stopwatch:', err);
      });
    }, 1000);
    return () => clearTimeout(timeout);
  }, [stopwatch, isInitialized]);

  // 3. Central Tick Loop (Drift-Compensated via Date.now())
  useEffect(() => {
    let animationFrameId: number;
    let lastTickTime = Date.now();

    const tick = () => {
      const now = Date.now();
      const delta = now - lastTickTime;

      // Update at roughly ~30-60fps intervals
      if (delta >= 30) {
        lastTickTime = now;

        // Process Timers
        let timersChanged = false;
        let hasAnyRinging = false;

        const nextTimers = timersRef.current.map(timer => {
          if (timer.status === 'ringing') {
            hasAnyRinging = true;
            return timer;
          }

          if (timer.status === 'running') {
            if (timer.targetTimestamp) {
              const rem = Math.max(0, timer.targetTimestamp - now);
              if (rem <= 0) {
                timersChanged = true;
                hasAnyRinging = true;
                return {
                  ...timer,
                  remainingMs: 0,
                  targetTimestamp: null,
                  status: 'ringing' as const,
                };
              } else if (Math.abs(timer.remainingMs - rem) >= 30) {
                timersChanged = true;
                return {
                  ...timer,
                  remainingMs: rem,
                };
              }
            }
          }
          return timer;
        });

        if (timersChanged) {
          setTimers(nextTimers);
        }

        // Manage Audio Chime based on ringing status
        if (hasAnyRinging) {
          timerAudio.startAlarm();
        } else {
          timerAudio.stopAlarm();
        }

        // Process Stopwatch
        if (stopwatchRef.current.status === 'running') {
          const swStart = stopwatchRef.current.startTimestamp || now;
          const currentElapsed = (stopwatchRef.current.elapsedMs || 0) + (now - swStart);
          setStopwatch(prev => ({
            ...prev,
            elapsedMs: currentElapsed,
            startTimestamp: now,
          }));
        }
      }

      animationFrameId = requestAnimationFrame(tick);
    };

    animationFrameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animationFrameId);
      timerAudio.stopAlarm();
    };
  }, []);

  // Timer Actions
  const addTimer = useCallback((label?: string, durationMs?: number) => {
    setTimers(prev => {
      if (prev.length >= MAX_TIMERS) return prev;
      const count = prev.length + 1;
      const dur = durationMs || 5 * 60 * 1000;
      const newTimer: CountdownTimer = {
        id: uuidv4(),
        label: label || `Timer ${count}`,
        durationMs: dur,
        remainingMs: dur,
        targetTimestamp: null,
        status: 'idle',
      };
      return [...prev, newTimer];
    });
  }, []);

  const removeTimer = useCallback((id: string) => {
    setTimers(prev => {
      if (prev.length <= 1) {
        // Reset single timer rather than deleting all
        const first = prev[0];
        return [{
          ...first,
          status: 'idle',
          remainingMs: first.durationMs,
          targetTimestamp: null,
        }];
      }
      return prev.filter(t => t.id !== id);
    });
  }, []);

  const updateTimerLabel = useCallback((id: string, label: string) => {
    setTimers(prev => prev.map(t => (t.id === id ? { ...t, label } : t)));
  }, []);

  const setTimerDuration = useCallback((id: string, durationMs: number) => {
    const validDuration = Math.max(1000, durationMs);
    setTimers(prev =>
      prev.map(t => {
        if (t.id !== id) return t;
        return {
          ...t,
          durationMs: validDuration,
          remainingMs: validDuration,
          targetTimestamp: null,
          status: 'idle',
        };
      })
    );
  }, []);

  const adjustTimerDuration = useCallback((id: string, deltaMs: number) => {
    setTimers(prev =>
      prev.map(t => {
        if (t.id !== id) return t;
        const newDur = Math.max(1000, t.durationMs + deltaMs);
        if (t.status === 'idle') {
          return {
            ...t,
            durationMs: newDur,
            remainingMs: newDur,
          };
        } else if (t.status === 'paused') {
          const newRem = Math.max(1000, t.remainingMs + deltaMs);
          return {
            ...t,
            durationMs: Math.max(t.durationMs, newRem),
            remainingMs: newRem,
          };
        } else if (t.status === 'running') {
          const newTarget = (t.targetTimestamp || Date.now()) + deltaMs;
          const newRem = Math.max(1000, newTarget - Date.now());
          return {
            ...t,
            durationMs: Math.max(t.durationMs, newRem),
            remainingMs: newRem,
            targetTimestamp: newTarget,
          };
        }
        return t;
      })
    );
  }, []);

  const startTimer = useCallback((id: string) => {
    setTimers(prev =>
      prev.map(t => {
        if (t.id !== id) return t;
        const rem = t.remainingMs > 0 ? t.remainingMs : t.durationMs;
        return {
          ...t,
          remainingMs: rem,
          targetTimestamp: Date.now() + rem,
          status: 'running',
        };
      })
    );
  }, []);

  const pauseTimer = useCallback((id: string) => {
    setTimers(prev =>
      prev.map(t => {
        if (t.id !== id || t.status !== 'running') return t;
        const rem = t.targetTimestamp ? Math.max(0, t.targetTimestamp - Date.now()) : t.remainingMs;
        return {
          ...t,
          remainingMs: rem,
          targetTimestamp: null,
          status: 'paused',
        };
      })
    );
  }, []);

  const resetTimer = useCallback((id: string) => {
    setTimers(prev =>
      prev.map(t => {
        if (t.id !== id) return t;
        return {
          ...t,
          remainingMs: t.durationMs,
          targetTimestamp: null,
          status: 'idle',
        };
      })
    );
  }, []);

  const dismissTimerAlarm = useCallback((id: string) => {
    setTimers(prev =>
      prev.map(t => {
        if (t.id !== id) return t;
        return {
          ...t,
          remainingMs: t.durationMs,
          targetTimestamp: null,
          status: 'idle',
        };
      })
    );
  }, []);

  // Stopwatch Actions
  const startStopwatch = useCallback(() => {
    setStopwatch(prev => {
      if (prev.status === 'running') return prev;
      return {
        ...prev,
        status: 'running',
        startTimestamp: Date.now(),
      };
    });
  }, []);

  const pauseStopwatch = useCallback(() => {
    setStopwatch(prev => {
      if (prev.status !== 'running') return prev;
      const now = Date.now();
      const currentElapsed = prev.elapsedMs + (prev.startTimestamp ? now - prev.startTimestamp : 0);
      return {
        status: 'paused',
        elapsedMs: currentElapsed,
        startTimestamp: null,
      };
    });
  }, []);

  const resetStopwatch = useCallback(() => {
    setStopwatch({
      status: 'idle',
      elapsedMs: 0,
      startTimestamp: null,
    });
  }, []);

  // Check if any timer or stopwatch is actively running or ringing
  const hasActiveTimers = timers.some(t => t.status === 'running' || t.status === 'ringing');
  const hasActiveStopwatch = stopwatch.status === 'running';
  const hasAnyActive = hasActiveTimers || hasActiveStopwatch;

  return {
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
    hasActiveTimers,
    hasActiveStopwatch,
    hasAnyActive,
  };
}

export type TimerManagerHook = ReturnType<typeof useTimerManager>;
