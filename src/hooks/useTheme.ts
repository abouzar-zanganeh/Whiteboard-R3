import { useState, useEffect, useRef, useCallback } from 'react';
import { DEFAULT_DARK_TEXT, DEFAULT_LIGHT_TEXT, isDefaultContrastColor } from '../utils/textColor';

export type ThemeMode = 'light' | 'dark' | 'system';

export const DEFAULT_LIGHT_SWATCHES = [
  '#1A1A1A',
  '#E8602C',
  '#22C55E',
  '#3B82F6',
  '#A855F7',
  '#F59E0B',
];

export const DEFAULT_DARK_SWATCHES = [
  '#F0F0EE',
  '#E8602C',
  '#22C55E',
  '#3B82F6',
  '#A855F7',
  '#F59E0B',
];

/**
 * Adapt a color value across theme changes:
 * Flips default contrast color between dark and light modes while preserving accent colors.
 */
export function adaptColorForTheme(color: string, isDark: boolean): string {
  if (isDefaultContrastColor(color)) {
    return isDark ? DEFAULT_DARK_TEXT : DEFAULT_LIGHT_TEXT;
  }
  return color;
}

/**
 * Swatch math: ensures base contrast swatch (index 0) dynamically adapts to the current theme
 * while preserving user customizations on all accent swatches.
 */
export function adaptSwatchesForTheme(swatchesList: string[], isDark: boolean): string[] {
  if (!swatchesList || swatchesList.length === 0) {
    return isDark ? [...DEFAULT_DARK_SWATCHES] : [...DEFAULT_LIGHT_SWATCHES];
  }
  const result = [...swatchesList];
  if (isDefaultContrastColor(result[0])) {
    result[0] = isDark ? DEFAULT_DARK_TEXT : DEFAULT_LIGHT_TEXT;
  }
  return result;
}

export interface UseThemeProps {
  onThemeChange?: (isDark: boolean) => void;
  isCinemaOverride?: boolean;
  baseThemeMode?: ThemeMode;
}

