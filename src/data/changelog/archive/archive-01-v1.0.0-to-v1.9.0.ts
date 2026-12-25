import type { ChangelogRelease } from '../../version';

export const CHANGELOG_ARCHIVE_01: ChangelogRelease[] = [
  {
    "version": "1.9.0",
    "build": 115,
    "date": "2026-08-10",
    "title": "Consolidated Shape Tool Palette & Popover Enhancements",
    "type": "minor",
    "highlights": [
      "Photoshop-style consolidated shape tools popover (Rectangle, Circle, Arrow, Line)",
      "Instant popover toggle on shape tool re-click and indicator click",
      "Fixed toolbar overflow clipping and HTML element nesting"
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Unified Rectangle, Circle, Arrow, and Line tools into a single extensible Shape sub-tool popover in the main vertical toolbar."
      },
      {
        "type": "improvement",
        "description": "Added interactive toggle behavior when clicking the active shape tool or its chevron indicator to quickly select shape options."
      },
      {
        "type": "fix",
        "description": "Resolved toolbar overflow clipping and valid HTML button element nesting for sub-tool menu controls."
      }
    ]
  },
  {
    "version": "1.8.0",
    "build": 114,
    "date": "2026-08-10",
    "title": "Central App Navigation & Settings Menu",
    "type": "minor",
    "highlights": [
      "Introduced a top-right central application dropdown menu to consolidate secondary app utilities and declutter the main canvas UI.",
      "Organized theme modes, keyboard shortcut settings, PWA installation, Farsi/Persian typing toggle, and import/export actions into one minimal menu."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added a top-right Central App Menu with quick access to theme settings (Light, Dark, System), keyboard shortcuts panel, app installation, Farsi keyboard toggle, and canvas controls."
      },
      {
        "type": "improvement",
        "description": "Decluttered the bottom action bar by relocating secondary utility buttons into the top-right central menu."
      },
      {
        "type": "improvement",
        "description": "Implemented click-outside auto-dismiss behavior on the central menu popover for seamless user interaction."
      }
    ]
  },
  {
    "version": "1.7.1",
    "build": 113,
    "date": "2026-08-10",
    "title": "Lighter Light Mode Node Background Tint",
    "type": "patch",
    "highlights": [
      "Adjusted node background tint opacity in light mode for a cleaner, softer visual appearance."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Reduced light mode node background fill tint opacity from 5% (0.05) to 2.5% (0.025) to lighten non-root node appearance."
      }
    ]
  },
  {
    "version": "1.7.0",
    "build": 112,
    "date": "2026-08-10",
    "title": "Unified Import & Export Center",
    "type": "minor",
    "highlights": [
      "Consolidated image export, JSON vector backup, and Mind Map Markdown outline tools into a single streamlined modal.",
      "Updated default export resolution to 300 DPI for high quality sharing and printing."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Integrated Mind Map Markdown outline export and import directly into the main Import & Export Center modal."
      },
      {
        "type": "improvement",
        "description": "Set default export DPI setting to 300 DPI across both exporter utility and export dialog UI."
      },
      {
        "type": "improvement",
        "description": "Removed redundant standalone Markdown buttons from toolbar for a cleaner canvas user interface."
      }
    ]
  },
  {
    "version": "1.6.2",
    "build": 111,
    "date": "2026-08-10",
    "title": "Default Select Tool on Startup",
    "type": "patch",
    "highlights": [
      "Updated the whiteboard initial state to activate the Select tool by default on application launch."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Set default tool state to Select (selection cursor) instead of Pan upon loading."
      }
    ]
  },
  {
    "version": "1.6.1",
    "build": 110,
    "date": "2026-08-10",
    "title": "Minimalist Mindmap Themes & Classic Theme Fix",
    "type": "patch",
    "highlights": [
      "Streamlined mindmap themes down to Color-coded (Default) and Classic Monochrome.",
      "Fixed Classic Monochrome theme toggle by persisting theme state and adapting text/connector styling for light and dark modes.",
      "Ensured newly added child and sibling nodes inherit parent theme behavior automatically."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Simplified mindmap theme dropdown menu to Color-coded and Classic Monochrome options."
      },
      {
        "type": "fix",
        "description": "Resolved Classic Monochrome theme rendering bug by enforcing theme state, dark-mode text legibility, and neutral line/border styling."
      },
      {
        "type": "improvement",
        "description": "Configured new node creation routines to inherit active mindmap theme parameters."
      }
    ]
  },
  {
    "version": "1.6.0",
    "build": 109,
    "date": "2026-08-10",
    "title": "Mindmap Hierarchy Spacing & Visual Section Separation",
    "type": "minor",
    "highlights": [
      "Added hierarchy-aware horizontal and vertical gaps with extra cushion space between expanded sibling subtrees.",
      "Auto-assigned distinct branch colors for main top-level branches and inherited them down child trees.",
      "Added subtle tinted background fills and left accent indicators to clarify mindmap sections."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Implemented hierarchy-dependent vertical/horizontal spacing and subtree cushion margins in mindmap layout."
      },
      {
        "type": "feature",
        "description": "Added automatic branch color inheritance for top-level mindmap branches."
      },
      {
        "type": "improvement",
        "description": "Enhanced mindmap node cards with soft tinted fills and left accent indicators for section framing."
      }
    ]
  },
  {
    "version": "1.5.3",
    "build": 108,
    "date": "2026-08-08",
    "title": "Text Area Line Breaks & Shift+Enter Handling",
    "type": "patch",
    "highlights": [
      "Allowed Shift+Enter to create line breaks in text nodes without committing edit mode."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Removed shortcut intercepting Shift+Enter in text overlay, permitting multi-line text input."
      }
    ]
  },
  {
    "version": "1.5.2",
    "build": 107,
    "date": "2026-08-08",
    "title": "Tab Bar Scroll & Canvas Text Alignment Improvements",
    "type": "patch",
    "highlights": [
      "Added horizontal scrolling and wheel navigation for tab bar overflow.",
      "Auto-scroll to keep active tabs and the add-board (+) button in view.",
      "Fixed text tool overlay alignment relative to the whiteboard canvas."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Positioned text editor backdrop and input overlay relative to the canvas container to remove vertical shift caused by top bars."
      },
      {
        "type": "improvement",
        "description": "Added horizontal scrollbar, mouse wheel scroll conversion, and automatic focus scrolling for board tabs."
      },
      {
        "type": "fix",
        "description": "Ensured the add-board (+) button automatically scrolls into view when creating new tabs."
      }
    ]
  },
  {
    "version": "1.5.1",
    "build": 106,
    "date": "2026-08-08",
    "title": "Selection Deletion Fix for Mixed Canvas Elements",
    "type": "patch",
    "highlights": [
      "Fixed issue where pressing Delete on a selection containing both mind maps and other shapes/strokes only deleted mind map nodes"
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Updated selection deletion handler to remove all selected shapes, strokes, and mind map nodes together in a single action."
      }
    ]
  },
  {
    "version": "1.5.0",
    "build": 105,
    "date": "2026-08-08",
    "title": "Pencil Tool Middle-Click Line Shortcut",
    "type": "minor",
    "highlights": [
      "Removed middle mouse button panning to reserve it for temporary tool switching",
      "Hold middle mouse button while in Pencil mode to temporarily draw straight lines"
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added press-and-hold middle-click shortcut while using Pencil tool to quickly draw straight lines."
      },
      {
        "type": "improvement",
        "description": "Disabled middle-click panning across the canvas (right-click and spacebar panning remain available)."
      }
    ]
  },
  {
    "version": "1.4.3",
    "build": 104,
    "date": "2026-08-08",
    "title": "Undo Support for Text to Mind Map Conversion",
    "type": "patch",
    "highlights": [
      "Full undo/redo stack support when converting text to mind map using Tab key"
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Captured stroke state snapshot prior to text-to-mindmap conversion on Tab key, allowing full state restoration with Undo (Ctrl+Z)."
      }
    ]
  },
  {
    "version": "1.4.2",
    "build": 103,
    "date": "2026-08-08",
    "title": "Text to Mind Map Conversion via Tab",
    "type": "patch",
    "highlights": [
      "Convert text elements directly into Mind Map root nodes by pressing Tab while typing."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Pressing Tab while typing in a text element immediately converts it into a Mind Map root node and spawns a child node for editing."
      },
      {
        "type": "fix",
        "description": "Fixed Tab key behavior during initial text element creation so it converts text to mind map seamlessly without requiring a commit first."
      },
      {
        "type": "improvement",
        "description": "Added Mind Map keyboard shortcuts (Tab, Shift+Tab, Enter) to the Keyboard Shortcuts help modal."
      }
    ]
  },
  {
    "version": "1.4.1",
    "build": 102,
    "date": "2026-08-08",
    "title": "Prefilled Mind Map Text Selection",
    "type": "patch",
    "highlights": [
      "Automatically selects prefilled \"Central Idea\" text upon mind map root node creation for instant editing."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Selected prefilled \"Central Idea\" text automatically on mind map root initialization."
      }
    ]
  },
  {
    "version": "1.4.0",
    "build": 101,
    "date": "2026-08-06",
    "title": "Build Number Integration",
    "type": "minor",
    "highlights": [
      "Added unobtrusive build number display to the Version History modal.",
      "Configured build counter system starting at Build 100 with automatic versioning support."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Displayed build numbers in the Version History modal following the format \"v1.4.0 · Build 101\"."
      },
      {
        "type": "improvement",
        "description": "Added build field to release metadata and changelog data model."
      }
    ]
  },
  {
    "version": "1.3.0",
    "build": 100,
    "date": "2026-08-06",
    "title": "Tool Color Defaults & Modifier Support",
    "type": "minor",
    "highlights": [
      "Standardized default color behavior across Line, Rectangle, Circle, Arrow, and Mindmap tools to adapt to Light/Dark modes",
      "Extended Shift (Red) and Ctrl/Cmd (Green) modifier color overrides to Line and Arrow tools"
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Updated Line, Rectangle, Circle, Arrow, and Mindmap tools to use theme-aware default colors (#1A1A1A light / #F0F0EE dark)"
      },
      {
        "type": "feature",
        "description": "Added Shift and Ctrl/Cmd color modifier support for Line and Arrow tools during preview, drawing, and keypress events"
      }
    ]
  },
  {
    "version": "1.2.0",
    "build": 99,
    "date": "2026-08-06",
    "title": "Text Tool Auto-Panning",
    "type": "minor",
    "highlights": [
      "Added intelligent auto-panning when typing text near canvas viewport edges",
      "Smooth animated pan transition keeps the active typing caret comfortably visible",
      "Supports horizontal (LTR & RTL) and vertical (bottom edge) auto-panning"
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Auto-pan canvas by 25% of viewport width/height when caret reaches 5% edge threshold"
      },
      {
        "type": "improvement",
        "description": "Smooth animated viewport re-centering using requestAnimationFrame lerp transition"
      },
      {
        "type": "improvement",
        "description": "Automatic cancellation of auto-pan animations upon user pan interaction"
      }
    ]
  },
  {
    "version": "1.1.1",
    "build": 98,
    "date": "2026-08-06",
    "title": "Mind Map Subtree Collapse Fix",
    "type": "patch",
    "highlights": [
      "Fixed mind map child node visibility when collapsing a branch",
      "Prevented collapsed children from floating as loose text elements or being draggable/selectable",
      "Excluded collapsed subtrees from canvas image exports"
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Recursively hide child and descendant nodes when a mind map parent node is collapsed"
      },
      {
        "type": "fix",
        "description": "Prevent hit-testing, dragging, and marquee selecting on hidden collapsed mind map nodes"
      },
      {
        "type": "fix",
        "description": "Exclude hidden collapsed nodes from canvas image exports"
      }
    ]
  },
  {
    "version": "1.1.0",
    "build": 97,
    "date": "2026-08-06",
    "title": "Semantic Versioning & Update Notifications",
    "type": "minor",
    "highlights": [
      "Implemented semantic versioning (v1.1.0) with automated version tracking",
      "Interactive Whats New notification banner & release history modal",
      "Persistent version state tracking in local storage"
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added semantic versioning system & changelog modal"
      },
      {
        "type": "feature",
        "description": "Automatic notification popup on app version upgrades"
      },
      {
        "type": "improvement",
        "description": "Interactive version badge in top toolbar for quick access to release notes"
      },
      {
        "type": "fix",
        "description": "Version state persistence ensures notifications are shown only once per release"
      }
    ]
  },
  {
    "version": "1.0.0",
    "build": 96,
    "date": "2026-08-01",
    "title": "Initial Release - Interactive Canvas & Mind Maps",
    "type": "major",
    "highlights": [
      "Interactive whiteboard canvas with pencil, shapes, and dual Persian/English typing",
      "Interactive Mind Mapping with AI brainstorming capabilities",
      "High-resolution PNG/JPEG exporter with auto-cropping"
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Vector drawing engine with pencil, rectangle, circle, line, and arrow tools"
      },
      {
        "type": "feature",
        "description": "Mind mapping engine with hierarchical nodes, themes, and AI auto-expansion"
      },
      {
        "type": "feature",
        "description": "Persian/English dual soft-keyboard and right-to-left typing support"
      },
      {
        "type": "feature",
        "description": "PNG/JPEG export with precise bounds cropping and theme selection"
      },
      {
        "type": "feature",
        "description": "PWA offline support and customizable keyboard shortcuts"
      }
    ]
  }
];
