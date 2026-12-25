import React from 'react';
import { createPortal } from 'react-dom';
import {
  Menu,
  ChevronDown,
  Sun,
  Moon,
  Laptop,
  Settings,
  Keyboard,
  DownloadCloud,
  Download,
  History,
  ChevronRight,
  RotateCcw,
  EyeOff,
  Trash2,
  RefreshCw,
  ArrowUpCircle,
  Sparkles,
  FileText,
  FolderOpen,
  Play,
  Video,
  Timer as TimerIcon,
} from 'lucide-react';
import { CURRENT_VERSION } from '../data/version';

export interface ClosedTabItem {
  id: string;
  title: string;
  closedAt: number;
  [key: string]: any;
}

export interface HeaderAppMenuProps {
  menuContainerEl?: HTMLElement | null;
  centralMenuRef?: React.RefObject<HTMLDivElement | null>;
  uiVisible: boolean;
  centralMenuOpen: boolean;
  setCentralMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  themeMode: 'light' | 'dark' | 'system';
  setThemeMode: (mode: 'light' | 'dark' | 'system') => void;
  setSettingsModalOpen: (open: boolean) => void;
  setShortcutPanelOpen: (open: boolean) => void;
  setShowInstallModal: (open: boolean) => void;
  isInstalled: boolean;
  isInstallable: boolean;
  setExportModalOpen: (open: boolean) => void;
  onQuickExport?: () => void;
  recentTabsSubmenuOpen: boolean;
  setRecentTabsSubmenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  closedTabs?: ClosedTabItem[];
  onReopenClosedTab?: (tab: ClosedTabItem) => void;
  onClearRecentTabs?: () => void;
  setUiVisible: (visible: boolean) => void;
  triggerToast: (msg: string) => void;
  handleClearAction: () => void;
  setIsUpgradeNotice: (isUpgrade: boolean) => void;
  setChangelogModalOpen: (open: boolean) => void;
  updateAvailable?: boolean;
  isCheckingUpdate?: boolean;
  isInstallingUpdate?: boolean;
  lastCheckedTime?: number | null;
  onCheckForUpdate?: () => Promise<{ hasUpdate: boolean; error?: string }> | void;
  onApplyUpdate?: () => void;
  onOpenFile?: () => void;
  onOpenVideo?: () => void;
  onOpenTimer?: () => void;
  onStartMindMapPresentation?: () => void;
  hasMindMap?: boolean;
  isCinemaModeActive?: boolean;
}

