import React from 'react';
import { ArrowUpCircle, RefreshCw, X, Sparkles } from 'lucide-react';

export interface UpdateNotificationToastProps {
  show: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
  isChecking?: boolean;
}

export const UpdateNotificationToast: React.FC<UpdateNotificationToastProps> = ({
  show,
  onUpdate,
  onDismiss,
  isChecking = false,
}) => {
  if (!show) return null;

  return (
    <div
      id="wb-update-notification-toast"
      className="fixed top-14 left-1/2 -translate-x-1/2 z-[450] max-w-md w-[calc(100vw-32px)] sm:w-auto animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-auto font-sans"
    >
      <div className="flex items-center gap-3 p-3 sm:px-4 sm:py-3 bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border border-orange-500/40 dark:border-orange-500/30 rounded-2xl shadow-2xl shadow-orange-500/10 text-gray-800 dark:text-gray-100 ring-1 ring-black/5 dark:ring-white/10">
        {/* Animated Icon */}
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center text-white shrink-0 shadow-sm animate-pulse">
          <Sparkles className="w-5 h-5" />
        </div>

        {/* Content Details */}
        <div className="flex flex-col min-w-0 pr-1">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-gray-900 dark:text-white tracking-tight">
              Update Available
            </span>
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
          </div>
          <p className="text-[11px] text-gray-600 dark:text-gray-300 truncate max-w-[240px] sm:max-w-xs leading-snug">
            A new version is ready with latest features & fixes.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          <button
            onClick={onUpdate}
            disabled={isChecking}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-semibold text-xs rounded-xl shadow-xs transition-all cursor-pointer hover:scale-105 active:scale-95 disabled:opacity-50"
            title="Reload and apply new version immediately"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
            <span>Update Now</span>
          </button>

          <button
            onClick={onDismiss}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title="Dismiss for now"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default UpdateNotificationToast;
