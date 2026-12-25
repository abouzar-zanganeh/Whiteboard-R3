import type { ChangelogRelease } from '../../version';

export const CHANGELOG_ARCHIVE_04: ChangelogRelease[] = [
  {
    "version": "3.9.1",
    "build": 269,
    "date": "2026-09-18",
    "title": "Audio & Video Player A–B Loop Clearing Parity",
    "type": "patch",
    "highlights": [
      "Brought full shortcut parity to the Audio Player HUD with the addition of the Backslash (\\) clear-loop hotkey.",
      "Documented the Audio Player A–B loop clearing shortcut in the Shortcuts reference modal."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Added Backslash (\\) keyboard event handler to AudioPlayerHud to clear A–B repeat boundaries."
      },
      {
        "type": "improvement",
        "description": "Updated ShortcutsModal with the audio-clear-loop (\\) reference entry under the Audio Player section."
      }
    ]
  },
  {
    "version": "3.9.0",
    "build": 267,
    "date": "2026-09-18",
    "title": "Video Player HUD A–B Repeat & Interval Looping",
    "type": "minor",
    "highlights": [
      "Introduced full A–B Repeat interval looping for the dedicated Video Player HUD.",
      "Added scrubber track loop range highlights, pin markers, and one-click loop reset controls.",
      "Integrated standard bracket shortcuts ([, ], \\) with visual feedback toasts."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added Point A and Point B loop controls and automatic boundary wrapping to VideoPlayerHud."
      },
      {
        "type": "improvement",
        "description": "Added timeline loop band visualization and keyframe pin alignment."
      },
      {
        "type": "improvement",
        "description": "Documented video A–B repeat shortcuts in the Shortcuts reference modal."
      }
    ]
  },
  {
    "version": "3.8.1",
    "build": 255,
    "date": "2026-09-05",
    "title": "Maintenance Release & Video Player Runtime Verification",
    "type": "patch",
    "highlights": [
      "Verified Video Player integration and automated release pipeline validation.",
      "Ensured seamless version synchronization and changelog integrity."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Validated version bump mechanism and automated release state consistency across runtime manifests."
      },
      {
        "type": "fix",
        "description": "Confirmed changelog ordering and build tracking alignment."
      }
    ]
  },
  {
    "version": "3.8.0",
    "build": 254,
    "date": "2026-09-05",
    "title": "Dedicated Video Whiteboard Tab & Hybrid Annotation Player (First Edition)",
    "type": "minor",
    "highlights": [
      "Introduced dedicated Video whiteboard tabs with full infinite canvas pan & zoom synchronization at 60 FPS.",
      "Implemented Hybrid annotation overlay supporting drawing, text notes, and shapes directly over playing or paused video.",
      "Added timestamped keyframe bookmarks drawer with instant seek and timeline indicators.",
      "Added support for both local file uploads (IndexedDB-backed) and remote direct video URLs with presets.",
      "Added one-click annotated video frame PNG snapshot compositing and export."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Created dedicated Video whiteboard tab workspace with world-space aspect-ratio locked video background rendering."
      },
      {
        "type": "feature",
        "description": "Built floating Video Player Control HUD with smooth timeline scrubbing, speed presets, volume controls, and keyframe markers."
      },
      {
        "type": "feature",
        "description": "Added keyframe bookmarking system allowing users to save timecodes and instantly jump to marked video moments."
      },
      {
        "type": "feature",
        "description": "Implemented auto-pause on drawing so markup can be placed immediately without losing frame position."
      },
      {
        "type": "feature",
        "description": "Added Open Video modal supporting local file ingestion (MP4, WebM, MOV, MKV) and direct remote video URLs."
      },
      {
        "type": "feature",
        "description": "Added high-resolution composite snapshot export combining current video frame with canvas strokes to PNG."
      }
    ]
  },
  {
    "version": "3.7.3",
    "build": 252,
    "date": "2026-09-05",
    "title": "Fluid 60 FPS Audio Playhead & Waveform Animation",
    "type": "patch",
    "highlights": [
      "Replaced 4 Hz browser-throttled playhead updates with a dedicated 60/120 FPS requestAnimationFrame render loop.",
      "Removed CSS transition delays causing stuttered progression across the HUD scrubber and waveform strip.",
      "Introduced GPU-accelerated offscreen canvas waveform blitting for fluid real-time audio scrubbing."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Eliminated playhead stutter and jumpy progression in the Audio Player HUD scrubber and Waveform visualizer."
      },
      {
        "type": "improvement",
        "description": "Implemented GPU offscreen canvas caching and subpixel needle tracking at native display refresh rates without React reconciliation overhead."
      }
    ]
  },
  {
    "version": "3.7.2",
    "build": 248,
    "date": "2026-09-05",
    "title": "Bit-Exact MP3 Decoding & Silence Preservation",
    "type": "patch",
    "highlights": [
      "Integrated reference WebAssembly mpg123 MPEG decoding engine to eliminate browser-level pause condensing.",
      "Full wall-clock duration preservation for voice recordings with natural silences and speech pauses.",
      "In-memory transcoding of decoded multi-channel PCM to uncompressed 16-bit linear WAV for playback."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Resolved an issue where Chromium native decodeAudioData condensed silent pauses in speech recordings, causing voice notes to play shorter than their real duration."
      },
      {
        "type": "improvement",
        "description": "Added in-memory WebAssembly mpg123-decoder pipeline to produce sample-accurate 16-bit linear PCM WAV playback streams with accurate second tracking."
      },
      {
        "type": "improvement",
        "description": "Synchronized waveform visualizer peak extraction with the exact uncompressed sample timeline."
      }
    ]
  },
  {
    "version": "3.7.1",
    "build": 246,
    "date": "2026-09-04",
    "title": "High-Resolution Canvas Audio Waveform Visualizer",
    "type": "patch",
    "highlights": [
      "Replaced discrete 100-bar DOM waveform with a high-density 800-bin continuous Canvas envelope.",
      "Added DPI-aware canvas scaling for crisp, studio-grade transient visualization on Retina/HiDPI displays.",
      "Implemented dual-pass rendering with progress-clipped active gradient fill and dynamic A-B repeat shading."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Upgraded getAudioPeaks extraction to 800 high-resolution bins with dynamic spike preservation."
      },
      {
        "type": "feature",
        "description": "Implemented hardware-accelerated Canvas waveform rendering with devicePixelRatio scaling in AudioWaveform."
      },
      {
        "type": "improvement",
        "description": "Added center baseline guide and responsive ResizeObserver canvas redraws."
      }
    ]
  },
  {
    "version": "3.7.0",
    "build": 244,
    "date": "2026-09-04",
    "title": "Mind Map Presentation Mode: Floating Focus & Progressive Disclosure",
    "type": "minor",
    "highlights": [
      "Interactive Presentation Mode with progressive branch disclosure, smoothly revealing topics step-by-step.",
      "Harmonic floating / levitation animation on the focused node to draw audience attention naturally.",
      "Dynamic viewport framing and lossless mind map branch state restoration upon exiting presentation."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added progressive disclosure branch reveal to useMindMapPresentation, keeping unvisited subtrees collapsed until reached in the presentation flow."
      },
      {
        "type": "feature",
        "description": "Implemented harmonic floating levitation (vertical sine-wave oscillation) on active presentation nodes during canvas render passes."
      },
      {
        "type": "improvement",
        "description": "Added continuous animation frame loop during presentation mode with automatic teardown when exiting."
      },
      {
        "type": "improvement",
        "description": "Added automatic full-tree reveal on final overview summary slides with snapshot-based state restoration upon exit."
      }
    ]
  },
  {
    "version": "3.6.2",
    "build": 237,
    "date": "2026-09-04",
    "title": "Direct Client-Side Gemini Brainstorming & API Key Dialog",
    "type": "patch",
    "highlights": [
      "Switched AI Brainstorming to pure direct browser-to-Google Gemini REST API calls, eliminating 60s gateway/server timeouts on static hosts.",
      "Introduced an interactive API Key Prompt modal with a direct link to Google AI Studio whenever an API key is required.",
      "Streamlined brainstorming execution to automatically save the entered key and trigger subtopic generation on the selected node in a single action."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Replaced local /api/ server proxy calls with direct client-to-Google Gemini API requests in useAiMindMap for instant 1–2s responses."
      },
      {
        "type": "feature",
        "description": "Added AiApiKeyPromptModal with direct link to Google AI Studio (aistudio.google.com/app/apikey) and immediate Save & Brainstorm action."
      },
      {
        "type": "improvement",
        "description": "Updated Settings > AI description clarifying direct browser-to-Google communication without intermediary server requirements."
      }
    ]
  },
  {
    "version": "3.6.1",
    "build": 234,
    "date": "2026-09-02",
    "title": "Scrubbable Audio Waveform Visualizer & HUD Toggle",
    "type": "patch",
    "highlights": [
      "Added a toggleable, scrubbable audio waveform visualizer drawer positioned directly beneath the floating Player HUD (off by default).",
      "Integrated Web Audio peak analysis with cached decimation and real-time bi-color progress tracking.",
      "Rendered A–B loop boundary indicators and hover timestamp tooltips over the waveform canvas."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added scrubbable audio waveform drawer component directly attached beneath the AudioPlayerHud."
      },
      {
        "type": "feature",
        "description": "Added dedicated HUD toolbar toggle button with AudioLines icon to expand/collapse the waveform visualizer (default off)."
      },
      {
        "type": "improvement",
        "description": "Integrated Web Audio API peak analysis with amplitude decimation and in-memory caching keyed by attachment ID."
      },
      {
        "type": "improvement",
        "description": "Rendered A–B loop boundary regions and hover time preview tooltips with pointer capture seeking on the waveform."
      }
    ]
  },
  {
    "version": "3.6.0",
    "build": 232,
    "date": "2026-09-02",
    "title": "Smart File Open (Ctrl+O) & External Audio Player for All Tabs",
    "type": "minor",
    "highlights": [
      "Introduced a global Smart Open dispatcher (Ctrl+O / Cmd+O) that intelligently discriminates between PDF documents, audio files, and images.",
      "Enabled manual loading and playback of local audio files across any active tab (PDF or canvas) with waveform scrubbing and A-B repeat looping.",
      "Unified drag-and-drop ingestion on the whiteboard canvas to open dropped PDFs or play dropped audio tracks alongside images."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added global Ctrl+O / Cmd+O shortcut and header menu action with smart type detection for PDF, audio, and image files."
      },
      {
        "type": "feature",
        "description": "Enabled loading local audio tracks onto canvas or PDF tabs with session persistence and AudioPlayerHud integration."
      },
      {
        "type": "improvement",
        "description": "Expanded canvas drag-and-drop ingestion to support direct dropping of PDF files and audio tracks."
      },
      {
        "type": "improvement",
        "description": "Added automatic tab cleanup for custom audio records in IndexedDB upon tab closure."
      }
    ]
  },
  {
    "version": "3.5.3",
    "build": 229,
    "date": "2026-09-02",
    "title": "PDF Audio Player Persistence during Hide Toolbar Controls",
    "type": "patch",
    "highlights": [
      "Excluded the PDF Audio Player HUD from the Hide Toolbar Controls state to maintain playback control during distraction-free viewing.",
      "Decoupled AudioPlayerHud from the global UI visibility flag while keeping PDF page navigation HUD hidden with other toolbar controls."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Excluded the PDF Audio Player HUD from Hide Toolbar Controls so playback, scrubbing, and audio controls remain accessible."
      },
      {
        "type": "fix",
        "description": "Decoupled AudioPlayerHud from the uiVisible state condition while preserving hide-toolbar behavior for PdfNavigationHud."
      }
    ]
  },
  {
    "version": "3.5.2",
    "build": 228,
    "date": "2026-09-02",
    "title": "Viewport Undo History for Autopanning",
    "type": "patch",
    "highlights": [
      "Registered pre-autopanning viewport waypoints onto the dedicated viewport undo/redo history stack.",
      "Added transactional settle commits for text caret auto-pan during active typing bursts and textarea blur.",
      "Captured initial camera waypoints during selection edge-drag autopanning and committed upon pointer release.",
      "Synchronized HUD coordinates and minimap indicators during programmatic viewport animations."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Resolved bug where text caret auto-panning did not register previous viewport states on the viewport undo stack."
      },
      {
        "type": "fix",
        "description": "Captured pre-scroll viewport waypoints during selection edge-dragging to enable viewport undo (S key)."
      },
      {
        "type": "improvement",
        "description": "Added debounced settle commit and blur handlers to aggregate multi-line typing auto-pans into single undo steps."
      },
      {
        "type": "improvement",
        "description": "Dispatched viewport change notifications during programmatic panning loops to keep HUD and minimap indicators synchronized."
      }
    ]
  },
  {
    "version": "3.5.1",
    "build": 221,
    "date": "2026-08-29",
    "title": "UI & UX Improvements",
    "type": "patch",
    "highlights": [
      "Fixed an issue where the canvas would incorrectly auto-pan when entering editing mode on overflowing text elements.",
      "Reworked caret auto-panning to calculate precise distances, ensuring smooth single-step recovery of off-screen text.",
      "Ensured auto-panning tracks the caret continuously during rapid, held-key typing bursts."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Fixed an issue where the canvas would incorrectly auto-pan when entering editing mode on overflowing text elements."
      },
      {
        "type": "improvement",
        "description": "Reworked caret auto-panning to calculate precise distances, ensuring smooth single-step recovery of off-screen text."
      },
      {
        "type": "fix",
        "description": "Ensured auto-panning tracks the caret continuously during rapid, held-key typing bursts."
      }
    ]
  },
  {
    "version": "3.5.0",
    "build": 214,
    "date": "2026-08-29",
    "title": "Dedicated Font Size System & Active Text Editing HUD Synchronization",
    "type": "minor",
    "highlights": [
      "Decoupled text element font sizing from stroke width across drawing tools and shapes.",
      "Added dedicated typography stepper controls, direct numeric input, and preset dropdown scale to the Bottom HUD.",
      "Synchronized HUD typography controls with active textarea editing states the moment a text element is spawned or selected."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Introduced independent fontSize property on TextStroke elements with standard point/pixel scales."
      },
      {
        "type": "feature",
        "description": "Added typography control module in the Bottom HUD with decrement/increment steppers, direct value input, and preset selection popover."
      },
      {
        "type": "improvement",
        "description": "Dynamically adapted Bottom HUD to display font size controls during active text creation and text editing states."
      },
      {
        "type": "fix",
        "description": "Resolved an issue where spawning a text area switched the active tool to Pan and hid font size controls before committing."
      }
    ]
  },
  {
    "version": "3.4.1",
    "build": 203,
    "date": "2026-08-28",
    "title": "Automatic Initial Fit-to-Page for PDF Documents",
    "type": "patch",
    "highlights": [
      "Configured automatic Fit-to-Page viewport framing on initial PDF document loading.",
      "Unified PDF centering and scale calculation between document initialization and the top navigation HUD controls.",
      "Fixed cursor-centered world coordinate calculations for marquee zoom single-click interactions."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Engineered automatic Fit-to-Page viewport framing upon loading a PDF document when no prior custom camera state is saved for the tab."
      },
      {
        "type": "improvement",
        "description": "Consolidated Fit-Page and Fit-Width viewport logic into unified, single-source-of-truth handlers shared by the top PDF navigation HUD and document lifecycle."
      },
      {
        "type": "fix",
        "description": "Resolved unassigned screen-to-world position references in pointer handler click-to-zoom actions."
      }
    ]
  },
  {
    "version": "3.4.0",
    "build": 201,
    "date": "2026-08-28",
    "title": "Marquee Zoom Tool & Viewport Navigation History",
    "type": "minor",
    "highlights": [
      "Introduced dedicated Marquee Zoom Tool (Z shortcut) with interactive box framing and single-click zoom scaling.",
      "Implemented Viewport Navigation History stack with S (Undo Viewport) and Shift+S (Redo Viewport) shortcuts.",
      "Integrated intelligent settle-based checkpoints for wheel scrolling, trackpad navigation, and pan gestures."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added dedicated Marquee Zoom tool (keyboard shortcut Z) allowing users to drag a bounding box to smoothly frame and focus any canvas or PDF region."
      },
      {
        "type": "feature",
        "description": "Supported single-click zoom-in (and Alt+click zoom-out) centered directly around the cursor with custom magnifying glass cursors."
      },
      {
        "type": "feature",
        "description": "Engineered a 50-state Viewport Navigation History stack with S (Undo Viewport) and Shift+S (Redo Viewport) for easy camera navigation backtracking."
      },
      {
        "type": "improvement",
        "description": "Implemented idle settle-based history tracking for mouse wheel scrolling, trackpad two-finger scrolling, and Spacebar / Middle-click drag-panning."
      },
      {
        "type": "improvement",
        "description": "Added automatic camera state registration on multi-touch pinch-to-zoom gestures, PDF bookmark jumps, and Reset to 100% (0) actions."
      },
      {
        "type": "fix",
        "description": "Fixed missing viewport animation cancellation and hook imports during dynamic viewport transitions."
      }
    ]
  },
  {
    "version": "3.3.4",
    "build": 196,
    "date": "2026-08-27",
    "title": "Audio Player HUD Single-Strip & Layout Optimization",
    "type": "patch",
    "highlights": [
      "Streamlined the Audio Player HUD into an ultra-slim single-row floating bar, maximizing canvas and document visibility.",
      "Resolved visual boundary overflow when setting A–B repeat timestamps and active loop controls."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Streamlined the Audio Player HUD into a compact single-row floating bar, removing redundant helper rows while retaining full keyboard shortcut discoverability via tooltips."
      },
      {
        "type": "fix",
        "description": "Resolved control overflow and clipping by introducing dynamic card width expansion and an elastic scrubber buffer when A–B loop timestamps and Clear Loop controls are active."
      },
      {
        "type": "improvement",
        "description": "Optimized touch-target spacing and padding across playback controls and volume sliders for balanced responsiveness."
      }
    ]
  },
  {
    "version": "3.3.3",
    "build": 190,
    "date": "2026-08-22",
    "title": "Tab-Scoped PDF Audio Session Restoration",
    "type": "patch",
    "highlights": [
      "Preserved PDF audio attachment playback position and volume across tab switching.",
      "Added dual-tier in-memory and IndexedDB media state synchronization."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Engineered tab-scoped audio session tracking to automatically restore the Audio Player HUD and exact playhead position when navigating back to a PDF tab."
      },
      {
        "type": "improvement",
        "description": "Implemented dual-tier caching (in-memory Map with background IndexedDB persistence) for instantaneous media restoration without blocking the UI."
      },
      {
        "type": "improvement",
        "description": "Linked audio session cleanup routines into tab deletion and recent tabs purge workflows to prevent stale session persistence."
      }
    ]
  },
  {
    "version": "3.3.2",
    "build": 188,
    "date": "2026-08-22",
    "title": "Instant Tab Switching & Memory Caching Engine",
    "type": "patch",
    "highlights": [
      "Eliminated tab switching latency for both whiteboard vector data and parsed PDF documents.",
      "Implemented synchronous in-memory state hydration and an LRU document cache."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Engineered an in-memory state cache for vector strokes and viewport coordinates, eliminating the loading screen when switching between active whiteboard sessions."
      },
      {
        "type": "improvement",
        "description": "Implemented a background LRU (Least Recently Used) memory cache for parsed PDFDocumentProxy instances, enabling instantaneous visual restoration on PDF tabs."
      },
      {
        "type": "improvement",
        "description": "Added automatic memory garbage collection to clean up and destroy cached PDF instances when tabs are closed or recent tabs are cleared."
      }
    ]
  }
];
