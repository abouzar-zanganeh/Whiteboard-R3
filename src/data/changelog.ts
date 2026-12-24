export interface ChangeItem {
  type: 'feature' | 'improvement' | 'fix';
  description: string;
}

export interface ChangelogRelease {
  version: string;
  build?: number;
  date: string;
  title: string;
  type?: 'major' | 'minor' | 'patch';
  highlights: string[];
  changes: ChangeItem[];
}

export const CURRENT_VERSION = '4.11.0';
export const CURRENT_BUILD = 358;
export const CURRENT_BUILD_NUMBER = 358;

export const CHANGELOG: ChangelogRelease[] = [
  {
    version: '4.11.0',
    build: 358,
    date: '2026-12-24',
    title: 'In-App Storage & Cache Cleanup Controls',
    type: 'minor',
    highlights: [
      'Added Clear App Cache and Clear All Site Data controls under Settings -> General for quick development cache resets and full origin data wipes.'
    ],
    changes: [
      { type: 'feature', description: 'Added a dedicated storage cleanup utility to clear Cache Storage, unregister Service Workers, wipe localStorage/sessionStorage, and delete IndexedDB databases with a blocked-connection timeout and keyval-store fallback.' },
      { type: 'feature', description: 'Added a Storage & Cache section in Settings -> General with a one-click safe Clear App Cache button and an inline-confirmed destructive Clear All Site Data flow with automatic reload.' }
    ]
  },
  {
    version: '4.10.0',
    build: 356,
    date: '2026-12-24',
    title: 'Layer Ordering Controls & Unified Z-Order',
    type: 'minor',
    highlights: [
      'Added full stacking-order controls (Bring to Front, Bring Forward, Send Backward, Send to Back) via the right-click context menu and bracket shortcuts across all canvas elements, including pasted images.'
    ],
    changes: [
      { type: 'feature', description: 'Added pure, overlap-aware, group-safe layer reordering with atomic undo/redo and automatic selection remapping.' },
      { type: 'feature', description: 'Added an Order section to the context menu with live disabled states when selected elements are already at the front or back.' },
      { type: 'feature', description: 'Added ], [, Shift+], and Shift+[ keyboard shortcuts for layer ordering (keeping Ctrl/Cmd+[ and Ctrl/Cmd+] for font sizing and preserving video A/B loop shortcuts).' },
      { type: 'improvement', description: 'Unified rendering, hit-testing, and exports around strict array order with contiguous-run highlighter compositing and smart default insertion for newly drawn highlighters so pasted images and masks can layer freely above or below any element.' },
      { type: 'fix', description: 'Updated the Shortcuts modal to remove the duplicate Ctrl+[ / Ctrl+] conflict and list all four layer-ordering shortcuts accurately.' }
    ]
  },
  {
    version: '4.9.1',
    build: 353,
    date: '2026-12-24',
    title: 'Fix Highlighter Color Swatch Selection',
    type: 'patch',
    highlights: [
      'Fixed swatch clicks failing to change the active Highlighter color before the text editor had been opened.'
    ],
    changes: [
      { type: 'fix', description: 'Initialized the hidden canvas text textarea with inline display: none so style.display checks accurately report when text editing is inactive on initial load.' },
      { type: 'fix', description: 'Guarded handleSelectColor with textPosRef.current so clicking a color swatch or pressing Shift+1–6 reliably updates the Highlighter color.' }
    ]
  },
  {
    version: '4.9.0',
    build: 351,
    date: '2026-12-24',
    title: 'Dedicated Highlighter Tool & Unified Overlap Compositing',
    type: 'minor',
    highlights: [
      'Added a dedicated Highlighter tool with the X shortcut, default yellow swatch (#F59E0B), dynamically sized native cursor, straight-line-by-default drawing, and uniform non-compounding overlaps.'
    ],
    changes: [
      { type: 'feature', description: 'Added the Highlighter tool with default shortcut X (shown and customizable in the Shortcuts modal under Drawing & Brushes), independent color/size persistence (8–72px), and a distinct Highlighted Text toolbar icon.' },
      { type: 'feature', description: 'Defaulted highlighter color to the yellow swatch (#F59E0B) with full customization via swatch clicks, Shift+1–6 keyboard shortcuts, eyedropper, and right-click color picker.' },
      { type: 'improvement', description: 'Used a dynamically resized native CSS SVG cursor (Shift + Scroll to resize height) for smooth hardware-cursor performance.' },
      { type: 'feature', description: 'Set default drag behavior to straight horizontal/vertical lines, with Shift + Drag for freeform highlighting.' },
      { type: 'improvement', description: 'Added a single shared offscreen compositing layer so overlapping highlight strokes maintain uniform color and transparency across the live canvas (including mid-drag) and PNG/JPEG/video frame exports.' },
      { type: 'feature', description: 'Added highlighter rendering support to annotated PDF export.' }
    ]
  },
  {
    version: '4.8.0',
    build: 344,
    date: '2026-12-21',
    title: 'Per-Tab Canvas Elements Visibility Toggle',
    type: 'minor',
    highlights: [
      'Added a customizable Shift+E shortcut to hide and unhide all canvas elements per tab with safe interaction blocking and toast prompts.'
    ],
    changes: [
      { type: 'feature', description: 'Added customizable toggleElements shortcut (default Shift+E) to the shortcut registry, keyboard listener, and Shortcuts modal.' },
      { type: 'feature', description: 'Added per-tab elementsHiddenByTab state in App.tsx with automatic cleanup when tabs close.' },
      { type: 'feature', description: 'Gated canvas element rendering (strokes, shapes, text, mind maps, tables, images, and selection overlays) behind elementsVisibleRef in useCanvasRenderer.ts while keeping PDF/video layers and zoom marquee visible.' },
      { type: 'feature', description: 'Blocked drawing, selection, pasting, image drops, deletion, history actions, and keyboard edits while elements are hidden, displaying a toast telling the user to unhide first with the configured shortcut.' }
    ]
  },
  {
    version: '4.7.0',
    build: 338,
    date: '2026-12-19',
    title: 'Idle-Armed First Pen Dot Guard Preference',
    type: 'minor',
    highlights: [
      'Added a configurable preference (enabled by default) that silently ignores the first single-click dot from the Pen tool after opening a tab or idling.'
    ],
    changes: [
      { type: 'feature', description: 'Added ignoreFirstPenDotAfterIdle (default true), penDotIdleTimeoutSeconds (default 10), and normalizePenDotIdleTimeout to AppSettings in settings.ts.' },
      { type: 'feature', description: 'Added the toggle and inline idle timeout input (1–300 seconds) to SettingsModal.tsx.' },
      { type: 'feature', description: 'Added screen-space single-dot detection and timestamp-based idle arming in usePointerHandlers.ts that starts armed on tab/app open, resets on pen activity only, keeps drag strokes instant, and suppresses the first dot silently.' }
    ]
  },
  {
    version: '4.6.0',
    build: 336,
    date: '2026-12-19',
    title: 'Shift+Scroll Live Stroke Sizing & Bookmarks Shortcut',
    type: 'minor',
    highlights: [
      'Added Shift + Scroll stroke resizing for active tools and selected non-text elements with a live zoom-scaled dot preview next to the cursor.',
      'Added a customizable context-aware B keyboard shortcut for PDF document bookmarks and the video keyframe bookmarks drawer.'
    ],
    changes: [
      { type: 'feature', description: 'Added useShiftWheelStrokeSize with cross-platform deltaX/deltaY normalization, trackpad delta accumulation, and coalesced atomic undo commits.' },
      { type: 'feature', description: 'Added StrokeSizePreviewDot transient cursor overlay matching rendered pen dot diameter and disappearing immediately on Shift release, plus a Shift + Scroll reference entry in ShortcutsModal.' },
      { type: 'feature', description: 'Added the context-aware bookmarks shortcut (default B) to Shortcuts, useKeyboardShortcuts, Whiteboard, and ShortcutsModal.' }
    ]
  },
  {
    version: '4.5.0',
    build: 333,
    date: '2026-12-19',
    title: 'Highlighted Text Tool, PDF Masking & Exact Resize Anchoring',
    type: 'minor',
    highlights: [
      'Added per-line background fill for text elements with automatic contrast text color, Shift+Q background eyedropper, and R reset to #FFFFFF.',
      'Assigned T to persistent Highlighted Text (Shift+D one-shot), moved Table Tool to W, and added drag-to-mask borderless filled rectangles for PDF coverage.',
      'Fixed resize anchor drift so opposite shape edges stay strictly pinned during uniform and Shift non-uniform scaling.'
    ],
    changes: [
      { type: 'feature', description: 'Added per-line background fill for text elements (TextStroke.backgroundColor) defaulting to #FFFFFF in both light and dark modes with luminance-based contrast text color resolution and export preservation.' },
      { type: 'feature', description: 'Added a nested Text / Highlighted Text toolbar sub-tool with remembered last selection, Shift+Q background eyedropper, T persistent shortcut, Shift+D one-shot shortcut, and R reset to #FFFFFF.' },
      { type: 'improvement', description: 'Reassigned the Table Tool keyboard shortcut from T to W.' },
      { type: 'feature', description: 'Added drag-to-mask borderless filled rectangles (RectStroke.noStroke) in Highlighted Text mode with trailing click suppression and light-background export color preservation.' },
      { type: 'fix', description: 'Added unpadded tight-bounds resize anchoring and initial handle grab-offset preservation so opposite edges stay fixed when resizing shapes.' }
    ]
  },
  {
    version: '4.4.1',
    build: 328,
    date: '2026-12-15',
    title: 'High-Efficiency Canvas Navigation & Frame Pacing',
    type: 'patch',
    highlights: [
      'Coalesced canvas redraw scheduling to eliminate duplicate repaints on high-polling mice and touchscreens.',
      'Skipped unnecessary mind-map layout passes and throttled React zoom HUD updates during active panning and zooming.',
      'Added delta-time normalization to scroll inertia, zoom interpolation, and caret auto-pan animations for consistent feel across display refresh rates.'
    ],
    changes: [
      { type: 'improvement', description: 'Coalesced event-driven canvas redraws to at most one paint per display frame while keeping animation loops synchronous.' },
      { type: 'improvement', description: 'Added camera-only redraw tracking to bypass mind-map tree layout recalculations during pure pan and zoom navigation.' },
      { type: 'improvement', description: 'Throttled zoom percentage state updates to 100 ms intervals during active wheel and pinch zooming, flushing the exact scale on settle.' },
      { type: 'improvement', description: 'Normalized momentum scrolling, zoom easing, viewport transitions, and caret auto-panning with frame delta time.' }
    ]
  },
  {
    version: '4.4.0',
    build: 326,
    date: '2026-12-15',
    title: 'Element Rotation & Rotated Text Editing',
    type: 'minor',
    highlights: [
      'Added a top-center lollipop rotation handle for single-selected drawing elements, images, and standard text boxes.',
      'Upgraded selection boxes, point hit-testing, marquee overlap, and corner scaling to operate in each element\'s oriented local coordinate space.',
      'Added rotated text overlay editing so double-clicking rotated text keeps both the input and colored text backdrop aligned at the element\'s angle.'
    ],
    changes: [
      { type: 'feature', description: 'Added element rotation support for drawing elements (pen, line, rect, circle, arrow), images, and standard text via a top-center lollipop handle with undo/redo history and cursor feedback.' },
      { type: 'improvement', description: 'Updated selection box rendering, point hit-testing, marquee selection, and corner scaling to follow rotated element orientation without skewing.' },
      { type: 'feature', description: 'Rotated the text editor overlay and colored character backdrop in-place when editing rotated text boxes.' }
    ]
  },
  {
    version: '4.3.0',
    build: 322,
    date: '2026-12-04',
    title: 'Persistent Background Audio & Video Playback',
    type: 'minor',
    highlights: [
      'Kept audio tracks and video tabs playing continuously across internal workspace tab switches and external app or window focus changes.',
      'Integrated the browser Media Session API for OS-level media controls, playback position state, and automatic recovery from involuntary background pauses.',
      'Added animated playing indicators on workspace tab chips and unified Menu → Open File and drag-and-drop support for audio and image files.'
    ],
    changes: [
      { type: 'feature', description: 'Added app-level media playback manager and persistent DOM media host so audio and video elements stay mounted and playing across tab switches.' },
      { type: 'feature', description: 'Integrated Web Media Session API metadata, transport action handlers, position updates, and synchronous timestamp checkpointing on visibility and page lifecycle changes.' },
      { type: 'feature', description: 'Added animated 3-bar playing indicators to audio and video workspace tab chips and preserved A–B loop boundaries in the background.' },
      { type: 'fix', description: 'Unified Menu → Open File and global drag-and-drop handling so picked audio and image files open and play directly across all workspace tab types.' }
    ]
  },
  {
    version: '4.2.2',
    build: 319,
    date: '2026-12-04',
    title: 'Non-Looping Keyboard Tab Navigation',
    type: 'patch',
    highlights: [
      'Updated Ctrl/Cmd + Shift + ← and Ctrl/Cmd + Shift + → to switch to adjacent workspace tabs instead of reordering them.',
      'Added boundary clamping so navigation stops at the first and last tabs without looping.',
      'Prevented conflicts with editable text fields, modals, video frame-stepping, and mind map presentation controls.'
    ],
    changes: [
      { type: 'improvement', description: 'Switched Ctrl/Cmd + Shift + ArrowLeft/ArrowRight from tab reordering to non-looping adjacent tab navigation.' },
      { type: 'fix', description: 'Guarded video and mind map presentation keyboard handlers against modifier chords so tab switching works across all tab types.' },
      { type: 'improvement', description: 'Updated the Keyboard Shortcuts modal labels and descriptions to Previous Tab and Next Tab.' }
    ]
  },
  {
    version: '4.2.1',
    build: 316,
    date: '2026-10-05',
    title: 'Instant Reactive Canvas Theme Synchronization',
    type: 'patch',
    highlights: [
      'Restored Single Source of Truth for theme transitions between application headers, toolbars, and the 2D canvas.',
      'Added real-time event-driven theme synchronization to eliminate the requirement for a page refresh when toggling light/dark modes.',
      'Ensured immediate 2D canvas background repaint and dynamic stroke/connector contrast updates across theme changes.'
    ],
    changes: [
      { type: 'fix', description: 'Synchronized useTheme state across App shell and Whiteboard canvas via reactive wb-theme-changed event dispatch and listeners.' },
      { type: 'fix', description: 'Trigger immediate 2D canvas repaint on resolvedDark state transition so canvas background and contrast adapt instantly.' }
    ]
  },
  {
    version: '4.2.0',
    build: 314,
    date: '2026-10-03',
    title: 'Docked Toolbar Layout & Appearance Preferences',
    type: 'minor',
    highlights: [
      'Transitioned default toolbar styling to an edge-anchored docked layout, removing outer gaps to maximize visible canvas area.',
      'Added a Toolbar Appearance & Layout preference in Settings to freely switch between Docked (flush) and Floating (island HUD) styles.',
      'Refined inner corner rounding and border clipping for seamless alignment with screen borders.'
    ],
    changes: [
      { type: 'feature', description: 'Added edge-anchored docked layout for Left Toolbar and Bottom HUD, reclaiming border margins for canvas visibility.' },
      { type: 'feature', description: 'Added Toolbar Appearance preference toggle in Settings with Docked and Floating options.' },
      { type: 'improvement', description: 'Updated LeftToolbar and BottomHud corner radii and borders to seamlessly glue flush to screen boundaries.' }
    ]
  },
  {
    version: '4.1.7',
    build: 312,
    date: '2026-10-03',
    title: 'Reactive Keyboard Shortcut Synchronization',
    type: 'patch',
    highlights: [
      'Eliminated state duplication between top-level modals and canvas components, restoring Single Source of Truth for keyboard shortcuts.',
      'Allowed customized shortcuts in the shortcut modal to take effect immediately without requiring a browser page refresh.',
      'Enhanced cross-tab and cross-window shortcut synchronization with reactive storage event listeners.'
    ],
    changes: [
      { type: 'fix', description: 'Lifted whiteboard shortcut state to App.tsx and removed stale local state in Whiteboard.tsx, enabling instantaneous updates.' },
      { type: 'improvement', description: 'Synchronized LeftToolbar tooltip hotkey badges with live shortcut modifications in real time.' }
    ]
  },
  {
    version: '4.1.6',
    build: 310,
    date: '2026-10-03',
    title: 'Default Drawing Color Aligned to Adaptive First Swatch',
    type: 'patch',
    highlights: [
      'Changed the initial drawing color on board load from palette blue to the first swatch.',
      'Ensured the default color dynamically adapts to the application color scheme in both light mode (deep black) and dark mode (contrast white).',
      'Synchronized the active swatch indicator ring to highlight swatch 0 on initial launch.'
    ],
    changes: [
      { type: 'fix', description: 'Initialize active drawing color and active swatch index to the primary adaptive contrast swatch (index 0).' }
    ]
  },
  {
    version: '4.1.5',
    build: 308,
    date: '2026-10-03',
    title: 'Color System Unified Across All Drawing & Text Tools',
    type: 'patch',
    highlights: [
      'Unified the active color state across Pen, Text, Lines, Arrows, and Shapes (both hollow and filled).',
      'Preserved the active color across tool selections, eliminating per-tool hardcoded color overrides.',
      'Synchronized eyedropper sampled colors directly across all vector drawing and text tools.',
      'Normalized active swatch color matching in bottom HUD for case-insensitive hex comparison.'
    ],
    changes: [
      { type: 'feature', description: 'Color System Unified: active drawing color acts as a single source of truth across all tools.' },
      { type: 'fix', description: 'Remove per-tool color resets in tool selection handler that previously forced Pen to blue and shapes/text to black.' },
      { type: 'fix', description: 'Synchronize initial text creation color with the active color reference when clicking to type on canvas.' },
      { type: 'improvement', description: 'Ensure case-insensitive color comparison for active palette swatch highlighting.' }
    ]
  },
  {
    version: '4.1.4',
    build: 304,
    date: '2026-10-02',
    title: 'Test Release Milestone',
    type: 'patch',
    highlights: [
      'Executed test release pipeline verification.',
      'Synchronized semantic versioning and build tracking across package and application metadata.'
    ],
    changes: [
      { type: 'improvement', description: 'Bump version to 4.1.4 for release verification and environment testing.' }
    ]
  },
  {
    version: '4.1.3',
    build: 303,
    date: '2026-10-01',
    title: 'Direct-Manipulation Timer Readout & Preset Streamlining',
    type: 'patch',
    highlights: [
      'Converted countdown digits into a direct-manipulation interactive button to configure exact timer duration.',
      'Added pointer cursor and subtle hover styling to indicate digit interactivity.',
      'Pauses running timers automatically when opening the exact duration picker via digit click.',
      'Removed the redundant "Set Exact Time" link from the Quick Presets header.'
    ],
    changes: [
      { type: 'improvement', description: 'Make timer digits clickable to open custom duration controls, pausing running timers on activation.' },
      { type: 'improvement', description: 'Add pointer hover state and accessible tooltip to countdown digits.' },
      { type: 'improvement', description: 'Remove "Set Exact Time" link to streamline the timer card interface.' }
    ]
  },
  {
    version: '4.1.2',
    build: 297,
    date: '2026-10-01',
    title: 'Minimalist Timer Cleanup & Adaptive Readout Alignment',
    type: 'patch',
    highlights: [
      'Removed fine-tuning duration increment buttons from both standard and fullscreen timer interfaces.',
      'Removed status labels (PAUSED, READY, RUNNING) under countdown digits for a clean, minimal aesthetic.',
      'Added adaptive font scaling to prevent digit overlap with the progress ring on multi-hour timers.',
      'Corrected minimal fullscreen overlay stacking order so it occludes the application tab bar.'
    ],
    changes: [
      { type: 'improvement', description: 'Remove fine-tuning increment buttons from Timer Card and Minimal Fullscreen mode for a streamlined, minimalist interface.' },
      { type: 'improvement', description: 'Remove uppercase status labels under countdown digits.' },
      { type: 'fix', description: 'Prevent multi-hour countdown digits (HH:MM:SS) from colliding with the circular progress ring in standard and fullscreen modes.' },
      { type: 'improvement', description: 'Elevate minimal timer overlay z-index to z-[300] for a distraction-free presentation.' }
    ]
  },
  {
    version: '4.1.1',
    build: 292,
    date: '2026-10-01',
    title: 'Persistent Header Navigation & App Shell Alignment',
    type: 'patch',
    highlights: [
      'Pinned app header menu persistently across all tab types, resolving disappearance on the Timer & Stopwatch tab.',
      'Hoisted global application dialogs (Settings, Shortcuts, Changelog, and PWA Install) to the application shell.',
      'Enabled global keyboard shortcuts (Shift+T, Shift+H, ?) across all views.'
    ],
    changes: [
      { type: 'fix', description: 'Ensure header hamburger menu and title label remain visible and functional on the Timer tab.' },
      { type: 'improvement', description: 'Decouple app-wide header menu and settings modals from whiteboard canvas lifecycle.' },
      { type: 'improvement', description: 'Make export and clear actions context-aware across different tab types.' }
    ]
  },
  {
    version: '4.1.0',
    build: 290,
    date: '2026-10-01',
    title: 'Minimal Fullscreen Mode & Centered Timer Layout',
    type: 'minor',
    highlights: [
      'Distraction-free minimal fullscreen mode for countdown timers with keyboard controls.',
      'Centered timer cards layout replacing full-width grid spanning.',
      'Streamlined Timer tab interface removing redundant header descriptions.'
    ],
    changes: [
      { type: 'feature', description: 'Add minimal fullscreen timer view with large digits, ring animation, and keyboard shortcuts (Space, R, Esc).' },
      { type: 'improvement', description: 'Center timer cards with fixed responsive dimensions.' },
      { type: 'improvement', description: 'Remove top header banner to optimize vertical space and streamline the user experience.' }
    ]
  },
  {
    version: '4.0.0',
    build: 286,
    date: '2026-09-23',
    title: 'Multi-Timer & Stopwatch System with Ambient Picture-in-Picture Suite',
    type: 'major',
    highlights: [
      'Dedicated singleton Timer & Stopwatch workspace tab accessible via menu or Shift+T.',
      'High-precision, drift-compensated multi-timer engine running up to 5 concurrent countdowns with custom labels and presets.',
      'Pure Web Audio API two-tone harmonic bell synthesizer for looping alarm notifications with zero external dependencies.',
      'Floating ambient Picture-in-Picture widget surfacing automatically on whiteboard, PDF, and video tabs with quick pause, resume, and alarm dismissal.'
    ],
    changes: [
      { type: 'feature', description: 'Introduce dedicated singleton Timer & Stopwatch workspace tab with custom tab strip badge and Shift+T shortcut.' },
      { type: 'feature', description: 'Add concurrent multi-timer engine supporting up to 5 simultaneous countdown timers with presets (1–10m) and manual duration controls.' },
      { type: 'feature', description: 'Add high-precision digital stopwatch with hundredths-of-a-second readout.' },
      { type: 'feature', description: 'Implement ambient floating Picture-in-Picture mini-widget displaying running timers and stopwatch across whiteboard, PDF, and video tabs.' },
      { type: 'feature', description: 'Integrate native Web Audio API melodic dual-tone chime synthesizer for continuous alarm ringing until dismissed.' },
      { type: 'improvement', description: 'Ensure wall-clock drift-compensated execution keeping timers accurate across background tabs and heavy rendering.' }
    ]
  },
  {
    version: '3.11.1',
    build: 283,
    date: '2026-09-23',
    title: 'Theme-Consistent Text & Stroke Contrast on PDF Export',
    type: 'patch',
    highlights: [
      'Contrast-adaptive export ensuring dark-mode text and annotations render in crisp #1A1A1A on white PDF pages.',
      'Full support for multi-color character highlight runs (charColors) in exported PDFs.',
      'Preservation of custom accent colors, table cell contents, and roundtrip metadata fidelity.'
    ],
    changes: [
      { type: 'fix', description: 'Adapt default dark-mode contrast text and annotations to #1A1A1A during PDF export to prevent white-on-white text.' },
      { type: 'improvement', description: 'Add per-character color run parsing and advance metrics for styled text annotations in PDF export.' }
    ]
  },
  {
    version: '3.11.0',
    build: 280,
    date: '2026-09-23',
    title: 'Default Palette Reset, Hotkey "R" & Collision-Aware Swatch Menu',
    type: 'minor',
    highlights: [
      'Right-click context menu on any color swatch with default reset and collision-aware upward flip placement.',
      'Global keyboard shortcut (R) to reset the palette with theme-aware synchronization.',
      'Viewport boundary clamping ensuring menus never bleed off-screen edges.',
      'Escape key listener to quickly dismiss swatch contextual menus.'
    ],
    changes: [
      { type: 'feature', description: 'Added "Reset colors" menu item with visual shortcut badge to swatch context menu.' },
      { type: 'feature', description: 'Added keyboard shortcut R to reset swatches to defaults with theme-aware synchronization.' },
      { type: 'fix', description: 'Implemented collision-aware flip placement and viewport bounds clamping for swatch context menu to prevent off-screen clipping.' },
      { type: 'improvement', description: 'Added Escape key dismissal and Shortcuts modal reference card for palette reset.' }
    ]
  },
  {
    version: '3.10.1',
    build: 277,
    date: '2026-09-22',
    title: 'PDF & Video Color Sampling Parity',
    type: 'patch',
    highlights: [
      'Fixed color sampling across PDF document pages and active video playback frames.',
      'Implemented direct geometric spatial inspection to bypass pointer-events hit-testing limitations.',
      'Accurate dark mode perceptual color matching for inverted PDF documents via micro-canvas filter blitting.',
      'Precise aspect ratio and letterbox detection for video frame pixel sampling.'
    ],
    changes: [
      { type: 'fix', description: 'Resolved color picker falling back to background theme color over PDF pages and video layers.' },
      { type: 'improvement', description: 'Added geometric bounding box hit-testing to inspect media elements independent of pointer-events constraints.' },
      { type: 'fix', description: 'Matched visual on-screen dark mode inverted colors when sampling from PDF pages.' }
    ]
  },
  {
    version: '3.10.0',
    build: 274,
    date: '2026-09-18',
    title: 'Eyedropper Shortcut & Active Swatch Sampling',
    type: 'minor',
    highlights: [
      'Press Q to activate the eyedropper magnifying loupe whenever a color-capable drawing tool is active.',
      'Centers and samples colors across the screen, updating the active stroke color, selected canvas elements, and the bottom HUD palette swatch.',
      'Seamlessly restores the previously active drawing tool upon sampling.',
      'Configurable shortcut binding in the Keyboard Shortcuts reference modal.'
    ],
    changes: [
      { type: 'feature', description: 'Integrated Q key hotkey and window.EyeDropper API color sampling for all color-capable tools.' },
      { type: 'feature', description: 'Updated the bottom HUD color palette active swatch and persisted the sampled color to local storage.' },
      { type: 'improvement', description: 'Added the Eyedropper shortcut configuration entry to ShortcutsModal with bilingual English & Persian labels.' }
    ]
  },
  {
    version: '3.9.1',
    build: 269,
    date: '2026-09-18',
    title: 'Audio & Video Player A–B Loop Clearing Parity',
    type: 'patch',
    highlights: [
      'Brought full shortcut parity to the Audio Player HUD with the addition of the Backslash (\\) clear-loop hotkey.',
      'Documented the Audio Player A–B loop clearing shortcut in the Shortcuts reference modal.'
    ],
    changes: [
      { type: 'fix', description: 'Added Backslash (\\) keyboard event handler to AudioPlayerHud to clear A–B repeat boundaries.' },
      { type: 'improvement', description: 'Updated ShortcutsModal with the audio-clear-loop (\\) reference entry under the Audio Player section.' }
    ]
  },
  {
    version: '3.9.0',
    build: 267,
    date: '2026-09-18',
    title: 'Video Player HUD A–B Repeat & Interval Looping',
    type: 'minor',
    highlights: [
      'Introduced full A–B Repeat interval looping for the dedicated Video Player HUD.',
      'Added scrubber track loop range highlights, pin markers, and one-click loop reset controls.',
      'Integrated standard bracket shortcuts ([, ], \\) with visual feedback toasts.'
    ],
    changes: [
      { type: 'feature', description: 'Added Point A and Point B loop controls and automatic boundary wrapping to VideoPlayerHud.' },
      { type: 'improvement', description: 'Added timeline loop band visualization and keyframe pin alignment.' },
      { type: 'improvement', description: 'Documented video A–B repeat shortcuts in the Shortcuts reference modal.' }
    ]
  },
  {
    version: '3.8.1',
    build: 255,
    date: '2026-09-05',
    title: 'Maintenance Release & Video Player Runtime Verification',
    type: 'patch',
    highlights: [
      'Verified Video Player integration and automated release pipeline validation.',
      'Ensured seamless version synchronization and changelog integrity.'
    ],
    changes: [
      { type: 'improvement', description: 'Validated version bump mechanism and automated release state consistency across runtime manifests.' },
      { type: 'fix', description: 'Confirmed changelog ordering and build tracking alignment.' }
    ]
  },
  {
    version: '3.8.0',
    build: 254,
    date: '2026-09-05',
    title: 'Dedicated Video Whiteboard Tab & Hybrid Annotation Player (First Edition)',
    type: 'minor',
    highlights: [
      'Introduced dedicated Video whiteboard tabs with full infinite canvas pan & zoom synchronization at 60 FPS.',
      'Implemented Hybrid annotation overlay supporting drawing, text notes, and shapes directly over playing or paused video.',
      'Added timestamped keyframe bookmarks drawer with instant seek and timeline indicators.',
      'Added support for both local file uploads (IndexedDB-backed) and remote direct video URLs with presets.',
      'Added one-click annotated video frame PNG snapshot compositing and export.'
    ],
    changes: [
      { type: 'feature', description: 'Created dedicated Video whiteboard tab workspace with world-space aspect-ratio locked video background rendering.' },
      { type: 'feature', description: 'Built floating Video Player Control HUD with smooth timeline scrubbing, speed presets, volume controls, and keyframe markers.' },
      { type: 'feature', description: 'Added keyframe bookmarking system allowing users to save timecodes and instantly jump to marked video moments.' },
      { type: 'feature', description: 'Implemented auto-pause on drawing so markup can be placed immediately without losing frame position.' },
      { type: 'feature', description: 'Added Open Video modal supporting local file ingestion (MP4, WebM, MOV, MKV) and direct remote video URLs.' },
      { type: 'feature', description: 'Added high-resolution composite snapshot export combining current video frame with canvas strokes to PNG.' }
    ]
  },
  {
    version: '3.7.3',
    build: 252,
    date: '2026-09-05',
    title: 'Fluid 60 FPS Audio Playhead & Waveform Animation',
    type: 'patch',
    highlights: [
      'Replaced 4 Hz browser-throttled playhead updates with a dedicated 60/120 FPS requestAnimationFrame render loop.',
      'Removed CSS transition delays causing stuttered progression across the HUD scrubber and waveform strip.',
      'Introduced GPU-accelerated offscreen canvas waveform blitting for fluid real-time audio scrubbing.'
    ],
    changes: [
      { type: 'fix', description: 'Eliminated playhead stutter and jumpy progression in the Audio Player HUD scrubber and Waveform visualizer.' },
      { type: 'improvement', description: 'Implemented GPU offscreen canvas caching and subpixel needle tracking at native display refresh rates without React reconciliation overhead.' }
    ]
  },
  {
    version: '3.7.2',
    build: 248,
    date: '2026-09-05',
    title: 'Bit-Exact MP3 Decoding & Silence Preservation',
    type: 'patch',
    highlights: [
      'Integrated reference WebAssembly mpg123 MPEG decoding engine to eliminate browser-level pause condensing.',
      'Full wall-clock duration preservation for voice recordings with natural silences and speech pauses.',
      'In-memory transcoding of decoded multi-channel PCM to uncompressed 16-bit linear WAV for playback.'
    ],
    changes: [
      { type: 'fix', description: 'Resolved an issue where Chromium native decodeAudioData condensed silent pauses in speech recordings, causing voice notes to play shorter than their real duration.' },
      { type: 'improvement', description: 'Added in-memory WebAssembly mpg123-decoder pipeline to produce sample-accurate 16-bit linear PCM WAV playback streams with accurate second tracking.' },
      { type: 'improvement', description: 'Synchronized waveform visualizer peak extraction with the exact uncompressed sample timeline.' }
    ]
  },
  {
    version: '3.7.1',
    build: 246,
    date: '2026-09-04',
    title: 'High-Resolution Canvas Audio Waveform Visualizer',
    type: 'patch',
    highlights: [
      'Replaced discrete 100-bar DOM waveform with a high-density 800-bin continuous Canvas envelope.',
      'Added DPI-aware canvas scaling for crisp, studio-grade transient visualization on Retina/HiDPI displays.',
      'Implemented dual-pass rendering with progress-clipped active gradient fill and dynamic A-B repeat shading.'
    ],
    changes: [
      { type: 'improvement', description: 'Upgraded getAudioPeaks extraction to 800 high-resolution bins with dynamic spike preservation.' },
      { type: 'feature', description: 'Implemented hardware-accelerated Canvas waveform rendering with devicePixelRatio scaling in AudioWaveform.' },
      { type: 'improvement', description: 'Added center baseline guide and responsive ResizeObserver canvas redraws.' }
    ]
  },
  {
    version: '3.7.0',
    build: 244,
    date: '2026-09-04',
    title: 'Mind Map Presentation Mode: Floating Focus & Progressive Disclosure',
    type: 'minor',
    highlights: [
      'Interactive Presentation Mode with progressive branch disclosure, smoothly revealing topics step-by-step.',
      'Harmonic floating / levitation animation on the focused node to draw audience attention naturally.',
      'Dynamic viewport framing and lossless mind map branch state restoration upon exiting presentation.'
    ],
    changes: [
      { type: 'feature', description: 'Added progressive disclosure branch reveal to useMindMapPresentation, keeping unvisited subtrees collapsed until reached in the presentation flow.' },
      { type: 'feature', description: 'Implemented harmonic floating levitation (vertical sine-wave oscillation) on active presentation nodes during canvas render passes.' },
      { type: 'improvement', description: 'Added continuous animation frame loop during presentation mode with automatic teardown when exiting.' },
      { type: 'improvement', description: 'Added automatic full-tree reveal on final overview summary slides with snapshot-based state restoration upon exit.' }
    ]
  },
  {
    version: '3.6.2',
    build: 237,
    date: '2026-09-04',
    title: 'Direct Client-Side Gemini Brainstorming & API Key Dialog',
    type: 'patch',
    highlights: [
      'Switched AI Brainstorming to pure direct browser-to-Google Gemini REST API calls, eliminating 60s gateway/server timeouts on static hosts.',
      'Introduced an interactive API Key Prompt modal with a direct link to Google AI Studio whenever an API key is required.',
      'Streamlined brainstorming execution to automatically save the entered key and trigger subtopic generation on the selected node in a single action.'
    ],
    changes: [
      { type: 'improvement', description: 'Replaced local /api/ server proxy calls with direct client-to-Google Gemini API requests in useAiMindMap for instant 1–2s responses.' },
      { type: 'feature', description: 'Added AiApiKeyPromptModal with direct link to Google AI Studio (aistudio.google.com/app/apikey) and immediate Save & Brainstorm action.' },
      { type: 'improvement', description: 'Updated Settings > AI description clarifying direct browser-to-Google communication without intermediary server requirements.' }
    ]
  },
  {
    version: '3.6.1',
    build: 234,
    date: '2026-09-02',
    title: 'Scrubbable Audio Waveform Visualizer & HUD Toggle',
    type: 'patch',
    highlights: [
      'Added a toggleable, scrubbable audio waveform visualizer drawer positioned directly beneath the floating Player HUD (off by default).',
      'Integrated Web Audio peak analysis with cached decimation and real-time bi-color progress tracking.',
      'Rendered A–B loop boundary indicators and hover timestamp tooltips over the waveform canvas.'
    ],
    changes: [
      { type: 'feature', description: 'Added scrubbable audio waveform drawer component directly attached beneath the AudioPlayerHud.' },
      { type: 'feature', description: 'Added dedicated HUD toolbar toggle button with AudioLines icon to expand/collapse the waveform visualizer (default off).' },
      { type: 'improvement', description: 'Integrated Web Audio API peak analysis with amplitude decimation and in-memory caching keyed by attachment ID.' },
      { type: 'improvement', description: 'Rendered A–B loop boundary regions and hover time preview tooltips with pointer capture seeking on the waveform.' }
    ]
  },
  {
    version: '3.6.0',
    build: 232,
    date: '2026-09-02',
    title: 'Smart File Open (Ctrl+O) & External Audio Player for All Tabs',
    type: 'minor',
    highlights: [
      'Introduced a global Smart Open dispatcher (Ctrl+O / Cmd+O) that intelligently discriminates between PDF documents, audio files, and images.',
      'Enabled manual loading and playback of local audio files across any active tab (PDF or canvas) with waveform scrubbing and A-B repeat looping.',
      'Unified drag-and-drop ingestion on the whiteboard canvas to open dropped PDFs or play dropped audio tracks alongside images.'
    ],
    changes: [
      { type: 'feature', description: 'Added global Ctrl+O / Cmd+O shortcut and header menu action with smart type detection for PDF, audio, and image files.' },
      { type: 'feature', description: 'Enabled loading local audio tracks onto canvas or PDF tabs with session persistence and AudioPlayerHud integration.' },
      { type: 'improvement', description: 'Expanded canvas drag-and-drop ingestion to support direct dropping of PDF files and audio tracks.' },
      { type: 'improvement', description: 'Added automatic tab cleanup for custom audio records in IndexedDB upon tab closure.' }
    ]
  },
  {
    version: '3.5.3',
    build: 229,
    date: '2026-09-02',
    title: 'PDF Audio Player Persistence during Hide Toolbar Controls',
    type: 'patch',
    highlights: [
      'Excluded the PDF Audio Player HUD from the Hide Toolbar Controls state to maintain playback control during distraction-free viewing.',
      'Decoupled AudioPlayerHud from the global UI visibility flag while keeping PDF page navigation HUD hidden with other toolbar controls.'
    ],
    changes: [
      { type: 'improvement', description: 'Excluded the PDF Audio Player HUD from Hide Toolbar Controls so playback, scrubbing, and audio controls remain accessible.' },
      { type: 'fix', description: 'Decoupled AudioPlayerHud from the uiVisible state condition while preserving hide-toolbar behavior for PdfNavigationHud.' }
    ]
  },
  {
    version: '3.5.2',
    build: 228,
    date: '2026-09-02',
    title: 'Viewport Undo History for Autopanning',
    type: 'patch',
    highlights: [
      'Registered pre-autopanning viewport waypoints onto the dedicated viewport undo/redo history stack.',
      'Added transactional settle commits for text caret auto-pan during active typing bursts and textarea blur.',
      'Captured initial camera waypoints during selection edge-drag autopanning and committed upon pointer release.',
      'Synchronized HUD coordinates and minimap indicators during programmatic viewport animations.'
    ],
    changes: [
      { type: 'fix', description: 'Resolved bug where text caret auto-panning did not register previous viewport states on the viewport undo stack.' },
      { type: 'fix', description: 'Captured pre-scroll viewport waypoints during selection edge-dragging to enable viewport undo (S key).' },
      { type: 'improvement', description: 'Added debounced settle commit and blur handlers to aggregate multi-line typing auto-pans into single undo steps.' },
      { type: 'improvement', description: 'Dispatched viewport change notifications during programmatic panning loops to keep HUD and minimap indicators synchronized.' }
    ]
  },
  {
    version: '3.5.1',
    build: 221,
    date: '2026-08-29',
    title: 'UI & UX Improvements',
    type: 'patch',
    highlights: [
      'Fixed an issue where the canvas would incorrectly auto-pan when entering editing mode on overflowing text elements.',
      'Reworked caret auto-panning to calculate precise distances, ensuring smooth single-step recovery of off-screen text.',
      'Ensured auto-panning tracks the caret continuously during rapid, held-key typing bursts.'
    ],
    changes: [
      { type: 'fix', description: 'Fixed an issue where the canvas would incorrectly auto-pan when entering editing mode on overflowing text elements.' },
      { type: 'improvement', description: 'Reworked caret auto-panning to calculate precise distances, ensuring smooth single-step recovery of off-screen text.' },
      { type: 'fix', description: 'Ensured auto-panning tracks the caret continuously during rapid, held-key typing bursts.' }
    ]
  },
  {
    version: '3.5.0',
    build: 214,
    date: '2026-08-29',
    title: 'Dedicated Font Size System & Active Text Editing HUD Synchronization',
    type: 'minor',
    highlights: [
      'Decoupled text element font sizing from stroke width across drawing tools and shapes.',
      'Added dedicated typography stepper controls, direct numeric input, and preset dropdown scale to the Bottom HUD.',
      'Synchronized HUD typography controls with active textarea editing states the moment a text element is spawned or selected.'
    ],
    changes: [
      { type: 'feature', description: 'Introduced independent fontSize property on TextStroke elements with standard point/pixel scales.' },
      { type: 'feature', description: 'Added typography control module in the Bottom HUD with decrement/increment steppers, direct value input, and preset selection popover.' },
      { type: 'improvement', description: 'Dynamically adapted Bottom HUD to display font size controls during active text creation and text editing states.' },
      { type: 'fix', description: 'Resolved an issue where spawning a text area switched the active tool to Pan and hid font size controls before committing.' }
    ]
  },
  {
    version: '3.4.1',
    build: 203,
    date: '2026-08-28',
    title: 'Automatic Initial Fit-to-Page for PDF Documents',
    type: 'patch',
    highlights: [
      'Configured automatic Fit-to-Page viewport framing on initial PDF document loading.',
      'Unified PDF centering and scale calculation between document initialization and the top navigation HUD controls.',
      'Fixed cursor-centered world coordinate calculations for marquee zoom single-click interactions.'
    ],
    changes: [
      { type: 'improvement', description: 'Engineered automatic Fit-to-Page viewport framing upon loading a PDF document when no prior custom camera state is saved for the tab.' },
      { type: 'improvement', description: 'Consolidated Fit-Page and Fit-Width viewport logic into unified, single-source-of-truth handlers shared by the top PDF navigation HUD and document lifecycle.' },
      { type: 'fix', description: 'Resolved unassigned screen-to-world position references in pointer handler click-to-zoom actions.' }
    ]
  },
  {
    version: '3.4.0',
    build: 201,
    date: '2026-08-28',
    title: 'Marquee Zoom Tool & Viewport Navigation History',
    type: 'minor',
    highlights: [
      'Introduced dedicated Marquee Zoom Tool (Z shortcut) with interactive box framing and single-click zoom scaling.',
      'Implemented Viewport Navigation History stack with S (Undo Viewport) and Shift+S (Redo Viewport) shortcuts.',
      'Integrated intelligent settle-based checkpoints for wheel scrolling, trackpad navigation, and pan gestures.'
    ],
    changes: [
      { type: 'feature', description: 'Added dedicated Marquee Zoom tool (keyboard shortcut Z) allowing users to drag a bounding box to smoothly frame and focus any canvas or PDF region.' },
      { type: 'feature', description: 'Supported single-click zoom-in (and Alt+click zoom-out) centered directly around the cursor with custom magnifying glass cursors.' },
      { type: 'feature', description: 'Engineered a 50-state Viewport Navigation History stack with S (Undo Viewport) and Shift+S (Redo Viewport) for easy camera navigation backtracking.' },
      { type: 'improvement', description: 'Implemented idle settle-based history tracking for mouse wheel scrolling, trackpad two-finger scrolling, and Spacebar / Middle-click drag-panning.' },
      { type: 'improvement', description: 'Added automatic camera state registration on multi-touch pinch-to-zoom gestures, PDF bookmark jumps, and Reset to 100% (0) actions.' },
      { type: 'fix', description: 'Fixed missing viewport animation cancellation and hook imports during dynamic viewport transitions.' }
    ]
  },
  {
    version: '3.3.4',
    build: 196,
    date: '2026-08-27',
    title: 'Audio Player HUD Single-Strip & Layout Optimization',
    type: 'patch',
    highlights: [
      'Streamlined the Audio Player HUD into an ultra-slim single-row floating bar, maximizing canvas and document visibility.',
      'Resolved visual boundary overflow when setting A–B repeat timestamps and active loop controls.'
    ],
    changes: [
      { type: 'improvement', description: 'Streamlined the Audio Player HUD into a compact single-row floating bar, removing redundant helper rows while retaining full keyboard shortcut discoverability via tooltips.' },
      { type: 'fix', description: 'Resolved control overflow and clipping by introducing dynamic card width expansion and an elastic scrubber buffer when A–B loop timestamps and Clear Loop controls are active.' },
      { type: 'improvement', description: 'Optimized touch-target spacing and padding across playback controls and volume sliders for balanced responsiveness.' }
    ]
  },
  {
    version: '3.3.3',
    build: 190,
    date: '2026-08-22',
    title: 'Tab-Scoped PDF Audio Session Restoration',
    type: 'patch',
    highlights: [
      'Preserved PDF audio attachment playback position and volume across tab switching.',
      'Added dual-tier in-memory and IndexedDB media state synchronization.'
    ],
    changes: [
      { type: 'feature', description: 'Engineered tab-scoped audio session tracking to automatically restore the Audio Player HUD and exact playhead position when navigating back to a PDF tab.' },
      { type: 'improvement', description: 'Implemented dual-tier caching (in-memory Map with background IndexedDB persistence) for instantaneous media restoration without blocking the UI.' },
      { type: 'improvement', description: 'Linked audio session cleanup routines into tab deletion and recent tabs purge workflows to prevent stale session persistence.' }
    ]
  },
  {
    version: '3.3.2',
    build: 188,
    date: '2026-08-22',
    title: 'Instant Tab Switching & Memory Caching Engine',
    type: 'patch',
    highlights: [
      'Eliminated tab switching latency for both whiteboard vector data and parsed PDF documents.',
      'Implemented synchronous in-memory state hydration and an LRU document cache.'
    ],
    changes: [
      { type: 'improvement', description: 'Engineered an in-memory state cache for vector strokes and viewport coordinates, eliminating the loading screen when switching between active whiteboard sessions.' },
      { type: 'improvement', description: 'Implemented a background LRU (Least Recently Used) memory cache for parsed PDFDocumentProxy instances, enabling instantaneous visual restoration on PDF tabs.' },
      { type: 'improvement', description: 'Added automatic memory garbage collection to clean up and destroy cached PDF instances when tabs are closed or recent tabs are cleared.' }
    ]
  },
  {
    version: '3.3.1',
    build: 185,
    date: '2026-08-22',
    title: 'Opaque Audio Hotspots & Synchronized PDF Audio Layer',
    type: 'patch',
    highlights: [
      'Synchronized audio overlay DOM transforms directly with the canvas viewport render pipeline to prevent position drift.',
      'Made embedded PDF audio indicator buttons fully opaque with high-contrast backgrounds to mask native PDF annotation stamps.'
    ],
    changes: [
      { type: 'fix', description: 'Synchronized embedded PDF audio indicator overlay DOM transforms directly with the canvas viewport animation loop to keep speaker pins pinned to their PDF page coordinates during continuous scrolling and zooming.' },
      { type: 'improvement', description: 'Updated the embedded PDF audio hotspot indicator to use a solid, high-contrast background (bg-blue-600) to completely mask any visual sound annotations pre-rendered into the PDF.' },
      { type: 'improvement', description: 'Replaced semi-transparent audio icon styling with a crisp, solid white speaker icon (text-white) for high legibility across light and dark themes.' }
    ]
  },
  {
    version: '3.3.0',
    build: 182,
    date: '2026-08-22',
    title: 'PDF Embedded Audio Player & Stream Extractor',
    type: 'minor',
    highlights: [
      'Embedded Audio Stream Extraction: Discover and decode embedded audio attachments (/EmbeddedFile, /FileAttachment, and /Sound streams) from Foxit, Acrobat, and standard PDF documents.',
      'Deflate / Flate Stream Decompression: Fast binary decompression and magic byte MIME detection (MP3, WAV, AAC, M4A, OGG, FLAC) using pako.',
      'Interactive Audio Player HUD: Persistent floating playback controller featuring Play/Pause toggle, time tracking, audio scrubber, volume slider, keyboard shortcut (Spacebar), and page-relative hotspot pins.'
    ],
    changes: [
      { type: 'feature', description: 'Implemented deep PDF audio stream extraction supporting /EmbeddedFile name trees, /EF file streams, and /Sound annotations.' },
      { type: 'feature', description: 'Added AudioPlayerHud component with media promise synchronization, progress scrub bar, volume controls, and spacebar play/pause shortcut.' },
      { type: 'improvement', description: 'Integrated pako zlib/deflate decompression to restore audio streams from compressed PDF objects.' },
      { type: 'fix', description: 'Resolved race condition and AbortError during quick Play/Pause toggling and source cleanup.' }
    ]
  },
  {
    version: '3.2.0',
    build: 171,
    date: '2026-08-20',
    title: 'Minor Version Bump Test',
    type: 'minor',
    highlights: [
      'Executed a minor version bump test as explicitly requested by the user.',
      'Verified synchronization across package.json and the application changelog.'
    ],
    changes: [
      { type: 'improvement', description: 'Updated the package and source version definitions to 3.2.0 for testing purposes.' }
    ]
  },
  {
    version: '3.1.0',
    build: 164,
    date: '2026-08-20',
    title: 'OS Screenshot Pasting, Windows + V Clipboard Manager & Image Ingestion Engine',
    type: 'minor',
    highlights: [
      'Windows + V Clipboard History Ingestion: Seamlessly select and paste historical images directly from the OS-level Windows clipboard manager without conflicting with canvas elements.',
      'OS Screenshot Ingestion: Capture snippets via Windows Snipping Tool (Win+Shift+S) or copy images from any external app and paste directly onto the whiteboard canvas (Ctrl+V) at the mouse cursor.',
      'Conflict-Free SSOT Clipboard Engine: Deterministic payload prioritization separating external OS image history items from internal vector stroke copies and cuts.',
      'Image Placement & Boundary Optimization: Automatic high-DPI sizing, centering at current mouse coordinate, and smooth fallback for plain text and mind map markdown outlines.'
    ],
    changes: [
      { type: 'feature', description: 'Added native OS screenshot pasting support via Ctrl+V and drag-and-drop file ingestion.' },
      { type: 'feature', description: 'Implemented Windows + V clipboard manager historical image paste support with synchronous event inspection.' },
      { type: 'improvement', description: 'Architected conflict-free SSOT clipboard priority separating OS image blobs from internal stroke duplication.' },
      { type: 'improvement', description: 'Enhanced mouse cursor coordinate targeting for pasted images and screenshot elements.' },
      { type: 'fix', description: 'Resolved issue where copying a stroke blocked subsequent historical image pasting from the OS clipboard manager.' }
    ]
  },
  {
    version: '3.0.0',
    build: 154,
    date: '2026-08-20',
    title: 'PDF Document Ingestion, Annotation & Export Engine',
    type: 'major',
    highlights: [
      'Interactive PDF Workspace: Import multi-page PDF documents directly as dedicated board tabs with persistent storage and seamless tab switching.',
      'Canvas Annotation Layer: Draw, highlight, write text, create shapes, and build mind maps directly over PDF pages with synchronized coordinate transformation.',
      'PDF Navigation HUD: Floating navigation controller with page counters, previous/next page hopping, "Fit Page", and "Fit Width" viewport presets.',
      'Roundtrip PDF Export: Export annotated PDFs with vector rendering and embedded metadata for lossless whiteboard annotations restoration.'
    ],
    changes: [
      { type: 'feature', description: 'Implemented native PDF file ingestion supporting drag-and-drop and file selection with IndexedDB caching.' },
      { type: 'feature', description: 'Added dedicated PdfLayer rendering multi-page PDFs continuously beneath canvas strokes and elements.' },
      { type: 'feature', description: 'Created PdfNavigationHud for quick page jumps, fit-to-page, and fit-to-width viewport alignment.' },
      { type: 'feature', description: 'Implemented vector PDF export embedding whiteboard annotation data for roundtrip editing.' },
      { type: 'improvement', description: 'Integrated PDF documents seamlessly into tab management, viewports, and history snapshots.' }
    ]
  },
  {
    version: '2.13.5',
    build: 150,
    date: '2026-08-17',
    title: 'Android Table Tool & Cell Selection Resolution',
    type: 'patch',
    highlights: [
      'Fixed Table Tool on Android by whitelisting single-tap gestures from touch prevention.',
      'Resolved cell selection on touch devices under the Select Tool by triggering cell activation directly on pointer-up taps.'
    ],
    changes: [
      { type: 'fix', description: 'Prevented default event cancellation on single-finger touch sequences when the table tool is active.' },
      { type: 'fix', description: 'Integrated onTableClick handler in handlePointerUp to trigger cell editing directly upon static touch-tap release.' },
      { type: 'improvement', description: 'Allowed standard, browser-synthesized canvas tap/click events to fire cleanly when using the Table Tool on mobile browsers.' }
    ]
  },
  {
    version: '2.13.4',
    build: 149,
    date: '2026-08-17',
    title: 'Mobile Virtual Keyboard Resilience',
    type: 'patch',
    highlights: [
      'Protected mobile focus states by ignoring browser-emulated delayed click/blur events on canvas tap.',
      'Implemented forceBlurTextarea for explicit, intentional text inputs dismissals.'
    ],
    changes: [
      { type: 'fix', description: 'Added a 450ms safety window after text focus to override automatic mobile keyboard dismissals.' },
      { type: 'fix', description: 'Prevented drawing/pointerdown canvas interaction interference when the mindmap tool is active.' },
      { type: 'improvement', description: 'Integrated explicit forceBlurTextarea into pointer handling and tool switching paths.' }
    ]
  },
  {
    version: '2.13.3',
    build: 148,
    date: '2026-08-17',
    title: 'Synchronous Virtual Keyboard Focus',
    type: 'patch',
    highlights: [
      'Enabled synchronous focus on canvas click and mind map node additions to prevent mobile virtual keyboard dismissals.',
      'Eliminated asynchronous setTimeout calls during text editor focus execution.'
    ],
    changes: [
      { type: 'fix', description: 'Fixed mobile virtual keyboard automatically closing immediately after tapping the canvas with the text or mind map tools.' },
      { type: 'improvement', description: 'Made input focus synchronous with the user touch/click gesture to meet mobile browser security requirements for keyboard triggers.' }
    ]
  },
  {
    version: '2.13.2',
    build: 147,
    date: '2026-08-17',
    title: 'Relocated Mind Map Conversion Controls',
    type: 'patch',
    highlights: [
      'Cleaned up the bottom floating HUD further by relocating the "Make Mind Map" option to the right-click context menu.',
      'Kept persistent controls minimal and consolidated actions close to the canvas elements.'
    ],
    changes: [
      { type: 'improvement', description: 'Relocated the "Make Mind Map" option from the bottom HUD properties bar directly to the text element right-click context menu.' }
    ]
  },
  {
    version: '2.13.1',
    build: 146,
    date: '2026-08-17',
    title: 'Streamlined Text Editing Controls',
    type: 'patch',
    highlights: [
      'Cleaned up the bottom HUD to reduce clutter by removing the duplicate "Edit Text" action button.',
      'Added explicit "double-click" shortcut helper labels to the text editing context menu options.'
    ],
    changes: [
      { type: 'improvement', description: 'Removed the "Edit Text" action button from the bottom floating action bar when text or mindmap nodes are selected.' },
      { type: 'improvement', description: 'Integrated a "double-click" shortcut badge next to the Edit Text action in the right-click context menu.' }
    ]
  },
  {
    version: '2.13.0',
    build: 145,
    date: '2026-08-17',
    title: 'Mind Map Interface Consolidation',
    type: 'minor',
    highlights: [
      'Consolidated all floating mindmap action bar options directly into the node right-click context menu.',
      'Removed the floating MindMapActionBar entirely to maximize drawing canvas negative space.'
    ],
    changes: [
      { type: 'feature', description: 'Added mindmap specific context options when right-clicking on a mindmap text node.' },
      { type: 'improvement', description: 'Cleaned up the workspace interface by completely removing the floating MindMapActionBar component.' },
      { type: 'feature', description: 'Integrated dynamic theme checkmarks, add child, add sibling, expand, collapse, and AI Brainstorm triggers.' }
    ]
  },
  {
    version: '2.12.6',
    build: 144,
    date: '2026-08-17',
    title: 'Defer Highlight Bounding Boxes on Drag',
    type: 'patch',
    highlights: [
      'Fluid Drag-to-Move: Unselected elements can now be repositioned cleanly without triggering high-contrast selection highlights or bounding boxes during motion.',
      'Refined Tap Selection: Bounding boxes and highlight outlines are gracefully deferred to pointer release, appearing only upon an intentional tap/click without drag motion.'
    ],
    changes: [
      {
        type: 'improvement',
        description: 'Deferred element selection updates on pointer down for unselected strokes, using temporary snapshot tracking during motion.'
      },
      {
        type: 'fix',
        description: 'Prevented the triggering of bounding box outlines during standard drag interactions on unselected canvas elements.'
      }
    ]
  },
  {
    version: '2.12.5',
    build: 143,
    date: '2026-08-17',
    title: 'Caret Auto-Pan Preference Toggle',
    type: 'patch',
    highlights: [
      'Persistent Auto-Pan Control: Added a toggle preference under Settings > General to enable or disable Caret Auto-Pan on typing.',
      'Disabled by Default: Set the default state of the Caret Auto-Pan option to disabled to ensure a stable canvas viewport out-of-the-box.'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Integrated the enableAutoPan setting into useCaretAutoPan and added a beautiful control switch to the app settings.'
      }
    ]
  },
  {
    version: '2.12.4',
    build: 142,
    date: '2026-08-17',
    title: 'Table Undo/Redo & Focus Loss Commitment',
    type: 'patch',
    highlights: [
      'Structural Undo/Redo Engine: Added support for full table structural transformations, including adding or removing rows/columns and header updates.',
      'Automatic Focus Commitment: Table cell changes now cleanly commit and save to the whiteboard immediately when the cell editor loses focus.'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Enhanced useHistory to support table edits using before/after state snapshots.'
      },
      {
        type: 'feature',
        description: 'Added a blur event handler on table cell edit textareas to automatically commit text changes and close the editor overlay upon focus loss.'
      }
    ]
  },
  {
    version: '2.12.3',
    build: 141,
    date: '2026-08-17',
    title: 'Table Cell Selection Outline Contrast Polish',
    type: 'patch',
    highlights: [
      'Contrast-Matched Selection Borders: The dashed outline around selected table cells now adapts dynamically to match the canvas background color (#F7F7F5 in light mode / #1C1C1E in dark mode).',
      'Distinctive Cell Masking: Drawing the dashed selection outline in the canvas background color creates a distinctive, crisp visual gap pattern over the solid cell grid lines.'
    ],
    changes: [
      {
        type: 'fix',
        description: 'Updated the stroke color of the table focus cell boundary in renderTable to use the canvas background color instead of a grey color, enabling clean cell outline masking.'
      }
    ]
  },
  {
    version: '2.12.2',
    build: 140,
    date: '2026-08-16',
    title: 'Real-Time Spacing-Pushed Text Layouts',
    type: 'patch',
    highlights: [
      'Real-Time Collision Redraws: Sibling text elements on the canvas now dynamically glide out of the way on every keystroke as you type.',
      'DOM-Canvas Coordinate Sync: The editing textarea automatically repositions itself during active typing whenever layout shifts occur.'
    ],
    changes: [
      {
        type: 'fix',
        description: 'Integrated the canvas redraw pipeline directly into the text overlay input event handler to ensure real-time rendering of spacing updates.'
      },
      {
        type: 'improvement',
        description: 'Allowed the active editing overlay to dynamically follow physical shifts caused by layout collision pushback.'
      }
    ]
  },
  {
    version: '2.12.1',
    build: 139,
    date: '2026-08-15',
    title: 'Canvas Zooming & Inertia Pan Fix for Active Text Editor',
    type: 'patch',
    highlights: [
      'Active Text Area Wheel Event Delegation: Intercepting Ctrl / Cmd + mouse scroll inside an active text input now zooms the canvas instead of triggering native browser page zoom.',
      'Smooth Panning Integration: Standard two-finger or mouse wheel scrolling over the editing text area now smoothly pans the whiteboard canvas.',
      'Real-Time Text Box Re-anchoring: Automatically updates the screen position of the active textarea overlay throughout zooming and momentum scrolling.'
    ],
    changes: [
      {
        type: 'fix',
        description: 'Bound non-passive wheel event listener to the active text input overlay element to prevent browser default page zoom during Ctrl/Cmd + wheel actions.'
      },
      {
        type: 'improvement',
        description: 'Synchronized viewport zoom and momentum scroll inertia handling seamlessly between the canvas surface and the text editor overlay.'
      },
      {
        type: 'fix',
        description: 'Invoked repositionTextarea during text overlay wheel gestures to keep the editing box precisely aligned with canvas content.'
      }
    ]
  },
  {
    version: '2.12.0',
    build: 138,
    date: '2026-08-15',
    title: 'Automatic Update Detection & Interactive Action Banners',
    type: 'minor',
    highlights: [
      'Background Update Detection: Automatically monitors for new application releases and service worker cache updates in the background and on window focus.',
      'Floating Update Banner: Displays an interactive top banner prompting you to reload and upgrade seamlessly.',
      'Header Menu & Settings Integration: Live update indicator in the header bar and manual "Check for Updates" control in App Preferences.',
    ],
    changes: [
      {
        type: 'feature',
        description: 'Implemented proactive background update checking with service worker lifecycle listeners (updatefound, waiting, controllerchange).',
      },
      {
        type: 'feature',
        description: 'Created top-floating interactive notification banner allowing one-click instant reload and cache upgrade.',
      },
      {
        type: 'improvement',
        description: 'Added update indicators to the central header bar menu button with a manual "Check for Updates" action item.',
      },
      {
        type: 'improvement',
        description: 'Added Software Version & Updates manager card to General Settings with real-time status and timestamped checks.',
      },
    ],
  },
  {
    version: '2.11.2',
    build: 137,
    date: '2026-08-14',
    title: 'Tab Reordering Settle Animation & Sibling Motion Fix',
    type: 'patch',
    highlights: [
      'Smooth Glide Settle: Dragged tabs now animate fluidly into their target placement slots upon release.',
      'Stable Sibling Motion: Displaced sibling tabs maintain clean placement without redundant bounce or reverse sliding on commit.',
    ],
    changes: [
      {
        type: 'fix',
        description: 'Fixed dragged tab animation so it smoothly glides into its target position on pointer release instead of abruptly freezing and snapping.',
      },
      {
        type: 'fix',
        description: 'Prevented displaced sibling tabs from executing an unwanted reverse transform transition when the DOM commits the new tab order.',
      },
    ],
  },
  {
    version: '2.11.1',
    build: 136,
    date: '2026-08-14',
    title: 'Active Tab Preservation & Pointer-First Tab Renaming',
    type: 'patch',
    highlights: [
      'Active Tab Preservation: Dragging inactive tabs no longer triggers board switching, keeping your active canvas session uninterrupted.',
      'Double-Click to Rename: Double-click any tab title to edit with Enter/Escape support and a clean pointing-hand cursor on hover.',
    ],
    changes: [
      {
        type: 'improvement',
        description: 'Decoupled tab reordering from active tab switching so only deliberate single clicks switch the current board.',
      },
      {
        type: 'improvement',
        description: 'Updated tab labels to display cursor-pointer by default, eliminating accidental typing carets on hover.',
      },
      {
        type: 'feature',
        description: 'Added double-click activation for inline tab renaming with Enter commit and Escape cancellation.',
      },
    ],
  },
  {
    version: '2.11.0',
    build: 135,
    date: '2026-08-14',
    title: 'Chrome-Style Fluid Tab Drag & Rearrangement',
    type: 'minor',
    highlights: [
      'Chrome-Style Tab Rearrangement: Drag and reorder board tabs horizontally with fluid lift shadows, elevation styling, and zero-latency cursor tracking.',
      'Dynamic Sibling Sliding: Neighbor tabs smoothly slide out of the way to preview insertion slots in real time while the Add button is unobtrusively hidden.',
      'High-Contrast Dark Mode & Shortcuts: Fully unified dark/light mode styling for active drag states and quick repositioning via Ctrl+Shift+← / Ctrl+Shift+→.',
    ],
    changes: [
      {
        type: 'feature',
        description: 'Added horizontal tab drag-and-drop reordering with Chrome-like elevation and sibling sliding animations.',
      },
      {
        type: 'feature',
        description: 'Added Ctrl+Shift+ArrowLeft and Ctrl+Shift+ArrowRight keyboard shortcuts for quick tab repositioning.',
      },
      {
        type: 'improvement',
        description: 'Automatically hid the Add New Board button during drag interactions and integrated edge auto-scrolling with IndexedDB persistence.',
      },
      {
        type: 'fix',
        description: 'Fixed dark mode text label contrast and styling consistency during active tab dragging.',
      },
    ],
  },
  {
    version: '2.10.0',
    build: 134,
    date: '2026-08-14',
    title: 'Independent Tab Viewports & Zoom Persistence',
    type: 'minor',
    highlights: [
      'Per-Tab Viewport Memory: Each board tab independently remembers its exact zoom level and pan coordinates.',
      'Durable IndexedDB Persistence: Tab viewports remain intact across tab switches, browser reloads, and PWA restarts.',
    ],
    changes: [
      {
        type: 'feature',
        description: 'Implemented independent zoom level and pan coordinate memory per tab, seamlessly restoring viewport positions upon tab switching.',
      },
      {
        type: 'improvement',
        description: 'Added IndexedDB persistence for tab viewports with automatic lifecycle cleanup upon tab deletion or history purge.',
      },
    ],
  },
  {
    version: '2.9.0',
    build: 133,
    date: '2026-08-14',
    title: 'Quick Export (Ctrl+S) & Customizable Export Defaults',
    type: 'minor',
    highlights: [
      'Quick Export Engine (Ctrl+S / Cmd+S): Instantly export your canvas to high-resolution images with a single keystroke.',
      'Customizable Export Preferences: Configure default file format, resolution (up to 600 DPI), viewport vs. smart-crop area, and light/current theme rendering directly in App Preferences.',
    ],
    changes: [
      {
        type: 'feature',
        description: 'Added global Ctrl+S / Cmd+S shortcut for instant image export with automatic active text commit.',
      },
      {
        type: 'feature',
        description: 'Added dedicated Quick Export tab in Settings Modal to customize default format (JPEG/PNG), resolution (DPI), range (Viewport/Smart-crop), and theme modes.',
      },
      {
        type: 'improvement',
        description: 'Synchronized Import & Export modal to initialize with user-configured export defaults.',
      },
      {
        type: 'improvement',
        description: 'Added Quick Export action to the central header menu and keyboard shortcuts cheat sheet.',
      },
    ],
  },
  {
    version: '2.8.1',
    build: 132,
    date: '2026-08-14',
    title: 'Whiteboard Modals Extraction & Architecture Refactoring',
    type: 'patch',
    highlights: [
      'Modularized Dialogs: Extracted the monolithic dialog and modal rendering subsystem into WhiteboardModals.tsx, reducing Whiteboard.tsx by over 200 lines.',
      'Import & Action Cleanup: Streamlined HUD action handlers and pruned unused icon imports.'
    ],
    changes: [
      {
        type: 'improvement',
        description: 'Extracted WhiteboardModals component covering ExportModal, ShortcutsModal, InstallPwaModal, SettingsModal, ChangelogModal, ClearCanvasModal, and Swatch Menu.',
      },
      {
        type: 'improvement',
        description: 'Pruned unused Lucide icon imports and streamlined bottom HUD action callbacks in Whiteboard.tsx.',
      },
      {
        type: 'fix',
        description: 'Resolved redundant shortcut recording event listeners across modal and whiteboard scopes.',
      },
    ],
  },
  {
    version: '2.8.0',
    build: 131,
    date: '2026-08-13',
    title: 'Core Architecture Modularization & Dark Mode Export Fix',
    type: 'minor',
    highlights: [
      'Modular Architecture Refactoring: Decomposed the monolithic Whiteboard component into specialized, high-performance custom hooks (pointer handling, spring physics, canvas rendering, mind map tree & drag engines, shape drafting, and shortcuts).',
      'Dark Mode Export Fix: Mind map root node backgrounds, card fills, text, and border styling now seamlessly adapt to dark mode palettes when exporting PNG/JPEG images.'
    ],
    changes: [
      {
        type: 'improvement',
        description: 'Major refactor of Whiteboard.tsx into clean, modular hooks for state, rendering, and interaction logic.'
      },
      {
        type: 'fix',
        description: 'Fixed mind map root node background card fill, border color, and text contrast when exporting in dark mode themes.'
      }
    ]
  },
  {
    version: '2.7.1',
    build: 130,
    date: '2026-08-12',
    title: 'Mindmap Release Animation Fix',
    type: 'patch',
    highlights: [
      'Fixed layout pipeline state conflict in redraw() that was suppressing spring animation playback.',
      'Restored smooth damped harmonic spring physics when releasing dragged mindmap nodes.'
    ],
    changes: [
      {
        type: 'fix',
        description: 'Fixed layout pipeline state conflict in redraw() that was suppressing spring animation playback.'
      },
      {
        type: 'fix',
        description: 'Restored smooth damped harmonic spring physics when releasing dragged mindmap nodes.'
      }
    ]
  },
  {
    version: '2.7.0',
    build: 129,
    date: '2026-08-12',
    title: 'Live Text Expansion Pushing & Alt-Key Mind Map Merging',
    type: 'minor',
    highlights: [
      'Live Text Expansion: Bounding boxes and mind map trees update live during text editing, smoothly pushing neighboring nodes in real-time.',
      'Alt-Key Push Bypass: Holding Alt (Option on Mac) while dragging a mind map node temporarily disables collision pushing, allowing easy nesting and merging into other mind maps.'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Added Alt key modifier during dragging to temporarily bypass collision pushing and merge mind maps smoothly.'
      },
      {
        type: 'fix',
        description: 'Synchronized real-time text stroke bounds and collision pushes during active text edit mode.'
      }
    ]
  },
  {
    version: '2.6.0',
    build: 128,
    date: '2026-08-12',
    title: 'Smart Collision Avoidance for Mind Maps & Text',
    type: 'minor',
    highlights: [
      'Mind map trees and standalone text blocks gently repel each other to avoid overlap.',
      'Soft repulsion displacement during active dragging, editing, and node expansion.',
      'Drawing strokes, lines, arrows, and geometric shapes remain free to overlap for annotations.',
      'Configurable toggle under App Preferences & Settings.'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Implemented iterative bounding-box collision detection for mind map trees and text blocks.'
      },
      {
        type: 'feature',
        description: 'Added soft repulsion displacement vectors during active dragging, editing, and node expansion.'
      },
      {
        type: 'improvement',
        description: 'Preserved full overlap capabilities for pen annotations, lines, arrows, and geometric shapes.'
      },
      {
        type: 'feature',
        description: 'Added "Prevent Text & Mind Map Overlap" setting toggle under General settings.'
      }
    ]
  },
  {
    version: '2.5.0',
    build: 127,
    date: '2026-08-12',
    title: 'App Preferences & Centralized Settings',
    type: 'minor',
    highlights: [
      'Added centralized App Preferences & Settings Modal accessible from the main header menu.',
      'Configurable default startup tool preference.',
      'Configurable default mind map visual theme (Color-Coded or Classic Monochrome).',
      'Added custom Google Gemini API Key input field for AI Brainstorm mind map expansion.',
      'Built an extensible Single Source of Truth settings hook with persistent localStorage sync.'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Added centralized App Preferences & Settings Modal accessible from the main header menu.'
      },
      {
        type: 'feature',
        description: 'Configurable default startup tool preference.'
      },
      {
        type: 'feature',
        description: 'Configurable default mind map visual theme (Color-Coded or Classic Monochrome).'
      },
      {
        type: 'feature',
        description: 'Added custom Google Gemini API Key input field for AI Brainstorm mind map expansion.'
      },
      {
        type: 'improvement',
        description: 'Built an extensible Single Source of Truth settings hook with persistent localStorage sync.'
      }
    ]
  },
  {
    version: '2.4.1',
    build: 126,
    date: '2026-08-12',
    title: 'Mind Map Copy/Paste & Duplication Fix',
    type: 'patch',
    highlights: [
      'Fixed mindmap node ID remapping on clipboard paste (Ctrl+V) so pasted mindmap nodes get new unique IDs.',
      'Fixed mindmap node ID remapping during interactive Ctrl/Cmd+drag duplication.',
      'Resolved parent-child connection corruption and duplicate ID collisions when copying or duplicating mindmaps.'
    ],
    changes: [
      {
        type: 'fix',
        description: 'Corrected mindmap node ID lookup during clipboard paste, ensuring parent/child references and tree layouts update properly.'
      },
      {
        type: 'fix',
        description: 'Implemented mindmap node ID remapping for canvas Ctrl/Cmd+drag duplication.'
      }
    ]
  },
  {
    version: '2.4.0',
    build: 125,
    date: '2026-08-12',
    title: 'Line & Arrow Axis Snapping (Alt Key Shortcut)',
    type: 'minor',
    highlights: [
      'Hold Alt while drawing with Line or Arrow tools to snap lines to exact horizontal or vertical axes.',
      'Live preview updates as you press or release Alt mid-drawing.',
      'Added shortcut guide to the Keyboard Shortcuts modal.'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Added Alt key axis snapping for Line and Arrow tools, constraining drawing to exact horizontal and vertical axes.'
      },
      {
        type: 'improvement',
        description: 'Implemented dynamic live preview updates when pressing or releasing the Alt key mid-drawing.'
      },
      {
        type: 'improvement',
        description: 'Updated the Keyboard Shortcuts modal with line and arrow axis snapping guidance.'
      }
    ]
  },
  {
    version: '2.3.3',
    build: 124,
    date: '2026-08-12',
    title: 'Canvas Performance & Viewport Culling Optimizations',
    type: 'patch',
    highlights: [
      'Implemented spatial viewport culling to skip rendering off-screen elements during canvas redraws.',
      'Streamlined event processing and frame-syncing for silky smooth 60+ FPS drawing, panning, and zooming.',
      'Enhanced Changelog modal version strip with scrollable track and Chevron navigation buttons.'
    ],
    changes: [
      {
        type: 'improvement',
        description: 'Implemented viewport culling in Whiteboard.tsx to reduce draw calls when zoomed in or panned.'
      },
      {
        type: 'improvement',
        description: 'Enhanced Changelog modal version strip with scrollable track, wheel support, and auto-centering.'
      },
      {
        type: 'feature',
        description: 'Added left and right Chevron buttons with dynamic scroll boundary state indicators to the Changelog modal.'
      }
    ]
  },
  {
    version: '2.3.2',
    build: 123,
    date: '2026-08-12',
    title: 'Header Dropdown Menu Stacking & Viewport Fix',
    type: 'patch',
    highlights: [
      'Increased header bar container z-index to z-[200] so popover menus render over floating canvas toolbars.',
      'Added max-height limit and vertical scrolling to main dropdown popover for full visibility on shorter viewports.'
    ],
    changes: [
      {
        type: 'fix',
        description: 'Resolved z-index overlap causing the top header dropdown menu to be partially blocked by the bottom toolbar.'
      },
      {
        type: 'improvement',
        description: 'Added max-height constraints and scrollability to central dropdown popover to ensure clean display on all screen heights.'
      }
    ]
  },
  {
    version: '2.3.1',
    build: 122,
    date: '2026-08-12',
    title: 'Top-Left Exit Indicator & Two-Way UI Toggle',
    type: 'patch',
    highlights: [
      'Top-Left Exit Indicator: Added a subtle text button (Show Controls: Shift + H) at the top-left of the viewport whenever controls are hidden. Clicking it instantly restores the interface.',
      'Two-Way Toggle Shortcut: Updated Shift + H handling to cleanly toggle between hidden and visible modes across all states.',
      'Full-Screen Synchronization: The top header tab bar now hides and reveals in sync with the toolbar controls.'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Added a subtle top-left exit indicator button when toolbar controls are hidden, enabling instant interface restoration on click or via Shift+H.'
      },
      {
        type: 'improvement',
        description: 'Updated Shift+H keyboard shortcut handling to cleanly toggle UI controls between hidden and visible states across all states.'
      },
      {
        type: 'improvement',
        description: 'Synchronized top header tab bar hiding and revealing in sync with toolbar controls.'
      }
    ]
  },
  {
    version: '2.3.0',
    build: 121,
    date: '2026-08-10',
    title: 'Interactive Tab Strip Chevron Navigation Controls',
    type: 'minor',
    highlights: [
      'Added smooth left and right chevron scroll controls to the tab strip',
      'Configured hover and touch-activated visibility for scroll buttons'
    ],
    changes: [
      { type: 'feature', description: 'Added left and right chevron scroll buttons to the tab strip that trigger smooth horizontal scrolling.' },
      { type: 'improvement', description: 'Configured chevron controls and top scroll indicator to dynamically appear on hover or touch interactions when overflow scrolling is available.' }
    ]
  },
  {
    version: '2.2.1',
    build: 120,
    date: '2026-08-10',
    title: 'Tab Strip Bottom Border & Active Tab Seamless Merging',
    type: 'patch',
    highlights: [
      'Seamlessly merged active tab into canvas background',
      'Unified tab strip bottom border with canvas color'
    ],
    changes: [
      { type: 'fix', description: 'Updated tab strip bottom border color to match canvas background (#F7F7F5 in light mode / #1C1C1E in dark mode).' },
      { type: 'improvement', description: 'Eliminated bottom line separation under the active tab for a clean, unified visual transition into the whiteboard.' }
    ]
  },
  {
    version: '2.2.0',
    build: 119,
    date: '2026-08-10',
    title: 'Integrated Header Tab Strip & Main Menu Layout',
    type: 'minor',
    highlights: [
      'Header Menu Strip Integration: Main app menu button is now pinned right inside the top tab strip bar',
      'Horizontal Tab Scroll Area: Tab list scrolls horizontally within its own constrained area without overlapping or hiding the menu',
      'Unblocked Canvas Viewport: Floating menu overlay removed from over the whiteboard canvas for clean corner access'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Embedded the central menu button into the top header tab bar on the right side.'
      },
      {
        type: 'improvement',
        description: 'Constrained horizontal tab scrolling strictly to the tab section so tabs never get obscured behind the menu.'
      }
    ]
  },
  {
    version: '2.1.1',
    build: 118,
    date: '2026-08-10',
    title: 'Pencil Tool Single Click Fix',
    type: 'patch',
    highlights: [
      'Pencil Tool Dot Rendering: Single-clicking with the pencil tool now correctly draws a visible dot on the canvas'
    ],
    changes: [
      {
        type: 'fix',
        description: 'Fixed pencil rendering logic so single-click tap gestures draw small dots on the canvas.'
      }
    ]
  },
  {
    version: '2.1.0',
    build: 117,
    date: '2026-08-10',
    title: 'Recently Closed Tabs History & Recovery',
    type: 'minor',
    highlights: [
      'Recent Tabs Submenu: Re-open any of your last 10 closed tabs directly from the central menu',
      'Smart Content Filtering: Only closed tabs containing drawing content are kept in history (empty tabs are ignored)',
      'Relative Time Indicators & One-Click Clear: View when tabs were closed and clear tab history anytime'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Added "Recent Tabs" item in the main menu keeping a history of up to 10 recently closed non-empty tabs with restore capabilities.'
      },
      {
        type: 'improvement',
        description: 'Automatically excludes empty tabs without drawings from history to keep recent tab list clutter-free.'
      },
      {
        type: 'improvement',
        description: 'Provides option to clear closed tabs history and delete associated tab data from storage.'
      }
    ]
  },
  {
    version: '2.0.0',
    build: 116,
    date: '2026-08-10',
    title: 'Multi-Board Workspace Export & Import Backups',
    type: 'major',
    highlights: [
      'Dual JSON Export: Backup active board or consolidate all boards across your workspace',
      'Smart JSON Import: Auto-detect single board or workspace backup files with flexible import modes',
      'Import as New Board Tab: Instantly create dedicated board tabs when importing single board JSON files'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Added "All Boards (Workspace)" JSON export mode in the Import & Export Center to back up all workspace tabs into a single consolidated file.'
      },
      {
        type: 'feature',
        description: 'Implemented smart JSON import detection supporting single board files and workspace backup archives with "Replace Workspace" or "Append as New Tabs" options.'
      },
      {
        type: 'improvement',
        description: 'Added "Import as New Board Tab" mode when importing single board JSON files so existing canvases remain untouched.'
      }
    ]
  },
  {
    version: '1.9.0',
    build: 115,
    date: '2026-08-10',
    title: 'Consolidated Shape Tool Palette & Popover Enhancements',
    type: 'minor',
    highlights: [
      'Photoshop-style consolidated shape tools popover (Rectangle, Circle, Arrow, Line)',
      'Instant popover toggle on shape tool re-click and indicator click',
      'Fixed toolbar overflow clipping and HTML element nesting'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Unified Rectangle, Circle, Arrow, and Line tools into a single extensible Shape sub-tool popover in the main vertical toolbar.'
      },
      {
        type: 'improvement',
        description: 'Added interactive toggle behavior when clicking the active shape tool or its chevron indicator to quickly select shape options.'
      },
      {
        type: 'fix',
        description: 'Resolved toolbar overflow clipping and valid HTML button element nesting for sub-tool menu controls.'
      }
    ]
  },
  {
    version: '1.8.0',
    build: 114,
    date: '2026-08-10',
    title: 'Central App Navigation & Settings Menu',
    type: 'minor',
    highlights: [
      'Introduced a top-right central application dropdown menu to consolidate secondary app utilities and declutter the main canvas UI.',
      'Organized theme modes, keyboard shortcut settings, PWA installation, Farsi/Persian typing toggle, and import/export actions into one minimal menu.'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Added a top-right Central App Menu with quick access to theme settings (Light, Dark, System), keyboard shortcuts panel, app installation, Farsi keyboard toggle, and canvas controls.'
      },
      {
        type: 'improvement',
        description: 'Decluttered the bottom action bar by relocating secondary utility buttons into the top-right central menu.'
      },
      {
        type: 'improvement',
        description: 'Implemented click-outside auto-dismiss behavior on the central menu popover for seamless user interaction.'
      }
    ]
  },
  {
    version: '1.7.1',
    build: 113,
    date: '2026-08-10',
    title: 'Lighter Light Mode Node Background Tint',
    type: 'patch',
    highlights: [
      'Adjusted node background tint opacity in light mode for a cleaner, softer visual appearance.'
    ],
    changes: [
      {
        type: 'improvement',
        description: 'Reduced light mode node background fill tint opacity from 5% (0.05) to 2.5% (0.025) to lighten non-root node appearance.'
      }
    ]
  },
  {
    version: '1.7.0',
    build: 112,
    date: '2026-08-10',
    title: 'Unified Import & Export Center',
    type: 'minor',
    highlights: [
      'Consolidated image export, JSON vector backup, and Mind Map Markdown outline tools into a single streamlined modal.',
      'Updated default export resolution to 300 DPI for high quality sharing and printing.'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Integrated Mind Map Markdown outline export and import directly into the main Import & Export Center modal.'
      },
      {
        type: 'improvement',
        description: 'Set default export DPI setting to 300 DPI across both exporter utility and export dialog UI.'
      },
      {
        type: 'improvement',
        description: 'Removed redundant standalone Markdown buttons from toolbar for a cleaner canvas user interface.'
      }
    ]
  },
  {
    version: '1.6.2',
    build: 111,
    date: '2026-08-10',
    title: 'Default Select Tool on Startup',
    type: 'patch',
    highlights: [
      'Updated the whiteboard initial state to activate the Select tool by default on application launch.'
    ],
    changes: [
      {
        type: 'improvement',
        description: 'Set default tool state to Select (selection cursor) instead of Pan upon loading.'
      }
    ]
  },
  {
    version: '1.6.1',
    build: 110,
    date: '2026-08-10',
    title: 'Minimalist Mindmap Themes & Classic Theme Fix',
    type: 'patch',
    highlights: [
      'Streamlined mindmap themes down to Color-coded (Default) and Classic Monochrome.',
      'Fixed Classic Monochrome theme toggle by persisting theme state and adapting text/connector styling for light and dark modes.',
      'Ensured newly added child and sibling nodes inherit parent theme behavior automatically.'
    ],
    changes: [
      {
        type: 'improvement',
        description: 'Simplified mindmap theme dropdown menu to Color-coded and Classic Monochrome options.'
      },
      {
        type: 'fix',
        description: 'Resolved Classic Monochrome theme rendering bug by enforcing theme state, dark-mode text legibility, and neutral line/border styling.'
      },
      {
        type: 'improvement',
        description: 'Configured new node creation routines to inherit active mindmap theme parameters.'
      }
    ]
  },
  {
    version: '1.6.0',
    build: 109,
    date: '2026-08-10',
    title: 'Mindmap Hierarchy Spacing & Visual Section Separation',
    type: 'minor',
    highlights: [
      'Added hierarchy-aware horizontal and vertical gaps with extra cushion space between expanded sibling subtrees.',
      'Auto-assigned distinct branch colors for main top-level branches and inherited them down child trees.',
      'Added subtle tinted background fills and left accent indicators to clarify mindmap sections.'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Implemented hierarchy-dependent vertical/horizontal spacing and subtree cushion margins in mindmap layout.'
      },
      {
        type: 'feature',
        description: 'Added automatic branch color inheritance for top-level mindmap branches.'
      },
      {
        type: 'improvement',
        description: 'Enhanced mindmap node cards with soft tinted fills and left accent indicators for section framing.'
      }
    ]
  },
  {
    version: '1.5.3',
    build: 108,
    date: '2026-08-08',
    title: 'Text Area Line Breaks & Shift+Enter Handling',
    type: 'patch',
    highlights: [
      'Allowed Shift+Enter to create line breaks in text nodes without committing edit mode.',
    ],
    changes: [
      {
        type: 'improvement',
        description: 'Removed shortcut intercepting Shift+Enter in text overlay, permitting multi-line text input.',
      },
    ],
  },
  {
    version: '1.5.2',
    build: 107,
    date: '2026-08-08',
    title: 'Tab Bar Scroll & Canvas Text Alignment Improvements',
    type: 'patch',
    highlights: [
      'Added horizontal scrolling and wheel navigation for tab bar overflow.',
      'Auto-scroll to keep active tabs and the add-board (+) button in view.',
      'Fixed text tool overlay alignment relative to the whiteboard canvas.',
    ],
    changes: [
      {
        type: 'fix',
        description: 'Positioned text editor backdrop and input overlay relative to the canvas container to remove vertical shift caused by top bars.',
      },
      {
        type: 'improvement',
        description: 'Added horizontal scrollbar, mouse wheel scroll conversion, and automatic focus scrolling for board tabs.',
      },
      {
        type: 'fix',
        description: 'Ensured the add-board (+) button automatically scrolls into view when creating new tabs.',
      },
    ],
  },
  {
    version: '1.5.1',
    build: 106,
    date: '2026-08-08',
    title: 'Selection Deletion Fix for Mixed Canvas Elements',
    type: 'patch',
    highlights: [
      'Fixed issue where pressing Delete on a selection containing both mind maps and other shapes/strokes only deleted mind map nodes'
    ],
    changes: [
      {
        type: 'fix',
        description: 'Updated selection deletion handler to remove all selected shapes, strokes, and mind map nodes together in a single action.'
      }
    ]
  },
  {
    version: '1.5.0',
    build: 105,
    date: '2026-08-08',
    title: 'Pencil Tool Middle-Click Line Shortcut',
    type: 'minor',
    highlights: [
      'Removed middle mouse button panning to reserve it for temporary tool switching',
      'Hold middle mouse button while in Pencil mode to temporarily draw straight lines'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Added press-and-hold middle-click shortcut while using Pencil tool to quickly draw straight lines.'
      },
      {
        type: 'improvement',
        description: 'Disabled middle-click panning across the canvas (right-click and spacebar panning remain available).'
      }
    ]
  },
  {
    version: '1.4.3',
    build: 104,
    date: '2026-08-08',
    title: 'Undo Support for Text to Mind Map Conversion',
    type: 'patch',
    highlights: [
      'Full undo/redo stack support when converting text to mind map using Tab key'
    ],
    changes: [
      {
        type: 'fix',
        description: 'Captured stroke state snapshot prior to text-to-mindmap conversion on Tab key, allowing full state restoration with Undo (Ctrl+Z).'
      }
    ],
  },
  {
    version: '1.4.2',
    build: 103,
    date: '2026-08-08',
    title: 'Text to Mind Map Conversion via Tab',
    type: 'patch',
    highlights: [
      'Convert text elements directly into Mind Map root nodes by pressing Tab while typing.'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Pressing Tab while typing in a text element immediately converts it into a Mind Map root node and spawns a child node for editing.'
      },
      {
        type: 'fix',
        description: 'Fixed Tab key behavior during initial text element creation so it converts text to mind map seamlessly without requiring a commit first.'
      },
      {
        type: 'improvement',
        description: 'Added Mind Map keyboard shortcuts (Tab, Shift+Tab, Enter) to the Keyboard Shortcuts help modal.'
      }
    ],
  },
  {
    version: '1.4.1',
    build: 102,
    date: '2026-08-08',
    title: 'Prefilled Mind Map Text Selection',
    type: 'patch',
    highlights: [
      'Automatically selects prefilled "Central Idea" text upon mind map root node creation for instant editing.'
    ],
    changes: [
      {
        type: 'improvement',
        description: 'Selected prefilled "Central Idea" text automatically on mind map root initialization.'
      }
    ]
  },
  {
    version: '1.4.0',
    build: 101,
    date: '2026-08-06',
    title: 'Build Number Integration',
    type: 'minor',
    highlights: [
      'Added unobtrusive build number display to the Version History modal.',
      'Configured build counter system starting at Build 100 with automatic versioning support.'
    ],
    changes: [
      {
        type: 'feature',
        description: 'Displayed build numbers in the Version History modal following the format "v1.4.0 · Build 101".'
      },
      {
        type: 'improvement',
        description: 'Added build field to release metadata and changelog data model.'
      }
    ]
  },
  {
    version: '1.3.0',
    build: 100,
    date: '2026-08-06',
    title: 'Tool Color Defaults & Modifier Support',
    type: 'minor',
    highlights: [
      'Standardized default color behavior across Line, Rectangle, Circle, Arrow, and Mindmap tools to adapt to Light/Dark modes',
      'Extended Shift (Red) and Ctrl/Cmd (Green) modifier color overrides to Line and Arrow tools'
    ],
    changes: [
      { type: 'feature', description: 'Updated Line, Rectangle, Circle, Arrow, and Mindmap tools to use theme-aware default colors (#1A1A1A light / #F0F0EE dark)' },
      { type: 'feature', description: 'Added Shift and Ctrl/Cmd color modifier support for Line and Arrow tools during preview, drawing, and keypress events' }
    ]
  },
  {
    version: '1.2.0',
    build: 99,
    date: '2026-08-06',
    title: 'Text Tool Auto-Panning',
    type: 'minor',
    highlights: [
      'Added intelligent auto-panning when typing text near canvas viewport edges',
      'Smooth animated pan transition keeps the active typing caret comfortably visible',
      'Supports horizontal (LTR & RTL) and vertical (bottom edge) auto-panning'
    ],
    changes: [
      { type: 'feature', description: 'Auto-pan canvas by 25% of viewport width/height when caret reaches 5% edge threshold' },
      { type: 'improvement', description: 'Smooth animated viewport re-centering using requestAnimationFrame lerp transition' },
      { type: 'improvement', description: 'Automatic cancellation of auto-pan animations upon user pan interaction' }
    ]
  },
  {
    version: '1.1.1',
    build: 98,
    date: '2026-08-06',
    title: 'Mind Map Subtree Collapse Fix',
    type: 'patch',
    highlights: [
      'Fixed mind map child node visibility when collapsing a branch',
      'Prevented collapsed children from floating as loose text elements or being draggable/selectable',
      'Excluded collapsed subtrees from canvas image exports'
    ],
    changes: [
      { type: 'fix', description: 'Recursively hide child and descendant nodes when a mind map parent node is collapsed' },
      { type: 'fix', description: 'Prevent hit-testing, dragging, and marquee selecting on hidden collapsed mind map nodes' },
      { type: 'fix', description: 'Exclude hidden collapsed nodes from canvas image exports' }
    ]
  },
  {
    version: '1.1.0',
    build: 97,
    date: '2026-08-06',
    title: 'Semantic Versioning & Update Notifications',
    type: 'minor',
    highlights: [
      'Implemented semantic versioning (v1.1.0) with automated version tracking',
      'Interactive Whats New notification banner & release history modal',
      'Persistent version state tracking in local storage'
    ],
    changes: [
      { type: 'feature', description: 'Added semantic versioning system & changelog modal' },
      { type: 'feature', description: 'Automatic notification popup on app version upgrades' },
      { type: 'improvement', description: 'Interactive version badge in top toolbar for quick access to release notes' },
      { type: 'fix', description: 'Version state persistence ensures notifications are shown only once per release' }
    ]
  },
  {
    version: '1.0.0',
    build: 96,
    date: '2026-08-01',
    title: 'Initial Release - Interactive Canvas & Mind Maps',
    type: 'major',
    highlights: [
      'Interactive whiteboard canvas with pencil, shapes, and dual Persian/English typing',
      'Interactive Mind Mapping with AI brainstorming capabilities',
      'High-resolution PNG/JPEG exporter with auto-cropping'
    ],
    changes: [
      { type: 'feature', description: 'Vector drawing engine with pencil, rectangle, circle, line, and arrow tools' },
      { type: 'feature', description: 'Mind mapping engine with hierarchical nodes, themes, and AI auto-expansion' },
      { type: 'feature', description: 'Persian/English dual soft-keyboard and right-to-left typing support' },
      { type: 'feature', description: 'PNG/JPEG export with precise bounds cropping and theme selection' },
      { type: 'feature', description: 'PWA offline support and customizable keyboard shortcuts' }
    ]
  }
];

export function isNewVersionAvailable(lastSeenVersion: string | null): boolean {
  if (!lastSeenVersion) return true;
  return lastSeenVersion !== CURRENT_VERSION;
}

export function isNewBuildAvailable(lastSeenBuild: number | null): boolean {
  if (lastSeenBuild === null || lastSeenBuild === undefined) return true;
  return lastSeenBuild !== CURRENT_BUILD;
}
