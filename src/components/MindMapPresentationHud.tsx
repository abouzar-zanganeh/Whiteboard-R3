import React, { useEffect } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  X, 
  Layers, 
  Maximize, 
  Minimize, 
  Compass, 
  BookOpen, 
  Play, 
  Sparkles
} from 'lucide-react';
import { PresentationStep } from '../utils/mindmapPresentation';

interface MindMapPresentationHudProps {
  activeStep: PresentationStep | null;
  currentStepIndex: number;
  totalSteps: number;
  onNext: () => void;
  onPrev: () => void;
  onOverview: () => void;
  onExit: () => void;
  onGoToStep: (index: number) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export const MindMapPresentationHud: React.FC<MindMapPresentationHudProps> = ({
  activeStep,
  currentStepIndex,
  totalSteps,
  onNext,
  onPrev,
  onOverview,
  onExit,
  onGoToStep,
  isFullscreen,
  onToggleFullscreen,
}) => {
  // Global presentation keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an input or textarea
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
        case 'Enter':
          e.preventDefault();
          onNext();
          break;

        case 'ArrowLeft':
        case 'PageUp':
        case 'Backspace':
          e.preventDefault();
          onPrev();
          break;

        case 'Escape':
          e.preventDefault();
          onExit();
          break;

        case 'Home':
        case 'o':
        case 'O':
          e.preventDefault();
          onOverview();
          break;

        case 'f':
        case 'F':
          e.preventDefault();
          onToggleFullscreen();
          break;

        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onNext, onPrev, onExit, onOverview, onToggleFullscreen]);

  if (!activeStep) return null;

  const progressPercent = totalSteps > 1 
    ? Math.round((currentStepIndex / (totalSteps - 1)) * 100) 
    : 100;

  const isOverview = activeStep.type === 'overview-start' || activeStep.type === 'overview-end';

  return (
    <aside 
      id="mindmap-presentation-hud"
      aria-label="Mind Map Presentation Controls"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 select-none animate-in fade-in slide-in-from-bottom-4 duration-200"
    >
      {/* Dynamic Breadcrumbs Badge */}
      <div className="flex items-center gap-1.5 px-3 py-1 bg-white/90 dark:bg-gray-900/90 backdrop-blur-md border border-gray-200/80 dark:border-gray-700/80 rounded-full shadow-lg text-xs font-medium text-gray-700 dark:text-gray-200 max-w-xl truncate">
        {isOverview ? (
          <div className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-semibold">
            <Compass className="w-3.5 h-3.5" />
            <span>{activeStep.type === 'overview-start' ? 'Full Map Overview' : 'Lesson Summary'}</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 truncate">
            <BookOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            {activeStep.breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <span className="text-gray-400 dark:text-gray-500 font-normal">›</span>}
                <span className={idx === activeStep.breadcrumbs.length - 1 ? 'font-semibold text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-gray-400'}>
                  {crumb}
                </span>
              </React.Fragment>
            ))}
          </div>
        )}
      </div>

      {/* Main Controls Floating Pill */}
      <div className="flex items-center gap-2 p-1.5 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border border-gray-200/90 dark:border-gray-700/90 rounded-2xl shadow-2xl">
        {/* Step Badge */}
        <div className="flex items-center gap-1.5 px-3 py-1 bg-gray-100 dark:bg-gray-800 rounded-xl text-xs font-medium text-gray-700 dark:text-gray-300">
          <span className="font-semibold text-indigo-600 dark:text-indigo-400">{currentStepIndex + 1}</span>
          <span className="text-gray-400">/</span>
          <span>{totalSteps}</span>
        </div>

        {/* Divider */}
        <div className="w-px h-5 bg-gray-200 dark:bg-gray-700" />

        {/* Previous Button */}
        <button
          id="pres-btn-prev"
          onClick={onPrev}
          disabled={currentStepIndex === 0}
          title="Previous Slide (Left Arrow, Backspace)"
          className="p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-35 disabled:hover:bg-transparent rounded-xl transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {/* Progress Bar Track */}
        <div className="w-28 sm:w-36 h-2 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden mx-1">
          <div 
            className="h-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-300 rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Next Button */}
        <button
          id="pres-btn-next"
          onClick={onNext}
          disabled={currentStepIndex === totalSteps - 1}
          title="Next Slide (Right Arrow, Space, Enter)"
          className="p-2 text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-35 disabled:hover:bg-indigo-600 rounded-xl transition-colors shadow-sm"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Overview Toggle */}
        <button
          id="pres-btn-overview"
          onClick={onOverview}
          title="Toggle Full Map Overview (O / Home)"
          className={`p-2 rounded-xl transition-colors ${
            isOverview 
              ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400' 
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          <Compass className="w-4 h-4" />
        </button>

        {/* Fullscreen Toggle */}
        <button
          id="pres-btn-fullscreen"
          onClick={onToggleFullscreen}
          title="Toggle Fullscreen (F)"
          className="p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
        >
          {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
        </button>

        {/* Divider */}
        <div className="w-px h-5 bg-gray-200 dark:bg-gray-700" />

        {/* Exit Presentation */}
        <button
          id="pres-btn-exit"
          onClick={onExit}
          title="Exit Presentation Mode (Esc)"
          className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors"
        >
          <X className="w-4 h-4" />
          <span className="hidden sm:inline">Exit</span>
        </button>
      </div>

      {/* Navigation Keyboard Hints */}
      <div className="hidden md:flex items-center gap-3 text-[11px] text-gray-400 dark:text-gray-500">
        <span><kbd className="px-1 py-0.5 bg-gray-100 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700">Space</kbd> or <kbd className="px-1 py-0.5 bg-gray-100 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700">→</kbd> Next</span>
        <span><kbd className="px-1 py-0.5 bg-gray-100 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700">←</kbd> Prev</span>
        <span><kbd className="px-1 py-0.5 bg-gray-100 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700">O</kbd> Overview</span>
        <span><kbd className="px-1 py-0.5 bg-gray-100 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700">Esc</kbd> Exit</span>
      </div>
    </aside>
  );
};
