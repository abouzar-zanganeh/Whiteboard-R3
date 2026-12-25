import type { ChangelogRelease } from '../../version';

export const CHANGELOG_ARCHIVE_05: ChangelogRelease[] = [
  {
    "version": "4.5.0",
    "build": 333,
    "date": "2026-12-19",
    "title": "Highlighted Text Tool, PDF Masking & Exact Resize Anchoring",
    "type": "minor",
    "highlights": [
      "Added per-line background fill for text elements with automatic contrast text color, Shift+Q background eyedropper, and R reset to #FFFFFF.",
      "Assigned T to persistent Highlighted Text (Shift+D one-shot), moved Table Tool to W, and added drag-to-mask borderless filled rectangles for PDF coverage.",
      "Fixed resize anchor drift so opposite shape edges stay strictly pinned during uniform and Shift non-uniform scaling."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added per-line background fill for text elements (TextStroke.backgroundColor) defaulting to #FFFFFF in both light and dark modes with luminance-based contrast text color resolution and export preservation."
      },
      {
        "type": "feature",
        "description": "Added a nested Text / Highlighted Text toolbar sub-tool with remembered last selection, Shift+Q background eyedropper, T persistent shortcut, Shift+D one-shot shortcut, and R reset to #FFFFFF."
      },
      {
        "type": "improvement",
        "description": "Reassigned the Table Tool keyboard shortcut from T to W."
      },
      {
        "type": "feature",
        "description": "Added drag-to-mask borderless filled rectangles (RectStroke.noStroke) in Highlighted Text mode with trailing click suppression and light-background export color preservation."
      },
      {
        "type": "fix",
        "description": "Added unpadded tight-bounds resize anchoring and initial handle grab-offset preservation so opposite edges stay fixed when resizing shapes."
      }
    ]
  },
  {
    "version": "4.4.1",
    "build": 328,
    "date": "2026-12-15",
    "title": "High-Efficiency Canvas Navigation & Frame Pacing",
    "type": "patch",
    "highlights": [
      "Coalesced canvas redraw scheduling to eliminate duplicate repaints on high-polling mice and touchscreens.",
      "Skipped unnecessary mind-map layout passes and throttled React zoom HUD updates during active panning and zooming.",
      "Added delta-time normalization to scroll inertia, zoom interpolation, and caret auto-pan animations for consistent feel across display refresh rates."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Coalesced event-driven canvas redraws to at most one paint per display frame while keeping animation loops synchronous."
      },
      {
        "type": "improvement",
        "description": "Added camera-only redraw tracking to bypass mind-map tree layout recalculations during pure pan and zoom navigation."
      },
      {
        "type": "improvement",
        "description": "Throttled zoom percentage state updates to 100 ms intervals during active wheel and pinch zooming, flushing the exact scale on settle."
      },
      {
        "type": "improvement",
        "description": "Normalized momentum scrolling, zoom easing, viewport transitions, and caret auto-panning with frame delta time."
      }
    ]
  },
  {
    "version": "4.4.0",
    "build": 326,
    "date": "2026-12-15",
    "title": "Element Rotation & Rotated Text Editing",
    "type": "minor",
    "highlights": [
      "Added a top-center lollipop rotation handle for single-selected drawing elements, images, and standard text boxes.",
      "Upgraded selection boxes, point hit-testing, marquee overlap, and corner scaling to operate in each element's oriented local coordinate space.",
      "Added rotated text overlay editing so double-clicking rotated text keeps both the input and colored text backdrop aligned at the element's angle."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added element rotation support for drawing elements (pen, line, rect, circle, arrow), images, and standard text via a top-center lollipop handle with undo/redo history and cursor feedback."
      },
      {
        "type": "improvement",
        "description": "Updated selection box rendering, point hit-testing, marquee selection, and corner scaling to follow rotated element orientation without skewing."
      },
      {
        "type": "feature",
        "description": "Rotated the text editor overlay and colored character backdrop in-place when editing rotated text boxes."
      }
    ]
  },
  {
    "version": "4.3.0",
    "build": 322,
    "date": "2026-12-04",
    "title": "Persistent Background Audio & Video Playback",
    "type": "minor",
    "highlights": [
      "Kept audio tracks and video tabs playing continuously across internal workspace tab switches and external app or window focus changes.",
      "Integrated the browser Media Session API for OS-level media controls, playback position state, and automatic recovery from involuntary background pauses.",
      "Added animated playing indicators on workspace tab chips and unified Menu → Open File and drag-and-drop support for audio and image files."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added app-level media playback manager and persistent DOM media host so audio and video elements stay mounted and playing across tab switches."
      },
      {
        "type": "feature",
        "description": "Integrated Web Media Session API metadata, transport action handlers, position updates, and synchronous timestamp checkpointing on visibility and page lifecycle changes."
      },
      {
        "type": "feature",
        "description": "Added animated 3-bar playing indicators to audio and video workspace tab chips and preserved A–B loop boundaries in the background."
      },
      {
        "type": "fix",
        "description": "Unified Menu → Open File and global drag-and-drop handling so picked audio and image files open and play directly across all workspace tab types."
      }
    ]
  },
  {
    "version": "4.2.2",
    "build": 319,
    "date": "2026-12-04",
    "title": "Non-Looping Keyboard Tab Navigation",
    "type": "patch",
    "highlights": [
      "Updated Ctrl/Cmd + Shift + ← and Ctrl/Cmd + Shift + → to switch to adjacent workspace tabs instead of reordering them.",
      "Added boundary clamping so navigation stops at the first and last tabs without looping.",
      "Prevented conflicts with editable text fields, modals, video frame-stepping, and mind map presentation controls."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Switched Ctrl/Cmd + Shift + ArrowLeft/ArrowRight from tab reordering to non-looping adjacent tab navigation."
      },
      {
        "type": "fix",
        "description": "Guarded video and mind map presentation keyboard handlers against modifier chords so tab switching works across all tab types."
      },
      {
        "type": "improvement",
        "description": "Updated the Keyboard Shortcuts modal labels and descriptions to Previous Tab and Next Tab."
      }
    ]
  },
  {
    "version": "4.2.1",
    "build": 316,
    "date": "2026-10-05",
    "title": "Instant Reactive Canvas Theme Synchronization",
    "type": "patch",
    "highlights": [
      "Restored Single Source of Truth for theme transitions between application headers, toolbars, and the 2D canvas.",
      "Added real-time event-driven theme synchronization to eliminate the requirement for a page refresh when toggling light/dark modes.",
      "Ensured immediate 2D canvas background repaint and dynamic stroke/connector contrast updates across theme changes."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Synchronized useTheme state across App shell and Whiteboard canvas via reactive wb-theme-changed event dispatch and listeners."
      },
      {
        "type": "fix",
        "description": "Trigger immediate 2D canvas repaint on resolvedDark state transition so canvas background and contrast adapt instantly."
      }
    ]
  },
  {
    "version": "4.2.0",
    "build": 314,
    "date": "2026-10-03",
    "title": "Docked Toolbar Layout & Appearance Preferences",
    "type": "minor",
    "highlights": [
      "Transitioned default toolbar styling to an edge-anchored docked layout, removing outer gaps to maximize visible canvas area.",
      "Added a Toolbar Appearance & Layout preference in Settings to freely switch between Docked (flush) and Floating (island HUD) styles.",
      "Refined inner corner rounding and border clipping for seamless alignment with screen borders."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added edge-anchored docked layout for Left Toolbar and Bottom HUD, reclaiming border margins for canvas visibility."
      },
      {
        "type": "feature",
        "description": "Added Toolbar Appearance preference toggle in Settings with Docked and Floating options."
      },
      {
        "type": "improvement",
        "description": "Updated LeftToolbar and BottomHud corner radii and borders to seamlessly glue flush to screen boundaries."
      }
    ]
  },
  {
    "version": "4.1.7",
    "build": 312,
    "date": "2026-10-03",
    "title": "Reactive Keyboard Shortcut Synchronization",
    "type": "patch",
    "highlights": [
      "Eliminated state duplication between top-level modals and canvas components, restoring Single Source of Truth for keyboard shortcuts.",
      "Allowed customized shortcuts in the shortcut modal to take effect immediately without requiring a browser page refresh.",
      "Enhanced cross-tab and cross-window shortcut synchronization with reactive storage event listeners."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Lifted whiteboard shortcut state to App.tsx and removed stale local state in Whiteboard.tsx, enabling instantaneous updates."
      },
      {
        "type": "improvement",
        "description": "Synchronized LeftToolbar tooltip hotkey badges with live shortcut modifications in real time."
      }
    ]
  },
  {
    "version": "4.1.6",
    "build": 310,
    "date": "2026-10-03",
    "title": "Default Drawing Color Aligned to Adaptive First Swatch",
    "type": "patch",
    "highlights": [
      "Changed the initial drawing color on board load from palette blue to the first swatch.",
      "Ensured the default color dynamically adapts to the application color scheme in both light mode (deep black) and dark mode (contrast white).",
      "Synchronized the active swatch indicator ring to highlight swatch 0 on initial launch."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Initialize active drawing color and active swatch index to the primary adaptive contrast swatch (index 0)."
      }
    ]
  },
  {
    "version": "4.1.5",
    "build": 308,
    "date": "2026-10-03",
    "title": "Color System Unified Across All Drawing & Text Tools",
    "type": "patch",
    "highlights": [
      "Unified the active color state across Pen, Text, Lines, Arrows, and Shapes (both hollow and filled).",
      "Preserved the active color across tool selections, eliminating per-tool hardcoded color overrides.",
      "Synchronized eyedropper sampled colors directly across all vector drawing and text tools.",
      "Normalized active swatch color matching in bottom HUD for case-insensitive hex comparison."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Color System Unified: active drawing color acts as a single source of truth across all tools."
      },
      {
        "type": "fix",
        "description": "Remove per-tool color resets in tool selection handler that previously forced Pen to blue and shapes/text to black."
      },
      {
        "type": "fix",
        "description": "Synchronize initial text creation color with the active color reference when clicking to type on canvas."
      },
      {
        "type": "improvement",
        "description": "Ensure case-insensitive color comparison for active palette swatch highlighting."
      }
    ]
  },
  {
    "version": "4.1.4",
    "build": 304,
    "date": "2026-10-02",
    "title": "Test Release Milestone",
    "type": "patch",
    "highlights": [
      "Executed test release pipeline verification.",
      "Synchronized semantic versioning and build tracking across package and application metadata."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Bump version to 4.1.4 for release verification and environment testing."
      }
    ]
  },
  {
    "version": "4.1.3",
    "build": 303,
    "date": "2026-10-01",
    "title": "Direct-Manipulation Timer Readout & Preset Streamlining",
    "type": "patch",
    "highlights": [
      "Converted countdown digits into a direct-manipulation interactive button to configure exact timer duration.",
      "Added pointer cursor and subtle hover styling to indicate digit interactivity.",
      "Pauses running timers automatically when opening the exact duration picker via digit click.",
      "Removed the redundant \"Set Exact Time\" link from the Quick Presets header."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Make timer digits clickable to open custom duration controls, pausing running timers on activation."
      },
      {
        "type": "improvement",
        "description": "Add pointer hover state and accessible tooltip to countdown digits."
      },
      {
        "type": "improvement",
        "description": "Remove \"Set Exact Time\" link to streamline the timer card interface."
      }
    ]
  },
  {
    "version": "4.1.2",
    "build": 297,
    "date": "2026-10-01",
    "title": "Minimalist Timer Cleanup & Adaptive Readout Alignment",
    "type": "patch",
    "highlights": [
      "Removed fine-tuning duration increment buttons from both standard and fullscreen timer interfaces.",
      "Removed status labels (PAUSED, READY, RUNNING) under countdown digits for a clean, minimal aesthetic.",
      "Added adaptive font scaling to prevent digit overlap with the progress ring on multi-hour timers.",
      "Corrected minimal fullscreen overlay stacking order so it occludes the application tab bar."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Remove fine-tuning increment buttons from Timer Card and Minimal Fullscreen mode for a streamlined, minimalist interface."
      },
      {
        "type": "improvement",
        "description": "Remove uppercase status labels under countdown digits."
      },
      {
        "type": "fix",
        "description": "Prevent multi-hour countdown digits (HH:MM:SS) from colliding with the circular progress ring in standard and fullscreen modes."
      },
      {
        "type": "improvement",
        "description": "Elevate minimal timer overlay z-index to z-[300] for a distraction-free presentation."
      }
    ]
  },
  {
    "version": "4.1.1",
    "build": 292,
    "date": "2026-10-01",
    "title": "Persistent Header Navigation & App Shell Alignment",
    "type": "patch",
    "highlights": [
      "Pinned app header menu persistently across all tab types, resolving disappearance on the Timer & Stopwatch tab.",
      "Hoisted global application dialogs (Settings, Shortcuts, Changelog, and PWA Install) to the application shell.",
      "Enabled global keyboard shortcuts (Shift+T, Shift+H, ?) across all views."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Ensure header hamburger menu and title label remain visible and functional on the Timer tab."
      },
      {
        "type": "improvement",
        "description": "Decouple app-wide header menu and settings modals from whiteboard canvas lifecycle."
      },
      {
        "type": "improvement",
        "description": "Make export and clear actions context-aware across different tab types."
      }
    ]
  },
  {
    "version": "4.1.0",
    "build": 290,
    "date": "2026-10-01",
    "title": "Minimal Fullscreen Mode & Centered Timer Layout",
    "type": "minor",
    "highlights": [
      "Distraction-free minimal fullscreen mode for countdown timers with keyboard controls.",
      "Centered timer cards layout replacing full-width grid spanning.",
      "Streamlined Timer tab interface removing redundant header descriptions."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Add minimal fullscreen timer view with large digits, ring animation, and keyboard shortcuts (Space, R, Esc)."
      },
      {
        "type": "improvement",
        "description": "Center timer cards with fixed responsive dimensions."
      },
      {
        "type": "improvement",
        "description": "Remove top header banner to optimize vertical space and streamline the user experience."
      }
    ]
  },
  {
    "version": "4.0.0",
    "build": 286,
    "date": "2026-09-23",
    "title": "Multi-Timer & Stopwatch System with Ambient Picture-in-Picture Suite",
    "type": "major",
    "highlights": [
      "Dedicated singleton Timer & Stopwatch workspace tab accessible via menu or Shift+T.",
      "High-precision, drift-compensated multi-timer engine running up to 5 concurrent countdowns with custom labels and presets.",
      "Pure Web Audio API two-tone harmonic bell synthesizer for looping alarm notifications with zero external dependencies.",
      "Floating ambient Picture-in-Picture widget surfacing automatically on whiteboard, PDF, and video tabs with quick pause, resume, and alarm dismissal."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Introduce dedicated singleton Timer & Stopwatch workspace tab with custom tab strip badge and Shift+T shortcut."
      },
      {
        "type": "feature",
        "description": "Add concurrent multi-timer engine supporting up to 5 simultaneous countdown timers with presets (1–10m) and manual duration controls."
      },
      {
        "type": "feature",
        "description": "Add high-precision digital stopwatch with hundredths-of-a-second readout."
      },
      {
        "type": "feature",
        "description": "Implement ambient floating Picture-in-Picture mini-widget displaying running timers and stopwatch across whiteboard, PDF, and video tabs."
      },
      {
        "type": "feature",
        "description": "Integrate native Web Audio API melodic dual-tone chime synthesizer for continuous alarm ringing until dismissed."
      },
      {
        "type": "improvement",
        "description": "Ensure wall-clock drift-compensated execution keeping timers accurate across background tabs and heavy rendering."
      }
    ]
  },
  {
    "version": "3.11.1",
    "build": 283,
    "date": "2026-09-23",
    "title": "Theme-Consistent Text & Stroke Contrast on PDF Export",
    "type": "patch",
    "highlights": [
      "Contrast-adaptive export ensuring dark-mode text and annotations render in crisp #1A1A1A on white PDF pages.",
      "Full support for multi-color character highlight runs (charColors) in exported PDFs.",
      "Preservation of custom accent colors, table cell contents, and roundtrip metadata fidelity."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Adapt default dark-mode contrast text and annotations to #1A1A1A during PDF export to prevent white-on-white text."
      },
      {
        "type": "improvement",
        "description": "Add per-character color run parsing and advance metrics for styled text annotations in PDF export."
      }
    ]
  },
  {
    "version": "3.11.0",
    "build": 280,
    "date": "2026-09-23",
    "title": "Default Palette Reset, Hotkey \"R\" & Collision-Aware Swatch Menu",
    "type": "minor",
    "highlights": [
      "Right-click context menu on any color swatch with default reset and collision-aware upward flip placement.",
      "Global keyboard shortcut (R) to reset the palette with theme-aware synchronization.",
      "Viewport boundary clamping ensuring menus never bleed off-screen edges.",
      "Escape key listener to quickly dismiss swatch contextual menus."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added \"Reset colors\" menu item with visual shortcut badge to swatch context menu."
      },
      {
        "type": "feature",
        "description": "Added keyboard shortcut R to reset swatches to defaults with theme-aware synchronization."
      },
      {
        "type": "fix",
        "description": "Implemented collision-aware flip placement and viewport bounds clamping for swatch context menu to prevent off-screen clipping."
      },
      {
        "type": "improvement",
        "description": "Added Escape key dismissal and Shortcuts modal reference card for palette reset."
      }
    ]
  },
  {
    "version": "3.10.1",
    "build": 277,
    "date": "2026-09-22",
    "title": "PDF & Video Color Sampling Parity",
    "type": "patch",
    "highlights": [
      "Fixed color sampling across PDF document pages and active video playback frames.",
      "Implemented direct geometric spatial inspection to bypass pointer-events hit-testing limitations.",
      "Accurate dark mode perceptual color matching for inverted PDF documents via micro-canvas filter blitting.",
      "Precise aspect ratio and letterbox detection for video frame pixel sampling."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Resolved color picker falling back to background theme color over PDF pages and video layers."
      },
      {
        "type": "improvement",
        "description": "Added geometric bounding box hit-testing to inspect media elements independent of pointer-events constraints."
      },
      {
        "type": "fix",
        "description": "Matched visual on-screen dark mode inverted colors when sampling from PDF pages."
      }
    ]
  },
  {
    "version": "3.10.0",
    "build": 274,
    "date": "2026-09-18",
    "title": "Eyedropper Shortcut & Active Swatch Sampling",
    "type": "minor",
    "highlights": [
      "Press Q to activate the eyedropper magnifying loupe whenever a color-capable drawing tool is active.",
      "Centers and samples colors across the screen, updating the active stroke color, selected canvas elements, and the bottom HUD palette swatch.",
      "Seamlessly restores the previously active drawing tool upon sampling.",
      "Configurable shortcut binding in the Keyboard Shortcuts reference modal."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Integrated Q key hotkey and window.EyeDropper API color sampling for all color-capable tools."
      },
      {
        "type": "feature",
        "description": "Updated the bottom HUD color palette active swatch and persisted the sampled color to local storage."
      },
      {
        "type": "improvement",
        "description": "Added the Eyedropper shortcut configuration entry to ShortcutsModal with bilingual English & Persian labels."
      }
    ]
  }
];
