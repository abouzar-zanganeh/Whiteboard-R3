import type { ChangelogRelease } from '../../version';

export const CHANGELOG_ARCHIVE_02: ChangelogRelease[] = [
  {
    "version": "2.11.0",
    "build": 135,
    "date": "2026-08-14",
    "title": "Chrome-Style Fluid Tab Drag & Rearrangement",
    "type": "minor",
    "highlights": [
      "Chrome-Style Tab Rearrangement: Drag and reorder board tabs horizontally with fluid lift shadows, elevation styling, and zero-latency cursor tracking.",
      "Dynamic Sibling Sliding: Neighbor tabs smoothly slide out of the way to preview insertion slots in real time while the Add button is unobtrusively hidden.",
      "High-Contrast Dark Mode & Shortcuts: Fully unified dark/light mode styling for active drag states and quick repositioning via Ctrl+Shift+← / Ctrl+Shift+→."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added horizontal tab drag-and-drop reordering with Chrome-like elevation and sibling sliding animations."
      },
      {
        "type": "feature",
        "description": "Added Ctrl+Shift+ArrowLeft and Ctrl+Shift+ArrowRight keyboard shortcuts for quick tab repositioning."
      },
      {
        "type": "improvement",
        "description": "Automatically hid the Add New Board button during drag interactions and integrated edge auto-scrolling with IndexedDB persistence."
      },
      {
        "type": "fix",
        "description": "Fixed dark mode text label contrast and styling consistency during active tab dragging."
      }
    ]
  },
  {
    "version": "2.10.0",
    "build": 134,
    "date": "2026-08-14",
    "title": "Independent Tab Viewports & Zoom Persistence",
    "type": "minor",
    "highlights": [
      "Per-Tab Viewport Memory: Each board tab independently remembers its exact zoom level and pan coordinates.",
      "Durable IndexedDB Persistence: Tab viewports remain intact across tab switches, browser reloads, and PWA restarts."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Implemented independent zoom level and pan coordinate memory per tab, seamlessly restoring viewport positions upon tab switching."
      },
      {
        "type": "improvement",
        "description": "Added IndexedDB persistence for tab viewports with automatic lifecycle cleanup upon tab deletion or history purge."
      }
    ]
  },
  {
    "version": "2.9.0",
    "build": 133,
    "date": "2026-08-14",
    "title": "Quick Export (Ctrl+S) & Customizable Export Defaults",
    "type": "minor",
    "highlights": [
      "Quick Export Engine (Ctrl+S / Cmd+S): Instantly export your canvas to high-resolution images with a single keystroke.",
      "Customizable Export Preferences: Configure default file format, resolution (up to 600 DPI), viewport vs. smart-crop area, and light/current theme rendering directly in App Preferences."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added global Ctrl+S / Cmd+S shortcut for instant image export with automatic active text commit."
      },
      {
        "type": "feature",
        "description": "Added dedicated Quick Export tab in Settings Modal to customize default format (JPEG/PNG), resolution (DPI), range (Viewport/Smart-crop), and theme modes."
      },
      {
        "type": "improvement",
        "description": "Synchronized Import & Export modal to initialize with user-configured export defaults."
      },
      {
        "type": "improvement",
        "description": "Added Quick Export action to the central header menu and keyboard shortcuts cheat sheet."
      }
    ]
  },
  {
    "version": "2.8.1",
    "build": 132,
    "date": "2026-08-14",
    "title": "Whiteboard Modals Extraction & Architecture Refactoring",
    "type": "patch",
    "highlights": [
      "Modularized Dialogs: Extracted the monolithic dialog and modal rendering subsystem into WhiteboardModals.tsx, reducing Whiteboard.tsx by over 200 lines.",
      "Import & Action Cleanup: Streamlined HUD action handlers and pruned unused icon imports."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Extracted WhiteboardModals component covering ExportModal, ShortcutsModal, InstallPwaModal, SettingsModal, ChangelogModal, ClearCanvasModal, and Swatch Menu."
      },
      {
        "type": "improvement",
        "description": "Pruned unused Lucide icon imports and streamlined bottom HUD action callbacks in Whiteboard.tsx."
      },
      {
        "type": "fix",
        "description": "Resolved redundant shortcut recording event listeners across modal and whiteboard scopes."
      }
    ]
  },
  {
    "version": "2.8.0",
    "build": 131,
    "date": "2026-08-13",
    "title": "Core Architecture Modularization & Dark Mode Export Fix",
    "type": "minor",
    "highlights": [
      "Modular Architecture Refactoring: Decomposed the monolithic Whiteboard component into specialized, high-performance custom hooks (pointer handling, spring physics, canvas rendering, mind map tree & drag engines, shape drafting, and shortcuts).",
      "Dark Mode Export Fix: Mind map root node backgrounds, card fills, text, and border styling now seamlessly adapt to dark mode palettes when exporting PNG/JPEG images."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Major refactor of Whiteboard.tsx into clean, modular hooks for state, rendering, and interaction logic."
      },
      {
        "type": "fix",
        "description": "Fixed mind map root node background card fill, border color, and text contrast when exporting in dark mode themes."
      }
    ]
  },
  {
    "version": "2.7.1",
    "build": 130,
    "date": "2026-08-12",
    "title": "Mindmap Release Animation Fix",
    "type": "patch",
    "highlights": [
      "Fixed layout pipeline state conflict in redraw() that was suppressing spring animation playback.",
      "Restored smooth damped harmonic spring physics when releasing dragged mindmap nodes."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Fixed layout pipeline state conflict in redraw() that was suppressing spring animation playback."
      },
      {
        "type": "fix",
        "description": "Restored smooth damped harmonic spring physics when releasing dragged mindmap nodes."
      }
    ]
  },
  {
    "version": "2.7.0",
    "build": 129,
    "date": "2026-08-12",
    "title": "Live Text Expansion Pushing & Alt-Key Mind Map Merging",
    "type": "minor",
    "highlights": [
      "Live Text Expansion: Bounding boxes and mind map trees update live during text editing, smoothly pushing neighboring nodes in real-time.",
      "Alt-Key Push Bypass: Holding Alt (Option on Mac) while dragging a mind map node temporarily disables collision pushing, allowing easy nesting and merging into other mind maps."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added Alt key modifier during dragging to temporarily bypass collision pushing and merge mind maps smoothly."
      },
      {
        "type": "fix",
        "description": "Synchronized real-time text stroke bounds and collision pushes during active text edit mode."
      }
    ]
  },
  {
    "version": "2.6.0",
    "build": 128,
    "date": "2026-08-12",
    "title": "Smart Collision Avoidance for Mind Maps & Text",
    "type": "minor",
    "highlights": [
      "Mind map trees and standalone text blocks gently repel each other to avoid overlap.",
      "Soft repulsion displacement during active dragging, editing, and node expansion.",
      "Drawing strokes, lines, arrows, and geometric shapes remain free to overlap for annotations.",
      "Configurable toggle under App Preferences & Settings."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Implemented iterative bounding-box collision detection for mind map trees and text blocks."
      },
      {
        "type": "feature",
        "description": "Added soft repulsion displacement vectors during active dragging, editing, and node expansion."
      },
      {
        "type": "improvement",
        "description": "Preserved full overlap capabilities for pen annotations, lines, arrows, and geometric shapes."
      },
      {
        "type": "feature",
        "description": "Added \"Prevent Text & Mind Map Overlap\" setting toggle under General settings."
      }
    ]
  },
  {
    "version": "2.5.0",
    "build": 127,
    "date": "2026-08-12",
    "title": "App Preferences & Centralized Settings",
    "type": "minor",
    "highlights": [
      "Added centralized App Preferences & Settings Modal accessible from the main header menu.",
      "Configurable default startup tool preference.",
      "Configurable default mind map visual theme (Color-Coded or Classic Monochrome).",
      "Added custom Google Gemini API Key input field for AI Brainstorm mind map expansion.",
      "Built an extensible Single Source of Truth settings hook with persistent localStorage sync."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added centralized App Preferences & Settings Modal accessible from the main header menu."
      },
      {
        "type": "feature",
        "description": "Configurable default startup tool preference."
      },
      {
        "type": "feature",
        "description": "Configurable default mind map visual theme (Color-Coded or Classic Monochrome)."
      },
      {
        "type": "feature",
        "description": "Added custom Google Gemini API Key input field for AI Brainstorm mind map expansion."
      },
      {
        "type": "improvement",
        "description": "Built an extensible Single Source of Truth settings hook with persistent localStorage sync."
      }
    ]
  },
  {
    "version": "2.4.1",
    "build": 126,
    "date": "2026-08-12",
    "title": "Mind Map Copy/Paste & Duplication Fix",
    "type": "patch",
    "highlights": [
      "Fixed mindmap node ID remapping on clipboard paste (Ctrl+V) so pasted mindmap nodes get new unique IDs.",
      "Fixed mindmap node ID remapping during interactive Ctrl/Cmd+drag duplication.",
      "Resolved parent-child connection corruption and duplicate ID collisions when copying or duplicating mindmaps."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Corrected mindmap node ID lookup during clipboard paste, ensuring parent/child references and tree layouts update properly."
      },
      {
        "type": "fix",
        "description": "Implemented mindmap node ID remapping for canvas Ctrl/Cmd+drag duplication."
      }
    ]
  },
  {
    "version": "2.4.0",
    "build": 125,
    "date": "2026-08-12",
    "title": "Line & Arrow Axis Snapping (Alt Key Shortcut)",
    "type": "minor",
    "highlights": [
      "Hold Alt while drawing with Line or Arrow tools to snap lines to exact horizontal or vertical axes.",
      "Live preview updates as you press or release Alt mid-drawing.",
      "Added shortcut guide to the Keyboard Shortcuts modal."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added Alt key axis snapping for Line and Arrow tools, constraining drawing to exact horizontal and vertical axes."
      },
      {
        "type": "improvement",
        "description": "Implemented dynamic live preview updates when pressing or releasing the Alt key mid-drawing."
      },
      {
        "type": "improvement",
        "description": "Updated the Keyboard Shortcuts modal with line and arrow axis snapping guidance."
      }
    ]
  },
  {
    "version": "2.3.3",
    "build": 124,
    "date": "2026-08-12",
    "title": "Canvas Performance & Viewport Culling Optimizations",
    "type": "patch",
    "highlights": [
      "Implemented spatial viewport culling to skip rendering off-screen elements during canvas redraws.",
      "Streamlined event processing and frame-syncing for silky smooth 60+ FPS drawing, panning, and zooming.",
      "Enhanced Changelog modal version strip with scrollable track and Chevron navigation buttons."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Implemented viewport culling in Whiteboard.tsx to reduce draw calls when zoomed in or panned."
      },
      {
        "type": "improvement",
        "description": "Enhanced Changelog modal version strip with scrollable track, wheel support, and auto-centering."
      },
      {
        "type": "feature",
        "description": "Added left and right Chevron buttons with dynamic scroll boundary state indicators to the Changelog modal."
      }
    ]
  },
  {
    "version": "2.3.2",
    "build": 123,
    "date": "2026-08-12",
    "title": "Header Dropdown Menu Stacking & Viewport Fix",
    "type": "patch",
    "highlights": [
      "Increased header bar container z-index to z-[200] so popover menus render over floating canvas toolbars.",
      "Added max-height limit and vertical scrolling to main dropdown popover for full visibility on shorter viewports."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Resolved z-index overlap causing the top header dropdown menu to be partially blocked by the bottom toolbar."
      },
      {
        "type": "improvement",
        "description": "Added max-height constraints and scrollability to central dropdown popover to ensure clean display on all screen heights."
      }
    ]
  },
  {
    "version": "2.3.1",
    "build": 122,
    "date": "2026-08-12",
    "title": "Top-Left Exit Indicator & Two-Way UI Toggle",
    "type": "patch",
    "highlights": [
      "Top-Left Exit Indicator: Added a subtle text button (Show Controls: Shift + H) at the top-left of the viewport whenever controls are hidden. Clicking it instantly restores the interface.",
      "Two-Way Toggle Shortcut: Updated Shift + H handling to cleanly toggle between hidden and visible modes across all states.",
      "Full-Screen Synchronization: The top header tab bar now hides and reveals in sync with the toolbar controls."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added a subtle top-left exit indicator button when toolbar controls are hidden, enabling instant interface restoration on click or via Shift+H."
      },
      {
        "type": "improvement",
        "description": "Updated Shift+H keyboard shortcut handling to cleanly toggle UI controls between hidden and visible states across all states."
      },
      {
        "type": "improvement",
        "description": "Synchronized top header tab bar hiding and revealing in sync with toolbar controls."
      }
    ]
  },
  {
    "version": "2.3.0",
    "build": 121,
    "date": "2026-08-10",
    "title": "Interactive Tab Strip Chevron Navigation Controls",
    "type": "minor",
    "highlights": [
      "Added smooth left and right chevron scroll controls to the tab strip",
      "Configured hover and touch-activated visibility for scroll buttons"
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added left and right chevron scroll buttons to the tab strip that trigger smooth horizontal scrolling."
      },
      {
        "type": "improvement",
        "description": "Configured chevron controls and top scroll indicator to dynamically appear on hover or touch interactions when overflow scrolling is available."
      }
    ]
  },
  {
    "version": "2.2.1",
    "build": 120,
    "date": "2026-08-10",
    "title": "Tab Strip Bottom Border & Active Tab Seamless Merging",
    "type": "patch",
    "highlights": [
      "Seamlessly merged active tab into canvas background",
      "Unified tab strip bottom border with canvas color"
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Updated tab strip bottom border color to match canvas background (#F7F7F5 in light mode / #1C1C1E in dark mode)."
      },
      {
        "type": "improvement",
        "description": "Eliminated bottom line separation under the active tab for a clean, unified visual transition into the whiteboard."
      }
    ]
  },
  {
    "version": "2.2.0",
    "build": 119,
    "date": "2026-08-10",
    "title": "Integrated Header Tab Strip & Main Menu Layout",
    "type": "minor",
    "highlights": [
      "Header Menu Strip Integration: Main app menu button is now pinned right inside the top tab strip bar",
      "Horizontal Tab Scroll Area: Tab list scrolls horizontally within its own constrained area without overlapping or hiding the menu",
      "Unblocked Canvas Viewport: Floating menu overlay removed from over the whiteboard canvas for clean corner access"
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Embedded the central menu button into the top header tab bar on the right side."
      },
      {
        "type": "improvement",
        "description": "Constrained horizontal tab scrolling strictly to the tab section so tabs never get obscured behind the menu."
      }
    ]
  },
  {
    "version": "2.1.1",
    "build": 118,
    "date": "2026-08-10",
    "title": "Pencil Tool Single Click Fix",
    "type": "patch",
    "highlights": [
      "Pencil Tool Dot Rendering: Single-clicking with the pencil tool now correctly draws a visible dot on the canvas"
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Fixed pencil rendering logic so single-click tap gestures draw small dots on the canvas."
      }
    ]
  },
  {
    "version": "2.1.0",
    "build": 117,
    "date": "2026-08-10",
    "title": "Recently Closed Tabs History & Recovery",
    "type": "minor",
    "highlights": [
      "Recent Tabs Submenu: Re-open any of your last 10 closed tabs directly from the central menu",
      "Smart Content Filtering: Only closed tabs containing drawing content are kept in history (empty tabs are ignored)",
      "Relative Time Indicators & One-Click Clear: View when tabs were closed and clear tab history anytime"
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added \"Recent Tabs\" item in the main menu keeping a history of up to 10 recently closed non-empty tabs with restore capabilities."
      },
      {
        "type": "improvement",
        "description": "Automatically excludes empty tabs without drawings from history to keep recent tab list clutter-free."
      },
      {
        "type": "improvement",
        "description": "Provides option to clear closed tabs history and delete associated tab data from storage."
      }
    ]
  },
  {
    "version": "2.0.0",
    "build": 116,
    "date": "2026-08-10",
    "title": "Multi-Board Workspace Export & Import Backups",
    "type": "major",
    "highlights": [
      "Dual JSON Export: Backup active board or consolidate all boards across your workspace",
      "Smart JSON Import: Auto-detect single board or workspace backup files with flexible import modes",
      "Import as New Board Tab: Instantly create dedicated board tabs when importing single board JSON files"
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added \"All Boards (Workspace)\" JSON export mode in the Import & Export Center to back up all workspace tabs into a single consolidated file."
      },
      {
        "type": "feature",
        "description": "Implemented smart JSON import detection supporting single board files and workspace backup archives with \"Replace Workspace\" or \"Append as New Tabs\" options."
      },
      {
        "type": "improvement",
        "description": "Added \"Import as New Board Tab\" mode when importing single board JSON files so existing canvases remain untouched."
      }
    ]
  }
];