export function useTheme(props?: UseThemeProps) {
  const isCinemaOverride = !!props?.isCinemaOverride;
  const onThemeChange = props?.onThemeChange;
  const onThemeChangeRef = useRef(onThemeChange);

  useEffect(() => {
    onThemeChangeRef.current = onThemeChange;
  }, [onThemeChange]);

  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    if (props?.baseThemeMode) return props.baseThemeMode;
    if (typeof window === 'undefined') return 'system';
    return (localStorage.getItem('wb-theme-mode') as ThemeMode) || 'system';
  });

  const getSystemDark = (): boolean => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  };

  const calculateResolvedDark = useCallback((mode: ThemeMode): boolean => {
    if (mode === 'dark') return true;
    if (mode === 'light') return false;
    return getSystemDark();
  }, []);

  const [resolvedDark, setResolvedDark] = useState<boolean>(() => {
    if (isCinemaOverride) return true;
    const initialMode =
      (typeof window !== 'undefined'
        ? (localStorage.getItem('wb-theme-mode') as ThemeMode)
        : null) || 'system';
    if (initialMode === 'dark') return true;
    if (initialMode === 'light') return false;
    if (typeof window !== 'undefined') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  const resolvedDarkRef = useRef<boolean>(resolvedDark);

  // Swatches management with theme adaptation
  const [swatches, setSwatchesState] = useState<string[]>(() => {
    let saved: string[] | null = null;
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('wb-swatches');
        if (raw) saved = JSON.parse(raw);
      } catch (e) {
        console.error('Failed to parse saved swatches', e);
      }
    }
    const base = saved || (resolvedDark ? DEFAULT_DARK_SWATCHES : DEFAULT_LIGHT_SWATCHES);
    return adaptSwatchesForTheme(base, resolvedDark);
  });

  const setSwatches = useCallback((newSwatches: string[]) => {
    setSwatchesState(newSwatches);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('wb-swatches', JSON.stringify(newSwatches));
      } catch (e) {
        console.error('Failed to save swatches', e);
      }
    }
  }, []);

  const updateSwatchAtIndex = useCallback((index: number, newColor: string) => {
    setSwatchesState(prev => {
      const next = [...prev];
      if (index >= 0 && index < next.length) {
        next[index] = newColor;
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('wb-swatches', JSON.stringify(next));
          } catch (e) {
            console.error('Failed to save swatches', e);
          }
        }
      }
      return next;
    });
  }, []);

  const resetSwatches = useCallback(() => {
    const defaults = resolvedDarkRef.current ? [...DEFAULT_DARK_SWATCHES] : [...DEFAULT_LIGHT_SWATCHES];
    setSwatches(defaults);
  }, [setSwatches]);

  const updateResolvedDark = useCallback(
    (dark: boolean) => {
      const wasDark = resolvedDarkRef.current;
      resolvedDarkRef.current = dark;
      setResolvedDark(dark);
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', dark);
      }
      if (wasDark !== dark) {
        setSwatchesState(prev => adaptSwatchesForTheme(prev, dark));
      }
    },
    []
  );

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      setThemeModeState(mode);
      try {
        localStorage.setItem('wb-theme-mode', mode);
      } catch (e) {
        console.error('Failed to save theme to localStorage', e);
      }
      const baseDark = calculateResolvedDark(mode);
      const effectiveDark = isCinemaOverride ? true : baseDark;
      updateResolvedDark(effectiveDark);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('wb-theme-changed', {
            detail: { mode, resolvedDark: effectiveDark },
          })
        );
      }
    },
    [isCinemaOverride, calculateResolvedDark, updateResolvedDark]
  );

  // Synchronize when baseThemeMode prop is passed explicitly
  useEffect(() => {
    if (props?.baseThemeMode && props.baseThemeMode !== themeMode) {
      setThemeModeState(props.baseThemeMode);
      const baseDark = calculateResolvedDark(props.baseThemeMode);
      const effectiveDark = isCinemaOverride ? true : baseDark;
      updateResolvedDark(effectiveDark);
      onThemeChangeRef.current?.(effectiveDark);
    }
  }, [props?.baseThemeMode, isCinemaOverride, calculateResolvedDark, updateResolvedDark, themeMode]);

  // Listen to in-app theme changes across all hook instances and external tabs/windows
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleThemeChanged = (e: Event) => {
      const customEvt = e as CustomEvent<{ mode: ThemeMode; resolvedDark?: boolean }>;
      const newMode = customEvt.detail?.mode || (localStorage.getItem('wb-theme-mode') as ThemeMode) || 'system';
      setThemeModeState(newMode);
      const baseDark = calculateResolvedDark(newMode);
      const effectiveDark = isCinemaOverride ? true : baseDark;
      updateResolvedDark(effectiveDark);
      onThemeChangeRef.current?.(effectiveDark);
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'wb-theme-mode' && e.newValue) {
        const newMode = e.newValue as ThemeMode;
        setThemeModeState(newMode);
        const baseDark = calculateResolvedDark(newMode);
        const effectiveDark = isCinemaOverride ? true : baseDark;
        updateResolvedDark(effectiveDark);
        onThemeChangeRef.current?.(effectiveDark);
      }
    };

    window.addEventListener('wb-theme-changed', handleThemeChanged);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('wb-theme-changed', handleThemeChanged);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [isCinemaOverride, calculateResolvedDark, updateResolvedDark]);

  // Listen to OS-level system preference changes
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleSystemThemeChange = (e: MediaQueryListEvent) => {
      if (themeMode === 'system') {
        const baseDark = e.matches;
        const effectiveDark = isCinemaOverride ? true : baseDark;
        updateResolvedDark(effectiveDark);
        onThemeChangeRef.current?.(effectiveDark);
      }
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleSystemThemeChange);
    } else {
      mediaQuery.addListener(handleSystemThemeChange);
    }

    // Initial / change sync
    const baseDark = calculateResolvedDark(themeMode);
    const effectiveDark = isCinemaOverride ? true : baseDark;
    updateResolvedDark(effectiveDark);

    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleSystemThemeChange);
      } else {
        mediaQuery.removeListener(handleSystemThemeChange);
      }
    };
  }, [themeMode, isCinemaOverride, calculateResolvedDark, updateResolvedDark]);

  // Clean up cinema override on unmount to restore user's canonical base theme
  useEffect(() => {
    return () => {
      if (isCinemaOverride) {
        const baseMode = (localStorage.getItem('wb-theme-mode') as ThemeMode) || 'system';
        const baseDark =
          baseMode === 'dark'
            ? true
            : baseMode === 'light'
            ? false
            : (typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false);
        if (typeof document !== 'undefined') {
          document.documentElement.classList.toggle('dark', baseDark);
        }
      }
    };
  }, [isCinemaOverride]);

  return {
    themeMode,
    setThemeMode,
    resolvedDark,
    resolvedDarkRef,
    updateResolvedDark,
    swatches,
    setSwatches,
    updateSwatchAtIndex,
    resetSwatches,
    adaptColorForTheme,
    adaptSwatchesForTheme,
    isCinemaModeActive: isCinemaOverride,
  };
}
