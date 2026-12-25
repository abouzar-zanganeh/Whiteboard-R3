import type { ChangelogRelease } from '../version';

export const CURRENT_CHANGELOG: ChangelogRelease[] = [
  {
    "version": "4.12.2",
    "build": 370,
    "date": "2026-12-25",
    "title": "Highlighter Modifier Color Overrides & Alt Freeform Shortcut",
    "type": "patch",
    "highlights": [
      "Matched pen tool red/green color modifiers on the highlighter and remapped freeform highlighting to Alt."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added temporary red (Shift) and green (Ctrl/Cmd) color overrides for the highlighter tool via the shared resolvePenStrokeColor helper, updating both active strokes and the native cursor preview live."
      },
      {
        "type": "improvement",
        "description": "Remapped freeform highlighter drawing from Shift to Alt, preserving snap-back behavior on release and preventing browser menu focus on Alt press."
      },
      {
        "type": "improvement",
        "description": "Updated the Highlighter toolbar tooltip and snapHighlighterPoint documentation to reflect the new modifier bindings."
      }
    ]
  },
  {
    "version": "4.12.1",
    "build": 368,
    "date": "2026-12-25",
    "title": "Reliable Update Checks & Offline Caching",
    "type": "patch",
    "highlights": [
      "Fixed the Check for Updates flow with automatic build-time Service Worker versioning, network-first navigation caching, and a single root-level PWA lifecycle owner."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Fixed checkForUpdate() race condition by waiting for installing Service Workers to finish installing, returning a clear error when no registration is active, updating lastCheckedTime on reconnect, and adding proper listener cleanup in usePWA."
      },
      {
        "type": "improvement",
        "description": "Upgraded public/sw.js to network-first HTML navigations with offline fallback, cache-first immutable /assets/* bundles, and /api/ and dev-path bypasses, stamped automatically during vite build with version, build number, and generated assets."
      },
      {
        "type": "improvement",
        "description": "Added Cache-Control: no-cache headers for /sw.js and index.html in server.ts and removed missing icon references from public/site.webmanifest."
      },
      {
        "type": "improvement",
        "description": "Removed duplicate usePWA() usage from Whiteboard.tsx so App.tsx is the single source of truth, and added an installing state and last-checked tooltip to the Check for Updates menu item."
      }
    ]
  },
  {
    "version": "4.12.0",
    "build": 366,
    "date": "2026-12-25",
    "title": "Rolling 20-Release Changelog Archives & Lazy Loading",
    "type": "minor",
    "highlights": [
      "Split version metadata and release history into small modules with 20-release immutable archive chunks loaded on demand in the Changelog modal."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Extracted CURRENT_VERSION, CURRENT_BUILD, CURRENT_BUILD_NUMBER, types, and version/build helpers into src/data/version.ts so routine build bumps and UI badges avoid loading release notes."
      },
      {
        "type": "improvement",
        "description": "Split all 108 releases into src/data/changelog/current.ts and 5 sealed 20-release archive files under src/data/changelog/archive/, registered with dynamic import() loaders in src/data/changelog/index.ts."
      },
      {
        "type": "feature",
        "description": "Added a Load older (20) button with loading and retry states in the Changelog modal to fetch archived releases on demand."
      },
      {
        "type": "improvement",
        "description": "Updated AGENTS.md to document the new file locations, 20-release rollover rule, and token-efficient archive policy."
      }
    ]
  },
  {
    "version": "4.11.1",
    "build": 364,
    "date": "2026-12-25",
    "title": "Color-Matched Tool Cursors & Auto-Lock Default Off",
    "type": "patch",
    "highlights": [
      "Added color-matched dynamic native cursors with adaptive contrast halos for Pen, Highlighter, Shapes, and Text tools, and changed the default Auto-Lock Annotations preference to off."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Replaced the static pen cursor with a dynamic native SVG data URI bound to --pen-cursor with live Shift and Ctrl/Cmd color override preview."
      },
      {
        "type": "improvement",
        "description": "Updated the dynamic highlighter cursor to reflect the selected highlighter color and invalidate its cache on color changes during zoom or resize."
      },
      {
        "type": "improvement",
        "description": "Added a dynamic color-matched crosshair cursor (--shape-cursor) for line, arrow, rect, and circle, sharing the same modifier-key color resolver for line and arrow."
      },
      {
        "type": "improvement",
        "description": "Updated the Text tool cursor (--text-cursor) to tint the I-beam for plain text and preview both the background pill and contrasting text color for filled text, reusing a shared text-color resolver."
      },
      {
        "type": "improvement",
        "description": "Applied an adaptive contrast halo driven by WCAG relative luminance (isLightBackgroundColor) across all dynamic tool cursors."
      },
      {
        "type": "improvement",
        "description": "Changed the default autoLockAnnotations preference from true to false and aligned toggle and auto-grouping checks to treat missing values as off."
      }
    ]
  },
  {
    "version": "4.11.0",
    "build": 358,
    "date": "2026-12-24",
    "title": "In-App Storage & Cache Cleanup Controls",
    "type": "minor",
    "highlights": [
      "Added Clear App Cache and Clear All Site Data controls under Settings -> General for quick development cache resets and full origin data wipes."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added a dedicated storage cleanup utility to clear Cache Storage, unregister Service Workers, wipe localStorage/sessionStorage, and delete IndexedDB databases with a blocked-connection timeout and keyval-store fallback."
      },
      {
        "type": "feature",
        "description": "Added a Storage & Cache section in Settings -> General with a one-click safe Clear App Cache button and an inline-confirmed destructive Clear All Site Data flow with automatic reload."
      }
    ]
  },
  {
    "version": "4.10.0",
    "build": 356,
    "date": "2026-12-24",
    "title": "Layer Ordering Controls & Unified Z-Order",
    "type": "minor",
    "highlights": [
      "Added full stacking-order controls (Bring to Front, Bring Forward, Send Backward, Send to Back) via the right-click context menu and bracket shortcuts across all canvas elements, including pasted images."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added pure, overlap-aware, group-safe layer reordering with atomic undo/redo and automatic selection remapping."
      },
      {
        "type": "feature",
        "description": "Added an Order section to the context menu with live disabled states when selected elements are already at the front or back."
      },
      {
        "type": "feature",
        "description": "Added ], [, Shift+], and Shift+[ keyboard shortcuts for layer ordering (keeping Ctrl/Cmd+[ and Ctrl/Cmd+] for font sizing and preserving video A/B loop shortcuts)."
      },
      {
        "type": "improvement",
        "description": "Unified rendering, hit-testing, and exports around strict array order with contiguous-run highlighter compositing and smart default insertion for newly drawn highlighters so pasted images and masks can layer freely above or below any element."
      },
      {
        "type": "fix",
        "description": "Updated the Shortcuts modal to remove the duplicate Ctrl+[ / Ctrl+] conflict and list all four layer-ordering shortcuts accurately."
      }
    ]
  },
  {
    "version": "4.9.1",
    "build": 353,
    "date": "2026-12-24",
    "title": "Fix Highlighter Color Swatch Selection",
    "type": "patch",
    "highlights": [
      "Fixed swatch clicks failing to change the active Highlighter color before the text editor had been opened."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Initialized the hidden canvas text textarea with inline display: none so style.display checks accurately report when text editing is inactive on initial load."
      },
      {
        "type": "fix",
        "description": "Guarded handleSelectColor with textPosRef.current so clicking a color swatch or pressing Shift+1–6 reliably updates the Highlighter color."
      }
    ]
  },
  {
    "version": "4.9.0",
    "build": 351,
    "date": "2026-12-24",
    "title": "Dedicated Highlighter Tool & Unified Overlap Compositing",
    "type": "minor",
    "highlights": [
      "Added a dedicated Highlighter tool with the X shortcut, default yellow swatch (#F59E0B), dynamically sized native cursor, straight-line-by-default drawing, and uniform non-compounding overlaps."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added the Highlighter tool with default shortcut X (shown and customizable in the Shortcuts modal under Drawing & Brushes), independent color/size persistence (8–72px), and a distinct Highlighted Text toolbar icon."
      },
      {
        "type": "feature",
        "description": "Defaulted highlighter color to the yellow swatch (#F59E0B) with full customization via swatch clicks, Shift+1–6 keyboard shortcuts, eyedropper, and right-click color picker."
      },
      {
        "type": "improvement",
        "description": "Used a dynamically resized native CSS SVG cursor (Shift + Scroll to resize height) for smooth hardware-cursor performance."
      },
      {
        "type": "feature",
        "description": "Set default drag behavior to straight horizontal/vertical lines, with Shift + Drag for freeform highlighting."
      },
      {
        "type": "improvement",
        "description": "Added a single shared offscreen compositing layer so overlapping highlight strokes maintain uniform color and transparency across the live canvas (including mid-drag) and PNG/JPEG/video frame exports."
      },
      {
        "type": "feature",
        "description": "Added highlighter rendering support to annotated PDF export."
      }
    ]
  },
  {
    "version": "4.8.0",
    "build": 344,
    "date": "2026-12-21",
    "title": "Per-Tab Canvas Elements Visibility Toggle",
    "type": "minor",
    "highlights": [
      "Added a customizable Shift+E shortcut to hide and unhide all canvas elements per tab with safe interaction blocking and toast prompts."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added customizable toggleElements shortcut (default Shift+E) to the shortcut registry, keyboard listener, and Shortcuts modal."
      },
      {
        "type": "feature",
        "description": "Added per-tab elementsHiddenByTab state in App.tsx with automatic cleanup when tabs close."
      },
      {
        "type": "feature",
        "description": "Gated canvas element rendering (strokes, shapes, text, mind maps, tables, images, and selection overlays) behind elementsVisibleRef in useCanvasRenderer.ts while keeping PDF/video layers and zoom marquee visible."
      },
      {
        "type": "feature",
        "description": "Blocked drawing, selection, pasting, image drops, deletion, history actions, and keyboard edits while elements are hidden, displaying a toast telling the user to unhide first with the configured shortcut."
      }
    ]
  },
  {
    "version": "4.7.0",
    "build": 338,
    "date": "2026-12-19",
    "title": "Idle-Armed First Pen Dot Guard Preference",
    "type": "minor",
    "highlights": [
      "Added a configurable preference (enabled by default) that silently ignores the first single-click dot from the Pen tool after opening a tab or idling."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added ignoreFirstPenDotAfterIdle (default true), penDotIdleTimeoutSeconds (default 10), and normalizePenDotIdleTimeout to AppSettings in settings.ts."
      },
      {
        "type": "feature",
        "description": "Added the toggle and inline idle timeout input (1–300 seconds) to SettingsModal.tsx."
      },
      {
        "type": "feature",
        "description": "Added screen-space single-dot detection and timestamp-based idle arming in usePointerHandlers.ts that starts armed on tab/app open, resets on pen activity only, keeps drag strokes instant, and suppresses the first dot silently."
      }
    ]
  },
  {
    "version": "4.6.0",
    "build": 336,
    "date": "2026-12-19",
    "title": "Shift+Scroll Live Stroke Sizing & Bookmarks Shortcut",
    "type": "minor",
    "highlights": [
      "Added Shift + Scroll stroke resizing for active tools and selected non-text elements with a live zoom-scaled dot preview next to the cursor.",
      "Added a customizable context-aware B keyboard shortcut for PDF document bookmarks and the video keyframe bookmarks drawer."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added useShiftWheelStrokeSize with cross-platform deltaX/deltaY normalization, trackpad delta accumulation, and coalesced atomic undo commits."
      },
      {
        "type": "feature",
        "description": "Added StrokeSizePreviewDot transient cursor overlay matching rendered pen dot diameter and disappearing immediately on Shift release, plus a Shift + Scroll reference entry in ShortcutsModal."
      },
      {
        "type": "feature",
        "description": "Added the context-aware bookmarks shortcut (default B) to Shortcuts, useKeyboardShortcuts, Whiteboard, and ShortcutsModal."
      }
    ]
  }
];
