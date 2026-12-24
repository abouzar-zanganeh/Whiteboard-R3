import React, { useState, useMemo } from 'react';
import {
  X,
  Search,
  RotateCcw,
  Pencil,
  Move,
  Layers,
  Network,
  Palette,
  Sparkles,
  Command,
  HelpCircle,
} from 'lucide-react';
import { Shortcuts } from '../types';
import {
  DEFAULT_SHORTCUTS,
  scActions,
  getEnglishKeyFromEvent,
} from '../hooks/useKeyboardShortcuts';

export interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  shortcuts: Shortcuts;
  setShortcuts: React.Dispatch<React.SetStateAction<Shortcuts>>;
  recordingAction: string | null;
  setRecordingAction: (action: string | null) => void;
  swatches: string[];
  triggerToast: (msg: string) => void;
}

type ShortcutTab = 'tools' | 'canvas' | 'editing' | 'mindmap' | 'colors';

interface StaticShortcutItem {
  id: string;
  name: string;
  keys: string[];
  description?: string;
  badge?: string;
}

export default function ShortcutsModal({
  isOpen,
  onClose,
  shortcuts,
  setShortcuts,
  recordingAction,
  setRecordingAction,
  swatches,
  triggerToast,
}: ShortcutsModalProps) {
  const [activeTab, setActiveTab] = useState<ShortcutTab>('tools');
  const [searchQuery, setSearchQuery] = useState('');

  const isMac = useMemo(() => {
    return typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform);
  }, []);

  const modKey = isMac ? '⌘' : 'Ctrl';
  const altKey = isMac ? '⌥' : 'Alt';
  const shiftKey = isMac ? '⇧' : 'Shift';

  // Sub-categorized customizable tool keybinds
  const toolCategories = useMemo(() => {
    const drawingKeys = ['pen', 'highlighter', 'eraser', 'eyedropper', 'resetColors'];
    const shapeKeys = ['line', 'arrow', 'rect', 'circle', 'text'];
    const canvasKeys = ['select', 'pan', 'undo', 'redo', 'fullscreen', 'toggleElements', 'bookmarks', 'clear'];

    const getItems = (keys: string[]) =>
      scActions.filter(action => keys.includes(action.key));

    return [
      {
        id: 'drawing',
        title: 'Drawing & Brushes',
        items: getItems(drawingKeys),
      },
      {
        id: 'shapes',
        title: 'Shapes & Typography',
        items: getItems(shapeKeys),
      },
      {
        id: 'utilities',
        title: 'Selection & History',
        items: getItems(canvasKeys),
      },
    ];
  }, []);

  // Fixed Reference Shortcuts
  const canvasShortcuts: StaticShortcutItem[] = useMemo(
    () => [
      {
        id: 'zoom-in',
        name: 'Zoom In',
        keys: [modKey, '+'],
        description: 'Increase viewport magnification scale',
      },
      {
        id: 'zoom-out',
        name: 'Zoom Out',
        keys: [modKey, '-'],
        description: 'Decrease viewport magnification scale',
      },
      {
        id: 'reset-zoom',
        name: 'Reset Zoom (100%)',
        keys: [modKey, '0'],
        description: 'Reset zoom level to default 1.0x',
      },
      {
        id: 'pan-canvas',
        name: 'Quick Pan Canvas',
        keys: ['Space', '+ Drag'],
        description: 'Temporary pan while holding Spacebar or Middle Click',
      },
      {
        id: 'straight-line',
        name: 'Snap Angle / Straighten',
        keys: ['Hold ' + altKey],
        description: 'Lock pen strokes or arrow lines to 45° increments',
      },
      {
        id: 'adjust-stroke-size',
        name: 'Adjust Stroke Size (Live Preview)',
        keys: [shiftKey, 'Scroll'],
        description: 'Scroll up/down while holding Shift to enlarge or shrink active and selected stroke widths with a live dot preview',
        badge: 'Drawing',
      },
      {
        id: 'open-file',
        name: 'Open File (PDF / Audio)',
        keys: [modKey, 'O'],
        description: 'Smart file loader to open PDF document or load audio track into active tab',
        badge: 'General',
      },
      {
        id: 'toggle-ui',
        name: 'Toggle Clean Canvas UI',
        keys: (shortcuts.fullscreen || 'Shift+F').split('+').map(k => k === 'Shift' ? shiftKey : (k === 'Ctrl' ? modKey : (k === 'Alt' ? altKey : k.toUpperCase()))),
        description: 'Hide/show toolbars (On video tabs: 1st hides toolbars, 2nd hides video HUD, 3rd restores both)',
      },
      {
        id: 'toggle-elements',
        name: 'Hide / Unhide Canvas Elements',
        keys: (shortcuts.toggleElements || 'Shift+E').split('+').map(k => k === 'Shift' ? shiftKey : (k === 'Ctrl' ? modKey : (k === 'Alt' ? altKey : k.toUpperCase()))),
        description: 'Toggle visibility of all strokes, shapes, text, tables, mind maps, and images on the current tab',
      },
      {
        id: 'exit-fullscreen',
        name: 'Exit Clean Canvas / Full-screen',
        keys: ['Esc'],
        description: 'Restore toolbars and controls when in distraction-free mode',
      },
      {
        id: 'quick-export',
        name: 'Quick Export Dialog',
        keys: [modKey, 'S'],
        description: 'Open whiteboard image/PDF export menu',
      },
      {
        id: 'switch-tab-left',
        name: 'Previous Tab',
        keys: [modKey, shiftKey, '←'],
        description: 'Switch to the previous workspace tab (stops at the first tab)',
      },
      {
        id: 'switch-tab-right',
        name: 'Next Tab',
        keys: [modKey, shiftKey, '→'],
        description: 'Switch to the next workspace tab (stops at the last tab)',
      },
      {
        id: 'toggle-timer-tab',
        name: 'Timer & Stopwatch',
        keys: [shiftKey, 'T'],
        description: 'Toggle or navigate directly to the dedicated Timer & Stopwatch tab',
        badge: 'Timer',
      },
      {
        id: 'audio-play-pause',
        name: 'Audio Play / Pause',
        keys: ['Space'],
        description: 'Toggle audio playback in PDF player HUD',
        badge: 'Audio Player',
      },
      {
        id: 'audio-seek-back',
        name: 'Audio Seek -5s',
        keys: ['←'],
        description: 'Step playhead backward by 5 seconds',
        badge: 'Audio Player',
      },
      {
        id: 'audio-seek-fwd',
        name: 'Audio Seek +5s',
        keys: ['→'],
        description: 'Step playhead forward by 5 seconds',
        badge: 'Audio Player',
      },
      {
        id: 'audio-set-a',
        name: 'Set A–B Repeat Point A',
        keys: ['['],
        description: 'Mark start of audio repeat loop at current playhead',
        badge: 'Audio Player',
      },
      {
        id: 'audio-clear-a',
        name: 'Clear Point A',
        keys: [shiftKey, '['],
        description: 'Remove Point A boundary and reset loop',
        badge: 'Audio Player',
      },
      {
        id: 'audio-set-b',
        name: 'Set A–B Repeat Point B',
        keys: [']'],
        description: 'Mark end of audio repeat loop and start playback loop',
        badge: 'Audio Player',
      },
      {
        id: 'audio-clear-b',
        name: 'Clear Point B',
        keys: [shiftKey, ']'],
        description: 'Remove Point B boundary and stop looping',
        badge: 'Audio Player',
      },
      {
        id: 'audio-clear-loop',
        name: 'Clear A–B Loop',
        keys: ['\\'],
        description: 'Clear both Point A and Point B repeat boundaries',
        badge: 'Audio Player',
      },
      {
        id: 'pdf-page-down',
        name: 'Next Page / Scroll Down',
        keys: ['PageDown'],
        description: 'Navigate to the next document page in loaded PDF',
        badge: 'PDF Reader',
      },
      {
        id: 'pdf-page-up',
        name: 'Previous Page / Scroll Up',
        keys: ['PageUp'],
        description: 'Navigate to the previous document page in loaded PDF',
        badge: 'PDF Reader',
      },
      {
        id: 'pdf-page-first',
        name: 'Jump to First Page',
        keys: ['Home'],
        description: 'Navigate directly to Page 1 in loaded PDF',
        badge: 'PDF Reader',
      },
      {
        id: 'pdf-page-last',
        name: 'Jump to Last Page',
        keys: ['End'],
        description: 'Navigate directly to the final document page in loaded PDF',
        badge: 'PDF Reader',
      },
      {
        id: 'pdf-fit-width',
        name: 'Fit Page Width',
        keys: [modKey, shiftKey, 'Space'],
        description: 'Fit the current PDF page width to the viewport',
        badge: 'PDF Reader',
      },
      {
        id: 'open-bookmarks',
        name: 'Open Bookmarks (PDF / Video)',
        keys: (shortcuts.bookmarks || 'b').split('+').map(k => k === 'Shift' ? shiftKey : (k === 'Ctrl' ? modKey : (k === 'Alt' ? altKey : k.toUpperCase()))),
        description: 'Open PDF Document Bookmarks modal or toggle Video Keyframe Bookmarks drawer',
        badge: 'PDF / Video',
      },
      {
        id: 'video-play-pause',
        name: 'Video Play / Pause',
        keys: ['Space'],
        description: 'Toggle video playback in video player HUD',
        badge: 'Video Player',
      },
      {
        id: 'video-seek-back',
        name: 'Video Seek -5s',
        keys: ['←'],
        description: 'Step video playhead backward by 5 seconds',
        badge: 'Video Player',
      },
      {
        id: 'video-seek-fwd',
        name: 'Video Seek +5s',
        keys: ['→'],
        description: 'Step video playhead forward by 5 seconds',
        badge: 'Video Player',
      },
      {
        id: 'video-frame-prev',
        name: 'Video Previous Frame',
        keys: [shiftKey, '←'],
        description: 'Step video playhead backward by 1 frame (1/30 sec)',
        badge: 'Video Player',
      },
      {
        id: 'video-frame-next',
        name: 'Video Next Frame',
        keys: [shiftKey, '→'],
        description: 'Step video playhead forward by 1 frame (1/30 sec)',
        badge: 'Video Player',
      },
      {
        id: 'video-mute-toggle',
        name: 'Video Mute / Unmute',
        keys: ['M'],
        description: 'Toggle video audio mute state',
        badge: 'Video Player',
      },
      {
        id: 'video-set-a',
        name: 'Set A–B Repeat Point A',
        keys: ['['],
        description: 'Mark start of video repeat loop at current playhead',
        badge: 'Video Player',
      },
      {
        id: 'video-clear-a',
        name: 'Clear Point A',
        keys: [shiftKey, '['],
        description: 'Remove Point A boundary and reset loop',
        badge: 'Video Player',
      },
      {
        id: 'video-set-b',
        name: 'Set A–B Repeat Point B',
        keys: [']'],
        description: 'Mark end of video repeat loop and start playback loop',
        badge: 'Video Player',
      },
      {
        id: 'video-clear-b',
        name: 'Clear Point B',
        keys: [shiftKey, ']'],
        description: 'Remove Point B boundary and stop looping',
        badge: 'Video Player',
      },
      {
        id: 'video-clear-loop',
        name: 'Clear A–B Loop',
        keys: ['\\'],
        description: 'Clear both Point A and Point B repeat boundaries',
        badge: 'Video Player',
      },
      {
        id: 'video-stepped-ui',
        name: 'Stepped HUD Concealment',
        keys: (shortcuts.fullscreen || 'Shift+F').split('+').map(k => k === 'Shift' ? shiftKey : (k === 'Ctrl' ? modKey : (k === 'Alt' ? altKey : k.toUpperCase()))),
        description: '1st hides toolbars, 2nd hides video HUD, 3rd restores all controls',
        badge: 'Video Player',
      },
    ],
    [modKey, altKey, shiftKey, shortcuts.fullscreen, shortcuts.toggleElements]
  );

  const editingShortcuts: StaticShortcutItem[] = useMemo(
    () => [
      {
        id: 'select-all',
        name: 'Select All Objects',
        keys: [modKey, 'A'],
        description: 'Select all drawn strokes, shapes, and text notes',
      },
      {
        id: 'copy-selection',
        name: 'Copy Selected',
        keys: [modKey, 'C'],
        description: 'Copy selected elements to system clipboard',
      },
      {
        id: 'cut-selection',
        name: 'Cut Selected',
        keys: [modKey, 'X'],
        description: 'Cut elements and copy them to clipboard',
      },
      {
        id: 'paste-selection',
        name: 'Paste Clipboard Objects',
        keys: [modKey, 'V'],
        description: 'Paste objects, images, or text onto canvas cursor',
      },
      {
        id: 'duplicate-selection',
        name: 'Duplicate In-Place',
        keys: [modKey, 'D'],
        description: 'Clone currently selected objects with slight offset',
      },
      {
        id: 'delete-selection',
        name: 'Delete Selection',
        keys: ['Delete', 'or Backspace'],
        description: 'Permanently remove highlighted canvas items',
      },
      {
        id: 'increase-font-size',
        name: 'Increase Font Size',
        keys: [modKey, ']', 'or', shiftKey, 'Middle-Click'],
        description: 'Step text font size up to next preset in editor or selection',
        badge: 'Typography',
      },
      {
        id: 'decrease-font-size',
        name: 'Decrease Font Size',
        keys: [modKey, '[', 'or', modKey, 'Middle-Click'],
        description: 'Step text font size down to next preset in editor or selection',
        badge: 'Typography',
      },
      {
        id: 'bring-to-front',
        name: 'Bring to Front',
        keys: [shiftKey, ']'],
        description: 'Elevate selected elements above all other layers',
      },
      {
        id: 'bring-forward',
        name: 'Bring Forward',
        keys: [']'],
        description: 'Move selected elements above the next overlapping layer',
      },
      {
        id: 'send-backward',
        name: 'Send Backward',
        keys: ['['],
        description: 'Move selected elements behind the next overlapping layer',
      },
      {
        id: 'send-to-back',
        name: 'Send to Back',
        keys: [shiftKey, '['],
        description: 'Lower selected elements behind all other layers',
      },
      {
        id: 'group-objects',
        name: 'Group Selected',
        keys: [modKey, 'G'],
        description: 'Combine highlighted shapes into a single movable group',
      },
      {
        id: 'ungroup-objects',
        name: 'Ungroup Selected',
        keys: [modKey, shiftKey, 'G'],
        description: 'Disassemble group into independent elements',
      },
    ],
    [modKey, shiftKey]
  );

  const mindMapShortcuts: StaticShortcutItem[] = useMemo(
    () => [
      {
        id: 'mm-convert',
        name: 'Convert Text to Mind Map',
        keys: ['Tab'],
        description: 'Press Tab inside an active text note to turn into root node',
        badge: 'In Text Editor',
      },
      {
        id: 'mm-child',
        name: 'Add Child Branch Node',
        keys: ['Tab'],
        description: 'Create and connect a sub-node branching out from current node',
      },
      {
        id: 'mm-sibling',
        name: 'Add Sibling Node',
        keys: ['Enter'],
        description: 'Create a sibling node at the same hierarchical tier',
      },
      {
        id: 'mm-parent',
        name: 'Focus Parent Node',
        keys: [shiftKey, 'Tab'],
        description: 'Traverse navigation focus back up to the parent branch',
      },
      {
        id: 'mm-nav',
        name: 'Navigate Node Tree',
        keys: ['↑', '↓', '←', '→'],
        description: 'Traverse connected mind map nodes with spatial arrow keys',
      },
      {
        id: 'mm-collapse',
        name: 'Toggle Branch Collapse',
        keys: ['Space', 'or C'],
        description: 'Fold or expand all child branches beneath the selected node',
      },
    ],
    [shiftKey]
  );

  // Filtered search items
  const query = searchQuery.trim().toLowerCase();

  const searchResults = useMemo(() => {
    if (!query) return null;

    const results: {
      category: string;
      id: string;
      name: string;
      keys: string[];
      isCustom?: boolean;
      customKey?: keyof Shortcuts;
    }[] = [];

    // Search customizable
    scActions.forEach(action => {
      const val = shortcuts[action.key] || 'Empty';
      if (
        action.label.toLowerCase().includes(query) ||
        action.key.toLowerCase().includes(query) ||
        val.toLowerCase().includes(query)
      ) {
        results.push({
          category: 'Tools & Custom Keybinds',
          id: action.key,
          name: action.label,
          keys: [val],
          isCustom: true,
          customKey: action.key,
        });
      }
    });

    // Search canvas
    canvasShortcuts.forEach(item => {
      if (
        item.name.toLowerCase().includes(query) ||
        (item.description && item.description.toLowerCase().includes(query)) ||
        item.keys.some(k => k.toLowerCase().includes(query))
      ) {
        results.push({
          category: 'Canvas & Navigation',
          id: item.id,
          name: item.name,
          keys: item.keys,
        });
      }
    });

    // Search editing
    editingShortcuts.forEach(item => {
      if (
        item.name.toLowerCase().includes(query) ||
        (item.description && item.description.toLowerCase().includes(query)) ||
        item.keys.some(k => k.toLowerCase().includes(query))
      ) {
        results.push({
          category: 'Selection & Editing',
          id: item.id,
          name: item.name,
          keys: item.keys,
        });
      }
    });

    // Search mindmap
    mindMapShortcuts.forEach(item => {
      if (
        item.name.toLowerCase().includes(query) ||
        (item.description && item.description.toLowerCase().includes(query)) ||
        item.keys.some(k => k.toLowerCase().includes(query))
      ) {
        results.push({
          category: 'Mind Map',
          id: item.id,
          name: item.name,
          keys: item.keys,
        });
      }
    });

    return results;
  }, [query, shortcuts, canvasShortcuts, editingShortcuts, mindMapShortcuts]);

  const tabs: { id: ShortcutTab; label: string; icon: React.ReactNode; count?: number }[] = useMemo(
    () => [
      { id: 'tools', label: 'Tools', icon: <Pencil className="w-3.5 h-3.5" />, count: scActions.length },
      { id: 'canvas', label: 'Canvas', icon: <Move className="w-3.5 h-3.5" />, count: canvasShortcuts.length },
      { id: 'editing', label: 'Editing & Layers', icon: <Layers className="w-3.5 h-3.5" />, count: editingShortcuts.length },
      { id: 'mindmap', label: 'Mind Map', icon: <Network className="w-3.5 h-3.5" />, count: mindMapShortcuts.length },
      { id: 'colors', label: 'Color Swatches', icon: <Palette className="w-3.5 h-3.5" />, count: swatches.length },
    ],
    [canvasShortcuts.length, editingShortcuts.length, mindMapShortcuts.length, swatches.length]
  );

  const formatShortcutBadge = (val: string) => {
    if (!val) return 'None';
    if (!val.includes('+')) {
      return val.length === 1 ? val.toUpperCase() : val;
    }
    return val
      .split('+')
      .map(part => {
        const p = part.trim();
        if (p.toLowerCase() === 'shift') return shiftKey;
        if (p.toLowerCase() === 'ctrl') return modKey;
        if (p.toLowerCase() === 'alt') return altKey;
        return p.toUpperCase();
      })
      .join(' + ');
  };

  const handleShortcutEditKeyDown = (e: React.KeyboardEvent) => {
    if (!recordingAction) return;
    e.preventDefault();
    e.stopPropagation();

    if (e.key === 'Escape') {
      setRecordingAction(null);
      return;
    }
    if (e.key === 'Tab') return;

    // Reject modifier-only entries
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;

    const englishKey = getEnglishKeyFromEvent(e);
    const baseKey = englishKey === ' ' ? 'Space' : (englishKey.length === 1 ? englishKey.toUpperCase() : englishKey);

    const parts: string[] = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    parts.push(baseKey);

    const keyLabel = parts.length > 1 ? parts.join('+') : (englishKey === ' ' ? 'Space' : englishKey.toLowerCase());

    const normalizeKeybind = (val: string | undefined | null) => {
      if (!val) return '';
      const segs = val.split('+').map(s => s.trim().toLowerCase());
      const mods = segs.slice(0, -1).sort();
      const primary = segs[segs.length - 1];
      return [...mods, primary].join('+');
    };

    const newNormalized = normalizeKeybind(keyLabel);

    // Check conflicts
    const conflict = Object.entries(shortcuts).find(
      ([act, val]) =>
        act !== recordingAction &&
        Boolean(val) &&
        normalizeKeybind(val as string) === newNormalized
    );

    if (conflict) {
      const conflictAction = scActions.find(a => a.key === conflict[0]);
      triggerToast(`⚠ Key is already assigned to "${conflictAction?.label || conflict[0]}"`);
      setRecordingAction(null);
      return;
    }

    const updated = { ...shortcuts, [recordingAction]: keyLabel };
    setShortcuts(updated);
    localStorage.setItem('wb-shortcuts', JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('wb-shortcuts-updated', { detail: updated }));
    setRecordingAction(null);
    triggerToast('Shortcut updated successfully');
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[3px] z-[299] transition-opacity"
        onClick={onClose}
        id="shortcuts-modal-overlay"
      />
      <div
        id="shortcuts-modal"
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[640px] max-w-[calc(100vw-32px)] max-h-[85vh] flex flex-col bg-white dark:bg-[#1A1A1A] border border-neutral-200/90 dark:border-[#2C2C2C] rounded-2xl shadow-2xl z-[300] overflow-hidden focus:outline-none"
        onKeyDown={handleShortcutEditKeyDown}
        tabIndex={0}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-neutral-100 dark:border-[#262626]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center font-medium">
              <Command className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 tracking-tight">
                Keyboard Shortcuts
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Quick actions, gestures, and customizable tool hotkeys
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setShortcuts({ ...DEFAULT_SHORTCUTS });
                localStorage.setItem('wb-shortcuts', JSON.stringify(DEFAULT_SHORTCUTS));
                window.dispatchEvent(new CustomEvent('wb-shortcuts-updated', { detail: DEFAULT_SHORTCUTS }));
                triggerToast('Reset shortcuts to defaults');
              }}
              title="Reset customizable tool keys to factory defaults"
              className="inline-flex items-center gap-1 text-xs text-neutral-600 dark:text-neutral-400 hover:text-orange-500 dark:hover:text-orange-400 font-medium px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-white/5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset All
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/5 transition-colors"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="px-6 pt-3 pb-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search shortcut by name or key (e.g., 'Pen', 'Zoom', 'Tab', 'Ctrl')..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-neutral-50 dark:bg-[#222222] border border-neutral-200 dark:border-neutral-800 rounded-xl text-neutral-800 dark:text-neutral-200 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Recording Banner Notification */}
        {recordingAction && (
          <div className="mx-6 my-2 px-3.5 py-2.5 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-between text-orange-600 dark:text-orange-400 text-xs font-medium animate-pulse">
            <span className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5" />
              Press any key (or modifier chord like Shift+Key) to assign to{' '}
              <strong className="font-semibold underline">
                {scActions.find(a => a.key === recordingAction)?.label}
              </strong>
            </span>
            <span className="text-[11px] opacity-80">Esc to cancel</span>
          </div>
        )}

        {/* Search Results View */}
        {searchResults ? (
          <div className="flex-1 overflow-y-auto px-6 py-3 space-y-4 max-h-[380px]">
            {searchResults.length === 0 ? (
              <div className="text-center py-10">
                <HelpCircle className="w-8 h-8 mx-auto text-neutral-300 dark:text-neutral-600 mb-2" />
                <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
                  No matching shortcuts found
                </p>
                <p className="text-xs text-neutral-400 mt-1">
                  Try searching for another action name or keyboard button
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider px-1">
                  Search Results ({searchResults.length})
                </div>
                {searchResults.map(item => {
                  if (item.isCustom && item.customKey) {
                    const shortcutVal = shortcuts[item.customKey] || '';
                    const isRecording = recordingAction === item.customKey;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-50/70 dark:bg-white/[0.02] border border-neutral-100 dark:border-white/5 hover:border-neutral-200 dark:hover:border-white/10 transition-colors"
                      >
                        <div>
                          <div className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
                            {item.name}
                          </div>
                          <div className="text-[10px] text-neutral-400">
                            {item.category} (Customizable)
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {shortcutVal && (
                            <button
                              onClick={() => {
                                const updated = { ...shortcuts, [item.customKey!]: '' };
                                setShortcuts(updated);
                                localStorage.setItem('wb-shortcuts', JSON.stringify(updated));
                                window.dispatchEvent(new CustomEvent('wb-shortcuts-updated', { detail: updated }));
                                triggerToast(`Cleared shortcut for ${item.name}`);
                              }}
                              className="text-neutral-400 hover:text-red-500 p-1 text-xs"
                              title="Clear keybind"
                            >
                              &times;
                            </button>
                          )}
                          <button
                            onClick={() => setRecordingAction(item.customKey!)}
                            className={`font-mono text-xs font-semibold px-2.5 py-1 rounded-lg border transition-all shadow-xs ${
                              isRecording
                                ? 'bg-orange-500/10 border-orange-500 text-orange-500 animate-pulse'
                                : shortcutVal
                                ? 'bg-white dark:bg-[#252525] border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                                : 'bg-neutral-100 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-400 italic'
                            }`}
                          >
                            {isRecording
                              ? 'Record...'
                              : shortcutVal
                              ? formatShortcutBadge(shortcutVal)
                              : 'None'}
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-50/70 dark:bg-white/[0.02] border border-neutral-100 dark:border-white/5"
                    >
                      <div>
                        <div className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-neutral-400">
                          {item.category}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {item.keys.map((k, i) => (
                          <kbd
                            key={i}
                            className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-white dark:bg-[#252525] border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 shadow-xs"
                          >
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Category Navigation Tabs */}
            <div className="flex items-center gap-1 px-6 border-b border-neutral-100 dark:border-[#262626] overflow-x-auto py-2 scrollbar-none">
              {tabs.map(tab => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                      isActive
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/5 hover:text-neutral-900 dark:hover:text-neutral-200'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content Body */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 max-h-[380px]">
              {/* 1. Customizable Tools Tab */}
              {activeTab === 'tools' && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-white/[0.02] p-2.5 rounded-xl border border-neutral-100 dark:border-white/5">
                    <span>Click any key cap below to record a new key or Shift+Key combination.</span>
                    <span className="font-mono text-[10px] text-neutral-400">Esc to cancel</span>
                  </div>

                  {toolCategories.map(cat => (
                    <div key={cat.id} className="space-y-2">
                      <h3 className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                        {cat.title}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {cat.items.map(action => {
                          const shortcutVal = shortcuts[action.key] || '';
                          const isRecording = recordingAction === action.key;

                          return (
                            <div
                              key={action.key}
                              className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#202020] border border-neutral-200/70 dark:border-neutral-800/80 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors shadow-2xs"
                            >
                              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                                {action.label}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {shortcutVal && (
                                  <button
                                    onClick={ev => {
                                      ev.stopPropagation();
                                      const updated = { ...shortcuts, [action.key]: '' };
                                      setShortcuts(updated);
                                      localStorage.setItem('wb-shortcuts', JSON.stringify(updated));
                                      window.dispatchEvent(new CustomEvent('wb-shortcuts-updated', { detail: updated }));
                                      triggerToast(`Cleared shortcut for ${action.label}`);
                                    }}
                                    className="text-neutral-400 hover:text-red-500 p-0.5 text-xs transition-colors"
                                    title="Remove shortcut"
                                  >
                                    &times;
                                  </button>
                                )}
                                <button
                                  onClick={() => setRecordingAction(action.key)}
                                  className={`font-mono text-xs font-semibold min-w-[32px] text-center px-2.5 py-1 rounded-lg border transition-all shadow-xs ${
                                    isRecording
                                      ? 'bg-orange-500/10 border-orange-500 text-orange-500 animate-pulse ring-2 ring-orange-500/20'
                                      : shortcutVal
                                      ? 'bg-neutral-50 dark:bg-[#2B2B2B] border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#333333]'
                                      : 'bg-neutral-100/60 dark:bg-white/5 border-dashed border-neutral-300 dark:border-neutral-700 text-neutral-400 italic'
                                  }`}
                                >
                                  {isRecording
                                    ? 'Record...'
                                    : shortcutVal
                                    ? formatShortcutBadge(shortcutVal)
                                    : 'None'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 2. Canvas & Viewport Tab */}
              {activeTab === 'canvas' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                    Viewport & Navigation Hotkeys
                  </div>
                  <div className="divide-y divide-neutral-100 dark:divide-white/5 bg-white dark:bg-[#202020] border border-neutral-200/70 dark:border-neutral-800/80 rounded-xl overflow-hidden shadow-2xs">
                    {canvasShortcuts.map(item => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-3 hover:bg-neutral-50/50 dark:hover:bg-white/[0.01] transition-colors"
                      >
                        <div>
                          <div className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
                            {item.name}
                          </div>
                          {item.description && (
                            <div className="text-[11px] text-neutral-400 mt-0.5">
                              {item.description}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0 ml-3">
                          {item.keys.map((k, i) => (
                            <kbd
                              key={i}
                              className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-[#2B2B2B] border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 shadow-xs"
                            >
                              {k}
                            </kbd>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 3. Editing & Layers Tab */}
              {activeTab === 'editing' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                    Selection, Clipboard & Layer Controls
                  </div>
                  <div className="divide-y divide-neutral-100 dark:divide-white/5 bg-white dark:bg-[#202020] border border-neutral-200/70 dark:border-neutral-800/80 rounded-xl overflow-hidden shadow-2xs">
                    {editingShortcuts.map(item => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-3 hover:bg-neutral-50/50 dark:hover:bg-white/[0.01] transition-colors"
                      >
                        <div>
                          <div className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
                            {item.name}
                          </div>
                          {item.description && (
                            <div className="text-[11px] text-neutral-400 mt-0.5">
                              {item.description}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0 ml-3">
                          {item.keys.map((k, i) => (
                            <kbd
                              key={i}
                              className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-[#2B2B2B] border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 shadow-xs"
                            >
                              {k}
                            </kbd>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Mind Map Tab */}
              {activeTab === 'mindmap' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                    Mind Map Graph Interactions
                  </div>
                  <div className="divide-y divide-neutral-100 dark:divide-white/5 bg-white dark:bg-[#202020] border border-neutral-200/70 dark:border-neutral-800/80 rounded-xl overflow-hidden shadow-2xs">
                    {mindMapShortcuts.map(item => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-3 hover:bg-neutral-50/50 dark:hover:bg-white/[0.01] transition-colors"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
                              {item.name}
                            </span>
                            {item.badge && (
                              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-orange-500/10 text-orange-500">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          {item.description && (
                            <div className="text-[11px] text-neutral-400 mt-0.5">
                              {item.description}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0 ml-3">
                          {item.keys.map((k, i) => (
                            <kbd
                              key={i}
                              className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-[#2B2B2B] border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 shadow-xs"
                            >
                              {k}
                            </kbd>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 5. Color Palette Tab */}
              {activeTab === 'colors' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                      Magnifier & Eyedropper
                    </div>
                    <div className="p-3 bg-white dark:bg-[#202020] border border-neutral-200/70 dark:border-neutral-800/80 rounded-xl shadow-2xs flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                            Eyedropper / Magnifier Loupe
                          </span>
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-orange-500/10 text-orange-500">
                            Sampler
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                          Press to activate the magnifying loupe, center on any pixel, and click to update both active stroke color and active swatch.
                        </div>
                      </div>
                      <kbd className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-[#2B2B2B] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 shadow-xs shrink-0">
                        {(shortcuts.eyedropper || 'q').toUpperCase()}
                      </kbd>
                    </div>

                    <div className="p-3 bg-white dark:bg-[#202020] border border-neutral-200/70 dark:border-neutral-800/80 rounded-xl shadow-2xs flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                            Text Background Eyedropper
                          </span>
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-orange-500/10 text-orange-500">
                            Sampler
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                          Sample a color for the per-line text background fill (default white). Updates the default fill and any selected text elements.
                        </div>
                      </div>
                      <kbd className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-[#2B2B2B] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 shadow-xs shrink-0">
                        Shift + {(shortcuts.eyedropper || 'q').toUpperCase()}
                      </kbd>
                    </div>

                    <div className="p-3 bg-white dark:bg-[#202020] border border-neutral-200/70 dark:border-neutral-800/80 rounded-xl shadow-2xs flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                            Highlighted Text
                          </span>
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500">
                            Text Fill
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                          Select the filled-background text tool using the current fill color. Press Shift + {(shortcuts.text || 'd').toUpperCase()} for a one-shot filled text box that reverts to normal text.
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <kbd className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-[#2B2B2B] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 shadow-xs">
                          T
                        </kbd>
                        <kbd className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-[#2B2B2B] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 shadow-xs">
                          Shift + {(shortcuts.text || 'd').toUpperCase()}
                        </kbd>
                      </div>
                    </div>

                    <div className="p-3 bg-white dark:bg-[#202020] border border-neutral-200/70 dark:border-neutral-800/80 rounded-xl shadow-2xs flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                            Table Tool
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                          Select the table tool to click and place a table on the canvas (reassigned from T).
                        </div>
                      </div>
                      <kbd className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-[#2B2B2B] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 shadow-xs shrink-0">
                        W
                      </kbd>
                    </div>

                    <div className="p-3 bg-white dark:bg-[#202020] border border-neutral-200/70 dark:border-neutral-800/80 rounded-xl shadow-2xs flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                            Reset Color Palette
                          </span>
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-500">
                            Defaults
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                          Restores all palette swatches to theme defaults and resets the text background fill color back to white.
                        </div>
                      </div>
                      <kbd className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-[#2B2B2B] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 shadow-xs shrink-0">
                        {(shortcuts.resetColors || 'r').toUpperCase()}
                      </kbd>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                      Palette Quick Selection
                    </div>
                    <div className="p-2.5 bg-neutral-50 dark:bg-white/[0.02] border border-neutral-100 dark:border-white/5 rounded-xl text-xs text-neutral-500 dark:text-neutral-400">
                      Use <strong className="font-mono text-neutral-800 dark:text-neutral-200">Shift + 1..N</strong> to instantly switch active stroke colors without opening the color picker.
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {swatches.map((color, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#202020] border border-neutral-200/70 dark:border-neutral-800/80 shadow-2xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-4 h-4 rounded-full shadow-xs border border-black/10 dark:border-white/10 shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                              Color Slot {idx + 1}
                            </span>
                          </div>
                          <kbd className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-[#2B2B2B] border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 shadow-xs">
                            {shiftKey}+{idx + 1}
                          </kbd>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Footer / Helper Note */}
        <div className="px-6 py-3 border-t border-neutral-100 dark:border-[#262626] bg-neutral-50/50 dark:bg-[#181818] flex items-center justify-between text-[11px] text-neutral-400">
          <span>
            {activeTab === 'tools'
              ? 'Tool shortcuts are saved locally across your browser sessions'
              : 'Keyboard shortcuts automatically adapt to your operating system'}
          </span>
          <span className="font-mono">Press Esc to close</span>
        </div>
      </div>
    </>
  );
}