export const HeaderAppMenu: React.FC<HeaderAppMenuProps> = ({
  menuContainerEl,
  centralMenuRef,
  uiVisible,
  centralMenuOpen,
  setCentralMenuOpen,
  themeMode,
  setThemeMode,
  setSettingsModalOpen,
  setShortcutPanelOpen,
  setShowInstallModal,
  isInstalled,
  isInstallable,
  setExportModalOpen,
  onQuickExport,
  recentTabsSubmenuOpen,
  setRecentTabsSubmenuOpen,
  closedTabs = [],
  onReopenClosedTab,
  onClearRecentTabs,
  setUiVisible,
  triggerToast,
  handleClearAction,
  setIsUpgradeNotice,
  setChangelogModalOpen,
  updateAvailable = false,
  isCheckingUpdate = false,
  isInstallingUpdate = false,
  lastCheckedTime = null,
  onCheckForUpdate,
  onApplyUpdate,
  onOpenFile,
  onOpenVideo,
  onOpenTimer,
  onStartMindMapPresentation,
  hasMindMap = false,
  isCinemaModeActive = false,
}) => {
  const internalRef = React.useRef<HTMLDivElement>(null);
  const effectiveMenuRef = centralMenuRef || internalRef;

  React.useEffect(() => {
    if (!centralMenuOpen) return;
    const handleOutsidePointer = (e: PointerEvent) => {
      if (effectiveMenuRef.current && !effectiveMenuRef.current.contains(e.target as Node)) {
        setCentralMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutsidePointer, true);
    return () => {
      window.removeEventListener('pointerdown', handleOutsidePointer, true);
    };
  }, [centralMenuOpen, effectiveMenuRef, setCentralMenuOpen]);

  const menuContent = (
    <div
      ref={effectiveMenuRef}
      className={`relative z-[220] transition-all duration-300 ease-in-out ${
        uiVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'
      }`}
    >
            <div className="relative">
              <button
                onClick={() => setCentralMenuOpen(prev => !prev)}
                className={`flex items-center gap-2 px-3 py-1 bg-[#F7F7F5] dark:bg-[#1C1C1E] border ${
                  updateAvailable
                    ? 'border-orange-500/70 dark:border-orange-500/60 ring-2 ring-orange-500/20'
                    : 'border-gray-300 dark:border-gray-700/80'
                } shadow-xs rounded-xl text-gray-800 dark:text-[#E8E8E6] hover:bg-white dark:hover:bg-[#252528] transition-all cursor-pointer group h-8`}
                title={updateAvailable ? 'New update available! Click to inspect or reload.' : 'Open Main App Central Menu'}
              >
                <div className="relative w-5 h-5 rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center text-white shadow-xs group-hover:scale-105 transition-transform">
                  <Menu className="w-3.5 h-3.5" />
                  {updateAvailable && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 border-2 border-white dark:border-[#1C1C1E] rounded-full animate-ping" />
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold tracking-tight text-gray-900 dark:text-white leading-none">
                    Whiteboard
                  </span>
                  {updateAvailable ? (
                    <span className="text-[9px] font-bold text-orange-600 dark:text-orange-400 bg-orange-500/10 px-1.5 py-0.2 rounded animate-pulse">
                      Update
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-gray-400 font-medium hidden sm:inline">
                      v{CURRENT_VERSION}
                    </span>
                  )}
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${centralMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Dropdown Menu Popover */}
              {centralMenuOpen && (
                <div className="absolute top-full right-0 mt-2 w-72 sm:w-80 max-h-[calc(100vh-70px)] overflow-y-auto bg-white/95 dark:bg-[#1C1C1E]/95 border border-gray-200/90 dark:border-[#2E2E2E] shadow-2xl shadow-black/20 rounded-2xl p-3 backdrop-blur-2xl z-[230] animate-in fade-in zoom-in-95 duration-150 font-sans text-xs">
                  {/* Header info & version */}
                  <div className="flex items-center justify-between pb-2.5 border-b border-gray-100 dark:border-white/5 mb-2.5">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${updateAvailable ? 'bg-amber-500 animate-ping' : 'bg-emerald-500 animate-pulse'}`} />
                      <span className="font-semibold text-gray-800 dark:text-gray-200">Interactive Canvas</span>
                    </div>
                    <button
                      onClick={() => {
                        setCentralMenuOpen(false);
                        setIsUpgradeNotice(false);
                        setChangelogModalOpen(true);
                      }}
                      className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 hover:bg-orange-500 hover:text-white font-mono text-[11px] font-bold transition-all"
                      title="View Changelog & Release Notes"
                    >
                      <span>v{CURRENT_VERSION}</span>
                      <span className="text-[9px] underline">Notes</span>
                    </button>
                  </div>

                  {/* Appearance / Theme Selector */}
                  <div className="space-y-1.5 mb-3">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                        Theme Mode
                      </span>
                      {isCinemaModeActive && (
                        <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-md bg-orange-500/10 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                          Cinema Active
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1 bg-gray-100/80 dark:bg-black/30 p-1 rounded-xl">
                      <button
                        onClick={() => {
                          setThemeMode('light');
                          localStorage.setItem('wb-theme-mode', 'light');
                        }}
                        className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-medium transition-all ${
                          themeMode === 'light'
                            ? 'bg-white dark:bg-[#2C2C2E] text-orange-600 dark:text-orange-400 shadow-sm'
                            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5" />
                        <span>Light</span>
                      </button>
                      <button
                        onClick={() => {
                          setThemeMode('dark');
                          localStorage.setItem('wb-theme-mode', 'dark');
                        }}
                        className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-medium transition-all ${
                          themeMode === 'dark'
                            ? 'bg-white dark:bg-[#2C2C2E] text-orange-600 dark:text-orange-400 shadow-sm'
                            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5" />
                        <span>Dark</span>
                      </button>
                      <button
                        onClick={() => {
                          setThemeMode('system');
                          localStorage.setItem('wb-theme-mode', 'system');
                        }}
                        className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-medium transition-all ${
                          themeMode === 'system'
                            ? 'bg-white dark:bg-[#2C2C2E] text-orange-600 dark:text-orange-400 shadow-sm'
                            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                        }`}
                      >
                        <Laptop className="w-3.5 h-3.5" />
                        <span>System</span>
                      </button>
                    </div>
                  </div>

                  <div className="h-[1px] bg-gray-100 dark:bg-white/5 my-2" />

                  {/* Main Action Items */}
                  <div className="space-y-0.5">
                    {/* Open File (PDF / Audio / Video) */}
                    <button
                      onClick={() => {
                        setCentralMenuOpen(false);
                        if (onOpenFile) {
                          onOpenFile();
                        } else {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = '.pdf,video/*,.mp4,.webm,.mov,.m4v,.mkv,audio/*,.mp3,.m4a,.wav,.aac,.ogg,.flac,.weba,.opus,image/*';
                          input.onchange = async (e) => {
                            const file = (e.target as HTMLInputElement).files?.[0];
                            if (file) {
                              if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
                                const { ingestPdfFile } = await import('../utils/pdfImport');
                                try {
                                  await ingestPdfFile(file);
                                } catch (error) {
                                  console.error("Failed to import PDF:", error);
                                  triggerToast("Failed to import PDF");
                                }
                              }
                            }
                          };
                          input.click();
                        }
                      }}
                      className="flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <FolderOpen className="w-4 h-4 text-blue-500" />
                        <span className="font-medium">Open File</span>
                      </div>
                      <kbd className="text-[10px] font-mono text-gray-400 bg-gray-100 dark:bg-white/10 px-1.5 py-0.5 rounded">
                        Ctrl+O
                      </kbd>
                    </button>

                    {/* Open Video from URL */}
                    {onOpenVideo && (
                      <button
                        onClick={() => {
                          setCentralMenuOpen(false);
                          onOpenVideo();
                        }}
                        className="flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-left cursor-pointer"
                        title="Open a remote video stream or URL in a new tab"
                      >
                        <div className="flex items-center gap-2.5">
                          <Video className="w-4 h-4 text-amber-500" />
                          <span className="font-medium">Open Video from URL...</span>
                        </div>
                        <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">
                          New Tab
                        </span>
                      </button>
                    )}

                    {/* Timer & Stopwatch */}
                    {onOpenTimer && (
                      <button
                        onClick={() => {
                          setCentralMenuOpen(false);
                          onOpenTimer();
                        }}
                        className="flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-left cursor-pointer"
                        title="Open Multi-Timer & Stopwatch workspace tab (Shift+T)"
                      >
                        <div className="flex items-center gap-2.5">
                          <TimerIcon className="w-4 h-4 text-orange-500" />
                          <span className="font-medium">Timer</span>
                        </div>
                        <kbd className="text-[10px] font-mono text-gray-400 bg-gray-100 dark:bg-white/10 px-1.5 py-0.5 rounded">
                          Shift+T
                        </kbd>
                      </button>
                    )}

                    {/* Present Mind Map (Alt+P) */}
                    {onStartMindMapPresentation && (
                      <button
                        onClick={() => {
                          setCentralMenuOpen(false);
                          onStartMindMapPresentation();
                        }}
                        className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl transition-colors text-left cursor-pointer ${
                          hasMindMap
                            ? 'text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
                            : 'text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5'
                        }`}
                        title={hasMindMap ? 'Present Mind Map as an Interactive Tour (Alt+P)' : 'Create a Mind Map first to present'}
                      >
                        <div className="flex items-center gap-2.5">
                          <Play className={`w-4 h-4 ${hasMindMap ? 'text-indigo-600 dark:text-indigo-400 fill-indigo-600/20' : 'text-gray-400'}`} />
                          <span className="font-medium">Present Mind Map</span>
                        </div>
                        <kbd className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded">
                          Alt+P
                        </kbd>
                      </button>
                    )}

                    {/* App Preferences & Settings */}
                    <button
                      onClick={() => {
                        setCentralMenuOpen(false);
                        setSettingsModalOpen(true);
                      }}
                      className="flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <Settings className="w-4 h-4 text-orange-500" />
                        <span className="font-medium">App Preferences</span>
                      </div>
                      <span className="text-[10px] text-gray-400">Settings</span>
                    </button>

                    {/* Keyboard Shortcuts */}
                    <button
                      onClick={() => {
                        setCentralMenuOpen(false);
                        setShortcutPanelOpen(true);
                      }}
                      className="flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <Keyboard className="w-4 h-4 text-orange-500" />
                        <span className="font-medium">Keyboard Shortcuts</span>
                      </div>
                      <span className="font-mono text-[10px] text-gray-400 bg-gray-100 dark:bg-white/10 px-1.5 py-0.5 rounded">?</span>
                    </button>

                    {/* Install PWA App */}
                    <button
                      onClick={() => {
                        setCentralMenuOpen(false);
                        setShowInstallModal(true);
                      }}
                      className="flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <DownloadCloud className="w-4 h-4 text-amber-500" />
                        <span className="font-medium">App Installation</span>
                      </div>
                      {isInstalled ? (
                        <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">Installed</span>
                      ) : isInstallable ? (
                        <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full animate-pulse">Install</span>
                      ) : (
                        <span className="text-[10px] text-gray-400">Info</span>
                      )}
                    </button>

                    {/* Check for Updates / Update Action */}
                    <button
                      onClick={async () => {
                        if (updateAvailable) {
                          setCentralMenuOpen(false);
                          onApplyUpdate?.();
                        } else if (onCheckForUpdate) {
                          const res = await onCheckForUpdate();
                          if (res && !res.hasUpdate && !res.error) {
                            triggerToast('App is up to date with latest release');
                          } else if (res?.error) {
                            triggerToast(`Update check: ${res.error}`);
                          }
                        }
                      }}
                      disabled={isCheckingUpdate || isInstallingUpdate}
                      title={
                        updateAvailable
                          ? 'Reload to apply the downloaded update'
                          : isInstallingUpdate
                            ? 'Downloading and preparing the latest version'
                            : lastCheckedTime
                              ? `Last checked: ${new Date(lastCheckedTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                              : 'Check for a newer app version'
                      }
                      className="flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-left cursor-pointer disabled:opacity-50"
                    >
                      <div className="flex items-center gap-2.5">
                        {updateAvailable ? (
                          <ArrowUpCircle className="w-4 h-4 text-orange-500 animate-bounce" />
                        ) : (
                          <RefreshCw className={`w-4 h-4 text-emerald-500 ${isCheckingUpdate || isInstallingUpdate ? 'animate-spin' : ''}`} />
                        )}
                        <span className="font-medium">
                          {updateAvailable
                            ? 'Update to New Version'
                            : isInstallingUpdate
                              ? 'Installing update...'
                              : isCheckingUpdate
                                ? 'Checking for updates...'
                                : 'Check for Updates'}
                        </span>
                      </div>
                      {updateAvailable ? (
                        <span className="text-[10px] font-bold text-white bg-gradient-to-r from-orange-500 to-amber-500 px-2 py-0.5 rounded-full shadow-xs animate-pulse">
                          Reload Now
                        </span>
                      ) : (
                        <span className="text-[10px] text-gray-400 font-mono">
                          {isCheckingUpdate || isInstallingUpdate ? '...' : 'Auto'}
                        </span>
                      )}
                    </button>

                    {/* Quick Export (Ctrl+S) */}
                    <button
                      onClick={() => {
                        setCentralMenuOpen(false);
                        onQuickExport?.();
                      }}
                      className="flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <Download className="w-4 h-4 text-orange-500" />
                        <span className="font-medium">Quick Export</span>
                      </div>
                      <span className="font-mono text-[10px] font-bold bg-orange-500/10 text-orange-600 dark:text-orange-400 px-1.5 py-0.5 rounded shadow-sm">
                        Ctrl+S
                      </span>
                    </button>

                    {/* Import & Export Center */}
                    <button
                      onClick={() => {
                        setCentralMenuOpen(false);
                        setExportModalOpen(true);
                      }}
                      className="flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <DownloadCloud className="w-4 h-4 text-blue-500" />
                        <span className="font-medium">Import & Export Center</span>
                      </div>
                    </button>

                    {/* Recent Closed Tabs Submenu */}
                    <div className="relative">
                      <button
                        onClick={() => setRecentTabsSubmenuOpen(prev => !prev)}
                        className="flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <History className="w-4 h-4 text-orange-500" />
                          <span className="font-medium">Recent Tabs</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono font-bold text-gray-400 bg-gray-100 dark:bg-white/10 px-1.5 py-0.5 rounded-full">
                            {closedTabs.length}
                          </span>
                          <ChevronRight className={`w-3.5 h-3.5 text-gray-400 transition-transform ${recentTabsSubmenuOpen ? 'rotate-90' : ''}`} />
                        </div>
                      </button>

                      {recentTabsSubmenuOpen && (
                        <div className="mt-1 ml-2 pl-2 border-l-2 border-orange-500/30 space-y-1 py-1 animate-in fade-in slide-in-from-top-1 duration-150">
                          {closedTabs.length === 0 ? (
                            <div className="px-2.5 py-1.5 text-[11px] text-gray-400 italic">
                              No recently closed tabs
                            </div>
                          ) : (
                            <>
                              <div className="max-h-48 overflow-y-auto space-y-0.5 pr-1">
                                {closedTabs.map((ct) => (
                                  <button
                                    key={ct.id}
                                    onClick={() => {
                                      onReopenClosedTab?.(ct);
                                      setCentralMenuOpen(false);
                                    }}
                                    className="flex items-center justify-between w-full px-2 py-1.5 rounded-lg text-left text-gray-700 dark:text-gray-300 hover:bg-orange-50 dark:hover:bg-orange-950/40 hover:text-orange-600 dark:hover:text-orange-400 transition-colors group/item cursor-pointer"
                                    title={`Re-open "${ct.title}"`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <RotateCcw className="w-3 h-3 text-orange-500 shrink-0 group-hover/item:rotate-[-45deg] transition-transform" />
                                      <span className="truncate font-medium text-[11px]">{ct.title}</span>
                                    </div>
                                    <span className="text-[9px] text-gray-400 shrink-0 ml-2 font-mono">
                                      {(() => {
                                        const diffSec = Math.floor((Date.now() - ct.closedAt) / 1000);
                                        if (diffSec < 60) return 'Just now';
                                        const diffMin = Math.floor(diffSec / 60);
                                        if (diffMin < 60) return `${diffMin}m ago`;
                                        const diffHr = Math.floor(diffMin / 60);
                                        if (diffHr < 24) return `${diffHr}h ago`;
                                        const diffDays = Math.floor(diffHr / 24);
                                        return `${diffDays}d ago`;
                                      })()}
                                    </span>
                                  </button>
                                ))}
                              </div>
                              {closedTabs.length > 0 && onClearRecentTabs && (
                                <button
                                  onClick={() => {
                                    onClearRecentTabs();
                                  }}
                                  className="w-full mt-1 text-center text-[10px] text-red-500 hover:text-red-600 dark:hover:text-red-400 py-1 font-medium hover:underline cursor-pointer"
                                >
                                  Clear closed tabs history
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="h-[1px] bg-gray-100 dark:bg-white/5 my-2" />

                  {/* Additional Utilities */}
                  <div className="space-y-0.5">
                    {/* Toggle UI Visibility */}
                    <button
                      onClick={() => {
                        setCentralMenuOpen(false);
                        const next = !uiVisible;
                        triggerToast(next ? 'Toolbars visible' : 'Toolbars hidden (Press Shift+H to restore)');
                        setUiVisible(next);
                      }}
                      className="flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <EyeOff className="w-4 h-4 text-gray-500" />
                        <span className="font-medium">Hide Toolbar Controls</span>
                      </div>
                      <span className="font-mono text-[10px] text-gray-400 bg-gray-100 dark:bg-white/10 px-1.5 py-0.5 rounded">Shift+H</span>
                    </button>

                    {/* Clear Canvas */}
                    <button
                      onClick={() => {
                        setCentralMenuOpen(false);
                        handleClearAction();
                      }}
                      className="flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <Trash2 className="w-4 h-4 text-red-500" />
                        <span className="font-medium">Clear Canvas</span>
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
  );

  return menuContainerEl ? createPortal(menuContent, menuContainerEl) : menuContent;
};

export default HeaderAppMenu;
