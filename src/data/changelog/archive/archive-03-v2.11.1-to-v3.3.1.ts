import type { ChangelogRelease } from '../../version';

export const CHANGELOG_ARCHIVE_03: ChangelogRelease[] = [
  {
    "version": "3.3.1",
    "build": 185,
    "date": "2026-08-22",
    "title": "Opaque Audio Hotspots & Synchronized PDF Audio Layer",
    "type": "patch",
    "highlights": [
      "Synchronized audio overlay DOM transforms directly with the canvas viewport render pipeline to prevent position drift.",
      "Made embedded PDF audio indicator buttons fully opaque with high-contrast backgrounds to mask native PDF annotation stamps."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Synchronized embedded PDF audio indicator overlay DOM transforms directly with the canvas viewport animation loop to keep speaker pins pinned to their PDF page coordinates during continuous scrolling and zooming."
      },
      {
        "type": "improvement",
        "description": "Updated the embedded PDF audio hotspot indicator to use a solid, high-contrast background (bg-blue-600) to completely mask any visual sound annotations pre-rendered into the PDF."
      },
      {
        "type": "improvement",
        "description": "Replaced semi-transparent audio icon styling with a crisp, solid white speaker icon (text-white) for high legibility across light and dark themes."
      }
    ]
  },
  {
    "version": "3.3.0",
    "build": 182,
    "date": "2026-08-22",
    "title": "PDF Embedded Audio Player & Stream Extractor",
    "type": "minor",
    "highlights": [
      "Embedded Audio Stream Extraction: Discover and decode embedded audio attachments (/EmbeddedFile, /FileAttachment, and /Sound streams) from Foxit, Acrobat, and standard PDF documents.",
      "Deflate / Flate Stream Decompression: Fast binary decompression and magic byte MIME detection (MP3, WAV, AAC, M4A, OGG, FLAC) using pako.",
      "Interactive Audio Player HUD: Persistent floating playback controller featuring Play/Pause toggle, time tracking, audio scrubber, volume slider, keyboard shortcut (Spacebar), and page-relative hotspot pins."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Implemented deep PDF audio stream extraction supporting /EmbeddedFile name trees, /EF file streams, and /Sound annotations."
      },
      {
        "type": "feature",
        "description": "Added AudioPlayerHud component with media promise synchronization, progress scrub bar, volume controls, and spacebar play/pause shortcut."
      },
      {
        "type": "improvement",
        "description": "Integrated pako zlib/deflate decompression to restore audio streams from compressed PDF objects."
      },
      {
        "type": "fix",
        "description": "Resolved race condition and AbortError during quick Play/Pause toggling and source cleanup."
      }
    ]
  },
  {
    "version": "3.2.0",
    "build": 171,
    "date": "2026-08-20",
    "title": "Minor Version Bump Test",
    "type": "minor",
    "highlights": [
      "Executed a minor version bump test as explicitly requested by the user.",
      "Verified synchronization across package.json and the application changelog."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Updated the package and source version definitions to 3.2.0 for testing purposes."
      }
    ]
  },
  {
    "version": "3.1.0",
    "build": 164,
    "date": "2026-08-20",
    "title": "OS Screenshot Pasting, Windows + V Clipboard Manager & Image Ingestion Engine",
    "type": "minor",
    "highlights": [
      "Windows + V Clipboard History Ingestion: Seamlessly select and paste historical images directly from the OS-level Windows clipboard manager without conflicting with canvas elements.",
      "OS Screenshot Ingestion: Capture snippets via Windows Snipping Tool (Win+Shift+S) or copy images from any external app and paste directly onto the whiteboard canvas (Ctrl+V) at the mouse cursor.",
      "Conflict-Free SSOT Clipboard Engine: Deterministic payload prioritization separating external OS image history items from internal vector stroke copies and cuts.",
      "Image Placement & Boundary Optimization: Automatic high-DPI sizing, centering at current mouse coordinate, and smooth fallback for plain text and mind map markdown outlines."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added native OS screenshot pasting support via Ctrl+V and drag-and-drop file ingestion."
      },
      {
        "type": "feature",
        "description": "Implemented Windows + V clipboard manager historical image paste support with synchronous event inspection."
      },
      {
        "type": "improvement",
        "description": "Architected conflict-free SSOT clipboard priority separating OS image blobs from internal stroke duplication."
      },
      {
        "type": "improvement",
        "description": "Enhanced mouse cursor coordinate targeting for pasted images and screenshot elements."
      },
      {
        "type": "fix",
        "description": "Resolved issue where copying a stroke blocked subsequent historical image pasting from the OS clipboard manager."
      }
    ]
  },
  {
    "version": "3.0.0",
    "build": 154,
    "date": "2026-08-20",
    "title": "PDF Document Ingestion, Annotation & Export Engine",
    "type": "major",
    "highlights": [
      "Interactive PDF Workspace: Import multi-page PDF documents directly as dedicated board tabs with persistent storage and seamless tab switching.",
      "Canvas Annotation Layer: Draw, highlight, write text, create shapes, and build mind maps directly over PDF pages with synchronized coordinate transformation.",
      "PDF Navigation HUD: Floating navigation controller with page counters, previous/next page hopping, \"Fit Page\", and \"Fit Width\" viewport presets.",
      "Roundtrip PDF Export: Export annotated PDFs with vector rendering and embedded metadata for lossless whiteboard annotations restoration."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Implemented native PDF file ingestion supporting drag-and-drop and file selection with IndexedDB caching."
      },
      {
        "type": "feature",
        "description": "Added dedicated PdfLayer rendering multi-page PDFs continuously beneath canvas strokes and elements."
      },
      {
        "type": "feature",
        "description": "Created PdfNavigationHud for quick page jumps, fit-to-page, and fit-to-width viewport alignment."
      },
      {
        "type": "feature",
        "description": "Implemented vector PDF export embedding whiteboard annotation data for roundtrip editing."
      },
      {
        "type": "improvement",
        "description": "Integrated PDF documents seamlessly into tab management, viewports, and history snapshots."
      }
    ]
  },
  {
    "version": "2.13.5",
    "build": 150,
    "date": "2026-08-17",
    "title": "Android Table Tool & Cell Selection Resolution",
    "type": "patch",
    "highlights": [
      "Fixed Table Tool on Android by whitelisting single-tap gestures from touch prevention.",
      "Resolved cell selection on touch devices under the Select Tool by triggering cell activation directly on pointer-up taps."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Prevented default event cancellation on single-finger touch sequences when the table tool is active."
      },
      {
        "type": "fix",
        "description": "Integrated onTableClick handler in handlePointerUp to trigger cell editing directly upon static touch-tap release."
      },
      {
        "type": "improvement",
        "description": "Allowed standard, browser-synthesized canvas tap/click events to fire cleanly when using the Table Tool on mobile browsers."
      }
    ]
  },
  {
    "version": "2.13.4",
    "build": 149,
    "date": "2026-08-17",
    "title": "Mobile Virtual Keyboard Resilience",
    "type": "patch",
    "highlights": [
      "Protected mobile focus states by ignoring browser-emulated delayed click/blur events on canvas tap.",
      "Implemented forceBlurTextarea for explicit, intentional text inputs dismissals."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Added a 450ms safety window after text focus to override automatic mobile keyboard dismissals."
      },
      {
        "type": "fix",
        "description": "Prevented drawing/pointerdown canvas interaction interference when the mindmap tool is active."
      },
      {
        "type": "improvement",
        "description": "Integrated explicit forceBlurTextarea into pointer handling and tool switching paths."
      }
    ]
  },
  {
    "version": "2.13.3",
    "build": 148,
    "date": "2026-08-17",
    "title": "Synchronous Virtual Keyboard Focus",
    "type": "patch",
    "highlights": [
      "Enabled synchronous focus on canvas click and mind map node additions to prevent mobile virtual keyboard dismissals.",
      "Eliminated asynchronous setTimeout calls during text editor focus execution."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Fixed mobile virtual keyboard automatically closing immediately after tapping the canvas with the text or mind map tools."
      },
      {
        "type": "improvement",
        "description": "Made input focus synchronous with the user touch/click gesture to meet mobile browser security requirements for keyboard triggers."
      }
    ]
  },
  {
    "version": "2.13.2",
    "build": 147,
    "date": "2026-08-17",
    "title": "Relocated Mind Map Conversion Controls",
    "type": "patch",
    "highlights": [
      "Cleaned up the bottom floating HUD further by relocating the \"Make Mind Map\" option to the right-click context menu.",
      "Kept persistent controls minimal and consolidated actions close to the canvas elements."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Relocated the \"Make Mind Map\" option from the bottom HUD properties bar directly to the text element right-click context menu."
      }
    ]
  },
  {
    "version": "2.13.1",
    "build": 146,
    "date": "2026-08-17",
    "title": "Streamlined Text Editing Controls",
    "type": "patch",
    "highlights": [
      "Cleaned up the bottom HUD to reduce clutter by removing the duplicate \"Edit Text\" action button.",
      "Added explicit \"double-click\" shortcut helper labels to the text editing context menu options."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Removed the \"Edit Text\" action button from the bottom floating action bar when text or mindmap nodes are selected."
      },
      {
        "type": "improvement",
        "description": "Integrated a \"double-click\" shortcut badge next to the Edit Text action in the right-click context menu."
      }
    ]
  },
  {
    "version": "2.13.0",
    "build": 145,
    "date": "2026-08-17",
    "title": "Mind Map Interface Consolidation",
    "type": "minor",
    "highlights": [
      "Consolidated all floating mindmap action bar options directly into the node right-click context menu.",
      "Removed the floating MindMapActionBar entirely to maximize drawing canvas negative space."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Added mindmap specific context options when right-clicking on a mindmap text node."
      },
      {
        "type": "improvement",
        "description": "Cleaned up the workspace interface by completely removing the floating MindMapActionBar component."
      },
      {
        "type": "feature",
        "description": "Integrated dynamic theme checkmarks, add child, add sibling, expand, collapse, and AI Brainstorm triggers."
      }
    ]
  },
  {
    "version": "2.12.6",
    "build": 144,
    "date": "2026-08-17",
    "title": "Defer Highlight Bounding Boxes on Drag",
    "type": "patch",
    "highlights": [
      "Fluid Drag-to-Move: Unselected elements can now be repositioned cleanly without triggering high-contrast selection highlights or bounding boxes during motion.",
      "Refined Tap Selection: Bounding boxes and highlight outlines are gracefully deferred to pointer release, appearing only upon an intentional tap/click without drag motion."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Deferred element selection updates on pointer down for unselected strokes, using temporary snapshot tracking during motion."
      },
      {
        "type": "fix",
        "description": "Prevented the triggering of bounding box outlines during standard drag interactions on unselected canvas elements."
      }
    ]
  },
  {
    "version": "2.12.5",
    "build": 143,
    "date": "2026-08-17",
    "title": "Caret Auto-Pan Preference Toggle",
    "type": "patch",
    "highlights": [
      "Persistent Auto-Pan Control: Added a toggle preference under Settings > General to enable or disable Caret Auto-Pan on typing.",
      "Disabled by Default: Set the default state of the Caret Auto-Pan option to disabled to ensure a stable canvas viewport out-of-the-box."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Integrated the enableAutoPan setting into useCaretAutoPan and added a beautiful control switch to the app settings."
      }
    ]
  },
  {
    "version": "2.12.4",
    "build": 142,
    "date": "2026-08-17",
    "title": "Table Undo/Redo & Focus Loss Commitment",
    "type": "patch",
    "highlights": [
      "Structural Undo/Redo Engine: Added support for full table structural transformations, including adding or removing rows/columns and header updates.",
      "Automatic Focus Commitment: Table cell changes now cleanly commit and save to the whiteboard immediately when the cell editor loses focus."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Enhanced useHistory to support table edits using before/after state snapshots."
      },
      {
        "type": "feature",
        "description": "Added a blur event handler on table cell edit textareas to automatically commit text changes and close the editor overlay upon focus loss."
      }
    ]
  },
  {
    "version": "2.12.3",
    "build": 141,
    "date": "2026-08-17",
    "title": "Table Cell Selection Outline Contrast Polish",
    "type": "patch",
    "highlights": [
      "Contrast-Matched Selection Borders: The dashed outline around selected table cells now adapts dynamically to match the canvas background color (#F7F7F5 in light mode / #1C1C1E in dark mode).",
      "Distinctive Cell Masking: Drawing the dashed selection outline in the canvas background color creates a distinctive, crisp visual gap pattern over the solid cell grid lines."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Updated the stroke color of the table focus cell boundary in renderTable to use the canvas background color instead of a grey color, enabling clean cell outline masking."
      }
    ]
  },
  {
    "version": "2.12.2",
    "build": 140,
    "date": "2026-08-16",
    "title": "Real-Time Spacing-Pushed Text Layouts",
    "type": "patch",
    "highlights": [
      "Real-Time Collision Redraws: Sibling text elements on the canvas now dynamically glide out of the way on every keystroke as you type.",
      "DOM-Canvas Coordinate Sync: The editing textarea automatically repositions itself during active typing whenever layout shifts occur."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Integrated the canvas redraw pipeline directly into the text overlay input event handler to ensure real-time rendering of spacing updates."
      },
      {
        "type": "improvement",
        "description": "Allowed the active editing overlay to dynamically follow physical shifts caused by layout collision pushback."
      }
    ]
  },
  {
    "version": "2.12.1",
    "build": 139,
    "date": "2026-08-15",
    "title": "Canvas Zooming & Inertia Pan Fix for Active Text Editor",
    "type": "patch",
    "highlights": [
      "Active Text Area Wheel Event Delegation: Intercepting Ctrl / Cmd + mouse scroll inside an active text input now zooms the canvas instead of triggering native browser page zoom.",
      "Smooth Panning Integration: Standard two-finger or mouse wheel scrolling over the editing text area now smoothly pans the whiteboard canvas.",
      "Real-Time Text Box Re-anchoring: Automatically updates the screen position of the active textarea overlay throughout zooming and momentum scrolling."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Bound non-passive wheel event listener to the active text input overlay element to prevent browser default page zoom during Ctrl/Cmd + wheel actions."
      },
      {
        "type": "improvement",
        "description": "Synchronized viewport zoom and momentum scroll inertia handling seamlessly between the canvas surface and the text editor overlay."
      },
      {
        "type": "fix",
        "description": "Invoked repositionTextarea during text overlay wheel gestures to keep the editing box precisely aligned with canvas content."
      }
    ]
  },
  {
    "version": "2.12.0",
    "build": 138,
    "date": "2026-08-15",
    "title": "Automatic Update Detection & Interactive Action Banners",
    "type": "minor",
    "highlights": [
      "Background Update Detection: Automatically monitors for new application releases and service worker cache updates in the background and on window focus.",
      "Floating Update Banner: Displays an interactive top banner prompting you to reload and upgrade seamlessly.",
      "Header Menu & Settings Integration: Live update indicator in the header bar and manual \"Check for Updates\" control in App Preferences."
    ],
    "changes": [
      {
        "type": "feature",
        "description": "Implemented proactive background update checking with service worker lifecycle listeners (updatefound, waiting, controllerchange)."
      },
      {
        "type": "feature",
        "description": "Created top-floating interactive notification banner allowing one-click instant reload and cache upgrade."
      },
      {
        "type": "improvement",
        "description": "Added update indicators to the central header bar menu button with a manual \"Check for Updates\" action item."
      },
      {
        "type": "improvement",
        "description": "Added Software Version & Updates manager card to General Settings with real-time status and timestamped checks."
      }
    ]
  },
  {
    "version": "2.11.2",
    "build": 137,
    "date": "2026-08-14",
    "title": "Tab Reordering Settle Animation & Sibling Motion Fix",
    "type": "patch",
    "highlights": [
      "Smooth Glide Settle: Dragged tabs now animate fluidly into their target placement slots upon release.",
      "Stable Sibling Motion: Displaced sibling tabs maintain clean placement without redundant bounce or reverse sliding on commit."
    ],
    "changes": [
      {
        "type": "fix",
        "description": "Fixed dragged tab animation so it smoothly glides into its target position on pointer release instead of abruptly freezing and snapping."
      },
      {
        "type": "fix",
        "description": "Prevented displaced sibling tabs from executing an unwanted reverse transform transition when the DOM commits the new tab order."
      }
    ]
  },
  {
    "version": "2.11.1",
    "build": 136,
    "date": "2026-08-14",
    "title": "Active Tab Preservation & Pointer-First Tab Renaming",
    "type": "patch",
    "highlights": [
      "Active Tab Preservation: Dragging inactive tabs no longer triggers board switching, keeping your active canvas session uninterrupted.",
      "Double-Click to Rename: Double-click any tab title to edit with Enter/Escape support and a clean pointing-hand cursor on hover."
    ],
    "changes": [
      {
        "type": "improvement",
        "description": "Decoupled tab reordering from active tab switching so only deliberate single clicks switch the current board."
      },
      {
        "type": "improvement",
        "description": "Updated tab labels to display cursor-pointer by default, eliminating accidental typing carets on hover."
      },
      {
        "type": "feature",
        "description": "Added double-click activation for inline tab renaming with Enter commit and Escape cancellation."
      }
    ]
  }
];
