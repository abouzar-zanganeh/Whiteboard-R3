import React, { useState, useRef, useEffect } from 'react';
import { Undo2, Redo2, Trash2, Download, Minus, Plus, Type, ChevronDown } from 'lucide-react';
import { Stroke, ToolType, ToolbarStyle } from '../types';
import { PRESET_FONT_SIZES, getNextLargerFontSize, getNextSmallerFontSize } from '../utils/textColor';
import { MIN_HIGHLIGHTER_SIZE, MAX_HIGHLIGHTER_SIZE, DEFAULT_HIGHLIGHTER_SIZE } from '../utils/highlighter';

export interface BottomHudProps {
  uiVisible: boolean;
  isVideo?: boolean;
  swatches: string[];
  activeColor: string;
  onSelectColor: (color: string, index?: number) => void;
  onOpenSwatchContextMenu: (idx: number, e: React.MouseEvent) => void;
  activeTool?: ToolType;
  isEditingText?: boolean;
  strokeSize: number;
  onChangeStrokeSize: (newSize: number) => void;
  highlighterSize?: number;
  onChangeHighlighterSize?: (newSize: number) => void;
  highlighterColor?: string;
  fontSize: number;
  onChangeFontSize: (newSize: number) => void;
  scaleState: number;
  onResetZoom: () => void;
  selectedIndices: number[];
  strokes: Stroke[];
  onUndo: () => void;
  onRedo: () => void;
  onClearAction: () => void;
  onOpenExportModal: () => void;
  toolbarStyle?: ToolbarStyle;
}

