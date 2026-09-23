import React, { useState } from 'react';
import { Sparkles, Loader2, Plus, Minus, Palette, ChevronDown, Play } from 'lucide-react';
import { TextStroke, Stroke } from '../types';
import { MindMapTheme } from '../utils/mindmap';

interface MindMapActionBarProps {
  uiVisible: boolean;
  selectedIndices: number[];
  strokes: Stroke[];
  isAiExpanding: boolean;
  onAiExpandMindMap: (id: string) => void;
  onAddChild: () => void;
  onAddSibling: () => void;
  onApplyMindMapTheme: (theme: MindMapTheme) => void;
  onToggleCollapse: () => void;
  onStartPresentation?: () => void;
}

export const MindMapActionBar: React.FC<MindMapActionBarProps> = ({
  uiVisible,
  selectedIndices,
  strokes,
  isAiExpanding,
  onAiExpandMindMap,
  onAddChild,
  onAddSibling,
  onApplyMindMapTheme,
  onToggleCollapse,
  onStartPresentation,
}) => {
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);

  if (!uiVisible || selectedIndices.length !== 1) return null;

  const selIdx = selectedIndices[0];
  const stroke = strokes[selIdx];

  if (!stroke || stroke.type !== 'text' || !(stroke as TextStroke).isMindMap) {
    return null;
  }

  const mindMapNode = stroke as TextStroke;
  const isRoot = !!mindMapNode.isRoot;
  const hasChildren = (mindMapNode.childIds?.length ?? 0) > 0;

  return (
    <div className="fixed bottom-20 sm:bottom-24 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-white/95 dark:bg-[#1C1C1E]/95 border border-orange-500/30 dark:border-orange-500/40 shadow-2xl shadow-orange-500/10 rounded-2xl p-1.5 backdrop-blur-xl z-[105] animate-in fade-in slide-in-from-bottom-2 duration-200">
      {/* ✨ AI Brainstorm Subtopics */}
      <button
        disabled={isAiExpanding}
        onClick={() => {
          if (mindMapNode.id) onAiExpandMindMap(mindMapNode.id);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-medium text-xs shadow-md shadow-purple-500/20 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
        title="Brainstorm subtopics with Gemini AI (Ctrl+Shift+A)"
      >
        {isAiExpanding ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Sparkles className="w-3.5 h-3.5" />
        )}
        <span>AI Brainstorm</span>
      </button>

      {/* 🎬 Present Mind Map */}
      {onStartPresentation && (
        <button
          onClick={onStartPresentation}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 font-medium text-xs transition-colors cursor-pointer border border-indigo-200/60 dark:border-indigo-800/60"
          title="Present Mind Map (Alt+P)"
        >
          <Play className="w-3.5 h-3.5 fill-indigo-600 dark:fill-indigo-400 text-indigo-600 dark:text-indigo-400" />
          <span>Present</span>
        </button>
      )}

      <div className="w-[1px] h-5 bg-gray-200 dark:bg-white/10 mx-0.5" />

      {/* Add Child */}
      <button
        onClick={onAddChild}
        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10 font-medium text-xs transition-colors cursor-pointer"
        title="Add Child Node"
      >
        <Plus className="w-3.5 h-3.5 text-orange-500" />
        <span>Child</span>
      </button>

      {/* Add Sibling */}
      {!isRoot && (
        <button
          onClick={onAddSibling}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10 font-medium text-xs transition-colors cursor-pointer"
          title="Add Sibling Node"
        >
          <Plus className="w-3.5 h-3.5 text-blue-500" />
          <span>Sibling</span>
        </button>
      )}

      <div className="w-[1px] h-5 bg-gray-200 dark:bg-white/10 mx-0.5" />

      {/* Mind Map Themes Dropdown */}
      <div className="relative">
        <button
          onClick={() => setThemeMenuOpen(prev => !prev)}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10 font-medium text-xs transition-colors cursor-pointer"
          title="Change Mind Map Color Theme"
        >
          <Palette className="w-3.5 h-3.5 text-purple-500" />
          <span>Theme</span>
          <ChevronDown className="w-3 h-3 opacity-60" />
        </button>

        {themeMenuOpen && (
          <div className="absolute bottom-full mb-2 left-0 w-44 bg-white dark:bg-[#1E1E1E] border border-gray-200 dark:border-[#2E2E2E] shadow-xl rounded-xl p-1 z-[120] flex flex-col gap-0.5 text-xs font-medium">
            <button
              onClick={() => {
                onApplyMindMapTheme('color-coded');
                setThemeMenuOpen(false);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 flex items-center gap-2"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-blue-500 via-emerald-500 to-amber-500" />
              <span>Color-coded</span>
              <span className="ml-auto text-[10px] text-gray-400 font-normal">Default</span>
            </button>
            <button
              onClick={() => {
                onApplyMindMapTheme('classic');
                setThemeMenuOpen(false);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 flex items-center gap-2"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-gray-800 dark:bg-gray-200" />
              <span>Classic Monochrome</span>
            </button>
          </div>
        )}
      </div>

      <div className="w-[1px] h-5 bg-gray-200 dark:bg-white/10 mx-0.5" />

      {/* Collapse/Expand Toggle */}
      {hasChildren && (
        <button
          onClick={onToggleCollapse}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10 font-medium text-xs transition-colors cursor-pointer"
          title="Collapse / Expand Subtree Branch"
        >
          {mindMapNode.isCollapsed ? (
            <>
              <Plus className="w-3.5 h-3.5 text-emerald-500" />
              <span>Expand</span>
            </>
          ) : (
            <>
              <Minus className="w-3.5 h-3.5 text-red-500" />
              <span>Collapse</span>
            </>
          )}
        </button>
      )}
    </div>
  );
};
