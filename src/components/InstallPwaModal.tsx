import React from 'react';
import { Download, X, Share, PlusSquare, CheckCircle2, Monitor, Smartphone, WifiOff } from 'lucide-react';

interface InstallPwaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInstall: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isOffline: boolean;
}

export default function InstallPwaModal({
  isOpen,
  onClose,
  onInstall,
  isInstallable,
  isInstalled,
  isIOS,
  isOffline,
}: InstallPwaModalProps) {
  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[599] animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[480px] max-w-[calc(100vw-32px)] bg-white dark:bg-[#1E1E20] border border-gray-200 dark:border-[#2E2E32] rounded-3xl p-6 sm:p-7 shadow-2xl z-[600] text-gray-900 dark:text-gray-100 font-sans select-none animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 p-0.5 shadow-md flex items-center justify-center shrink-0">
              <img
                src="/favicon.svg"
                alt="App Icon"
                className="w-full h-full rounded-[14px]"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-gray-900 dark:text-white">
                Interactive Whiteboard
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                {isInstalled
                  ? 'App installed on your device'
                  : 'Install as a fast, standalone desktop & mobile app'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded-full hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status badges */}
        <div className="flex flex-wrap gap-2 mb-5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
            <Download className="w-3.5 h-3.5" />
            Installable Web App (PWA)
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Offline Ready
          </span>
          {isOffline && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <WifiOff className="w-3.5 h-3.5" />
              Offline Mode Active
            </span>
          )}
        </div>

        {/* Content depending on install status */}
        {isInstalled ? (
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 text-emerald-700 dark:text-emerald-300 text-sm font-medium flex items-center gap-3 mb-6">
            <CheckCircle2 className="w-6 h-6 shrink-0 text-emerald-500" />
            <div>
              <p className="font-semibold text-base">Whiteboard is already installed!</p>
              <p className="text-xs text-emerald-600/80 dark:text-emerald-300/80 mt-0.5">
                You can launch it directly from your home screen, dock, or desktop app launcher anytime.
              </p>
            </div>
          </div>
        ) : isInstallable ? (
          <div className="space-y-4 mb-6">
            <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed font-medium">
              Enjoy a dedicated window, full-screen canvas workspace, offline drawing support, and instant access from your home screen or taskbar.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-2xl bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 flex items-center gap-3">
                <Monitor className="w-5 h-5 text-orange-500 shrink-0" />
                <div className="text-xs font-medium">
                  <div className="font-semibold text-gray-900 dark:text-white">Desktop App</div>
                  <div className="text-gray-500 dark:text-gray-400">Chrome, Edge & Safari</div>
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 flex items-center gap-3">
                <Smartphone className="w-5 h-5 text-orange-500 shrink-0" />
                <div className="text-xs font-medium">
                  <div className="font-semibold text-gray-900 dark:text-white">Mobile PWA</div>
                  <div className="text-gray-500 dark:text-gray-400">Android & iOS</div>
                </div>
              </div>
            </div>
          </div>
        ) : isIOS ? (
          <div className="space-y-3.5 mb-6 bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-2xl p-4">
            <div className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
              Install on iOS / Safari:
            </div>
            <ol className="text-xs text-gray-600 dark:text-gray-300 space-y-2.5 font-medium">
              <li className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-full bg-orange-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>Tap the <strong className="text-gray-900 dark:text-white inline-flex items-center gap-1 bg-gray-200 dark:bg-white/10 px-1.5 py-0.5 rounded"><Share className="w-3 h-3" /> Share</strong> button in Safari toolbar.</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-full bg-orange-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>Scroll down and select <strong className="text-gray-900 dark:text-white inline-flex items-center gap-1 bg-gray-200 dark:bg-white/10 px-1.5 py-0.5 rounded"><PlusSquare className="w-3 h-3" /> Add to Home Screen</strong>.</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-full bg-orange-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <span>Tap <strong className="text-gray-900 dark:text-white">Add</strong> in the top right corner.</span>
              </li>
            </ol>
          </div>
        ) : (
          <div className="space-y-3.5 mb-6 bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-2xl p-4">
            <div className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
              How to Install from Browser:
            </div>
            <ol className="text-xs text-gray-600 dark:text-gray-300 space-y-2 font-medium">
              <li>• Click the <strong className="text-gray-900 dark:text-white">Install</strong> or <strong className="text-gray-900 dark:text-white">+</strong> icon in your browser URL address bar.</li>
              <li>• Or open the browser menu (⋮ / •••) and choose <strong className="text-gray-900 dark:text-white">"Install Whiteboard"</strong> or <strong className="text-gray-900 dark:text-white">"Add to Shortcuts"</strong>.</li>
            </ol>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100 dark:border-[#2E2E32]">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          >
            {isInstalled ? 'Close' : 'Cancel'}
          </button>
          {!isInstalled && (
            <button
              onClick={() => {
                onInstall();
              }}
              className="px-5 py-2.5 text-xs font-bold bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white rounded-xl shadow-lg shadow-orange-500/20 flex items-center gap-2 transition-all transform active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{isInstallable ? 'Install Now' : 'Install Instructions'}</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
}