export const BottomHud: React.FC<BottomHudProps> = ({
  uiVisible,
  isVideo,
  swatches,
  activeColor,
  onSelectColor,
  onOpenSwatchContextMenu,
  activeTool,
  isEditingText,
  strokeSize,
  onChangeStrokeSize,
  highlighterSize = DEFAULT_HIGHLIGHTER_SIZE,
  onChangeHighlighterSize,
  highlighterColor,
  fontSize,
  onChangeFontSize,
  scaleState,
  onResetZoom,
  selectedIndices,
  strokes,
  onUndo,
  onRedo,
  onClearAction,
  onOpenExportModal,
  toolbarStyle = 'docked',
}) => {
  const [isFontDropdownOpen, setIsFontDropdownOpen] = useState(false);
  const [inputValue, setInputValue] = useState(String(fontSize));
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInputValue(String(fontSize));
  }, [fontSize]);

  useEffect(() => {
    if (!isFontDropdownOpen) return;
    const handleClickOutside = (e: PointerEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsFontDropdownOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleClickOutside);
    return () => window.removeEventListener('pointerdown', handleClickOutside);
  }, [isFontDropdownOpen]);

  const handleDecreaseFontSize = () => {
    onChangeFontSize(getNextSmallerFontSize(fontSize));
  };

  const handleIncreaseFontSize = () => {
    onChangeFontSize(getNextLargerFontSize(fontSize));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
  };

  const handleInputBlur = () => {
    const parsed = parseInt(inputValue, 10);
    if (!isNaN(parsed) && parsed >= 8 && parsed <= 144) {
      onChangeFontSize(parsed);
    } else {
      setInputValue(String(fontSize));
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      setInputValue(String(fontSize));
      e.currentTarget.blur();
    }
  };

  const hasSelectedStrokes = selectedIndices && selectedIndices.length > 0;
  const hasSelectedText = hasSelectedStrokes && selectedIndices.some(idx => strokes[idx]?.type === 'text');
  const hasSelectedNonText = hasSelectedStrokes && selectedIndices.some(idx => strokes[idx] && strokes[idx]?.type !== 'text');
  const isOnlyHighlighterSelected =
    hasSelectedStrokes && selectedIndices.every(idx => strokes[idx]?.type === 'highlighter');
  const useHighlighterControls =
    !isEditingText && (isOnlyHighlighterSelected || (!hasSelectedStrokes && activeTool === 'highlighter'));
  const displayedActiveColor =
    useHighlighterControls && highlighterColor ? highlighterColor : activeColor;

  const showFontSize = isEditingText || hasSelectedText || (!hasSelectedStrokes && (activeTool === 'text' || activeTool === 'mindmap'));
  const showStrokeSize = !isEditingText && (hasSelectedNonText || (!hasSelectedStrokes && activeTool !== 'text' && activeTool !== 'mindmap'));

  const isDocked = toolbarStyle === 'docked';

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 flex items-center gap-1.5 sm:gap-2 bg-white/95 dark:bg-[#1C1C1E]/95 shadow-xl shadow-black/5 backdrop-blur-xl z-[100] max-w-[calc(100vw-16px)] sm:max-w-[calc(100vw-24px)] overflow-visible transition-all duration-300 ease-in-out ${
        isVideo
          ? 'bottom-[88px] sm:bottom-[100px] rounded-2xl border border-gray-200/90 dark:border-[#2E2E2E] p-2'
          : isDocked
            ? 'bottom-0 rounded-b-none rounded-t-2xl border-x border-t border-b-0 border-gray-200/90 dark:border-[#2E2E2E] p-2 pb-2 sm:pb-2.5'
            : 'bottom-3 sm:bottom-7 rounded-2xl border border-gray-200/90 dark:border-[#2E2E2E] p-2'
      } ${
        uiVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-12 scale-95 pointer-events-none'
      }`}
    >
      {/* Color Palette (supports right-click to edit colors) */}
      <div className="flex items-center gap-1 sm:gap-1.5 px-1 shrink-0">
        {swatches.map((color, idx) => (
          <button
            key={idx}
            onMouseDown={e => e.preventDefault()}
            onClick={() => onSelectColor(color, idx)}
            onContextMenu={e => onOpenSwatchContextMenu(idx, e)}
            className="w-8 h-8 sm:w-7 sm:h-7 min-w-[32px] min-h-[32px] sm:min-w-0 sm:min-h-0 rounded-xl flex items-center justify-center transition-all hover:bg-gray-100 dark:hover:bg-white/5 active:scale-95"
            title="Left click to select, Right click to Edit or Reset Colors (R to reset, Q to sample)"
          >
            <span
              className={`w-[20px] h-[20px] sm:w-[18px] sm:h-[18px] rounded-full border-2 transition-all ${
                displayedActiveColor?.toLowerCase() === color?.toLowerCase()
                  ? 'border-white dark:border-black ring-2 ring-orange-500 scale-110'
                  : 'border-transparent ring-1 ring-inset ring-black/15 dark:ring-white/15'
              }`}
              style={{ backgroundColor: color }}
            />
          </button>
        ))}
      </div>

      {/* Separator */}
      {(showStrokeSize || showFontSize) && (
        <div className="w-[1px] h-6 bg-gray-200/80 dark:bg-[#333333] mx-0.5 sm:mx-1 shrink-0" />
      )}

      {/* Font Size Control (Industry-Standard Steppers & Preset Scale) */}
      {showFontSize && (
        <div ref={dropdownRef} className="relative flex items-center gap-0.5 sm:gap-1 px-1 shrink-0">
          <button
            onMouseDown={e => e.preventDefault()}
            onClick={handleDecreaseFontSize}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100 dark:hover:bg-white/10 active:scale-95 transition-all"
            title="Decrease Font Size"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <div className="relative flex items-center bg-gray-100/90 dark:bg-white/10 rounded-lg px-1.5 py-1 gap-1">
            <Type className="w-3 h-3 text-gray-500 dark:text-gray-400 shrink-0" />
            <input
              type="text"
              value={inputValue}
              onChange={handleInputChange}
              onBlur={handleInputBlur}
              onKeyDown={handleInputKeyDown}
              className="w-7 text-center bg-transparent text-xs font-semibold font-mono text-gray-800 dark:text-gray-200 outline-none p-0 selection:bg-orange-500/30"
              title="Font Size (pixels)"
            />
            <button
              onMouseDown={e => {
                e.preventDefault();
                setIsFontDropdownOpen(prev => !prev);
              }}
              className="p-0.5 text-gray-500 hover:text-gray-800 dark:hover:text-white transition-colors"
              title="Select Preset Font Size"
            >
              <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${isFontDropdownOpen ? 'rotate-180' : ''}`} />
            </button>
          </div>

          <button
            onMouseDown={e => e.preventDefault()}
            onClick={handleIncreaseFontSize}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100 dark:hover:bg-white/10 active:scale-95 transition-all"
            title="Increase Font Size"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          {/* Floating Preset Dropdown */}
          {isFontDropdownOpen && (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 p-1.5 bg-white dark:bg-[#1C1C1E] border border-gray-200 dark:border-[#2E2E2E] shadow-2xl rounded-xl grid grid-cols-4 gap-1 w-44 z-[120] backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150">
              {PRESET_FONT_SIZES.map(size => (
                <button
                  key={size}
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => {
                    onChangeFontSize(size);
                    setIsFontDropdownOpen(false);
                  }}
                  className={`py-1 text-center text-xs font-mono font-medium rounded-md transition-all ${
                    fontSize === size
                      ? 'bg-orange-500 text-white font-bold shadow-sm'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Separator between Font Size and Stroke Size if both are shown */}
      {showFontSize && showStrokeSize && (
        <div className="w-[1px] h-6 bg-gray-200/80 dark:bg-[#333333] mx-0.5 sm:mx-1 shrink-0" />
      )}

      {/* Stroke Width / Highlighter Height Slider for Drawing / Shapes */}
      {showStrokeSize && (
        <div className="flex items-center gap-2 px-1 shrink-0">
          {useHighlighterControls && onChangeHighlighterSize ? (
            <>
              <input
                type="range"
                min={MIN_HIGHLIGHTER_SIZE}
                max={MAX_HIGHLIGHTER_SIZE}
                value={highlighterSize}
                onChange={e => onChangeHighlighterSize(parseInt(e.target.value, 10))}
                className="w-16 h-[4px] accent-orange-500 bg-gray-200/80 dark:bg-white/10 rounded-lg cursor-pointer outline-none"
                title="Highlighter Height (Shift + Scroll)"
              />
              <span className="text-[10px] font-mono font-semibold text-gray-600 dark:text-gray-400 w-7 text-right">
                {highlighterSize}px
              </span>
            </>
          ) : (
            <input
              type="range"
              min="1"
              max="24"
              value={strokeSize}
              onChange={e => onChangeStrokeSize(parseInt(e.target.value, 10))}
              className="w-16 h-[4px] accent-orange-500 bg-gray-200/80 dark:bg-white/10 rounded-lg cursor-pointer outline-none"
              title="Stroke Size"
            />
          )}
        </div>
      )}

      {/* Separator */}
      <div className="w-[1px] h-6 bg-gray-200/80 dark:bg-[#333333] mx-0.5 sm:mx-1 shrink-0" />

      {/* Zoom display with direct 100% reset */}
      <button
        onClick={onResetZoom}
        className="px-2 min-h-[44px] sm:min-h-0 flex items-center text-[11px] font-mono font-bold text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-[#E8E8E6] transition-colors shrink-0"
        title="Reset Zoom to 100% (Ctrl+0)"
      >
        {Math.round(scaleState * 100)}%
      </button>

      {/* Separator */}
      <div className="w-[1px] h-6 bg-gray-200/80 dark:bg-[#333333] mx-0.5 sm:mx-1 shrink-0" />

      {/* History & Selection actions */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          onClick={onUndo}
          className="flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6] transition-all"
          title="Undo (Z)"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={onRedo}
          className="flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6] transition-all"
          title="Redo (Ctrl+Shift+Z)"
        >
          <Redo2 className="w-4 h-4" />
        </button>
        <button
          onClick={onClearAction}
          className="flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6] transition-all"
          title="Clear canvas or delete selection (Del)"
        >
          <Trash2 className="w-4 h-4" />
        </button>

        {/* CONSOLIDATED EXPORT / IMPORT CENTER BUTTON */}
        <button
          onClick={onOpenExportModal}
          className="flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl bg-orange-500/10 hover:bg-orange-500 text-orange-600 hover:text-white dark:text-orange-400 transition-all font-semibold shadow-sm"
          title="Import & Export Center (Image, JSON, Mind Map Markdown)"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default BottomHud;
