import React, { useState, useEffect } from 'react';
import {
  X,
  Settings,
  Wrench,
  Network,
  Sparkles,
  Download,
  Key,
  Eye,
  EyeOff,
  Check,
  RotateCcw,
  ExternalLink,
  ShieldCheck,
  Monitor,
  Crop,
  Sun,
  Palette,
  Layers,
  RefreshCw,
  ArrowUpCircle,
  HardDrive,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { clearAppCache, clearAllSiteData, reloadAppFresh } from '../utils/siteData';
import { useSettings } from '../hooks/useSettings';
import {
  TOOL_OPTIONS,
  TOOLBAR_STYLE_OPTIONS,
  MINDMAP_THEME_OPTIONS,
  EXPORT_FORMAT_OPTIONS,
  EXPORT_RANGE_OPTIONS,
  EXPORT_DPI_OPTIONS,
  EXPORT_THEME_OPTIONS,
  EXPORT_ACTION_OPTIONS,
  ExportDefaults,
} from '../utils/settings';
import { ToolType, ToolbarStyle } from '../types';
import { MindMapTheme } from '../utils/mindmap';
import { CURRENT_VERSION } from '../data/changelog';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onToast?: (message: string) => void;
  updateAvailable?: boolean;
  isCheckingUpdate?: boolean;
  lastCheckedTime?: number | null;
  onCheckForUpdate?: () => Promise<{ hasUpdate: boolean; error?: string }> | void;
  onApplyUpdate?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onToast,
  updateAvailable = false,
  isCheckingUpdate = false,
  lastCheckedTime = null,
  onCheckForUpdate,
  onApplyUpdate,
}) => {
  const { settings, updateSettings, resetSettings } = useSettings();
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(settings.geminiApiKey || '');
  const [activeTab, setActiveTab] = useState<'general' | 'export' | 'mindmap' | 'ai'>('general');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAction, setClearingAction] = useState<'cache' | 'all' | null>(null);

  const exportDefaults: ExportDefaults = settings.exportDefaults || {
    format: 'jpeg',
    range: 'viewport',
    dpi: 300,
    themeMode: 'current',
    action: 'quick-download',
  };

  const updateExportDefault = (partial: Partial<ExportDefaults>) => {
    updateSettings({
      exportDefaults: {
        ...exportDefaults,
        ...partial,
      },
    });
  };

  useEffect(() => {
    setApiKeyInput(settings.geminiApiKey || '');
    if (!isOpen) {
      setConfirmClearAll(false);
      setClearingAction(null);
    }
  }, [settings.geminiApiKey, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSaveApiKey = () => {
    updateSettings({ geminiApiKey: apiKeyInput.trim() });
    if (onToast) {
      if (apiKeyInput.trim()) {
        onToast('Google Gemini API Key saved successfully');
      } else {
        onToast('Gemini API Key cleared');
      }
    }
  };

  const handleResetAll = () => {
    resetSettings();
    setApiKeyInput('');
    if (onToast) {
      onToast('Preferences reset to defaults');
    }
  };

  const handleClearAppCache = async () => {
    if (clearingAction) return;
    setClearingAction('cache');
    try {
      const res = await clearAppCache();
      if (res.errors.length > 0 && onToast) {
        onToast('Cache cleared with warnings — reloading…');
      } else if (onToast) {
        onToast('App cache cleared — reloading…');
      }
      window.setTimeout(() => reloadAppFresh(), 250);
    } catch {
      setClearingAction(null);
      onToast?.('Failed to clear app cache');
    }
  };

  const handleClearAllSiteData = async () => {
    if (clearingAction) return;
    setClearingAction('all');
    try {
      const res = await clearAllSiteData();
      if (res.errors.length > 0 && onToast) {
        onToast('Site data cleared with warnings — reloading…');
      } else if (onToast) {
        onToast('All site data cleared — reloading…');
      }
      window.setTimeout(() => reloadAppFresh(), 250);
    } catch {
      setClearingAction(null);
      setConfirmClearAll(false);
      onToast?.('Failed to clear site data');
    }
  };

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center p-4 bg-black/50 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-xl bg-white dark:bg-[#1C1C1E] border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150 font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                App Preferences
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Customize workspace behavior, quick export defaults, and integrations
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
            title="Close Settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 px-5 pt-3 border-b border-gray-100 dark:border-white/5 bg-gray-50/30 dark:bg-white/[0.01] overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab('general')}
            className={`flex items-center gap-2 px-3 py-2 border-b-2 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'general'
                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>General</span>
          </button>

          <button
            onClick={() => setActiveTab('export')}
            className={`flex items-center gap-2 px-3 py-2 border-b-2 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'export'
                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Quick Export (Ctrl+S)</span>
          </button>

          <button
            onClick={() => setActiveTab('mindmap')}
            className={`flex items-center gap-2 px-3 py-2 border-b-2 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'mindmap'
                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            <span>Mind Map</span>
          </button>

          <button
            onClick={() => setActiveTab('ai')}
            className={`flex items-center gap-2 px-3 py-2 border-b-2 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'ai'
                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Brainstorm</span>
            {settings.geminiApiKey ? (
              <span className="w-2 h-2 rounded-full bg-emerald-500" title="Custom Gemini API Key active" />
            ) : null}
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-6 text-sm text-gray-800 dark:text-gray-200">
          {/* GENERAL TAB */}
          {activeTab === 'general' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Default Tool on Startup
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Select which drawing or selection tool is active whenever you open the application.
                </p>
                <select
                  value={settings.defaultTool}
                  onChange={(e) => updateSettings({ defaultTool: e.target.value as ToolType })}
                  className="w-full mt-1.5 px-3 py-2 bg-gray-50 dark:bg-black/30 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/50 cursor-pointer text-gray-900 dark:text-white"
                >
                  {TOOL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-white dark:bg-[#1C1C1E]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Toolbar Style & Positioning */}
              <div className="pt-2 border-t border-gray-100 dark:border-white/5 space-y-1.5">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Toolbar Appearance & Layout
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Choose whether toolbars dock flush to the display edges to maximize drawing canvas area, or float as elevated islands.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {TOOLBAR_STYLE_OPTIONS.map((opt) => {
                    const isSelected = (settings.toolbarStyle || 'docked') === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateSettings({ toolbarStyle: opt.value })}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative ${
                          isSelected
                            ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 shadow-xs'
                            : 'border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-white/[0.02] hover:border-gray-300 dark:hover:border-gray-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-bold text-xs text-gray-900 dark:text-white">
                            {opt.label}
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-orange-500" />}
                        </div>
                        <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 dark:border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                      Prevent Text & Mind Map Overlap
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Gently push adjacent mind maps and standalone text blocks away when moving or editing to maintain clearance.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateSettings({ preventOverlap: settings.preventOverlap === false ? true : false })}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      settings.preventOverlap !== false ? 'bg-orange-500' : 'bg-gray-300 dark:bg-gray-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        settings.preventOverlap !== false ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 dark:border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                      Caret Auto-Pan on Typing
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Automatically slide the viewport when your text typing caret reaches near the screen boundaries.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateSettings({ enableAutoPan: settings.enableAutoPan === true ? false : true })}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      settings.enableAutoPan === true ? 'bg-orange-500' : 'bg-gray-300 dark:bg-gray-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        settings.enableAutoPan === true ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 dark:border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                      Auto-Lock Annotations
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Automatically link drawn lines, pen strokes, and shapes to text blocks, mind maps, or overlapping drawings so they move together.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateSettings({ autoLockAnnotations: settings.autoLockAnnotations !== false ? false : true })}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      settings.autoLockAnnotations !== false ? 'bg-orange-500' : 'bg-gray-300 dark:bg-gray-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        settings.autoLockAnnotations !== false ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 dark:border-white/5 space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                      Ignore First Pen Dot After Idle
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Silently skip the first single-click dot from the Pen tool after opening a tab or idling so wake-up clicks stay clean. Drag strokes always draw immediately.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateSettings({ ignoreFirstPenDotAfterIdle: settings.ignoreFirstPenDotAfterIdle !== false ? false : true })}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      settings.ignoreFirstPenDotAfterIdle !== false ? 'bg-orange-500' : 'bg-gray-300 dark:bg-gray-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        settings.ignoreFirstPenDotAfterIdle !== false ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {settings.ignoreFirstPenDotAfterIdle !== false && (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 dark:bg-white/[0.03] border border-gray-100 dark:border-white/5 px-3 py-2">
                    <label
                      htmlFor="pen-dot-idle-timeout"
                      className="text-xs font-medium text-gray-600 dark:text-gray-300"
                    >
                      Idle timeout
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="pen-dot-idle-timeout"
                        type="number"
                        min={1}
                        max={300}
                        step={1}
                        value={settings.penDotIdleTimeoutSeconds ?? 10}
                        onChange={e => {
                          const raw = e.target.value;
                          if (raw === '') return;
                          const parsed = parseInt(raw, 10);
                          if (!Number.isNaN(parsed)) {
                            updateSettings({ penDotIdleTimeoutSeconds: Math.max(1, Math.min(300, parsed)) });
                          }
                        }}
                        className="w-20 px-2.5 py-1 text-xs font-mono font-semibold text-right bg-white dark:bg-[#1E1E20] border border-gray-200 dark:border-[#333333] rounded-lg text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                      />
                      <span className="text-xs text-gray-500 dark:text-gray-400">seconds</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-gray-100 dark:border-white/5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                      Auto Cinema Mode for Video
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Automatically switch to Dark Mode when viewing a video tab for a glare-free theater experience, restoring your base theme on other tabs.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateSettings({ autoCinemaMode: settings.autoCinemaMode !== false ? false : true })}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      settings.autoCinemaMode !== false ? 'bg-orange-500' : 'bg-gray-300 dark:bg-gray-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        settings.autoCinemaMode !== false ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Automatic Updates & Versioning */}
              <div className="pt-3 border-t border-gray-100 dark:border-white/5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                        Software Version & Updates
                      </label>
                      <span className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300 font-mono text-[10px] font-bold">
                        v{CURRENT_VERSION}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      Auto-checks for new releases and service worker updates in the background.
                    </p>
                  </div>

                  {updateAvailable ? (
                    <button
                      type="button"
                      onClick={() => onApplyUpdate?.()}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-semibold text-xs rounded-xl shadow-xs transition-all cursor-pointer hover:scale-105 active:scale-95 shrink-0"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" />
                      <span>Update Ready</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isCheckingUpdate}
                      onClick={async () => {
                        if (onCheckForUpdate) {
                          const res = await onCheckForUpdate();
                          if (res && !res.hasUpdate && !res.error && onToast) {
                            onToast('You are on the latest version of Whiteboard');
                          } else if (res?.error && onToast) {
                            onToast(`Check error: ${res.error}`);
                          }
                        }
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-800 dark:text-gray-200 font-semibold text-xs rounded-xl transition-all cursor-pointer active:scale-95 disabled:opacity-50 shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isCheckingUpdate ? 'animate-spin text-orange-500' : ''}`} />
                      <span>{isCheckingUpdate ? 'Checking...' : 'Check Now'}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] text-gray-400 dark:text-gray-500 bg-gray-50/50 dark:bg-black/20 px-3 py-2 rounded-xl border border-gray-100 dark:border-white/5">
                  <span className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${updateAvailable ? 'bg-amber-500 animate-ping' : 'bg-emerald-500'}`} />
                    {updateAvailable ? 'New version is available to install' : 'Up to date'}
                  </span>
                  <span>
                    {lastCheckedTime
                      ? `Last checked: ${new Date(lastCheckedTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                      : 'Automatic background check enabled'}
                  </span>
                </div>
              </div>

              {/* Storage & Cache */}
              <div className="pt-3 border-t border-gray-100 dark:border-white/5 space-y-2.5">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                    Storage & Cache
                  </label>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    Clear cached app assets to load fresh builds, or wipe all local site data on this origin.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={clearingAction !== null}
                    onClick={handleClearAppCache}
                    className="flex items-center justify-center gap-2 px-3 py-2 bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-800 dark:text-gray-200 font-semibold text-xs rounded-xl transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Deletes Cache Storage and unregisters Service Workers, then reloads. Keeps drawings, PDFs, videos, timers, and settings."
                  >
                    <HardDrive className={`w-3.5 h-3.5 text-orange-500 ${clearingAction === 'cache' ? 'animate-pulse' : ''}`} />
                    <span>{clearingAction === 'cache' ? 'Clearing Cache…' : 'Clear App Cache'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={clearingAction !== null}
                    onClick={() => setConfirmClearAll(true)}
                    className="flex items-center justify-center gap-2 px-3 py-2 bg-red-500/10 hover:bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/20 font-semibold text-xs rounded-xl transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Clears Cache Storage, Service Workers, localStorage, sessionStorage, and IndexedDB, then reloads."
                  >
                    <Trash2 className={`w-3.5 h-3.5 ${clearingAction === 'all' ? 'animate-pulse' : ''}`} />
                    <span>{clearingAction === 'all' ? 'Clearing Site Data…' : 'Clear All Site Data'}</span>
                  </button>
                </div>

                <p className="text-[11px] text-gray-400 dark:text-gray-500 leading-relaxed">
                  <strong>Clear App Cache</strong> keeps your drawings, PDFs, videos, timers, and settings. Browser-level HTTP disk cache can only be cleared from DevTools or server headers.
                </p>

                {confirmClearAll && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 space-y-2.5 animate-in fade-in zoom-in-95 duration-150">
                    <div className="flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                      <div className="space-y-0.5">
                        <div className="font-bold">Wipe all local site data?</div>
                        <p className="text-[11px] text-red-600/90 dark:text-red-300/80">
                          This permanently deletes all cached assets, Service Workers, preferences, whiteboard tabs, drawings, PDFs, videos, and timers stored in this browser, then reloads the app.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={clearingAction !== null}
                        onClick={() => setConfirmClearAll(false)}
                        className="px-3 py-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={clearingAction !== null}
                        onClick={handleClearAllSiteData}
                        className="px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg shadow-xs transition-colors cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        {clearingAction === 'all' ? 'Clearing…' : 'Wipe & Reload'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* QUICK EXPORT (CTRL+S) TAB */}
          {activeTab === 'export' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              {/* Format & Area Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Format Selection */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                    Default File Format
                  </label>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {EXPORT_FORMAT_OPTIONS.map((f) => {
                      const isSelected = exportDefaults.format === f.value;
                      return (
                        <button
                          key={f.value}
                          type="button"
                          onClick={() => updateExportDefault({ format: f.value })}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer relative ${
                            isSelected
                              ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 shadow-xs'
                              : 'border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-white/[0.02] hover:border-gray-300 dark:hover:border-gray-700'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs text-gray-900 dark:text-white">
                              {f.value.toUpperCase()}
                            </span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-orange-500" />}
                          </div>
                          <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5 leading-tight">
                            {f.value === 'jpeg' ? 'Compressed, light' : 'Lossless, transparent'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Area / Range Selection */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                    Export Area Range
                  </label>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {EXPORT_RANGE_OPTIONS.map((r) => {
                      const isSelected = exportDefaults.range === r.value;
                      return (
                        <button
                          key={r.value}
                          type="button"
                          onClick={() => updateExportDefault({ range: r.value })}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer relative ${
                            isSelected
                              ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 shadow-xs'
                              : 'border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-white/[0.02] hover:border-gray-300 dark:hover:border-gray-700'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs text-gray-900 dark:text-white">
                              {r.value === 'viewport' ? 'Current Viewport' : 'Smart-crop'}
                            </span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-orange-500" />}
                          </div>
                          <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5 leading-tight">
                            {r.value === 'viewport' ? 'Exact screen view' : 'All drawn strokes'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Resolution (DPI) Selection */}
              <div className="space-y-1.5 pt-2 border-t border-gray-100 dark:border-white/5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                    Default Resolution (DPI)
                  </label>
                  <span className="text-[11px] font-semibold text-orange-600 dark:text-orange-400">
                    {exportDefaults.dpi} DPI
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Target pixel density multiplier for crisp text, vector lines, and print-ready rendering.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {EXPORT_DPI_OPTIONS.map((dpiOpt) => {
                    const isSelected = exportDefaults.dpi === dpiOpt.value;
                    return (
                      <button
                        key={dpiOpt.value}
                        type="button"
                        onClick={() => updateExportDefault({ dpi: dpiOpt.value })}
                        className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer relative ${
                          isSelected
                            ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 shadow-xs'
                            : 'border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-white/[0.02] hover:border-gray-300 dark:hover:border-gray-700'
                        }`}
                      >
                        <div className="font-bold text-xs text-gray-900 dark:text-white">
                          {dpiOpt.label}
                        </div>
                        <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">
                          {dpiOpt.badge}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Theme Mode & Background */}
              <div className="space-y-1.5 pt-2 border-t border-gray-100 dark:border-white/5">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Theme & Background Appearance
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Choose whether quick exports match your current theme, force light mode, or output transparent PNGs.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  {EXPORT_THEME_OPTIONS.map((tOpt) => {
                    const isSelected = exportDefaults.themeMode === tOpt.value;
                    const isDisabled = tOpt.value === 'transparent' && exportDefaults.format === 'jpeg';
                    return (
                      <button
                        key={tOpt.value}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => updateExportDefault({ themeMode: tOpt.value as any })}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative ${
                          isDisabled
                            ? 'opacity-40 cursor-not-allowed border-gray-200 dark:border-gray-800 bg-gray-50/20'
                            : isSelected
                            ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 shadow-xs'
                            : 'border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-white/[0.02] hover:border-gray-300 dark:hover:border-gray-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-xs text-gray-900 dark:text-white">
                            {tOpt.label}
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-orange-500" />}
                        </div>
                        <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
                          {isDisabled ? 'Requires PNG format' : tOpt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Shortcut Action Trigger Mode */}
              <div className="space-y-1.5 pt-2 border-t border-gray-100 dark:border-white/5">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Ctrl + S Action Trigger
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {EXPORT_ACTION_OPTIONS.map((act) => {
                    const isSelected = exportDefaults.action === act.value;
                    return (
                      <button
                        key={act.value}
                        type="button"
                        onClick={() => updateExportDefault({ action: act.value as any })}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative ${
                          isSelected
                            ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 shadow-xs'
                            : 'border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-white/[0.02] hover:border-gray-300 dark:hover:border-gray-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-bold text-xs text-gray-900 dark:text-white">
                            {act.label}
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-orange-500" />}
                        </div>
                        <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
                          {act.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* MINDMAP TAB */}
          {activeTab === 'mindmap' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Default Mind Map Visual Theme
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Choose the default color and styling format applied when creating new mind maps on the canvas.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {MINDMAP_THEME_OPTIONS.map((themeOpt) => {
                    const isSelected = settings.defaultMindMapTheme === themeOpt.value;
                    return (
                      <button
                        key={themeOpt.value}
                        type="button"
                        onClick={() => updateSettings({ defaultMindMapTheme: themeOpt.value as MindMapTheme })}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative ${
                          isSelected
                            ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 shadow-sm'
                            : 'border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-white/[0.02] hover:border-gray-300 dark:hover:border-gray-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-xs text-gray-900 dark:text-white">
                            {themeOpt.label}
                          </span>
                          {isSelected && <Check className="w-4 h-4 text-orange-500" />}
                        </div>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">
                          {themeOpt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* AI TAB */}
          {activeTab === 'ai' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                    Google Gemini API Key
                  </label>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-orange-600 dark:text-orange-400 hover:underline font-medium"
                  >
                    <span>Get API Key</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Provide your personal Google Gemini API Key to power the <strong>AI Brainstorm</strong> subtopic generator. Requests are sent directly from your browser to Google Gemini with no intermediary backend server.
                </p>

                <div className="relative mt-2">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                    <Key className="w-4 h-4" />
                  </div>
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full pl-9 pr-10 py-2.5 bg-gray-50 dark:bg-black/30 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-orange-500/50 text-gray-900 dark:text-white placeholder:text-gray-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey((prev) => !prev)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                    title={showApiKey ? 'Hide Key' : 'Show Key'}
                  >
                    {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Key is stored securely in browser localStorage only</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveApiKey}
                    className="px-3.5 py-1.5 bg-orange-500 hover:bg-orange-600 text-white font-semibold text-xs rounded-xl shadow-xs transition-all cursor-pointer active:scale-95"
                  >
                    Save API Key
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-white/[0.02]">
          <button
            type="button"
            onClick={handleResetAll}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 font-medium transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-gray-900 hover:bg-black dark:bg-white dark:hover:bg-gray-100 text-white dark:text-gray-900 font-semibold text-xs rounded-xl shadow-xs transition-all cursor-pointer active:scale-95"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;

