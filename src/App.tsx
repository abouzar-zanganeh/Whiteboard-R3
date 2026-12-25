import React, { useEffect, useState, useRef, useCallback } from 'react';
import Whiteboard from './components/Whiteboard';
import { LoadingProgress } from './components/LoadingProgress';
import { get, set, del } from 'idb-keyval';
import { v4 as uuidv4 } from 'uuid';
import { Plus, X, ChevronLeft, ChevronRight, Video, FileText, Timer as TimerIcon } from 'lucide-react';
import { Stroke, ClosedTab, ViewportState, TextStroke, Shortcuts } from './types';
import { useTabReorder } from './hooks/useTabReorder';
import { useSmoothWheelScroll } from './hooks/useSmoothWheelScroll';
import { removeTabHistory } from './hooks/useHistory';
import { getNextBoardTitle } from './utils/tabs';
import { removePdfFromCache } from './hooks/usePdfDocument';
import { createAudioAttachmentFromFile, isAudioFile } from './utils/pdfAudio';
import { deleteVideoDocument, cleanupVideoObjectUrl, isVideoFile } from './utils/videoStorage';
import { ingestVideoFile, ingestVideoUrl } from './utils/videoImport';
import { OpenVideoModal } from './components/OpenVideoModal';
import { useTimerManager } from './hooks/useTimerManager';
import { useMediaPlaybackManager } from './hooks/useMediaPlaybackManager';
import { PersistentMediaHost } from './components/PersistentMediaHost';
import { TimerTab } from './components/TimerTab';
import { TimerFloatingWidget } from './components/TimerFloatingWidget';
import HeaderAppMenu from './components/HeaderAppMenu';
import SettingsModal from './components/SettingsModal';
import ShortcutsModal from './components/ShortcutsModal';
import ChangelogModal from './components/ChangelogModal';
import InstallPwaModal from './components/InstallPwaModal';
import UpdateNotificationToast from './components/UpdateNotificationToast';
import { usePWA } from './usePWA';
import { useTheme } from './hooks/useTheme';
import { loadSavedShortcuts } from './hooks/useKeyboardShortcuts';
import { isNewVersionAvailable, isNewBuildAvailable, CURRENT_VERSION, CURRENT_BUILD } from './data/version';

export interface Tab {
  id: string;
  title: string;
  isPdf?: boolean;
  pdfDocId?: string;
  pdfFileName?: string;
  totalPages?: number;
  pageDimensions?: Array<{ width: number; height: number }>;
  isVideo?: boolean;
  videoDocId?: string;
  videoUrl?: string;
  videoFileName?: string;
  videoAspect?: number;
  videoDuration?: number;
  isTimer?: boolean;
}

