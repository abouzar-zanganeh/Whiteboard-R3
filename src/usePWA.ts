import { useState, useEffect, useCallback, useRef } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  error?: string;
}

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;
const INSTALL_WAIT_TIMEOUT_MS = 15000;

function waitForWorkerInstalled(worker: ServiceWorker, timeoutMs: number = INSTALL_WAIT_TIMEOUT_MS): Promise<boolean> {
  if (worker.state === 'installed') {
    return Promise.resolve(Boolean(navigator.serviceWorker.controller));
  }
  if (worker.state === 'activated' || worker.state === 'redundant') {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      worker.removeEventListener('statechange', handleStateChange);
      resolve(ready);
    };

    const handleStateChange = () => {
      if (worker.state === 'installed') {
        finish(Boolean(navigator.serviceWorker.controller));
      } else if (worker.state === 'activated' || worker.state === 'redundant') {
        finish(false);
      }
    };

    const timer = window.setTimeout(() => finish(false), timeoutMs);
    worker.addEventListener('statechange', handleStateChange);
  });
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
  const [isInstallingUpdate, setIsInstallingUpdate] = useState<boolean>(false);
  const [updateDismissed, setUpdateDismissed] = useState<boolean>(false);
  const [lastCheckedTime, setLastCheckedTime] = useState<number | null>(null);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const refreshingRef = useRef<boolean>(false);
  const trackedWorkersRef = useRef<WeakSet<ServiceWorker>>(new WeakSet());

  // Check display mode (standalone) & register Service Worker
  useEffect(() => {
    let isUnmounted = false;
    let currentReg: ServiceWorkerRegistration | null = null;
    const workerListeners = new Map<ServiceWorker, () => void>();

    const attachWorkerListener = (worker: ServiceWorker) => {
      if (trackedWorkersRef.current.has(worker)) return;
      trackedWorkersRef.current.add(worker);

      if (worker.state === 'installing' && navigator.serviceWorker.controller) {
        setIsInstallingUpdate(true);
      }

      const handleStateChange = () => {
        if (isUnmounted) return;
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          setIsInstallingUpdate(false);
          setUpdateAvailable(true);
          setUpdateDismissed(false);
        } else if (worker.state === 'activated' || worker.state === 'redundant') {
          setIsInstallingUpdate(false);
        }
      };

      worker.addEventListener('statechange', handleStateChange);
      workerListeners.set(worker, handleStateChange);
    };

    const syncWaitingWorker = (reg: ServiceWorkerRegistration) => {
      if (reg.waiting && navigator.serviceWorker.controller) {
        setIsInstallingUpdate(false);
        setUpdateAvailable(true);
      }
    };

    const runBackgroundUpdateCheck = async () => {
      const reg = registrationRef.current;
      if (!reg || !navigator.onLine || isUnmounted) return;
      try {
        await reg.update();
        if (isUnmounted) return;
        setLastCheckedTime(Date.now());
        if (reg.installing) {
          attachWorkerListener(reg.installing);
        }
        syncWaitingWorker(reg);
      } catch {
        // Silent background check failure
      }
    };

    const handleUpdateFound = () => {
      const reg = registrationRef.current;
      if (!reg || isUnmounted) return;
      const newWorker = reg.installing;
      if (newWorker) {
        attachWorkerListener(newWorker);
      }
    };

    const handleControllerChange = () => {
      if (!refreshingRef.current) {
        refreshingRef.current = true;
        window.location.reload();
      }
    };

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
      void runBackgroundUpdateCheck();
    };
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Register Service Worker and attach update listeners
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          if (isUnmounted) return;
          currentReg = reg;
          registrationRef.current = reg;
          setSwRegistered(true);
          setLastCheckedTime(Date.now());

          syncWaitingWorker(reg);
          if (reg.installing) {
            attachWorkerListener(reg.installing);
          }

          reg.addEventListener('updatefound', handleUpdateFound);
        })
        .catch((err) => {
          console.warn('Service Worker registration failed:', err);
        });
    }

    // Auto-check updates when tab becomes visible again
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void runBackgroundUpdateCheck();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Periodic background update check every 30 minutes
    const updateInterval = window.setInterval(() => {
      void runBackgroundUpdateCheck();
    }, UPDATE_CHECK_INTERVAL_MS);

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
      isUnmounted = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(updateInterval);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      }
      if (currentReg) {
        currentReg.removeEventListener('updatefound', handleUpdateFound);
      }
      workerListeners.forEach((listener, worker) => {
        worker.removeEventListener('statechange', listener);
      });
    };
  }, []);

  // Manual or programmatic check for updates
  const checkForUpdate = useCallback(async (): Promise<UpdateCheckResult> => {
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
        reg = (await navigator.serviceWorker.getRegistration()) || null;
        if (reg) {
          registrationRef.current = reg;
          setSwRegistered(true);
        }
      }

      if (!reg) {
        return {
          hasUpdate: false,
          error: 'Update checker is not active yet. Refresh the page and try again.',
        };
      }

      await reg.update();
      setLastCheckedTime(Date.now());

      if (reg.waiting && navigator.serviceWorker.controller) {
        setIsInstallingUpdate(false);
        setUpdateAvailable(true);
        setUpdateDismissed(false);
        return { hasUpdate: true };
      }

      if (reg.installing) {
        setIsInstallingUpdate(true);
        const ready = await waitForWorkerInstalled(reg.installing);
        setIsInstallingUpdate(false);

        if (ready || (reg.waiting && navigator.serviceWorker.controller)) {
          setUpdateAvailable(true);
          setUpdateDismissed(false);
          return { hasUpdate: true };
        }
      }

      return { hasUpdate: false };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Check failed';
      console.warn('Update check failed:', err);
      return { hasUpdate: false, error: message };
    } finally {
      setIsCheckingUpdate(false);
    }
  }, []);

  // Activate the waiting service worker and reload
  const applyUpdate = useCallback(async () => {
    let reg = registrationRef.current;
    if (!reg && 'serviceWorker' in navigator) {
      try {
        reg = (await navigator.serviceWorker.getRegistration()) || null;
        if (reg) {
          registrationRef.current = reg;
        }
      } catch {
        // Ignore lookup error and fall back to reload
      }
    }

    if (reg?.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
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
    isInstallingUpdate,
    updateDismissed,
    lastCheckedTime,
    checkForUpdate,
    applyUpdate,
    dismissUpdate,
  };
}
