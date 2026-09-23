import { useState, useEffect, useCallback } from 'react';
import { AppSettings, DEFAULT_SETTINGS, getStoredSettings, saveStoredSettings } from '../utils/settings';

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(getStoredSettings);

  useEffect(() => {
    const handleSettingsChange = (e: Event) => {
      const customEvent = e as CustomEvent<AppSettings>;
      if (customEvent.detail) {
        setSettings(customEvent.detail);
      } else {
        setSettings(getStoredSettings());
      }
    };

    window.addEventListener('wb-settings-changed', handleSettingsChange);
    window.addEventListener('storage', handleSettingsChange);

    return () => {
      window.removeEventListener('wb-settings-changed', handleSettingsChange);
      window.removeEventListener('storage', handleSettingsChange);
    };
  }, []);

  const updateSettings = useCallback((newPartialSettings: Partial<AppSettings>) => {
    const current = getStoredSettings();
    const updated: AppSettings = {
      ...current,
      ...newPartialSettings,
      exportDefaults: {
        ...current.exportDefaults,
        ...(newPartialSettings.exportDefaults || {}),
      },
    };
    saveStoredSettings(updated);
    setSettings(updated);
  }, []);

  const resetSettings = useCallback(() => {
    saveStoredSettings(DEFAULT_SETTINGS);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  return {
    settings,
    updateSettings,
    resetSettings,
  };
}