export default function App() {
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [closedTabs, setClosedTabs] = useState<ClosedTab[]>([]);
  const [uiVisible, setUiVisible] = useState(true);
  const [elementsHiddenByTab, setElementsHiddenByTab] = useState<Record<string, boolean>>({});
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [bootProgress, setBootProgress] = useState(15);
  const [initialStrokes, setInitialStrokes] = useState<Stroke[]>([]);
  const [initialViewport, setInitialViewport] = useState<ViewportState | undefined>(undefined);
  const [loadingTab, setLoadingTab] = useState(false);
  const [openVideoModalOpen, setOpenVideoModalOpen] = useState(false);

  const handleToggleElementsVisible = useCallback((tabId: string) => {
    setElementsHiddenByTab(prev => {
      const next = { ...prev };
      if (next[tabId]) {
        delete next[tabId];
      } else {
        next[tabId] = true;
      }
      return next;
    });
  }, []);

  // Theme management & reactivity
  const { themeMode, setThemeMode, resolvedDark, swatches } = useTheme();
  const isDark = resolvedDark;

  // PWA & update management
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isOffline,
    showInstallModal,
    setShowInstallModal,
    triggerInstall,
    updateAvailable,
    isCheckingUpdate,
    isInstallingUpdate,
    updateDismissed,
    lastCheckedTime,
    checkForUpdate,
    applyUpdate,
    dismissUpdate,
  } = usePWA();

  // App-Wide Header Menu & Modal States
  const [centralMenuOpen, setCentralMenuOpen] = useState(false);
  const [recentTabsSubmenuOpen, setRecentTabsSubmenuOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [shortcutPanelOpen, setShortcutPanelOpen] = useState(false);
  const [changelogModalOpen, setChangelogModalOpen] = useState(false);
  const [isUpgradeNotice, setIsUpgradeNotice] = useState(false);
  const [recordingAction, setRecordingAction] = useState<keyof Shortcuts | null>(null);
  const [shortcuts, setShortcuts] = useState<Shortcuts>(loadSavedShortcuts);

  // Global Toast Notifications
  const [toastMsg, setToastMsg] = useState('');
  const [showToast, setShowToast] = useState(false);
  const toastTimerRef = useRef<NodeJS.Timeout | number | null>(null);

  const triggerToast = useCallback((msg: string, duration = 3000) => {
    setToastMsg(msg);
    setShowToast(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setShowToast(false), duration);
  }, []);

  // Check for app version and build updates
  useEffect(() => {
    if (!isLoaded) return;
    const lastSeenVersion = localStorage.getItem('app_last_seen_version');
    const lastSeenBuildStr = localStorage.getItem('app_last_seen_build');
    const lastSeenBuild = lastSeenBuildStr ? parseInt(lastSeenBuildStr, 10) : null;

    if (isNewVersionAvailable(lastSeenVersion)) {
      setIsUpgradeNotice(true);
      setChangelogModalOpen(true);
    } else if (isNewBuildAvailable(lastSeenBuild)) {
      // Build-only update: non-intrusive toast confirmation
      triggerToast(`⚡ Active Build #${CURRENT_BUILD} loaded (v${CURRENT_VERSION})`, 4000);
      localStorage.setItem('app_last_seen_build', String(CURRENT_BUILD));
    }
  }, [isLoaded, triggerToast]);

  // Listen for global modal open, toast events, and shortcut updates
  useEffect(() => {
    const handleOpenShortcuts = () => setShortcutPanelOpen(true);
    const handleOpenSettings = () => setSettingsModalOpen(true);
    const handleOpenChangelog = () => setChangelogModalOpen(true);
    const handleToastEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ message?: string }>;
      if (customEvent.detail?.message) {
        triggerToast(customEvent.detail.message);
      }
    };
    const handleShortcutsUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<Shortcuts>;
      if (customEvent.detail) {
        setShortcuts(customEvent.detail);
      } else {
        setShortcuts(loadSavedShortcuts());
      }
    };
    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === 'wb-shortcuts') {
        setShortcuts(loadSavedShortcuts());
      }
    };

    window.addEventListener('wb-open-shortcuts', handleOpenShortcuts);
    window.addEventListener('wb-open-settings', handleOpenSettings);
    window.addEventListener('wb-open-changelog', handleOpenChangelog);
    window.addEventListener('wb-toast', handleToastEvent);
    window.addEventListener('wb-shortcuts-updated', handleShortcutsUpdated);
    window.addEventListener('storage', handleStorageEvent);

    return () => {
      window.removeEventListener('wb-open-shortcuts', handleOpenShortcuts);
      window.removeEventListener('wb-open-settings', handleOpenSettings);
      window.removeEventListener('wb-open-changelog', handleOpenChangelog);
      window.removeEventListener('wb-toast', handleToastEvent);
      window.removeEventListener('wb-shortcuts-updated', handleShortcutsUpdated);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, [triggerToast]);

  // Single Source of Truth for Timer & Stopwatch Suite
  const timerManager = useTimerManager();

  // Single Source of Truth for Persistent Audio & Video Playback across tab and app focus changes
  const mediaManager = useMediaPlaybackManager({
    tabs,
    activeTabId,
  });

  // In-memory cache for fast, zero-delay tab switching
  const viewportsRef = useRef<{ [key: string]: ViewportState }>({});
  const strokesCacheRef = useRef<{ [key: string]: Stroke[] }>({});

  const tabsContainerRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  const addButtonRef = useRef<HTMLButtonElement | null>(null);

  const tabsRef = useRef<Tab[]>(tabs);
  tabsRef.current = tabs;

  // Open or switch to singleton Timer & Stopwatch tab
  const handleOpenTimer = useCallback(async () => {
    const currentTabs = tabsRef.current;
    const existingTimerTab = currentTabs.find(t => t.isTimer);
    if (existingTimerTab) {
      switchToTab(existingTimerTab.id);
      return;
    }

    const timerTabId = 'timer-tab-singleton';
    const newTimerTab: Tab = {
      id: timerTabId,
      title: 'Timer',
      isTimer: true,
    };

    const updated = [...currentTabs, newTimerTab];
    setTabs(updated);
    await set('wb-tabs', updated);
    switchToTab(timerTabId);
  }, []);

  useEffect(() => {
    // Migration: load legacy localStorage if any
    const migrateAndLoad = async () => {
      setBootProgress(25);
      let savedTabs = await get<Tab[]>('wb-tabs');
      if (!savedTabs || savedTabs.length === 0) {
        // First time or migrating
        const legacyStrokes = localStorage.getItem('wb-strokes');
        const defaultTab = { id: uuidv4(), title: 'Board 1' };
        savedTabs = [defaultTab];
        await set('wb-tabs', savedTabs);
        if (legacyStrokes) {
          try {
            await set(`wb-strokes-${defaultTab.id}`, JSON.parse(legacyStrokes));
          } catch(e) {}
        }
      }
      setTabs(savedTabs);
      setBootProgress(50);

      const savedClosed = (await get<ClosedTab[]>('wb-closed-tabs')) || [];
      setClosedTabs(savedClosed);
      setBootProgress(70);

      // Verify custom typography and document fonts
      if (document.fonts?.ready) {
        try {
          await document.fonts.ready;
        } catch(e) {}
      }
      setBootProgress(85);

      const lastActive = localStorage.getItem('wb-active-tab');
      let targetId = savedTabs[0].id;
      if (lastActive && savedTabs.find(t => t.id === lastActive)) {
        targetId = lastActive;
      }

      setActiveTabId(targetId);
    };
    migrateAndLoad();

    const handleTabsUpdated = async (e: Event) => {
      const customEvent = e as CustomEvent<{ newActiveTabId?: string }>;
      const savedTabs = (await get<Tab[]>('wb-tabs')) || [];
      setTabs(savedTabs);
      const savedClosed = (await get<ClosedTab[]>('wb-closed-tabs')) || [];
      setClosedTabs(savedClosed);
      if (customEvent.detail?.newActiveTabId) {
        switchToTab(customEvent.detail.newActiveTabId);
      }
    };
    
    const handleOpenPdf = async (e: Event) => {
      const customEvent = e as CustomEvent<{ pdfDocId: string, filename: string, tabId?: string }>;
      const { pdfDocId, filename, tabId } = customEvent.detail;
      const newTabId = tabId || uuidv4();
      const newTab: Tab = {
        id: newTabId,
        title: filename,
        isPdf: true,
        pdfDocId,
        pdfFileName: filename,
      };
      const defaultVp: ViewportState = { panX: 0, panY: 0, scale: 1 };
      viewportsRef.current[newTabId] = defaultVp;
      strokesCacheRef.current[newTabId] = [];
      await set(`wb-strokes-${newTabId}`, []);
      await set(`wb-viewport-${newTabId}`, defaultVp);
      setInitialStrokes([]);
      setInitialViewport(defaultVp);
      setTabs(prev => {
        const updated = [...prev, newTab];
        set('wb-tabs', updated);
        return updated;
      });
      switchToTab(newTab.id);
    };

    const handleOpenVideo = async (e: Event) => {
      const customEvent = e as CustomEvent<{
        videoDocId?: string;
        videoUrl?: string;
        filename: string;
        tabId?: string;
        aspectRatio?: number;
        duration?: number;
      }>;
      const { videoDocId, videoUrl, filename, tabId, aspectRatio, duration } = customEvent.detail;
      const newTabId = tabId || uuidv4();
      const newTab: Tab = {
        id: newTabId,
        title: filename,
        isVideo: true,
        videoDocId,
        videoUrl,
        videoFileName: filename,
        videoAspect: aspectRatio || 16 / 9,
        videoDuration: duration,
      };
      const defaultVp: ViewportState = { panX: 0, panY: 0, scale: 1 };
      viewportsRef.current[newTabId] = defaultVp;
      strokesCacheRef.current[newTabId] = [];
      await set(`wb-strokes-${newTabId}`, []);
      await set(`wb-viewport-${newTabId}`, defaultVp);
      setInitialStrokes([]);
      setInitialViewport(defaultVp);
      setTabs(prev => {
        const updated = [...prev, newTab];
        set('wb-tabs', updated);
        return updated;
      });
      switchToTab(newTab.id);
    };

    const handleOpenTimerEvent = () => {
      handleOpenTimer();
    };

    window.addEventListener('wb-tabs-updated', handleTabsUpdated);
    window.addEventListener('wb-open-pdf', handleOpenPdf);
    window.addEventListener('wb-open-video', handleOpenVideo);
    window.addEventListener('wb-open-timer', handleOpenTimerEvent);
    return () => {
      window.removeEventListener('wb-tabs-updated', handleTabsUpdated);
      window.removeEventListener('wb-open-pdf', handleOpenPdf);
      window.removeEventListener('wb-open-video', handleOpenVideo);
      window.removeEventListener('wb-open-timer', handleOpenTimerEvent);
    };
  }, [handleOpenTimer]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }

      // Shift+H: toggle UI visibility
      if (e.shiftKey && (e.key === 'H' || e.key === 'h')) {
        e.preventDefault();
        setUiVisible(prev => {
          const next = !prev;
          triggerToast(next ? 'Toolbars visible' : 'Toolbars hidden (Press Shift+H to restore)');
          return next;
        });
        return;
      }

      // Shift+T: switch to or open singleton Timer tab
      if (e.shiftKey && (e.key === 'T' || e.key === 't')) {
        e.preventDefault();
        handleOpenTimer();
        return;
      }

      // ?: open shortcuts modal
      if (e.key === '?' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setShortcutPanelOpen(true);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleOpenTimer, triggerToast]);

  useEffect(() => {
    if (!activeTabId) return;

    const cachedStrokes = strokesCacheRef.current[activeTabId];
    const cachedVp = viewportsRef.current[activeTabId];

    if (cachedStrokes && cachedVp) {
      // Already handled synchronously in switchToTab
      localStorage.setItem('wb-active-tab', activeTabId);
      return;
    }

    let isCancelled = false;
    localStorage.setItem('wb-active-tab', activeTabId);

    Promise.all([
      get<Stroke[]>(`wb-strokes-${activeTabId}`),
      get<ViewportState>(`wb-viewport-${activeTabId}`)
    ]).then(([strokes, vp]) => {
      if (!isCancelled) {
        const activeVp = vp || { panX: 0, panY: 0, scale: 1 };
        viewportsRef.current[activeTabId] = activeVp;
        const activeStrokes = strokes || [];
        strokesCacheRef.current[activeTabId] = activeStrokes;
        setInitialStrokes(activeStrokes);
        setInitialViewport(activeVp);
        setBootProgress(100);
        setLoadingTab(false);
        setIsLoaded(true);
      }
    });

    return () => { isCancelled = true; };
  }, [activeTabId]);

  useEffect(() => {
    if (!activeTabId) return;

    const timer = setTimeout(() => {
      const isLastTab = tabs.length > 0 && activeTabId === tabs[tabs.length - 1].id;
      if (isLastTab && addButtonRef.current) {
        addButtonRef.current.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'nearest',
        });
      } else if (tabRefs.current[activeTabId]) {
        tabRefs.current[activeTabId]?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'nearest',
        });
      }
    }, 50);

    return () => clearTimeout(timer);
  }, [activeTabId, tabs]);

  const {
    handleWheel: handleTabWheel,
    stop: stopSmoothTabScroll,
    scrollBy: smoothScrollTabsBy,
  } = useSmoothWheelScroll(tabsContainerRef, {
    orientation: 'horizontal',
    lerpFactor: 0.18,
  });

  const handleViewportChange = (tabId: string, vp: ViewportState) => {
    viewportsRef.current[tabId] = vp;
  };

  const handleStrokesChange = (tabId: string, strokes: Stroke[]) => {
    strokesCacheRef.current[tabId] = strokes;
  };

  const switchToTab = (id: string) => {
    if (strokesCacheRef.current[id] && viewportsRef.current[id]) {
      setInitialStrokes(strokesCacheRef.current[id]);
      setInitialViewport(viewportsRef.current[id]);
      setLoadingTab(false);
      setIsLoaded(true);
    } else {
      setInitialStrokes([]);
      setInitialViewport(null);
      setLoadingTab(true);
    }
    setActiveTabId(id);
  };

  const handleSelectTab = (id: string) => {
    if (id === activeTabId) return;
    switchToTab(id);
  };

  const handleAddTab = async () => {
    const newTab = { id: uuidv4(), title: getNextBoardTitle(tabs) };
    const newTabs = [...tabs, newTab];
    const defaultVp: ViewportState = { panX: 0, panY: 0, scale: 1 };
    viewportsRef.current[newTab.id] = defaultVp;
    strokesCacheRef.current[newTab.id] = [];
    await set(`wb-strokes-${newTab.id}`, []);
    await set(`wb-viewport-${newTab.id}`, defaultVp);
    await set('wb-tabs', newTabs);
    setTabs(newTabs);
    setInitialStrokes([]);
    setInitialViewport(defaultVp);
    switchToTab(newTab.id);
  };

  const handleCloseTab = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (tabs.length === 1) return; // don't close last tab

    const targetTab = tabs.find(t => t.id === id);
    if (!targetTab) return;

    // Check if the tab has any drawings/strokes
    const tabStrokes = (await get<Stroke[]>(`wb-strokes-${id}`)) || [];
    const hasContent = tabStrokes.length > 0;

    const idx = tabs.findIndex(t => t.id === id);
    const newTabs = tabs.filter(t => t.id !== id);
    setTabs(newTabs);
    await set('wb-tabs', newTabs);

    if (hasContent) {
      const newClosedItem: ClosedTab = {
        id: targetTab.id,
        title: targetTab.title,
        closedAt: Date.now(),
      };

      const updatedClosed = [newClosedItem, ...closedTabs.filter(ct => ct.id !== id)];
      if (updatedClosed.length > 10) {
        const overflow = updatedClosed.pop();
        if (overflow) {
          await del(`wb-strokes-${overflow.id}`);
          await del(`wb-viewport-${overflow.id}`);
          delete viewportsRef.current[overflow.id];
          delete strokesCacheRef.current[overflow.id];
          removePdfFromCache(overflow.id);
          mediaManager.cleanupTabMedia(overflow.id);
          removeTabHistory(overflow.id);
          setElementsHiddenByTab(prev => {
            if (!prev[overflow.id]) return prev;
            const next = { ...prev };
            delete next[overflow.id];
            return next;
          });
        }
      }

      setClosedTabs(updatedClosed);
      await set('wb-closed-tabs', updatedClosed);
    } else {
      // Delete strokes & viewport data for empty tabs without keeping in history
      await del(`wb-strokes-${id}`);
      await del(`wb-viewport-${id}`);
      delete viewportsRef.current[id];
      delete strokesCacheRef.current[id];
      removePdfFromCache(id);
      mediaManager.cleanupTabMedia(id);
      removeTabHistory(id);
      setElementsHiddenByTab(prev => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }

    if (activeTabId === id) {
      const newActiveIdx = idx === newTabs.length ? idx - 1 : idx;
      switchToTab(newTabs[newActiveIdx].id);
    }
  };

  const handleReopenClosedTab = async (closedTab: ClosedTab) => {
    const updatedClosed = closedTabs.filter(ct => ct.id !== closedTab.id);
    setClosedTabs(updatedClosed);
    await set('wb-closed-tabs', updatedClosed);

    const newTab = { id: closedTab.id, title: closedTab.title };
    const newTabs = [...tabs, newTab];
    setTabs(newTabs);
    await set('wb-tabs', newTabs);

    switchToTab(closedTab.id);
  };

  const handleClearRecentTabs = async () => {
    for (const ct of closedTabs) {
      await del(`wb-strokes-${ct.id}`);
      await del(`wb-viewport-${ct.id}`);
      delete viewportsRef.current[ct.id];
      delete strokesCacheRef.current[ct.id];
      removePdfFromCache(ct.id);
      mediaManager.cleanupTabMedia(ct.id);
      removeTabHistory(ct.id);
    }
    setClosedTabs([]);
    await set('wb-closed-tabs', []);
  };

  const handleTabRename = async (id: string, newTitle: string) => {
    const newTabs = tabs.map(t => t.id === id ? { ...t, title: newTitle } : t);
    setTabs(newTabs);
    await set('wb-tabs', newTabs);
  };

  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>('');
  const editInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editingTabId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingTabId]);

  const handleStartRename = (tab: Tab) => {
    setEditingTabId(tab.id);
    setEditingTitle(tab.title);
  };

  const handleFinishRename = async () => {
    if (editingTabId) {
      const trimmed = editingTitle.trim();
      if (trimmed) {
        await handleTabRename(editingTabId, trimmed);
      }
      setEditingTabId(null);
    }
  };

  const handleReorderTabs = async (reorderedTabs: Tab[]) => {
    setTabs(reorderedTabs);
    await set('wb-tabs', reorderedTabs);
  };

  const {
    dragState,
    tabTransforms,
    handleTabPointerDown,
  } = useTabReorder({
    tabs,
    activeTabId,
    tabsContainerRef,
    tabRefs,
    onReorder: handleReorderTabs,
    onSelectTab: handleSelectTab,
  });

  const [scrollInfo, setScrollInfo] = useState({
    left: 0,
    ratio: 100,
    canScroll: false,
    canScrollLeft: false,
    canScrollRight: false
  });
  const [isUserActive, setIsUserActive] = useState(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleScroll = () => {
    if (tabsContainerRef.current) {
      const el = tabsContainerRef.current;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll > 2) {
        const leftPercent = (el.scrollLeft / el.scrollWidth) * 100;
        const ratioPercent = (el.clientWidth / el.scrollWidth) * 100;
        const canScrollLeft = el.scrollLeft > 3;
        const canScrollRight = el.scrollLeft < maxScroll - 3;
        setScrollInfo({
          left: leftPercent,
          ratio: ratioPercent,
          canScroll: true,
          canScrollLeft,
          canScrollRight
        });

        setIsUserActive(true);
        if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
        scrollTimeoutRef.current = setTimeout(() => {
          setIsUserActive(false);
        }, 1200);
      } else {
        setScrollInfo({
          left: 0,
          ratio: 100,
          canScroll: false,
          canScrollLeft: false,
          canScrollRight: false
        });
      }
    }
  };

  const scrollTabs = (direction: 'left' | 'right') => {
    if (tabsContainerRef.current) {
      const scrollAmount = Math.max(200, tabsContainerRef.current.clientWidth * 0.45);
      const delta = direction === 'left' ? -scrollAmount : scrollAmount;

      // Keep user active indicator visible during consecutive clicks
      setIsUserActive(true);
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = setTimeout(() => {
        setIsUserActive(false);
      }, 1500);

      // Smoothly interpolate using our SSOT smooth scroll engine
      smoothScrollTabsBy({ left: delta });
    }
  };

  useEffect(() => {
    handleScroll();
    window.addEventListener('resize', handleScroll);
    return () => window.removeEventListener('resize', handleScroll);
  }, [tabs]);

  // Global tab keyboard shortcuts:
  // - Shift+T: Switch to or open the Timer tab
  // - Ctrl/Cmd+Shift+ArrowLeft/ArrowRight: Navigate to neighboring tab (non-looping)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (settingsModalOpen || shortcutPanelOpen || changelogModalOpen || openVideoModalOpen) {
        return;
      }

      const activeEl = document.activeElement;
      const isInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          (activeEl as HTMLElement).isContentEditable);

      if (isInput) return;

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey) {
        if (e.key === 'ArrowLeft' || e.code === 'ArrowLeft' || e.key === 'ArrowRight' || e.code === 'ArrowRight') {
          e.preventDefault();
          if (!activeTabId || tabs.length <= 1) return;
          const currentIdx = tabs.findIndex(t => t.id === activeTabId);
          if (currentIdx === -1) return;

          const isLeft = e.key === 'ArrowLeft' || e.code === 'ArrowLeft';
          const targetIdx = isLeft ? currentIdx - 1 : currentIdx + 1;
          if (targetIdx < 0 || targetIdx >= tabs.length) return;

          handleSelectTab(tabs[targetIdx].id);
          return;
        }
      }

      if (e.shiftKey && (e.key === 'T' || e.key === 't' || e.code === 'KeyT') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleOpenTimer();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    handleOpenTimer,
    tabs,
    activeTabId,
    settingsModalOpen,
    shortcutPanelOpen,
    changelogModalOpen,
    openVideoModalOpen,
  ]);

  if (!isLoaded || !activeTabId) return null;

  const handleOpenPickedFile = async (file: File) => {
    const lowerName = file.name.toLowerCase();

    // 1. PDF Document
    if (file.type === 'application/pdf' || lowerName.endsWith('.pdf')) {
      const { ingestPdfFile } = await import('./utils/pdfImport');
      try {
        triggerToast(`Opening PDF: ${file.name}`);
        await ingestPdfFile(file);
      } catch (error) {
        console.error('Failed to import PDF:', error);
        triggerToast('Failed to import PDF');
      }
      return;
    }

    // 2. Video File
    if (isVideoFile(file.name) || file.type.startsWith('video/')) {
      try {
        triggerToast(`Opening Video: ${file.name}`);
        await ingestVideoFile(file);
      } catch (error) {
        console.error('Failed to import Video:', error);
        triggerToast('Failed to import Video');
      }
      return;
    }

    // 3. Audio File (attach to active canvas/PDF tab, or create a new board tab if on Timer/Video)
    if (isAudioFile(file.name) || file.type.startsWith('audio/')) {
      try {
        const currentTab = tabsRef.current.find(t => t.id === activeTabId);
        let targetTabId = currentTab && !currentTab.isTimer && !currentTab.isVideo ? currentTab.id : null;

        if (!targetTabId) {
          const newTab: Tab = { id: uuidv4(), title: getNextBoardTitle(tabsRef.current) };
          const newTabs = [...tabsRef.current, newTab];
          const defaultVp: ViewportState = { panX: 0, panY: 0, scale: 1 };
          viewportsRef.current[newTab.id] = defaultVp;
          strokesCacheRef.current[newTab.id] = [];
          await set(`wb-strokes-${newTab.id}`, []);
          await set(`wb-viewport-${newTab.id}`, defaultVp);
          await set('wb-tabs', newTabs);
          setTabs(newTabs);
          setInitialStrokes([]);
          setInitialViewport(defaultVp);
          switchToTab(newTab.id);
          targetTabId = newTab.id;
        }

        const att = await createAudioAttachmentFromFile(file, targetTabId, 0);
        mediaManager.openAudioTrack(targetTabId, att, {
          initialTime: 0,
          initialVolume: 1.0,
          initialIsPlaying: true,
          initialLoopA: null,
          initialLoopB: null,
        });
        triggerToast(`Loaded audio: ${file.name}`);
      } catch (error) {
        console.error('Failed to load audio file:', error);
        triggerToast('Failed to load audio file');
      }
      return;
    }

    // 4. Image File
    if (file.type.startsWith('image/')) {
      const currentTab = tabsRef.current.find(t => t.id === activeTabId);
      if (currentTab && !currentTab.isTimer) {
        window.dispatchEvent(new CustomEvent('wb-import-image-file', { detail: { file } }));
      } else {
        triggerToast('Switch to a whiteboard canvas tab to place images');
      }
      return;
    }

    triggerToast(`Unsupported file type: ${file.name}`);
  };

  const handleGlobalDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleGlobalDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file) {
        await handleOpenPickedFile(file);
      }
    }
  };

  return (
    <div 
      className="flex flex-col h-screen w-screen overflow-hidden bg-[#F7F7F5] dark:bg-[#1C1C1E]"
      onDragOver={handleGlobalDragOver}
      onDrop={handleGlobalDrop}
      onScroll={(e) => {
        e.currentTarget.scrollLeft = 0;
        e.currentTarget.scrollTop = 0;
      }}
    >
      <style>{`
        .no-scrollbar::-webkit-scrollbar {
          display: none !important;
          width: 0 !important;
          height: 0 !important;
        }
        .no-scrollbar {
          -ms-overflow-style: none !important;
          scrollbar-width: none !important;
        }
      `}</style>
      <div className={`group relative z-[200] flex items-stretch bg-[#F7F7F5] dark:bg-[#1C1C1E] flex-shrink-0 transition-all duration-300 ease-in-out ${
        uiVisible ? 'opacity-100 max-h-14 overflow-visible' : 'opacity-0 max-h-0 overflow-hidden pointer-events-none'
      }`}>
        {/* Floating Top Scroll Indicator on hover */}
        {scrollInfo.canScroll && (
          <div className="absolute top-0 left-3 right-12 h-[2px] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50 bg-black/5 dark:bg-white/10 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gray-400/70 dark:bg-gray-500/70 rounded-full transition-all duration-75"
              style={{ marginLeft: `${scrollInfo.left}%`, width: `${scrollInfo.ratio}%` }}
            />
          </div>
        )}

        {/* Scrollable Tabs Section Wrapper */}
        <div className="relative flex-1 flex items-stretch min-w-0 bg-[#EAEAE7] dark:bg-[#252528] rounded-br-xl">
          {/* Left Scroll Chevron Button */}
          {scrollInfo.canScrollLeft && (
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
              }}
              onClick={() => scrollTabs('left')}
              title="Scroll left"
              className={`absolute left-1 top-1/2 -translate-y-1/2 z-30 w-7 h-7 rounded-full bg-white/90 dark:bg-[#2C2C2E]/90 hover:bg-white dark:hover:bg-[#38383A] text-gray-800 dark:text-gray-100 shadow-md border border-gray-300/80 dark:border-gray-700/80 transition-all duration-200 flex items-center justify-center cursor-pointer hover:scale-110 active:scale-95 ${
                isUserActive ? 'opacity-100 scale-100' : 'opacity-0 group-hover:opacity-100 group-active:opacity-100'
              }`}
            >
              <ChevronLeft size={15} />
            </button>
          )}

          {/* Scrollable Tabs Section */}
          <div 
            ref={tabsContainerRef}
            onWheel={handleTabWheel}
            onScroll={handleScroll}
            onTouchStart={() => {
              stopSmoothTabScroll();
              setIsUserActive(true);
              if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
              scrollTimeoutRef.current = setTimeout(() => setIsUserActive(false), 1500);
            }}
            onPointerDown={() => {
              stopSmoothTabScroll();
            }}
            className="no-scrollbar flex-1 flex items-end px-3 pt-2 pb-0 gap-1.5 overflow-x-auto overflow-y-clip min-w-0 [touch-action:pan-x]"
          >
            {tabs.map((tab, index) => {
              const isDragged = dragState?.tabId === tab.id;
              const isDragging = !!dragState?.isDragging;
              const transformX = tabTransforms[tab.id] || 0;
              const isActive = activeTabId === tab.id;
              const isEditing = editingTabId === tab.id;
              const playingType = mediaManager.playingTabTypes[tab.id];

              return (
                <div
                  key={tab.id}
                  ref={(el) => { tabRefs.current[tab.id] = el; }}
                  onPointerDown={(e) => {
                    if (isEditing) return;
                    handleTabPointerDown(e, tab.id, index);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    handleStartRename(tab);
                  }}
                  style={{
                    transform: transformX !== 0 ? `translateX(${transformX}px)` : undefined,
                    transition: isDragged && isDragging
                      ? 'none'
                      : dragState
                        ? 'transform 180ms cubic-bezier(0.2, 0, 0, 1), background-color 150ms ease, border-color 150ms ease, box-shadow 180ms ease'
                        : 'background-color 150ms ease, border-color 150ms ease, box-shadow 180ms ease',
                    zIndex: isDragged ? 50 : isActive ? 20 : 10,
                    touchAction: 'none',
                  }}
                  className={`group/tab relative flex items-center px-3.5 py-1.5 h-9 min-w-[105px] max-w-[200px] rounded-t-xl cursor-pointer border select-none flex-shrink-0 -mb-[1px] ${
                    isDragged
                      ? isActive
                        ? 'shadow-xl ring-1 ring-black/10 dark:ring-white/10 scale-[1.02] opacity-100 bg-[#F7F7F5] dark:bg-[#1C1C1E] border-gray-300 dark:border-gray-700/80 text-gray-900 dark:text-white font-semibold'
                        : 'shadow-lg ring-1 ring-black/5 dark:ring-white/5 scale-[1.02] opacity-95 bg-[#E8E8E6] dark:bg-[#252528] border-gray-400/80 dark:border-gray-600/80 text-gray-800 dark:text-gray-200 font-medium'
                      : isActive
                        ? 'bg-[#F7F7F5] dark:bg-[#1C1C1E] border-gray-300 dark:border-gray-700/80 border-b-[#F7F7F5] dark:border-b-[#1C1C1E] text-gray-900 dark:text-white font-semibold'
                        : 'bg-transparent border-transparent text-gray-600 dark:text-gray-400 hover:bg-black/5 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-gray-200'
                  }`}
                >
                  <div className="relative inline-flex items-center min-w-0 max-w-[145px] overflow-hidden flex-1">
                    {tab.isTimer ? (
                      <TimerIcon size={13} className="mr-1.5 flex-shrink-0 text-orange-500" />
                    ) : tab.isVideo ? (
                      <Video size={13} className="mr-1.5 flex-shrink-0 text-blue-500" />
                    ) : tab.isPdf ? (
                      <FileText size={13} className="mr-1.5 flex-shrink-0 text-red-500" />
                    ) : null}
                    {isEditing ? (
                      <input
                        ref={editInputRef}
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onBlur={handleFinishRename}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleFinishRename();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setEditingTabId(null);
                          }
                        }}
                        className="w-full bg-white dark:bg-[#2C2C2E] text-xs font-semibold px-1.5 py-0.5 rounded border border-orange-500 outline-none text-gray-900 dark:text-white cursor-text"
                      />
                    ) : (
                      <span
                        title={tab.title}
                        className={`text-xs truncate cursor-pointer select-none ${
                          isActive
                            ? 'font-semibold text-gray-900 dark:text-white'
                            : isDragged
                              ? 'font-medium text-gray-800 dark:text-gray-200'
                              : 'font-medium text-gray-600 dark:text-gray-400'
                        }`}
                      >
                        {tab.title || ' '}
                      </span>
                    )}
                  </div>
                  {playingType && (
                    <span
                      title={playingType === 'video' ? 'Playing video audio' : 'Playing audio'}
                      aria-label={playingType === 'video' ? 'Playing video audio' : 'Playing audio'}
                      className="ml-1.5 flex items-end gap-[1.5px] h-3 shrink-0"
                    >
                      <span className="w-[2px] h-2 bg-blue-500 dark:bg-blue-400 rounded-full animate-pulse" />
                      <span className="w-[2px] h-3 bg-blue-500 dark:bg-blue-400 rounded-full animate-pulse [animation-delay:150ms]" />
                      <span className="w-[2px] h-1.5 bg-blue-500 dark:bg-blue-400 rounded-full animate-pulse [animation-delay:300ms]" />
                    </span>
                  )}
                  <button
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => handleCloseTab(e, tab.id)}
                    disabled={tabs.length === 1}
                    className={`p-1 ml-1.5 rounded-lg transition-all flex-shrink-0 flex items-center justify-center z-20 ${
                      tabs.length > 1
                        ? 'opacity-40 hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 text-current'
                        : 'opacity-20 cursor-not-allowed text-gray-400'
                    }`}
                  >
                    <X size={13} />
                  </button>
                </div>
              );
            })}
            <button
              ref={addButtonRef}
              onClick={handleAddTab}
              title="Add new board"
              className={`flex items-center justify-center w-8 h-8 mb-1 rounded-xl bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15 text-gray-700 dark:text-gray-200 transition-all duration-150 flex-shrink-0 cursor-pointer self-center ${
                dragState ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <span className="text-lg font-bold leading-none select-none">+</span>
            </button>
          </div>

          {/* Right Scroll Chevron Button */}
          {scrollInfo.canScrollRight && (
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
              }}
              onClick={() => scrollTabs('right')}
              title="Scroll right"
              className={`absolute right-1 top-1/2 -translate-y-1/2 z-30 w-7 h-7 rounded-full bg-white/90 dark:bg-[#2C2C2E]/90 hover:bg-white dark:hover:bg-[#38383A] text-gray-800 dark:text-gray-100 shadow-md border border-gray-300/80 dark:border-gray-700/80 transition-all duration-200 flex items-center justify-center cursor-pointer hover:scale-110 active:scale-95 ${
                isUserActive ? 'opacity-100 scale-100' : 'opacity-0 group-hover:opacity-100 group-active:opacity-100'
              }`}
            >
              <ChevronRight size={15} />
            </button>
          )}
        </div>

        {/* Menu Container pinned to the right side of the tab strip */}
        <div 
          id="header-menu-container" 
          className="flex items-center px-3 shrink-0 bg-[#F7F7F5] dark:bg-[#1C1C1E]"
        >
          <HeaderAppMenu
            uiVisible={uiVisible}
            centralMenuOpen={centralMenuOpen}
            setCentralMenuOpen={setCentralMenuOpen}
            themeMode={themeMode}
            setThemeMode={setThemeMode}
            setSettingsModalOpen={setSettingsModalOpen}
            setShortcutPanelOpen={setShortcutPanelOpen}
            setShowInstallModal={setShowInstallModal}
            isInstalled={isInstalled}
            isInstallable={isInstallable}
            setExportModalOpen={(open) => {
              if (open) {
                const activeTab = tabs.find(t => t.id === activeTabId);
                if (activeTab?.isTimer) {
                  triggerToast('Switch to a whiteboard canvas to export');
                } else {
                  window.dispatchEvent(new CustomEvent('wb-trigger-export'));
                }
              }
            }}
            onQuickExport={() => {
              const activeTab = tabs.find(t => t.id === activeTabId);
              if (activeTab?.isTimer) {
                triggerToast('Switch to a whiteboard canvas to export');
              } else {
                window.dispatchEvent(new CustomEvent('wb-trigger-quick-export'));
              }
            }}
            recentTabsSubmenuOpen={recentTabsSubmenuOpen}
            setRecentTabsSubmenuOpen={setRecentTabsSubmenuOpen}
            closedTabs={closedTabs}
            onReopenClosedTab={handleReopenClosedTab}
            onClearRecentTabs={handleClearRecentTabs}
            setUiVisible={setUiVisible}
            triggerToast={triggerToast}
            handleClearAction={() => {
              const activeTab = tabs.find(t => t.id === activeTabId);
              if (activeTab?.isTimer) {
                triggerToast('Switch to a whiteboard canvas to clear');
              } else {
                window.dispatchEvent(new CustomEvent('wb-trigger-clear'));
              }
            }}
            setIsUpgradeNotice={setIsUpgradeNotice}
            setChangelogModalOpen={setChangelogModalOpen}
            updateAvailable={updateAvailable}
            isCheckingUpdate={isCheckingUpdate}
            isInstallingUpdate={isInstallingUpdate}
            lastCheckedTime={lastCheckedTime}
            onCheckForUpdate={checkForUpdate}
            onApplyUpdate={applyUpdate}
            onOpenFile={() => {
              const input = document.createElement('input');
              input.type = 'file';
              input.accept = '.pdf,video/*,.mp4,.webm,.mov,.m4v,.mkv,audio/*,.mp3,.m4a,.wav,.aac,.ogg,.flac,.weba,.opus,image/*';
              input.onchange = async (e) => {
                const file = (e.target as HTMLInputElement).files?.[0];
                if (file) {
                  await handleOpenPickedFile(file);
                }
              };
              input.click();
            }}
            onOpenVideo={() => setOpenVideoModalOpen(true)}
            onOpenTimer={handleOpenTimer}
            onStartMindMapPresentation={() => {
              const activeTab = tabs.find(t => t.id === activeTabId);
              if (activeTab?.isTimer) {
                triggerToast('Mind Map presentation is available on canvas tabs');
              } else {
                window.dispatchEvent(new CustomEvent('wb-trigger-mindmap-presentation'));
              }
            }}
            hasMindMap={Boolean(activeTabId && (strokesCacheRef.current[activeTabId] || initialStrokes).some(s => s.type === 'text' && (s as TextStroke).isMindMap))}
            isCinemaModeActive={false}
          />
        </div>
      </div>
      <div id="workspace-stage" className="flex-1 relative min-h-0 overflow-hidden">
        <PersistentMediaHost mediaManager={mediaManager} activeTabId={activeTabId} />
        <LoadingProgress
          id="app-boot-loading-indicator"
          loading={!isLoaded || !activeTabId || loadingTab}
          progress={bootProgress}
          label="Loading Workspace"
        />
        {isLoaded && activeTabId && !loadingTab && (() => {
          const activeTab = tabs.find(t => t.id === activeTabId);
          if (activeTab?.isTimer) {
            return (
              <TimerTab
                key={activeTabId}
                timerManager={timerManager}
                isDark={isDark}
              />
            );
          }
          return (
            <Whiteboard
              key={activeTabId}
              tabId={activeTabId}
              isPdf={activeTab?.isPdf}
              pdfDocId={activeTab?.pdfDocId}
              isVideo={activeTab?.isVideo}
              videoDocId={activeTab?.videoDocId}
              videoUrl={activeTab?.videoUrl}
              videoFileName={activeTab?.title}
              initialStrokes={initialStrokes}
              initialViewport={initialViewport}
              onViewportChange={(vp) => handleViewportChange(activeTabId, vp)}
              onStrokesChange={(strokes) => handleStrokesChange(activeTabId, strokes)}
              closedTabs={closedTabs}
              onReopenClosedTab={handleReopenClosedTab}
              onClearRecentTabs={handleClearRecentTabs}
              uiVisible={uiVisible}
              onUiVisibleChange={setUiVisible}
              elementsVisible={!elementsHiddenByTab[activeTabId]}
              onToggleElementsVisible={() => handleToggleElementsVisible(activeTabId)}
              onOpenVideo={() => setOpenVideoModalOpen(true)}
              onOpenTimer={handleOpenTimer}
              shortcuts={shortcuts}
              shortcutPanelOpen={shortcutPanelOpen}
              onOpenShortcutPanel={() => setShortcutPanelOpen(true)}
              onCloseShortcutPanel={() => setShortcutPanelOpen(false)}
              isExternalModalOpen={settingsModalOpen || shortcutPanelOpen || changelogModalOpen || openVideoModalOpen || showInstallModal}
              themeMode={themeMode}
              mediaManager={mediaManager}
            />
          );
        })()}
      </div>

      {/* Floating Ambient Mini-Widget (Picture-in-Picture) when on non-timer tabs */}
      {!tabs.find(t => t.id === activeTabId)?.isTimer && (
        <TimerFloatingWidget
          timerManager={timerManager}
          onNavigateToTimerTab={handleOpenTimer}
          isDark={isDark}
        />
      )}

      <OpenVideoModal
        isOpen={openVideoModalOpen}
        onClose={() => setOpenVideoModalOpen(false)}
        onOpenVideoUrl={(url, title) => {
          ingestVideoUrl(url, title);
        }}
        isDark={isDark}
      />

      {/* App-Wide Modals */}
      <SettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        onToast={triggerToast}
        updateAvailable={updateAvailable}
        isCheckingUpdate={isCheckingUpdate}
        lastCheckedTime={lastCheckedTime}
        onCheckForUpdate={checkForUpdate}
        onApplyUpdate={applyUpdate}
      />

      <ShortcutsModal
        isOpen={shortcutPanelOpen}
        onClose={() => setShortcutPanelOpen(false)}
        shortcuts={shortcuts}
        setShortcuts={setShortcuts}
        recordingAction={recordingAction}
        setRecordingAction={setRecordingAction}
        swatches={swatches}
        triggerToast={triggerToast}
      />

      <ChangelogModal
        isOpen={changelogModalOpen}
        onClose={() => setChangelogModalOpen(false)}
        isUpgradeNotification={isUpgradeNotice}
      />

      <InstallPwaModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        onInstall={triggerInstall}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        isOffline={isOffline}
      />

      {/* Floating Auto-Update Action Notification Toast Banner */}
      <UpdateNotificationToast
        show={updateAvailable && !updateDismissed}
        onUpdate={applyUpdate}
        onDismiss={dismissUpdate}
        isChecking={isCheckingUpdate}
      />

      {/* Global Toast Alert */}
      <div
        className={`fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-800/90 dark:bg-white/95 text-white dark:text-gray-900 font-semibold text-xs py-2 px-5 rounded-full shadow-lg border border-gray-700/50 dark:border-white/20 z-[999] pointer-events-none transition-all duration-200 ${
          showToast ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        {toastMsg}
      </div>
    </div>
  );
}
