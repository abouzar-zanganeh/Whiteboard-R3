import React from 'react';
import {
  Pencil,
  Square,
  Circle as CircleIcon,
  ArrowUpRight,
  Slash,
  ChevronDown,
  Type,
  Highlighter,
  Network,
  Table,
  Eraser,
  MousePointer,
  Hand,
  ZoomIn,
} from 'lucide-react';
import { ToolType, Shortcuts, ToolbarStyle } from '../types';

export interface LeftToolbarProps {
  uiVisible: boolean;
  activeTool: ToolType;
  lastSelectedShape: 'rect' | 'circle' | 'arrow' | 'line';
  shortcuts: Shortcuts;
  shapeMenuOpen: boolean;
  setShapeMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  shapeMenuRef: React.RefObject<HTMLDivElement | null>;
  isFilledTextArmed: boolean;
  lastSelectedTextSubTool: 'plain' | 'filled';
  textBgColor: string;
  textMenuOpen: boolean;
  setTextMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  textMenuRef: React.RefObject<HTMLDivElement | null>;
  onSelectTool: (tool: ToolType) => void;
  onSelectFilledTextTool: (mode?: 'one-shot' | 'persistent') => void;
  highlighterColor?: string;
  toolbarStyle?: ToolbarStyle;
}

export const LeftToolbar: React.FC<LeftToolbarProps> = ({
  uiVisible,
  activeTool,
  lastSelectedShape,
  shortcuts,
  shapeMenuOpen,
  setShapeMenuOpen,
  shapeMenuRef,
  isFilledTextArmed,
  lastSelectedTextSubTool,
  textBgColor,
  textMenuOpen,
  setTextMenuOpen,
  textMenuRef,
  onSelectTool,
  onSelectFilledTextTool,
  highlighterColor = '#F59E0B',
  toolbarStyle = 'docked',
}) => {
  const isDocked = toolbarStyle === 'docked';

  return (
    <div
      className={`fixed top-1/2 -translate-y-1/2 flex flex-col gap-1 sm:gap-1.5 max-h-[85vh] overflow-visible bg-white/95 dark:bg-[#1C1C1E]/95 shadow-xl shadow-black/5 backdrop-blur-xl z-[100] transition-all duration-300 ease-in-out ${
        isDocked
          ? 'left-0 rounded-l-none rounded-r-2xl border-y border-r border-l-0 border-gray-200/90 dark:border-[#2E2E2E] p-1.5 pl-1.5 sm:pl-2'
          : 'left-2 sm:left-5 rounded-2xl border border-gray-200/90 dark:border-[#2E2E2E] p-1.5'
      } ${
        uiVisible ? 'opacity-100 translate-x-0 scale-100' : 'opacity-0 -translate-x-12 scale-95 pointer-events-none'
      }`}
    >
      {/* Pen / Pencil Tool */}
      <button
        onClick={() => onSelectTool('pen')}
        className={`relative flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl transition-all ${
          activeTool === 'pen'
            ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
            : 'text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6]'
        }`}
        title={`Pencil ${shortcuts.pen ? '(' + shortcuts.pen.toUpperCase() + ')' : ''}`}
      >
        <Pencil className="w-4 h-4" />
        {shortcuts.pen && (
          <span className="absolute bottom-1 right-1 text-[8px] font-mono font-medium opacity-60 hidden sm:inline">
            {shortcuts.pen.toUpperCase()}
          </span>
        )}
      </button>

      {/* Highlighter Tool */}
      <button
        onClick={() => onSelectTool('highlighter')}
        className={`relative flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl transition-all ${
          activeTool === 'highlighter'
            ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
            : 'text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6]'
        }`}
        title={`Highlighter ${shortcuts.highlighter ? '(' + shortcuts.highlighter.toUpperCase() + ')' : ''} — Drag for straight line, Alt + Drag for freeform, Shift for red, Ctrl for green, Shift + Scroll to resize height`}
      >
        <Highlighter className="w-4 h-4" />
        <span
          className="w-2 h-2 rounded-full border border-black/30 absolute top-1 right-1 shadow-xs"
          style={{ backgroundColor: highlighterColor }}
        />
        {shortcuts.highlighter && (
          <span className="absolute bottom-1 right-1 text-[8px] font-mono font-medium opacity-60 hidden sm:inline">
            {shortcuts.highlighter.toUpperCase()}
          </span>
        )}
      </button>

      {/* Consolidated Shape Multi-Tool (Rectangle, Circle, Arrow, Line) */}
      <div className="relative" ref={shapeMenuRef}>
        <button
          onClick={() => {
            if (['rect', 'circle', 'arrow', 'line'].includes(activeTool)) {
              setShapeMenuOpen(prev => !prev);
            } else {
              onSelectTool(lastSelectedShape);
            }
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            setShapeMenuOpen(prev => !prev);
          }}
          className={`relative flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl transition-all ${
            ['rect', 'circle', 'arrow', 'line'].includes(activeTool)
              ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
              : 'text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6]'
          }`}
          title={`Shapes Subtree - Current: ${
            lastSelectedShape === 'rect'
              ? 'Rectangle'
              : lastSelectedShape === 'circle'
              ? 'Circle'
              : lastSelectedShape === 'arrow'
              ? 'Arrow'
              : 'Line'
          } (Click to select shape tool, Right-click or hold arrow to expand shape menu)`}
        >
          {lastSelectedShape === 'rect' && <Square className="w-4 h-4" />}
          {lastSelectedShape === 'circle' && <CircleIcon className="w-4 h-4" />}
          {lastSelectedShape === 'arrow' && <ArrowUpRight className="w-4.5 h-4.5" />}
          {lastSelectedShape === 'line' && <Slash className="w-4 h-4" />}

          {/* Small corner indicator indicating sub-tools exist */}
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              setShapeMenuOpen(prev => !prev);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation();
                setShapeMenuOpen(prev => !prev);
              }
            }}
            className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 flex items-center justify-center rounded-sm hover:bg-black/20 dark:hover:bg-white/20 transition-colors cursor-pointer"
            title="Expand Shape Menu"
          >
            <ChevronDown className="w-2.5 h-2.5 opacity-80" />
          </span>
        </button>

        {/* Subtree Expandable Popover Menu */}
        {shapeMenuOpen && (
          <div className="absolute left-full top-0 ml-2 bg-white/95 dark:bg-[#1C1C1E]/95 border border-gray-200/90 dark:border-[#2E2E2E] shadow-xl shadow-black/10 rounded-2xl p-1.5 backdrop-blur-xl z-[120] flex flex-col gap-1 min-w-[150px] animate-in fade-in zoom-in-95 duration-150">
            <div className="px-2.5 py-1 text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
              Shape Tools
            </div>

            {/* Rectangle Tool */}
            <button
              onClick={() => {
                onSelectTool('rect');
                setShapeMenuOpen(false);
              }}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                activeTool === 'rect'
                  ? 'bg-orange-500 text-white font-semibold'
                  : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Square className="w-4 h-4" />
                <span>Rectangle</span>
              </div>
              {shortcuts.rect && (
                <span className={`text-[10px] font-mono opacity-60 ${activeTool === 'rect' ? 'text-white' : 'text-gray-400'}`}>
                  {shortcuts.rect.toUpperCase()}
                </span>
              )}
            </button>

            {/* Circle Tool */}
            <button
              onClick={() => {
                onSelectTool('circle');
                setShapeMenuOpen(false);
              }}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                activeTool === 'circle'
                  ? 'bg-orange-500 text-white font-semibold'
                  : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <CircleIcon className="w-4 h-4" />
                <span>Circle</span>
              </div>
              {shortcuts.circle && (
                <span className={`text-[10px] font-mono opacity-60 ${activeTool === 'circle' ? 'text-white' : 'text-gray-400'}`}>
                  {shortcuts.circle.toUpperCase()}
                </span>
              )}
            </button>

            {/* Arrow Tool */}
            <button
              onClick={() => {
                onSelectTool('arrow');
                setShapeMenuOpen(false);
              }}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                activeTool === 'arrow'
                  ? 'bg-orange-500 text-white font-semibold'
                  : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <ArrowUpRight className="w-4 h-4" />
                <span>Arrow</span>
              </div>
              {shortcuts.arrow && (
                <span className={`text-[10px] font-mono opacity-60 ${activeTool === 'arrow' ? 'text-white' : 'text-gray-400'}`}>
                  {shortcuts.arrow.toUpperCase()}
                </span>
              )}
            </button>

            {/* Straight Line Tool */}
            <button
              onClick={() => {
                onSelectTool('line');
                setShapeMenuOpen(false);
              }}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                activeTool === 'line'
                  ? 'bg-orange-500 text-white font-semibold'
                  : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Slash className="w-4 h-4" />
                <span>Line</span>
              </div>
              {shortcuts.line && (
                <span className={`text-[10px] font-mono opacity-60 ${activeTool === 'line' ? 'text-white' : 'text-gray-400'}`}>
                  {shortcuts.line.toUpperCase()}
                </span>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Consolidated Text Multi-Tool (Plain Text & Highlighted / Filled-Background Text) */}
      <div className="relative" ref={textMenuRef}>
        <button
          onClick={() => {
            if (activeTool === 'text') {
              setTextMenuOpen(prev => !prev);
            } else if (lastSelectedTextSubTool === 'filled') {
              onSelectFilledTextTool('persistent');
            } else {
              onSelectTool('text');
            }
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            setTextMenuOpen(prev => !prev);
          }}
          className={`relative flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl transition-all ${
            activeTool === 'text'
              ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
              : 'text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6]'
          }`}
          title={
            (activeTool === 'text' && isFilledTextArmed) || (activeTool !== 'text' && lastSelectedTextSubTool === 'filled')
              ? `Highlighted Text (T, or Shift+${(shortcuts.text || 'd').toUpperCase()} one-shot) — Click arrow or right-click to switch text tool`
              : `Text Tool (${(shortcuts.text || 'd').toUpperCase()}) — Click arrow or right-click for Highlighted Text (T / Shift+${(shortcuts.text || 'd').toUpperCase()})`
          }
        >
          {(activeTool === 'text' && isFilledTextArmed) || (activeTool !== 'text' && lastSelectedTextSubTool === 'filled') ? (
            <span className="relative inline-flex items-center justify-center">
              <Type className="w-4 h-4" />
              <span
                className="absolute -bottom-0.5 left-0 right-0 h-[3px] rounded-full border border-black/20"
                style={{ backgroundColor: textBgColor }}
              />
            </span>
          ) : (
            <Type className="w-4 h-4" />
          )}

          {/* Small color dot indicating current default text background fill when filled text is active or remembered */}
          {((activeTool === 'text' && isFilledTextArmed) || (activeTool !== 'text' && lastSelectedTextSubTool === 'filled')) && (
            <span
              className="w-2 h-2 rounded-full border border-black/30 absolute top-1 right-1 shadow-xs"
              style={{ backgroundColor: textBgColor }}
            />
          )}

          {/* Small corner indicator indicating sub-tools exist */}
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              setTextMenuOpen(prev => !prev);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation();
                setTextMenuOpen(prev => !prev);
              }
            }}
            className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 flex items-center justify-center rounded-sm hover:bg-black/20 dark:hover:bg-white/20 transition-colors cursor-pointer"
            title="Expand Text Menu"
          >
            <ChevronDown className="w-2.5 h-2.5 opacity-80" />
          </span>
        </button>

        {/* Subtree Expandable Popover Menu */}
        {textMenuOpen && (
          <div className="absolute left-full top-0 ml-2 bg-white/95 dark:bg-[#1C1C1E]/95 border border-gray-200/90 dark:border-[#2E2E2E] shadow-xl shadow-black/10 rounded-2xl p-1.5 backdrop-blur-xl z-[120] flex flex-col gap-1 min-w-[195px] animate-in fade-in zoom-in-95 duration-150">
            <div className="px-2.5 py-1 text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
              Text Tools
            </div>

            {/* Standard Text Tool */}
            <button
              onClick={() => {
                onSelectTool('text');
                setTextMenuOpen(false);
              }}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                activeTool === 'text' && !isFilledTextArmed
                  ? 'bg-orange-500 text-white font-semibold'
                  : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Type className="w-4 h-4" />
                <span>Text</span>
              </div>
              {shortcuts.text && (
                <span className={`text-[10px] font-mono opacity-60 ${activeTool === 'text' && !isFilledTextArmed ? 'text-white' : 'text-gray-400'}`}>
                  {shortcuts.text.toUpperCase()}
                </span>
              )}
            </button>

            {/* Highlighted / Filled-Background Text Sub-Tool */}
            <button
              onClick={() => {
                onSelectFilledTextTool('persistent');
                setTextMenuOpen(false);
              }}
              className={`flex items-center justify-between w-full px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                activeTool === 'text' && isFilledTextArmed
                  ? 'bg-orange-500 text-white font-semibold'
                  : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5'
              }`}
              title={`Shortcut: T (persistent) or Shift+${(shortcuts.text || 'd').toUpperCase()} (one-shot)`}
            >
              <div className="flex items-center gap-2">
                <span className="relative inline-flex items-center justify-center w-4 h-4 shrink-0">
                  <Type className="w-4 h-4" />
                  <span
                    className="absolute -bottom-0.5 left-0 right-0 h-[3px] rounded-full border border-black/20"
                    style={{ backgroundColor: textBgColor }}
                  />
                </span>
                <span>Highlighted Text</span>
                <span
                  className="w-2.5 h-2.5 rounded-sm border border-black/25 dark:border-white/30 shrink-0"
                  style={{ backgroundColor: textBgColor }}
                  title={`Current fill: ${textBgColor}`}
                />
              </div>
              <span className={`text-[10px] font-mono opacity-60 ml-2 shrink-0 ${activeTool === 'text' && isFilledTextArmed ? 'text-white' : 'text-gray-400'}`}>
                T
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Mind Map Tool */}
      <button
        onClick={() => onSelectTool('mindmap')}
        className={`relative flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl transition-all ${
          activeTool === 'mindmap'
            ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
            : 'text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6]'
        }`}
        title="Mind Map Tool (Click on canvas to start a Mind Map)"
      >
        <Network className="w-4.5 h-4.5" />
      </button>

      {/* Table Tool */}
      <button
        onClick={() => onSelectTool('table')}
        className={`relative flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl transition-all ${
          activeTool === 'table'
            ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
            : 'text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6]'
        }`}
        title="Table Tool (W) - Click on canvas to drop a Table"
      >
        <Table className="w-4.5 h-4.5" />
        <span className="absolute bottom-1 right-1 text-[8px] font-mono font-medium opacity-60 hidden sm:inline">
          W
        </span>
      </button>

      <div className="w-6 h-[1px] bg-gray-200/80 dark:bg-[#333333] my-0.5 self-center" />

      {/* Eraser Tool */}
      <button
        onClick={() => onSelectTool('eraser')}
        className={`relative flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl transition-all ${
          activeTool === 'eraser'
            ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
            : 'text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6]'
        }`}
        title={`Eraser ${shortcuts.eraser ? '(' + shortcuts.eraser.toUpperCase() + ')' : ''}`}
      >
        <Eraser className="w-4.5 h-4.5" />
        {shortcuts.eraser && (
          <span className="absolute bottom-1 right-1 text-[8px] font-mono font-medium opacity-60 hidden sm:inline">
            {shortcuts.eraser.toUpperCase()}
          </span>
        )}
      </button>

      {/* Select & Resize Tool */}
      <button
        onClick={() => onSelectTool('select')}
        className={`relative flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl transition-all ${
          activeTool === 'select'
            ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
            : 'text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6]'
        }`}
        title={`Select & Resize ${shortcuts.select ? '(' + shortcuts.select.toUpperCase() + ')' : ''}`}
      >
        <MousePointer className="w-4 h-4" />
        {shortcuts.select && (
          <span className="absolute bottom-1 right-1 text-[8px] font-mono font-medium opacity-60 hidden sm:inline">
            {shortcuts.select.toUpperCase()}
          </span>
        )}
      </button>

      {/* Pan / Scroll Tool */}
      <button
        onClick={() => onSelectTool('pan')}
        className={`relative flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl transition-all ${
          activeTool === 'pan'
            ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
            : 'text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6]'
        }`}
        title={`Pan / Scroll ${shortcuts.pan ? '(' + shortcuts.pan.toUpperCase() + ')' : ''}`}
      >
        <Hand className="w-4 h-4" />
        {shortcuts.pan && (
          <span className="absolute bottom-1 right-1 text-[8px] font-mono font-medium opacity-60 hidden sm:inline">
            {shortcuts.pan.toUpperCase()}
          </span>
        )}
      </button>

      {/* Zoom Tool */}
      <button
        onClick={() => onSelectTool('zoom')}
        className={`relative flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 rounded-xl transition-all ${
          activeTool === 'zoom'
            ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
            : 'text-gray-600 dark:text-[#9A9A9A] hover:bg-gray-100/80 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-[#E8E8E6]'
        }`}
        title={`Zoom Tool ${shortcuts.zoom ? '(' + shortcuts.zoom.toUpperCase() + ')' : ''}`}
      >
        <ZoomIn className="w-4 h-4" />
        {shortcuts.zoom && (
          <span className="absolute bottom-1 right-1 text-[8px] font-mono font-medium opacity-60 hidden sm:inline">
            {shortcuts.zoom.toUpperCase()}
          </span>
        )}
      </button>
    </div>
  );
};

export default LeftToolbar;
