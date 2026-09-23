import { useState, useEffect, useCallback, useRef } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWA() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstallable, setIsInstallable] = useState<boolean>(false);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(!navigator.onLine);
  const [swRegistered, setSwRegistered] = useState<boolean>(false);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(false);

  // Auto-Update states
  const [updateAvailable, setUpdateAvailable] = useState<boolean>(false);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState<boolean>(false);
  const [updateDismissed, setUpdateDismissed] = useState<boolean>(false);
  const [lastCheckedTime, setLastCheckedTime] = useState<number | null>(null);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  // Check display mode (standalone) & register Service Worker
  useEffect(() => {
    // Detect standalone mode (already installed)
    const checkIsStandalone = () => {
      const isStandaloneMedia = window.matchMedia('(display-mode: standalone)').matches;
      // @ts-expect-error navigator.standalone is iOS Safari specific
      const isIOSStandalone = !!(window.navigator && window.navigator.standalone);
      return isStandaloneMedia || isIOSStandalone;
    };

    setIsInstalled(checkIsStandalone());

    // Detect iOS
    const ua = window.navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) && !('MSStream' in window);
    setIsIOS(ios);

    // Online / Offline listeners
    const handleOnline = () => {
      setIsOffline(false);
      // Auto-check for updates when reconnecting
      if (registrationRef.current) {
        registrationRef.current.update().catch(() => {});
      }
    };
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Register Service Worker and attach update listeners
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          registrationRef.current = reg;
          setSwRegistered(true);
          setLastCheckedTime(Date.now());

          // Check if there is already a waiting worker
          if (reg.waiting) {
            setUpdateAvailable(true);
          }

          // Listen for new service worker installation
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;

            newWorker.addEventListener('statechange', () => {
              // If new worker is installed and there's an existing controller, an update is ready
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setUpdateAvailable(true);
                setUpdateDismissed(false);
              }
            });
          });
        })
        .catch((err) => {
          console.warn('Service Worker registration failed:', err);
        });

      // Listen for controlling service worker change
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });
    }

    // Auto-check updates when tab becomes visible again
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && registrationRef.current && navigator.onLine) {
        registrationRef.current.update().then(() => {
          setLastCheckedTime(Date.now());
          if (registrationRef.current?.waiting) {
            setUpdateAvailable(true);
          }
        }).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Periodic background update check every 30 minutes
    const updateInterval = setInterval(() => {
      if (registrationRef.current && navigator.onLine) {
        registrationRef.current.update().then(() => {
          setLastCheckedTime(Date.now());
          if (registrationRef.current?.waiting) {
            setUpdateAvailable(true);
          }
        }).catch(() => {});
      }
    }, 30 * 60 * 1000);

    // Capture beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsInstallable(true);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsInstallable(false);
      setDeferredPrompt(null);
      setShowInstallModal(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(updateInterval);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Manual or programmatic check for updates
  const checkForUpdate = useCallback(async (isManual: boolean = true): Promise<{ hasUpdate: boolean; error?: string }> => {
    if (!navigator.onLine) {
      return { hasUpdate: false, error: 'You are currently offline' };
    }

    if (!('serviceWorker' in navigator)) {
      return { hasUpdate: false, error: 'Service workers not supported' };
    }

    setIsCheckingUpdate(true);
    try {
      let reg = registrationRef.current;
      if (!reg) {
        reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          registrationRef.current = reg;
        }
      }

      if (reg) {
        await reg.update();
        setLastCheckedTime(Date.now());

        if (reg.waiting) {
          setUpdateAvailable(true);
          setUpdateDismissed(false);
          return { hasUpdate: true };
        }
      }
      return { hasUpdate: false };
    } catch (err: any) {
      console.warn('Update check failed:', err);
      return { hasUpdate: false, error: err?.message || 'Check failed' };
    } finally {
      setIsCheckingUpdate(false);
    }
  }, []);

  // Activate the waiting service worker and reload
  const applyUpdate = useCallback(() => {
    const reg = registrationRef.current;
    if (reg && reg.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
      // Fallback reload
      window.location.reload();
    }
  }, []);

  // Dismiss update banner for this session
  const dismissUpdate = useCallback(() => {
    setUpdateDismissed(true);
  }, []);

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        setIsInstalled(true);
        setIsInstallable(false);
      }
      setDeferredPrompt(null);
    } else {
      // If no native deferred prompt (e.g., iOS or browser already ready), open install modal guide
      setShowInstallModal(true);
    }
  }, [deferredPrompt]);

  return {
    isInstallable,
    isInstalled,
    isIOS,
    isOffline,
    swRegistered,
    showInstallModal,
    setShowInstallModal,
    triggerInstall,
    // Auto-update capabilities
    updateAvailable,
    isCheckingUpdate,
    updateDismissed,
    lastCheckedTime,
    checkForUpdate,
    applyUpdate,
    dismissUpdate,
  };
}
