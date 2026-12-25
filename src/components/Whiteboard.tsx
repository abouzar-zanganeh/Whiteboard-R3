import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { set } from 'idb-keyval';
import { Stroke, ToolType, Shortcuts, UndoRedoCommand, TextStroke, ClosedTab, ViewportState, Bounds, Point, isColorCapableTool } from '../types';
import { hitTest } from '../utils/geometry';
import { EraserTrailPoint } from '../utils/renderer';
import { convertTextToMindMapRoot, deleteMindMapNodeAndDescendants } from '../utils/mindmap';
import { performQuickExport } from '../utils/exporter';
import LeftToolbar from './LeftToolbar';
import BottomHud from './BottomHud';
import { ContextMenu } from './ContextMenu';
import TextEditorOverlay from './TextEditorOverlay';
import { CanvasColorSampler } from './CanvasColorSampler';
import { StrokeSizePreviewDot } from './StrokeSizePreviewDot';
import WhiteboardModals from './WhiteboardModals';
import { AiApiKeyPromptModal } from './AiApiKeyPromptModal';
import { isNewVersionAvailable } from '../data/version';
import { useSettings } from '../hooks/useSettings';
import { usePointerHandlers } from '../hooks/usePointerHandlers';
import { useMarqueeSelection } from '../hooks/useMarqueeSelection';
import { useGrouping } from '../hooks/useGrouping';
import { useLayerOrder } from '../hooks/useLayerOrder';
import { useClipboard } from '../hooks/useClipboard';
import { useShapeResize } from '../hooks/useShapeResize';
import { useShapeRotate } from '../hooks/useShapeRotate';
import { useShapeDraft } from '../hooks/useShapeDraft';
import { useSpringPhysics } from '../hooks/useSpringPhysics';
import { useMindMapTree } from '../hooks/useMindMapTree';
import { useMindMapCollapse } from '../hooks/useMindMapCollapse';
import { useAiMindMap } from '../hooks/useAiMindMap';
import { useMindMapPresentation } from '../hooks/useMindMapPresentation';
import { useCaretAutoPan } from '../hooks/useCaretAutoPan';
import { useCharColorEngine } from '../hooks/useCharColorEngine';
import { useTextEditor } from '../hooks/useTextEditor';
import { useHistory } from '../hooks/useHistory';
import { useCanvasRenderer } from '../hooks/useCanvasRenderer';
import { useViewport } from '../hooks/useViewport';
import { useMiddleClickColorPicker } from '../hooks/useMiddleClickColorPicker';
import { useMultiTouchGestures } from '../hooks/useMultiTouchGestures';
import { useTheme, DEFAULT_DARK_SWATCHES, DEFAULT_LIGHT_SWATCHES } from '../hooks/useTheme';
import { useTableTool } from '../hooks/useTableTool';
import { useShiftWheelStrokeSize } from '../hooks/useShiftWheelStrokeSize';
import { TableEditorOverlay } from './TableEditorOverlay';
import PdfLayer from './PdfLayer';
import { PdfNavigationHud } from './PdfNavigationHud';
import { AudioPlayerHud } from './AudioPlayerHud';
import { PdfLoadingProgress } from './PdfLoadingProgress';
import { PdfAudioContextMenu } from './PdfAudioContextMenu';
import { PdfAudioOverlayLayer } from './PdfAudioOverlayLayer';
import { MindMapPresentationHud } from './MindMapPresentationHud';
import { VideoPlayerHud } from './VideoPlayerHud';
import {
  loadKeyframeBookmarks,
  saveKeyframeBookmarks,
  type KeyframeBookmark,
  isVideoFile,
} from '../utils/videoStorage';
import { exportVideoFrameComposite } from '../utils/videoExport';
import { v4 as uuidv4 } from 'uuid';
import { Volume2 } from 'lucide-react';
import { usePdfDocument } from '../hooks/usePdfDocument';
import {
  type PdfAudioAttachment,
  createAudioAttachmentFromFile,
  isAudioFile,
  downloadAudioAttachment,
} from '../utils/pdfAudio';
import { type MediaPlaybackManager } from '../hooks/useMediaPlaybackManager';
import { computePageLayouts, PDF_X_OFFSET } from '../utils/pdfCoordinates';
import {
  DEFAULT_TEXT_BG_COLOR,
  getNextLargerFontSize,
  getNextSmallerFontSize,
} from '../utils/textColor';
import {
  DEFAULT_HIGHLIGHTER_COLOR,
  clampHighlighterSize,
  getHighlighterCursorHeightPx,
  buildHighlighterCursorCss,
  loadStoredHighlighterColor,
  saveStoredHighlighterColor,
  loadStoredHighlighterSize,
  saveStoredHighlighterSize,
} from '../utils/highlighter';
import {
  buildPenCursorCss,
  resolvePenStrokeColor,
  type PenColorModifiers,
} from '../utils/penCursor';
import {
  buildShapeCursorCss,
  buildTextCursorCss,
  resolveEffectiveTextColor,
} from '../utils/toolCursors';
import {
  useKeyboardShortcuts,
  DEFAULT_SHORTCUTS,
} from '../hooks/useKeyboardShortcuts';

export interface WhiteboardProps {
  tabId: string;
  isPdf?: boolean;
  pdfDocId?: string;
  isVideo?: boolean;
  videoDocId?: string;
  videoUrl?: string;
  videoFileName?: string;
  initialStrokes: Stroke[];
  initialViewport?: ViewportState;
  onViewportChange?: (viewport: ViewportState) => void;
  onStrokesChange?: (strokes: Stroke[]) => void;
  key?: React.Key;
  closedTabs?: ClosedTab[];
  onReopenClosedTab?: (tab: ClosedTab) => void;
  onClearRecentTabs?: () => void;
  uiVisible?: boolean;
  onUiVisibleChange?: (visible: boolean | ((prev: boolean) => boolean)) => void;
  elementsVisible?: boolean;
  onToggleElementsVisible?: () => void;
  onOpenVideo?: () => void;
  onOpenTimer?: () => void;
  shortcuts?: Shortcuts;
  shortcutPanelOpen?: boolean;
  onOpenShortcutPanel?: () => void;
  onCloseShortcutPanel?: () => void;
  isExternalModalOpen?: boolean;
  themeMode?: 'light' | 'dark' | 'system';
  mediaManager: MediaPlaybackManager;
}

export default function Whiteboard({
  tabId,
  isPdf,
  pdfDocId,
  isVideo,
  videoDocId,
  videoUrl,
  videoFileName,
  initialStrokes,
  initialViewport,
  onViewportChange,
  onStrokesChange,
  closedTabs = [],
  onReopenClosedTab,
  onClearRecentTabs,
  uiVisible: propUiVisible,
  onUiVisibleChange,
  elementsVisible = true,
  onToggleElementsVisible,
  onOpenVideo,
  onOpenTimer,
  shortcuts: propShortcuts,
  shortcutPanelOpen: propShortcutPanelOpen = false,
  onOpenShortcutPanel,
  onCloseShortcutPanel,
  isExternalModalOpen = false,
  themeMode: propThemeMode,
  mediaManager,
}: WhiteboardProps) {
  const [recentTabsSubmenuOpen, setRecentTabsSubmenuOpen] = useState(false);
  // References for rendering and high-frequency coordinate tracking
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfLayerRef = useRef<HTMLDivElement | null>(null);
  const pdfAudioLayerRef = useRef<HTMLDivElement | null>(null);
  const videoLayerTransformRef = useRef<HTMLDivElement | null>(null);

  // React state for HUD overlays, menus, and modes
  const { settings, updateSettings } = useSettings();

  // Auto Cinema Mode: Ephemeral dark mode override for video tabs
  const isCinemaOverride = !!isVideo && (settings.autoCinemaMode !== false);
  const themeProps = useMemo(() => ({ isCinemaOverride, baseThemeMode: propThemeMode }), [isCinemaOverride, propThemeMode]);

  // Theme & OS system preference listener hook
  const {
    themeMode,
    setThemeMode,
    resolvedDark,
    resolvedDarkRef,
    updateResolvedDark,
    swatches,
    setSwatches,
    updateSwatchAtIndex,
    resetSwatches,
    adaptColorForTheme,
    isCinemaModeActive,
  } = useTheme(themeProps);

  const textInputRef = useRef<HTMLTextAreaElement | null>(null);
  const textBackdropRef = useRef<HTMLDivElement | null>(null);
  const textBgRef = useRef<HTMLDivElement | null>(null);
  const charColorsRef = useRef<string[]>([]);
  const textPosRef = useRef<any>(null);
  const [textPos, setTextPos] = useState<any>(null);
  const updateTextPos = (pos: any) => {
    setTextPos(pos);
    textPosRef.current = pos;
  };
  const previousTextRef = useRef<string>('');

  const strokesRef = useRef<Stroke[]>(initialStrokes);

  const stableRedrawRef = useRef<(options?: { cameraOnly?: boolean }) => void>(() => {});
  const stableRedraw = useCallback((options?: { cameraOnly?: boolean }) => {
    stableRedrawRef.current(options);
  }, []);
  const stableRedrawNowRef = useRef<(options?: { cameraOnly?: boolean }) => void>(() => {});
  const stableRedrawNow = useCallback((options?: { cameraOnly?: boolean }) => {
    stableRedrawNowRef.current(options);
  }, []);

  const [activeColor, setActiveColor] = useState<string>(() =>
    swatches && swatches[0]
      ? swatches[0]
      : (isVideo || resolvedDark)
      ? DEFAULT_DARK_SWATCHES[0]
      : DEFAULT_LIGHT_SWATCHES[0]
  );
  const activeColorRef = useRef(activeColor);
  const textCurrentColorRef = useRef<string>(activeColor);

  const [activeSwatchIdx, setActiveSwatchIdx] = useState<number>(0);
  const activeSwatchIdxRef = useRef(activeSwatchIdx);

  useEffect(() => {
    activeColorRef.current = activeColor;
    textCurrentColorRef.current = activeColor;
  }, [activeColor]);

  useEffect(() => {
    activeSwatchIdxRef.current = activeSwatchIdx;
  }, [activeSwatchIdx]);

  // Synchronize activeColor with theme changes and immediately repaint canvas
  useEffect(() => {
    setActiveColor(prev => adaptColorForTheme(prev, resolvedDark));
    stableRedraw();
  }, [resolvedDark, adaptColorForTheme, stableRedraw]);

  const resetSelection = useCallback(() => {
    selectedIdxRef.current = -1;
    setSelectedIdx(-1);
    updateSelection([]);
  }, []);

  const syncTextBackdropRef = useRef<(e?: React.SyntheticEvent | boolean) => void>(() => {});
  const syncTextBackdropProxy = useCallback((e?: React.SyntheticEvent | boolean) => syncTextBackdropRef.current(e), []);
  
  const stopSpringAnimationRef = useRef<(instant?: boolean) => void>(() => {});
  const stopSpringAnimationProxy = useCallback((instant?: boolean) => stopSpringAnimationRef.current(instant), []);

  const { undoStackRef, redoStackRef, pushUndo, doUndo, doRedo } = useHistory({
    tabId,
    strokesRef,
    textInputRef,
    charColorsRef,
    textCurrentColorRef,
    activeColorRef,
    setActiveColor,
    resetSelection,
    redraw: stableRedraw,
    persistStrokes: () => persistStrokesRef.current(),
    syncTextBackdrop: syncTextBackdropProxy,
    stopSpringAnimation: stopSpringAnimationProxy,
  });

  // Marquee selection hook
  const {
    selectedIndices,
    setSelectedIndices,
    selectedIdx,
    setSelectedIdx,
    marqueeBounds,
    setMarqueeBounds,
    selectedIndicesRef,
    selectedIdxRef,
    isMarqueeSelectingRef,
    marqueeStartSelectionRef,
    marqueeBoundsRef,
    updateSelection,
  } = useMarqueeSelection({
    strokesRef,
  });

  // Zoom Marquee State
  const [zoomMarqueeBounds, setZoomMarqueeBounds] = useState<Bounds | null>(null);
  const zoomMarqueeBoundsRef = useRef<Bounds | null>(null);
  const isZoomMarqueeSelectingRef = useRef<boolean>(false);

  // Grouping hook
  const { doGroup, doUngroup } = useGrouping({
    strokesRef,
    selectedIndicesRef,
    undoStackRef,
    redoStackRef,
    updateSelection,
    redraw: stableRedraw,
    persistStrokes: () => persistStrokesRef.current(),
    triggerToast: (msg: string) => triggerToast(msg),
  });

  // Layer ordering hook
  const {
    reorderSelection,
    bringToFront,
    bringForward,
    sendBackward,
    sendToBack,
  } = useLayerOrder({
    strokesRef,
    selectedIndicesRef,
    undoStackRef,
    redoStackRef,
    canvasRef,
    updateSelection,
    redraw: stableRedraw,
    persistStrokes: () => persistStrokesRef.current(),
    triggerToast: (msg: string) => triggerToast(msg),
  });

  const [scaleState, setScaleState] = useState(initialViewport?.scale ?? 1);

  // Viewport hook: Pan/Zoom coordinate math, conversions, and animation loops
  const [currentPage, setCurrentPage] = useState(1);
  const [pdfTransform, setPdfTransform] = useState({ panX: initialViewport?.panX || 0, panY: initialViewport?.panY || 0, scale: initialViewport?.scale || 1 });

  const {
    panXRef,
    panYRef,
    scaleRef,
    targetScaleRef,
    zoomOriginXRef,
    zoomOriginYRef,
    zoomRafIdRef,
    scrollRafIdRef,
    scrollVXRef,
    scrollVYRef,
    getScreenPos,
    screenToWorld,
    worldToScreen,
    zoomAt,
    animateZoom,
    startZoom,
    startScroll,
    animateScroll,
    cancelViewportAnimations,
    notifyChange,
    saveViewportState,
    animateToViewport,
    undoViewport,
    redoViewport,
  } = useViewport({
    canvasRef,
    redraw: stableRedraw,
    redrawNow: stableRedrawNow,
    setScaleState,
    initialViewport,
    onViewportChange: (vp) => {
      onViewportChange?.(vp);
      if (isPdf) {
        setPdfTransform(prev => {
          // Throttle React state updates to avoid re-rendering the entire Whiteboard 60fps.
          // The synchronous DOM transform in useCanvasRenderer handles the smooth panning visually.
          // We only need to update React state periodically to trigger PdfPage virtualization.
          const dx = Math.abs(prev.panX - vp.panX);
          const dy = Math.abs(prev.panY - vp.panY);
          const ds = Math.abs(prev.scale - vp.scale);
          if (dx < 100 && dy < 100 && ds < 0.1) {
            return prev;
          }
          return { panX: vp.panX, panY: vp.panY, scale: vp.scale };
        });
      }
      if (isPdf && pageLayouts.length > 0) {
        // Screen center world Y
        const screenCenterYWorld = -vp.panY / vp.scale + (viewport.h / 2) / vp.scale;
        const activePage = pageLayouts.find(l => screenCenterYWorld >= l.y && screenCenterYWorld <= l.y + l.height);
        if (activePage) {
          setCurrentPage(prev => prev !== activePage.pageIndex ? activePage.pageIndex : prev);
        }
      }
    },
  });

  const saveCurrentViewport = useCallback(() => {
    const vp: ViewportState = {
      panX: panXRef.current,
      panY: panYRef.current,
      scale: scaleRef.current,
    };
    onViewportChange?.(vp);
    set(`wb-viewport-${tabId}`, vp).catch(console.error);
  }, [tabId, onViewportChange]);

  const saveCurrentViewportRef = useRef(saveCurrentViewport);
  saveCurrentViewportRef.current = saveCurrentViewport;

  // Synchronously persist latest viewport & commit text on tab switch/unmount
  useEffect(() => {
    return () => {
      if (textInputRef.current && textInputRef.current.style.display !== 'none') {
        commitTextRef.current?.();
      }
      saveCurrentViewportRef.current();
    };
  }, []);

  // Drag interaction states in Ref
  const isDrawingRef = useRef(false);
  const middleButtonLineRef = useRef(false);
  const isPanningRef = useRef(false);
  const isDraggingSelectionRef = useRef(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lastXRef = useRef(0);
  const lastYRef = useRef(0);
  const panStartXRef = useRef(0);
  const panStartYRef = useRef(0);
  const panDownScreenXRef = useRef(0);
  const panDownScreenYRef = useRef(0);
  const panWasDragRef = useRef(false);

  const selDragStartXRef = useRef(0);
  const selDragStartYRef = useRef(0);
  const strokeSnapshotRef = useRef<Stroke | null>(null);
  const isDuplicatingRef = useRef(false);
  const ctrlPressedAtDownRef = useRef(false);
  const hasDuplicatedRef = useRef(false);
  const strokesSnapshotBeforeDuplicationRef = useRef<Stroke[] | null>(null);
  const selHasMovedRef = useRef(false);
  const selOverlappingCandidatesRef = useRef<number[]>([]);
  const selectedStrokesSnapshotRef = useRef<{ idx: number; stroke: Stroke }[]>([]);
  const mmDropTargetIdRef = useRef<string | null>(null);

  const spaceHeldRef = useRef(false);
  const toolBeforeSpaceRef = useRef<ToolType | null>(null);

  // Touch Double-Tap Text Editing Refs
  const lastTapTimeRef = useRef(0);
  const lastTapIndexRef = useRef(-1);

  // Touch Long-Press Context Menu Refs
  const longPressTimerRef = useRef<NodeJS.Timeout | number | null>(null);
  const longPressStartPosRef = useRef<{ x: number; y: number } | null>(null);

  // Elastic spring animation hook for mindmap node dragging
  const {
    springItemsRef,
    stopSpringAnimation,
    startSpringAnimation,
    getNodeDepth,
  } = useSpringPhysics({
    redraw: stableRedrawNow,
    persistStrokes: () => persistStrokesRef.current(),
  });

  stopSpringAnimationRef.current = stopSpringAnimation;

  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<ToolType>(() => settings.defaultTool || 'pen');
  const [samplingTarget, setSamplingTarget] = useState<'foreground' | 'background' | null>(null);
  const isSamplingColor = samplingTarget !== null;
  const samplerPrevToolRef = useRef<ToolType>('pen');

  // Default background fill color for filled-background text elements (#FFFFFF in both light and dark modes)
  const [textBgColor, setTextBgColor] = useState<string>(() => {
    try {
      return localStorage.getItem('wb-text-bg-color') || DEFAULT_TEXT_BG_COLOR;
    } catch {
      return DEFAULT_TEXT_BG_COLOR;
    }
  });
  const textBgColorRef = useRef<string>(textBgColor);
  useEffect(() => {
    textBgColorRef.current = textBgColor;
  }, [textBgColor]);

  // Text background fill mode: 'one-shot' (Shift+D) reverts after placement; 'persistent' (T / menu) stays until commit/tool switch
  const [textFillMode, setTextFillMode] = useState<'none' | 'one-shot' | 'persistent'>('none');
  const textFillModeRef = useRef<'none' | 'one-shot' | 'persistent'>('none');
  const suppressNextClickRef = useRef<boolean>(false);
  const isFilledTextArmed = textFillMode !== 'none';
  const [lastSelectedTextSubTool, setLastSelectedTextSubTool] = useState<'plain' | 'filled'>('plain');
  const [isPanningState, setIsPanningState] = useState(false);
  const editingStrokeSnapshotRef = useRef<TextStroke | null>(null);
  const [strokeSize, setStrokeSize] = useState<number>(() => (isVideo ? 3 : 1));
  const [highlighterColor, setHighlighterColorState] = useState<string>(() => loadStoredHighlighterColor());
  const highlighterColorRef = useRef<string>(highlighterColor);
  const setHighlighterColor = useCallback((color: string) => {
    const normalized = color.toUpperCase();
    setHighlighterColorState(normalized);
    highlighterColorRef.current = normalized;
    saveStoredHighlighterColor(normalized);
  }, []);

  const [highlighterSize, setHighlighterSizeState] = useState<number>(() => loadStoredHighlighterSize());
  const setHighlighterSize = useCallback((size: number) => {
    const clamped = clampHighlighterSize(size);
    setHighlighterSizeState(clamped);
    saveStoredHighlighterSize(clamped);
  }, []);

  const lastHighlighterCursorKeyRef = useRef<string>('');
  const lastPenCursorColorRef = useRef<string>('');
  const lastShapeCursorColorRef = useRef<string>('');
  const lastTextCursorKeyRef = useRef<string>('');
  const penModifiersRef = useRef<PenColorModifiers>({
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
  });
  const [fontSize, setFontSize] = useState<number>(() => (isPdf ? 12 : 24));
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [markdownModalOpen, setMarkdownModalOpen] = useState(false);
  const [markdownText, setMarkdownText] = useState('');
  const [changelogModalOpen, setChangelogModalOpen] = useState(false);
  // Consolidated Shape Tool (Photoshop-style multi-tool) state
  const [lastSelectedShape, setLastSelectedShape] = useState<'rect' | 'circle' | 'arrow' | 'line'>('rect');
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const shapeMenuRef = useRef<HTMLDivElement>(null);

  // Consolidated Text Tool (Plain Text & Highlighted Text) state
  const [textMenuOpen, setTextMenuOpen] = useState(false);
  const textMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shapeMenuOpen) return;
    const handleOutsidePointer = (e: PointerEvent) => {
      if (shapeMenuRef.current && !shapeMenuRef.current.contains(e.target as Node)) {
        setShapeMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutsidePointer, true);
    return () => {
      window.removeEventListener('pointerdown', handleOutsidePointer, true);
    };
  }, [shapeMenuOpen]);

  useEffect(() => {
    if (!textMenuOpen) return;
    const handleOutsidePointer = (e: PointerEvent) => {
      if (textMenuRef.current && !textMenuRef.current.contains(e.target as Node)) {
        setTextMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutsidePointer, true);
    return () => {
      window.removeEventListener('pointerdown', handleOutsidePointer, true);
    };
  }, [textMenuOpen]);

  // Swatches Context Menu and UI state
  const [swatchMenuOpen, setSwatchMenuOpen] = useState(false);
  const [swatchMenuPos, setSwatchMenuPos] = useState({ x: 0, y: 0 });
  const [menuTargetIdx, setMenuTargetIdx] = useState<number>(-1);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setShowToast(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setShowToast(false), 3000);
  };

  const { targetPanXRef, targetPanYRef, panAnimRafIdRef, checkCaretAutoPan, commitAutoPanViewport } = useCaretAutoPan({
    panXRef,
    panYRef,
    scaleRef,
    textBackdropRef,
    textInputRef,
    isPanningRef,
    redraw: stableRedraw,
    redrawNow: stableRedrawNow,
    notifyChange,
    saveViewportState,
    enableAutoPan: settings.enableAutoPan,
  });

  const { syncTextBackdrop, updateCharColorsOnInput } = useCharColorEngine({
    textBgRef,
    canvasRef,
    scaleRef,
    worldToScreen,
    textInputRef,
    textBackdropRef,
    charColorsRef,
    textCurrentColorRef,
    activeColorRef,
    resolvedDarkRef,
    strokesRef,
    textPosRef,
    activeTool,
    defaultMindMapTheme: settings.defaultMindMapTheme,
    swatches,
    checkCaretAutoPan
  });
  syncTextBackdropRef.current = syncTextBackdrop;

  // Shape Draft & Previews Hook
  const {
    activeDrawingRef,
    getShapeColor,
    getConstrainedEndpoint,
    updateShapePreview,
    finalizeShapeDraft,
  } = useShapeDraft({
    activeTool,
    strokeSize,
    swatches,
    activeColorRef,
    startXRef,
    startYRef,
    middleButtonLineRef,
    strokesRef,
    undoStackRef,
    redoStackRef,
    redraw: stableRedraw,
    persistStrokes: () => persistStrokesRef.current(),
    canvasRef,
  });

  // Modals & Popups (Adheres to SSOT from App level)
  const shortcuts = propShortcuts ?? DEFAULT_SHORTCUTS;
  const shortcutPanelOpen = propShortcutPanelOpen;
  const setShortcutPanelOpen = useCallback(
    (open: boolean) => {
      if (open) {
        if (onOpenShortcutPanel) {
          onOpenShortcutPanel();
        } else {
          window.dispatchEvent(new CustomEvent('wb-open-shortcuts'));
        }
      } else {
        onCloseShortcutPanel?.();
      }
    },
    [onOpenShortcutPanel, onCloseShortcutPanel]
  );
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [internalUiVisible, setInternalUiVisible] = useState(true);
  const rawUiVisible = propUiVisible !== undefined ? propUiVisible : internalUiVisible;
  const {
    pdfDoc,
    pageDimensions,
    outline: pdfOutline,
    audioAttachments,
    loading: pdfLoading,
    progress: pdfProgress,
    error: pdfError,
  } = usePdfDocument(isPdf ? pdfDocId : undefined);
  
  const activeAudioSession = mediaManager.getAudioSession(tabId);
  const activeAudioAttachment = activeAudioSession?.attachment || null;

  // Restore persisted audio playback session when switching to a tab if not already live
  useEffect(() => {
    mediaManager.ensureTabAudioRestored(tabId, isPdf, audioAttachments);
  }, [tabId, isPdf, audioAttachments, mediaManager.ensureTabAudioRestored]);

  const handleCloseAudioPlayer = useCallback(() => {
    mediaManager.closeAudioTrack(tabId);
  }, [mediaManager, tabId]);

  const [audioContextMenu, setAudioContextMenu] = useState<{
    pos: { x: number; y: number } | null;
    attachment: PdfAudioAttachment | null;
  }>({ pos: null, attachment: null });

  const handleOpenAudioContextMenu = useCallback((pos: { x: number; y: number }, attachment: PdfAudioAttachment) => {
    setAudioContextMenu({ pos, attachment });
  }, []);

  const handleCloseAudioContextMenu = useCallback(() => {
    setAudioContextMenu({ pos: null, attachment: null });
  }, []);

  const handleAudioPlay = useCallback((att: PdfAudioAttachment) => {
    mediaManager.openAudioTrack(tabId, att, {
      initialTime: 0,
      initialVolume: 1.0,
      initialIsPlaying: true,
      initialLoopA: null,
      initialLoopB: null,
    });
  }, [mediaManager, tabId]);

  const handleAudioSave = useCallback((att: PdfAudioAttachment) => {
    const success = downloadAudioAttachment(att);
    if (success) {
      triggerToast(att.filename ? `Saved audio: ${att.filename}` : 'Saved audio file');
    } else {
      triggerToast('Failed to save audio file');
    }
  }, [triggerToast]);

  const pageLayouts = useMemo(() => computePageLayouts(pageDimensions), [pageDimensions]);
  const [pdfBookmarksModalOpen, setPdfBookmarksModalOpen] = useState(false);
  const [viewport, setViewport] = useState({ w: typeof window !== 'undefined' ? window.innerWidth : 1200, h: typeof window !== 'undefined' ? window.innerHeight : 800 });

  // ── Mind Map Interactive Presentation Mode ──
  const {
    isPresenting: isMindMapPresenting,
    steps: mindMapSteps,
    currentStepIndex: mindMapStepIndex,
    activeStep: activeMindMapStep,
    startPresentation: startMindMapPresentationInternal,
    exitPresentation: exitMindMapPresentation,
    nextStep: nextMindMapStep,
    prevStep: prevMindMapStep,
    goToOverview: overviewMindMapStep,
    navigateToStep: goToMindMapStep,
  } = useMindMapPresentation({
    strokesRef,
    panXRef,
    panYRef,
    scaleRef,
    animateToViewport,
    canvasWidth: viewport.w,
    canvasHeight: viewport.h,
    redraw: stableRedraw,
    persistStrokes: () => persistStrokesRef.current(),
  });

  const [isPresentationFullscreen, setIsPresentationFullscreen] = useState(false);
  const handleTogglePresentationFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsPresentationFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsPresentationFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      setIsPresentationFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, []);

  // Hide toolbars whenever any modal overlay like bookmarks is active or mind map presentation is running
  const uiVisible = rawUiVisible && !pdfBookmarksModalOpen && !isMindMapPresenting;
  const uiVisibleRef = useRef(uiVisible);
  useEffect(() => {
    uiVisibleRef.current = uiVisible;
  }, [uiVisible]);

  const elementsVisibleRef = useRef(elementsVisible);
  elementsVisibleRef.current = elementsVisible;

  const toggleElementsShortcutLabel = shortcuts.toggleElements ?? DEFAULT_SHORTCUTS.toggleElements ?? 'Shift+E';
  const warnElementsHidden = useCallback(() => {
    triggerToast(`Elements are hidden — first unhide by pressing ${toggleElementsShortcutLabel}`);
  }, [triggerToast, toggleElementsShortcutLabel]);

  const setUiVisible = (action: boolean | ((prev: boolean) => boolean)) => {
    if (onUiVisibleChange) {
      onUiVisibleChange(action);
    } else {
      setInternalUiVisible(action);
    }
  };

  const handleExitFullscreen = useCallback(() => {
    triggerToast('Toolbars visible');
    setUiVisible(true);
    if (isVideo) {
      setVideoHudVisible(true);
    }
  }, [isVideo]);

  // Video HUD stepped visibility state for video mode Shift+H cycle
  const [videoHudVisible, setVideoHudVisible] = useState(true);
  const videoHudVisibleRef = useRef(videoHudVisible);
  useEffect(() => {
    videoHudVisibleRef.current = videoHudVisible;
  }, [videoHudVisible]);

  useEffect(() => {
    if (isVideo) {
      setVideoHudVisible(true);
    }
  }, [isVideo, tabId]);
  const [isCanvasEmpty, setIsCanvasEmpty] = useState(() => strokesRef.current.length === 0);

  const [toastMsg, setToastMsg] = useState('');
  const [showToast, setShowToast] = useState(false);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  const [flashingIdx, setFlashingIdx] = useState<number | null>(null);

  const [flashOn, setFlashOn] = useState<boolean>(true);
  const flashIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const handleJumpToPdfPage = useCallback((page: number) => {
    saveViewportState(true);
    cancelViewportAnimations();
    const layout = pageLayouts.find(l => l.pageIndex === page);
    if (layout) {
      // Scroll to center the target page
      const targetPanY = -layout.y * scaleRef.current + viewport.h / 2 - (layout.height * scaleRef.current) / 2;
      const targetPanX = viewport.w / 2 - (layout.width * scaleRef.current) / 2 - PDF_X_OFFSET * scaleRef.current;
      panYRef.current = targetPanY;
      panXRef.current = targetPanX;
      
      setCurrentPage(page);
      setPdfTransform({ panX: targetPanX, panY: targetPanY, scale: scaleRef.current });
      notifyChange();
      stableRedraw();
      saveCurrentViewport();
    }
  }, [pageLayouts, viewport.w, viewport.h, cancelViewportAnimations, notifyChange, stableRedraw, saveCurrentViewport]);

  const handlePdfZoomFit = useCallback((targetPage?: number) => {
    saveViewportState(true);
    cancelViewportAnimations();
    const pageNum = targetPage ?? currentPage;
    const layout = pageLayouts.find(l => l.pageIndex === pageNum) || pageLayouts[0];
    if (layout) {
      const scaleX = (viewport.w - 80) / layout.width;
      const scaleY = (viewport.h - 80) / layout.height;
      const newScale = Math.min(scaleX, scaleY, 5);
      zoomAt(viewport.w / 2, viewport.h / 2, newScale);
      
      const targetPanY = -layout.y * newScale + viewport.h / 2 - (layout.height * newScale) / 2;
      const targetPanX = viewport.w / 2 - (layout.width * newScale) / 2 - PDF_X_OFFSET * newScale;
      panYRef.current = targetPanY;
      panXRef.current = targetPanX;
      scaleRef.current = newScale;
      setScaleState?.(newScale);

      if (targetPage) {
        setCurrentPage(targetPage);
      }
      setPdfTransform({ panX: targetPanX, panY: targetPanY, scale: newScale });
      notifyChange();
      stableRedraw();
      saveCurrentViewport();
    }
  }, [saveViewportState, pageLayouts, currentPage, viewport.w, viewport.h, cancelViewportAnimations, zoomAt, setScaleState, notifyChange, stableRedraw, saveCurrentViewport]);

  const handlePdfZoomWidth = useCallback(() => {
    saveViewportState(true);
    cancelViewportAnimations();
    const layout = pageLayouts.find(l => l.pageIndex === currentPage) || pageLayouts[0];
    if (layout) {
      const newScale = Math.min((viewport.w - 40) / layout.width, 5);
      zoomAt(viewport.w / 2, viewport.h / 2, newScale);
      
      const targetPanX = viewport.w / 2 - (layout.width * newScale) / 2 - PDF_X_OFFSET * newScale;
      panXRef.current = targetPanX;
      scaleRef.current = newScale;
      setScaleState?.(newScale);

      setPdfTransform({ panX: targetPanX, panY: panYRef.current, scale: newScale });
      notifyChange();
      stableRedraw();
      saveCurrentViewport();
    }
  }, [saveViewportState, pageLayouts, currentPage, viewport.w, cancelViewportAnimations, zoomAt, setScaleState, notifyChange, stableRedraw, saveCurrentViewport]);

  // Auto Fit-Page on initial PDF document load when no prior custom viewport is saved
  const hasAutoFittedRef = useRef(false);
  useEffect(() => {
    if (!isPdf || pageLayouts.length === 0 || hasAutoFittedRef.current) return;

    const isDefaultVp = !initialViewport || (
      initialViewport.panX === 0 &&
      initialViewport.panY === 0 &&
      initialViewport.scale === 1
    );

    if (isDefaultVp) {
      hasAutoFittedRef.current = true;
      handlePdfZoomFit(1);
    } else {
      // Prior custom viewport was already restored, mark as handled
      hasAutoFittedRef.current = true;
    }
  }, [isPdf, pageLayouts, initialViewport, handlePdfZoomFit]);

  // ── Dedicated Video Player State & Handlers (backed by PersistentMediaHost) ──
  const persistentVideoSession = isVideo ? mediaManager.getVideoSession(tabId) : null;
  const videoSrc = persistentVideoSession?.src || null;
  const videoElementRef = useRef<HTMLVideoElement | null>(persistentVideoSession?.videoEl || null);
  const [videoDimensions, setVideoDimensions] = useState<{ width: number; height: number; aspectRatio: number }>(() => ({
    width: persistentVideoSession?.videoWidth || 1920,
    height: persistentVideoSession?.videoHeight || 1080,
    aspectRatio: persistentVideoSession?.aspectRatio || 16 / 9,
  }));
  const [videoBookmarks, setVideoBookmarks] = useState<KeyframeBookmark[]>([]);
  const [isVideoFullscreen, setIsVideoFullscreen] = useState(false);
  const whiteboardContainerRef = useRef<HTMLDivElement | null>(null);

  // Load stored keyframe bookmarks for video tab
  useEffect(() => {
    if (!isVideo) return;
    let isCancelled = false;
    loadKeyframeBookmarks(tabId).then((bms) => {
      if (!isCancelled) {
        setVideoBookmarks(bms);
      }
    });
    return () => {
      isCancelled = true;
    };
  }, [isVideo, tabId]);

  const fitVideoToViewport = useCallback((wOverride?: number, hOverride?: number) => {
    const w = wOverride || videoDimensions.width || 1920;
    const h = hOverride || videoDimensions.height || 1080;
    const padX = 48;
    const padY = 96;
    const availW = Math.max(100, viewport.w - padX);
    const availH = Math.max(100, viewport.h - padY);
    const scaleX = availW / w;
    const scaleY = availH / h;
    const targetScale = Math.max(0.05, Math.min(scaleX, scaleY, 2.0));
    const targetPanX = (viewport.w - w * targetScale) / 2;
    const targetPanY = (viewport.h - h * targetScale) / 2;
    animateToViewport({ panX: targetPanX, panY: targetPanY, scale: targetScale });
  }, [videoDimensions, viewport, animateToViewport]);

  const handleVideoLoadedMetadata = useCallback((info: {
    videoWidth: number;
    videoHeight: number;
    duration: number;
    aspectRatio: number;
  }) => {
    setVideoDimensions({
      width: info.videoWidth,
      height: info.videoHeight,
      aspectRatio: info.aspectRatio,
    });

    const isDefaultVp = !initialViewport || (
      initialViewport.panX === 0 &&
      initialViewport.panY === 0 &&
      initialViewport.scale === 1
    );

    if (isDefaultVp) {
      fitVideoToViewport(info.videoWidth, info.videoHeight);
    }
  }, [initialViewport, fitVideoToViewport]);

  // Connect persistent <video> element and transform container to Whiteboard canvas
  useEffect(() => {
    if (!isVideo) return;
    return mediaManager.registerVideoHostCallbacks(tabId, {
      onElementRef: (el) => {
        videoElementRef.current = el;
      },
      onTransformRef: (el) => {
        videoLayerTransformRef.current = el;
        if (el) {
          el.style.transform = `translate(${panXRef.current}px, ${panYRef.current}px) scale(${scaleRef.current})`;
        }
      },
      onLoadedMetadata: handleVideoLoadedMetadata,
    });
  }, [isVideo, tabId, mediaManager, handleVideoLoadedMetadata, panXRef, panYRef, scaleRef]);

  const handleToggleVideoFullscreen = useCallback(() => {
    const target = document.getElementById('workspace-stage') || whiteboardContainerRef.current || document.documentElement;
    if (!document.fullscreenElement) {
      target.requestFullscreen?.().catch(() => {});
      setIsVideoFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsVideoFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      setIsVideoFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const handleAddVideoBookmark = useCallback((timestamp: number) => {
    const formatTime = (seconds: number) => {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    };
    const newBm: KeyframeBookmark = {
      id: uuidv4(),
      timestamp,
      label: `Keyframe ${videoBookmarks.length + 1} (${formatTime(timestamp)})`,
      createdAt: Date.now(),
      strokeCount: strokesRef.current.length,
    };
    const updated = [...videoBookmarks, newBm].sort((a, b) => a.timestamp - b.timestamp);
    setVideoBookmarks(updated);
    saveKeyframeBookmarks(tabId, updated);
    triggerToast(`Added bookmark at ${formatTime(timestamp)}`);
  }, [videoBookmarks, tabId, triggerToast]);

  const handleDeleteVideoBookmark = useCallback((id: string) => {
    const updated = videoBookmarks.filter(b => b.id !== id);
    setVideoBookmarks(updated);
    saveKeyframeBookmarks(tabId, updated);
    triggerToast('Removed keyframe bookmark');
  }, [videoBookmarks, tabId, triggerToast]);

  const handleSelectVideoBookmark = useCallback((bm: KeyframeBookmark) => {
    if (videoElementRef.current) {
      videoElementRef.current.currentTime = bm.timestamp;
    }
    const formatTime = (seconds: number) => {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    };
    triggerToast(`Jumped to bookmark: ${formatTime(bm.timestamp)}`);
  }, [triggerToast]);

  const handleExportVideoSnapshot = useCallback(() => {
    if (!videoElementRef.current) {
      triggerToast('No active video to capture');
      return;
    }
    exportVideoFrameComposite({
      video: videoElementRef.current,
      strokes: strokesRef.current,
      filename: `${videoFileName || 'video'}-snapshot-${Math.round(videoElementRef.current.currentTime)}s.png`,
      onSuccess: () => triggerToast('Exported annotated video snapshot (PNG)'),
      onError: (err) => triggerToast(err.message),
    });
  }, [videoFileName, triggerToast]);

  const [isVideoBookmarksDrawerOpen, setIsVideoBookmarksDrawerOpen] = useState(false);
  const handleToggleVideoBookmarksDrawer = useCallback(() => {
    setIsVideoBookmarksDrawerOpen(prev => !prev);
  }, []);
  const handleCloseVideoBookmarksDrawer = useCallback(() => {
    setIsVideoBookmarksDrawerOpen(false);
  }, []);

  const handleStepVideoFrame = useCallback((direction: -1 | 1) => {
    const video = videoElementRef.current;
    if (!video) return;
    video.pause();
    const frameDuration = 1 / 30; // standard 30fps frame step
    const target = Math.max(0, Math.min(video.duration || 0, video.currentTime + direction * frameDuration));
    video.currentTime = target;
  }, []);

  const handlePinCurrentVideoFrame = useCallback(() => {
    const video = videoElementRef.current;
    if (!video) return;
    handleAddVideoBookmark(video.currentTime);
  }, [handleAddVideoBookmark]);

  const persistStrokesRef = useRef(() => {});
  const persistStrokes = () => {
    onStrokesChange?.(strokesRef.current);
    set(`wb-strokes-${tabId}`, strokesRef.current).catch(console.error);
    setIsCanvasEmpty(strokesRef.current.length === 0);
  };
  persistStrokesRef.current = persistStrokes;
  const stablePersistStrokes = useCallback(() => {
    persistStrokesRef.current();
  }, []);

  const applyColorToSelected = (col: string) => {
    if (selectedIndicesRef.current.length === 0) return;
    const before = JSON.parse(JSON.stringify(strokesRef.current));
    let modified = false;

    selectedIndicesRef.current.forEach(idx => {
      const s = strokesRef.current[idx];
      if (!s) return;
      if (
        s.type === 'pen' ||
        s.type === 'highlighter' ||
        s.type === 'line' ||
        s.type === 'arrow' ||
        s.type === 'rect' ||
        s.type === 'circle' ||
        s.type === 'text'
      ) {
        s.color = col;
        if (s.type === 'text') {
          s.charColors = undefined;
        }
        modified = true;
      }
    });

    if (modified) {
      undoStackRef.current.push({
        type: 'clear',
        strokes: before,
      });
      redoStackRef.current.length = 0;
      redraw();
      persistStrokes();
    }
  };

  const applyTextBgColorToSelected = useCallback((bgCol: string, onlyExistingFill = false) => {
    if (selectedIndicesRef.current.length === 0) return;
    const before = JSON.parse(JSON.stringify(strokesRef.current));
    let modified = false;

    selectedIndicesRef.current.forEach(idx => {
      const s = strokesRef.current[idx];
      if (!s || s.type !== 'text' || (s as TextStroke).isMindMap) return;
      const ts = s as TextStroke;
      if (onlyExistingFill && !ts.backgroundColor) return;
      ts.backgroundColor = bgCol;
      modified = true;
    });

    if (modified) {
      undoStackRef.current.push({
        type: 'clear',
        strokes: before,
      });
      redoStackRef.current.length = 0;
      stableRedraw();
      persistStrokesRef.current();
    }
  }, [stableRedraw]);

  const closeShortcutPanel = () => {
    setShortcutPanelOpen(false);
  };

  // ── Window Resize ──
  useEffect(() => {
    const handleResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    return () => {
      if (flashIntervalRef.current) {
        clearInterval(flashIntervalRef.current);
      }
    };
  }, []);

  const openTextEditRef = useRef<(idx: number) => void>(() => {});
  const repositionTextareaRef = useRef<() => void>(() => {});

  const handleChangeFontSize = useCallback((newSize: number) => {
    const clampedSize = Math.max(8, Math.min(144, newSize));
    setFontSize(clampedSize);

    if (selectedIndicesRef.current.length > 0) {
      const textIndices = selectedIndicesRef.current.filter(idx => strokesRef.current[idx]?.type === 'text');
      if (textIndices.length > 0) {
        const before = JSON.parse(JSON.stringify(strokesRef.current));
        textIndices.forEach(idx => {
          (strokesRef.current[idx] as TextStroke).fontSize = clampedSize;
        });
        undoStackRef.current.push({
          type: 'clear',
          strokes: before,
        });
        redoStackRef.current = [];
        stableRedraw();
        persistStrokesRef.current();
      }
    }

    if (textPosRef.current) {
      textPosRef.current._fontSize = clampedSize;
      const editIdx = strokesRef.current.findIndex(s => s._editing);
      if (editIdx !== -1) {
        (strokesRef.current[editIdx] as TextStroke).fontSize = clampedSize;
      }
      repositionTextareaRef.current?.();
      stableRedraw();
    }
  }, [stableRedraw]);

  const handleStepFontSize = useCallback((direction: 'increase' | 'decrease') => {
    let current = fontSize;
    if (textPosRef.current && typeof textPosRef.current._fontSize === 'number') {
      current = textPosRef.current._fontSize;
    } else if (selectedIndicesRef.current.length > 0) {
      const firstTextIdx = selectedIndicesRef.current.find(idx => strokesRef.current[idx]?.type === 'text');
      if (firstTextIdx !== undefined) {
        const s = strokesRef.current[firstTextIdx] as TextStroke;
        current = s.fontSize ?? (s.size * 6 + 10);
      }
    }

    const nextSize = direction === 'increase'
      ? getNextLargerFontSize(current)
      : getNextSmallerFontSize(current);

    handleChangeFontSize(nextSize);
  }, [fontSize, handleChangeFontSize]);

  // Shared Mind Map Collapse & Expansion State & Handlers
  const {
    collapseAnimNodesRef,
    stopCollapseAnimation,
    toggleCollapseForNode,
    handleToggleMindMapCollapse,
    tryToggleCollapseAtPoint,
    animateMindMapBlossom,
  } = useMindMapCollapse({
    strokesRef,
    selectedIndicesRef,
    undoStackRef,
    redoStackRef,
    canvasRef,
    updateSelection,
    redraw: stableRedrawNow,
    persistStrokes: () => persistStrokesRef.current(),
  });

  // Mind Map Tree Operations Hook
  const {
    handleAddMindMapChild,
    handleAddMindMapSibling,
    handleApplyMindMapTheme,
  } = useMindMapTree({
    strokesRef,
    selectedIndicesRef,
    undoStackRef,
    redoStackRef,
    canvasRef,
    activeColorRef,
    strokeSize,
    updateSelection,
    redraw: stableRedraw,
    persistStrokes: () => persistStrokesRef.current(),
    openTextEdit: (idx: number) => openTextEditRef.current(idx),
    triggerToast: (msg: string) => triggerToast(msg),
    // Shared state and handlers
    collapseAnimNodesRef,
    stopCollapseAnimation,
    toggleCollapseForNode,
    handleToggleMindMapCollapse,
    tryToggleCollapseAtPoint,
  });

  const isMindMapPresentingRef = useRef(isMindMapPresenting);
  isMindMapPresentingRef.current = isMindMapPresenting;
  const floatingMindMapNodeIdRef = useRef<string | null>(activeMindMapStep?.nodeId || null);
  floatingMindMapNodeIdRef.current = activeMindMapStep?.nodeId || null;

  // Canonical ephemeral eraser state (hover preview, two-phase pending deletions, drag trail)
  const eraserHoverIdxRef = useRef<number | null>(null);
  const eraserPendingDeleteRef = useRef<Set<number>>(new Set());
  const eraserTrailRef = useRef<EraserTrailPoint[]>([]);
  const isDragErasingRef = useRef<boolean>(false);
  const eraserLastWorldPosRef = useRef<Point | null>(null);

  const clearEraserState = useCallback(() => {
    const hadVisualState =
      eraserHoverIdxRef.current !== null ||
      eraserPendingDeleteRef.current.size > 0 ||
      eraserTrailRef.current.length > 0 ||
      isDragErasingRef.current;
    eraserHoverIdxRef.current = null;
    eraserPendingDeleteRef.current.clear();
    eraserTrailRef.current = [];
    isDragErasingRef.current = false;
    eraserLastWorldPosRef.current = null;
    if (hadVisualState) {
      stableRedrawRef.current({ cameraOnly: true });
    }
  }, []);

  // Ensure eraser preview/pending state clears on any tool switch (including shortcuts/modals)
  useEffect(() => {
    if (activeTool !== 'eraser') {
      clearEraserState();
    }
  }, [activeTool, clearEraserState]);

  // ── Canvas Renderer Hook (Viewport Culling & Redraw Loop) ──
  const { redraw, redrawNow } = useCanvasRenderer({
    canvasRef,
    pdfLayerRef,
    pdfAudioLayerRef,
    videoLayerRef: videoLayerTransformRef,
    strokesRef,
    viewport,
    panXRef,
    panYRef,
    scaleRef,
    resolvedDarkRef,
    flashingIdx,
    flashOn,
    selectedIndicesRef,
    isDraggingSelectionRef,
    springItemsRef,
    collapseAnimNodesRef,
    floatingMindMapNodeIdRef,
    isMindMapPresentingRef,
    mmDropTargetIdRef,
    activeDrawingRef,
    marqueeBoundsRef,
    zoomMarqueeBoundsRef,
    repositionTextarea: () => repositionTextarea(),
    resolvedDark,
    isPdf,
    isVideo,
    elementsVisibleRef,
    eraserHoverIdxRef,
    eraserPendingDeleteRef,
    eraserTrailRef,
  });

  stableRedrawRef.current = redraw;
  stableRedrawNowRef.current = redrawNow;

  const consumeFilledTextMode = useCallback(() => {
    textFillModeRef.current = 'none';
    setTextFillMode('none');
  }, []);

  const handleSelectTool = (tool: ToolType) => {
    if (samplingTarget !== null) {
      setSamplingTarget(null);
    }
    if (textFillModeRef.current !== 'none') {
      textFillModeRef.current = 'none';
      setTextFillMode('none');
    }
    if (textInputRef.current && textInputRef.current.style.display !== 'none') {
      forceBlurTextarea();
    }
    if (tool !== 'eraser') {
      clearEraserState();
    }
    setActiveTool(tool);
    if (tool === 'rect' || tool === 'circle' || tool === 'arrow' || tool === 'line') {
      setLastSelectedShape(tool);
    } else if (tool === 'text') {
      setLastSelectedTextSubTool('plain');
    }
    updateSelection([]);
    redraw();
  };

  const handleSelectFilledTextTool = useCallback((mode: 'one-shot' | 'persistent' = 'persistent') => {
    if (samplingTarget !== null) {
      setSamplingTarget(null);
    }
    if (textInputRef.current && textInputRef.current.style.display !== 'none') {
      forceBlurTextarea();
    }
    textFillModeRef.current = mode;
    setTextFillMode(mode);
    if (mode === 'persistent') {
      setLastSelectedTextSubTool('filled');
    }
    clearEraserState();
    setActiveTool('text');
    updateSelection([]);
    redraw();
  }, [samplingTarget, updateSelection, redraw, clearEraserState]);

  // Re-sync active text editing backdrop when theme or text backdrop dependencies change
  useEffect(() => {
    syncTextBackdrop();
  }, [resolvedDark, syncTextBackdrop]);

  const commitTextRef = useRef<() => void>(() => {});

  const handleQuickExport = () => {
    // 1. Commit active text editing if currently typing
    if (textInputRef.current && textInputRef.current.style.display !== 'none') {
      commitTextRef.current?.();
    }

    const action = settings.exportDefaults?.action || 'quick-download';
    if (action === 'open-modal') {
      setExportModalOpen(true);
      return;
    }

    const range = settings.exportDefaults?.range || 'viewport';
    if (strokesRef.current.length === 0 && range === 'auto-crop') {
      triggerToast('Canvas is empty — nothing to export');
      return;
    }

    const res = performQuickExport({
      strokes: strokesRef.current,
      viewportW: viewport.w,
      viewportH: viewport.h,
      panX: panXRef.current,
      panY: panYRef.current,
      scale: scaleRef.current,
      resolvedDark,
      exportDefaults: settings.exportDefaults,
    });

    triggerToast(`Quick exported ${res.filename} (${res.dpi} DPI, ${res.rangeLabel})`);
  };

  // ── Text Editor Hook ──
  const {
    openTextEdit,
    commitText,
    handleDoubleClick,
    handleCanvasClick: handleTextCanvasClick,
    handleTextOverlayKeyDown,
    handleTextOverlayInput,
    repositionTextarea,
    autoResizeTextarea,
    forceBlurTextarea,
  } = useTextEditor({
    canvasRef,
    scaleRef,
    panXRef,
    panYRef,
    strokesRef,
    undoStackRef,
    redoStackRef,
    activeTool,
    setActiveTool,
    activeColor,
    setActiveColor,
    activeColorRef,
    strokeSize,
    fontSize,
    setFontSize,
    swatches,
    settings,
    charColorsRef,
    textCurrentColorRef,
    syncTextBackdrop,
    updateCharColorsOnInput,
    persistStrokes,
    redraw: stableRedraw,
    updateSelection,
    pushUndo,
    getScreenPos,
    screenToWorld,
    worldToScreen,
    doUndo,
    doRedo,
    textInputRef,
    textBgRef,
    textBackdropRef,
    textPosRef,
    updateTextPos,
    previousTextRef,
    editingStrokeSnapshotRef,
    onQuickExport: handleQuickExport,
    onStepFontSize: handleStepFontSize,
    onChangeFontSize: handleChangeFontSize,
    onCommitText: () => {
      commitAutoPanViewport();
      consumeFilledTextMode();
    },
    textBgColorRef,
    nextTextFillModeRef: textFillModeRef,
    onConsumeFilledTextMode: consumeFilledTextMode,
  });

  repositionTextareaRef.current = repositionTextarea;
  commitTextRef.current = commitText;
  openTextEditRef.current = openTextEdit;

  useMiddleClickColorPicker({
    textInputRef,
    textBackdropRef,
    charColorsRef,
    textCurrentColorRef,
    activeColorRef,
    swatches,
    syncTextBackdrop,
    strokesRef,
    redraw: stableRedraw,
    undoStackRef,
    redoStackRef,
    onStepFontSize: handleStepFontSize,
  });

  // ── Table Tool Hook ──
  const {
    editingTableId,
    editingCell,
    tempText,
    setTempText,
    commitCellEdit,
    cancelCellEdit,
    startEditingCell,
    createAndEditTable,
    handleCanvasClick: handleTableCellClick,
    handleCellNavigation,
    toggleHeader,
    updateTableStructure,
    blurTableEdit,
    activeTable,
  } = useTableTool({
    strokesRef,
    activeTool,
    setActiveTool: handleSelectTool,
    activeColor,
    strokeSize,
    persistStrokes,
    redraw,
    pushUndo,
  });

  const handleWhiteboardClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!elementsVisibleRef.current) {
      return;
    }
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    const sp = getScreenPos(e);
    const wp = screenToWorld(sp.x, sp.y);

    const canvas = canvasRef.current;
    const ctx = canvas ? canvas.getContext('2d') : null;
    const handledByTable = handleTableCellClick(wp.x, wp.y, ctx);
    if (handledByTable) {
      return;
    }

    if (activeTool === 'table') {
      createAndEditTable(wp.x, wp.y);
      return;
    }

    handleTextCanvasClick(e);
  };

  // ── Cursor / pointer feedback ──
  const getCanvasCursorClass = () => {
    if (isSamplingColor) return 'tool-eyedropper';
    if (activeTool === 'select') return 'tool-select';
    if (activeTool === 'text') return 'tool-text';
    if (activeTool === 'eraser') return 'tool-eraser';
    if (activeTool === 'pen') return 'tool-pen';
    if (activeTool === 'highlighter') return 'tool-highlighter';
    if (
      activeTool === 'line' ||
      activeTool === 'arrow' ||
      activeTool === 'rect' ||
      activeTool === 'circle'
    ) {
      return 'tool-shape';
    }
    if (activeTool === 'zoom') return 'tool-zoom';
    if (activeTool === 'pan') {
      return isPanningState ? 'tool-pan-grab' : 'tool-pan';
    }
    return '';
  };

  const isAnyModalOpen =
    isSamplingColor ||
    shortcutPanelOpen ||
    isExternalModalOpen ||
    pdfBookmarksModalOpen ||
    settingsModalOpen ||
    exportModalOpen ||
    changelogModalOpen ||
    markdownModalOpen ||
    clearConfirmOpen;
  const isAnyModalOpenRef = useRef(isAnyModalOpen);
  isAnyModalOpenRef.current = isAnyModalOpen;

  const { strokeSizePreview, handleShiftWheel } = useShiftWheelStrokeSize({
    activeTool,
    strokeSize,
    setStrokeSize,
    highlighterSize,
    setHighlighterSize,
    strokesRef,
    selectedIndicesRef,
    undoStackRef,
    redoStackRef,
    scaleRef,
    getScreenPos,
    redraw,
    persistStrokes,
    isAnyModalOpenRef,
  });

  const syncNativeHighlighterCursor = useCallback((size: number, scale: number, color: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const hPx = getHighlighterCursorHeightPx(size, scale);
    const normalizedColor = (color || DEFAULT_HIGHLIGHTER_COLOR).trim();
    const cacheKey = `${hPx}:${normalizedColor}`;
    if (lastHighlighterCursorKeyRef.current === cacheKey) return;
    lastHighlighterCursorKeyRef.current = cacheKey;
    canvas.style.setProperty(
      '--highlighter-cursor',
      buildHighlighterCursorCss(size, scale, normalizedColor)
    );
  }, []);

  useEffect(() => {
    if (activeTool === 'highlighter') {
      const effectiveColor = resolvePenStrokeColor(
        highlighterColor,
        swatches,
        penModifiersRef.current
      );
      syncNativeHighlighterCursor(highlighterSize, scaleRef.current, effectiveColor);
    }
  }, [activeTool, highlighterSize, highlighterColor, swatches, scaleState, syncNativeHighlighterCursor]);

  const syncNativePenCursor = useCallback((strokeColor: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const normalized = strokeColor.trim();
    if (lastPenCursorColorRef.current === normalized) return;
    lastPenCursorColorRef.current = normalized;
    canvas.style.setProperty('--pen-cursor', buildPenCursorCss(normalized));
  }, []);

  const syncNativeShapeCursor = useCallback((strokeColor: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const normalized = strokeColor.trim();
    if (lastShapeCursorColorRef.current === normalized) return;
    lastShapeCursorColorRef.current = normalized;
    canvas.style.setProperty('--shape-cursor', buildShapeCursorCss(normalized));
  }, []);

  const syncNativeTextCursor = useCallback((textColor: string, fillBgColor?: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const normalizedText = textColor.trim();
    const normalizedFill = fillBgColor ? fillBgColor.trim() : '';
    const cacheKey = `${normalizedText}:${normalizedFill}`;
    if (lastTextCursorKeyRef.current === cacheKey) return;
    lastTextCursorKeyRef.current = cacheKey;
    canvas.style.setProperty(
      '--text-cursor',
      buildTextCursorCss(normalizedText, normalizedFill || undefined)
    );
  }, []);

  useEffect(() => {
    const isModifierColorTool =
      activeTool === 'pen' ||
      activeTool === 'highlighter' ||
      activeTool === 'line' ||
      activeTool === 'arrow';
    const isStaticColorShape = activeTool === 'rect' || activeTool === 'circle';

    if (isStaticColorShape) {
      penModifiersRef.current = { shiftKey: false, ctrlKey: false, metaKey: false };
      syncNativeShapeCursor(activeColor);
      return;
    }

    if (!isModifierColorTool) {
      penModifiersRef.current = { shiftKey: false, ctrlKey: false, metaKey: false };
      return;
    }

    const applyModifierToolCursor = (modifiers: PenColorModifiers) => {
      penModifiersRef.current = modifiers;
      const baseColor = activeTool === 'highlighter' ? highlighterColor : activeColor;
      const effectiveColor = resolvePenStrokeColor(baseColor, swatches, modifiers);
      if (activeTool === 'pen') {
        syncNativePenCursor(effectiveColor);
      } else if (activeTool === 'highlighter') {
        syncNativeHighlighterCursor(highlighterSize, scaleRef.current, effectiveColor);
      } else {
        syncNativeShapeCursor(effectiveColor);
      }
    };

    applyModifierToolCursor(penModifiersRef.current);

    const handleModifierEvent = (e: KeyboardEvent | PointerEvent) => {
      applyModifierToolCursor({
        shiftKey: e.shiftKey,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
      });
    };

    const handleWindowBlur = () => {
      applyModifierToolCursor({ shiftKey: false, ctrlKey: false, metaKey: false });
    };

    window.addEventListener('keydown', handleModifierEvent);
    window.addEventListener('keyup', handleModifierEvent);
    window.addEventListener('pointermove', handleModifierEvent, { passive: true });
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('keydown', handleModifierEvent);
      window.removeEventListener('keyup', handleModifierEvent);
      window.removeEventListener('pointermove', handleModifierEvent);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [
    activeTool,
    activeColor,
    highlighterColor,
    highlighterSize,
    swatches,
    syncNativePenCursor,
    syncNativeHighlighterCursor,
    syncNativeShapeCursor,
  ]);

  useEffect(() => {
    if (activeTool !== 'text') return;
    const fillBgColor = isFilledTextArmed
      ? (textBgColor || DEFAULT_TEXT_BG_COLOR)
      : undefined;
    const effectiveTextColor = resolveEffectiveTextColor(activeColor, fillBgColor);
    syncNativeTextCursor(effectiveTextColor, fillBgColor);
  }, [activeTool, activeColor, isFilledTextArmed, textBgColor, syncNativeTextCursor]);

  const strokePreviewColor = useMemo(() => {
    if (selectedIndices.length === 1) {
      const s = strokesRef.current[selectedIndices[0]];
      if (s && s.type !== 'text' && s.color) {
        return s.color;
      }
    }
    return activeColor;
  }, [selectedIndices, activeColor]);

  // ── Mouse wheel zoom and trackpad scrolling (Bound natively to allow e.preventDefault() in passive contexts) ──
  useEffect(() => {
    const canvas = canvasRef.current;
    const textInput = textInputRef.current;
    if (!canvas) return;

    const handleNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const sp = getScreenPos(e as unknown as PointerEvent);

      if (e.ctrlKey || e.metaKey) {
        startZoom(sp.x, sp.y, e.deltaY);
        if (activeTool === 'highlighter') {
          const effectiveHlColor = resolvePenStrokeColor(
            highlighterColorRef.current || DEFAULT_HIGHLIGHTER_COLOR,
            swatches,
            penModifiersRef.current
          );
          syncNativeHighlighterCursor(highlighterSize, scaleRef.current, effectiveHlColor);
        }
        repositionTextarea();
      } else if (handleShiftWheel(e)) {
        return;
      } else {
        let dx = e.deltaX;
        let dy = e.deltaY;
        if (e.deltaMode === 1) {
          dx *= 20;
          dy *= 20;
        } else if (e.deltaMode === 2) {
          dx *= 400;
          dy *= 400;
        }
        startScroll(dx, dy);
        repositionTextarea();
      }
    };

    canvas.addEventListener('wheel', handleNativeWheel, { passive: false });
    if (textInput) {
      textInput.addEventListener('wheel', handleNativeWheel, { passive: false });
    }

    return () => {
      canvas.removeEventListener('wheel', handleNativeWheel);
      if (textInput) {
        textInput.removeEventListener('wheel', handleNativeWheel);
      }
    };
  }, [viewport, repositionTextarea, getScreenPos, startZoom, startScroll, handleShiftWheel, activeTool, highlighterSize, swatches, syncNativeHighlighterCursor]);

  // ── Middle click color switcher when text area is active and cursor is inside ──
  useMiddleClickColorPicker({
    textInputRef,
    textBackdropRef,
    charColorsRef,
    textCurrentColorRef,
    activeColorRef,
    swatches,
    syncTextBackdrop,
    strokesRef,
    redraw,
    undoStackRef,
    redoStackRef,
  });

  // ── Actions ──

  const handleClearAction = () => {
    if (!elementsVisibleRef.current) {
      warnElementsHidden();
      return;
    }
    if (selectedIndicesRef.current.length > 0) {
      const before = JSON.parse(JSON.stringify(strokesRef.current));
      const selectedStrokes = new Set<Stroke>(
        selectedIndicesRef.current
          .map(idx => strokesRef.current[idx])
          .filter(Boolean)
      );

      const mmNodesToDelete: TextStroke[] = [];
      selectedStrokes.forEach(s => {
        if (s && s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).id) {
          mmNodesToDelete.push(s as TextStroke);
        }
      });

      if (mmNodesToDelete.length > 0) {
        mmNodesToDelete.forEach(node => {
          if (node.id) {
            deleteMindMapNodeAndDescendants(node.id, strokesRef.current);
          }
        });
      }

      if (selectedStrokes.size > 0) {
        strokesRef.current = strokesRef.current.filter(s => !selectedStrokes.has(s));
      }

      undoStackRef.current.push({
        type: 'clear',
        strokes: before,
      });
      redoStackRef.current = [];
      updateSelection([]);
      redraw();
      persistStrokes();
      triggerToast('Deleted selected elements');
    } else {
      if (strokesRef.current.length === 0) return;
      setClearConfirmOpen(true);
    }
  };

  const lastMouseWorldPosRef = useRef<{ x: number; y: number } | null>(null);

  const {
    clipboardRef,
    pasteImageBlob,
    doCopy,
    doCut,
    doPaste,
    doDuplicate,
  } = useClipboard({
    strokesRef,
    selectedIndicesRef,
    undoStackRef,
    redoStackRef,
    canvasRef,
    viewport,
    panXRef,
    panYRef,
    scaleRef,
    activeTool,
    activeColorRef,
    strokeSize,
    settings,
    updateSelection,
    redraw: stableRedraw,
    persistStrokes: () => persistStrokesRef.current(),
    triggerToast: (msg: string) => triggerToast(msg),
    handleClearAction,
  });

  // Global paste handler to catch paste events and delegate to unified SSOT clipboard engine
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      if (
        document.activeElement === textInputRef.current ||
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      e.preventDefault();
      if (!elementsVisibleRef.current) {
        warnElementsHidden();
        return;
      }
      const targetPos = lastMouseWorldPosRef.current || undefined;
      doPaste(targetPos, e);
    };

    window.addEventListener('paste', handleGlobalPaste);
    return () => {
      window.removeEventListener('paste', handleGlobalPaste);
    };
  }, [doPaste, warnElementsHidden]);

  // Load custom manual audio file onto active tab and trigger AudioPlayerHud
  const handleLoadCustomAudio = useCallback(async (file: File) => {
    try {
      const att = await createAudioAttachmentFromFile(file, tabId, currentPage ? currentPage - 1 : 0);
      mediaManager.openAudioTrack(tabId, att, {
        initialTime: 0,
        initialVolume: 1.0,
        initialIsPlaying: true,
        initialLoopA: null,
        initialLoopB: null,
      });
      triggerToast(`Loaded audio: ${file.name}`);
    } catch (err) {
      console.error('Failed to load audio file:', err);
      triggerToast('Failed to load audio file');
    }
  }, [mediaManager, tabId, currentPage, triggerToast]);

  // Smart Open File Dispatcher (PDF, Audio, or Canvas Image)
  const handleSmartOpenFile = useCallback(async (file: File, dropScreenPos?: { x: number; y: number }) => {
    const filename = file.name.toLowerCase();

    // 1. PDF Document
    if (file.type === 'application/pdf' || filename.endsWith('.pdf')) {
      const { ingestPdfFile } = await import('../utils/pdfImport');
      try {
        triggerToast(`Opening PDF: ${file.name}`);
        await ingestPdfFile(file);
      } catch (err) {
        console.error('Failed to open PDF:', err);
        triggerToast('Failed to open PDF file');
      }
      return;
    }

    // 2. Video File
    if (isVideoFile(file.name) || file.type.startsWith('video/')) {
      const { ingestVideoFile } = await import('../utils/videoImport');
      try {
        triggerToast(`Opening Video: ${file.name}`);
        await ingestVideoFile(file);
      } catch (err) {
        console.error('Failed to open video:', err);
        triggerToast('Failed to open video file');
      }
      return;
    }

    // 3. Audio File (Local audio for active tab, whether PDF or canvas)
    if (isAudioFile(file.name) || file.type.startsWith('audio/')) {
      await handleLoadCustomAudio(file);
      return;
    }

    // 4. Image File
    if (file.type.startsWith('image/')) {
      if (!elementsVisibleRef.current) {
        warnElementsHidden();
        return;
      }
      const sp = dropScreenPos || { x: viewport.w / 2, y: viewport.h / 2 };
      const wp = screenToWorld(sp.x, sp.y);
      pasteImageBlob(file, wp);
      triggerToast(`Placed image: ${file.name}`);
      return;
    }

    triggerToast(`Unsupported file type: ${file.name}`);
  }, [handleLoadCustomAudio, viewport, screenToWorld, pasteImageBlob, triggerToast, warnElementsHidden]);

  // Trigger file picker dialog for Ctrl+O and Menu
  const triggerSmartOpenPicker = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,video/*,.mp4,.webm,.mov,.m4v,.mkv,audio/*,.mp3,.m4a,.wav,.aac,.ogg,.flac,.weba,.opus,image/*';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        await handleSmartOpenFile(file);
      }
    };
    input.click();
  }, [handleSmartOpenFile]);

  // Listen for image files opened from App-level HeaderAppMenu
  useEffect(() => {
    const handleImportImageEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ file?: File }>;
      if (customEvent.detail?.file) {
        handleSmartOpenFile(customEvent.detail.file);
      }
    };
    window.addEventListener('wb-import-image-file', handleImportImageEvent);
    return () => window.removeEventListener('wb-import-image-file', handleImportImageEvent);
  }, [handleSmartOpenFile]);

  // ── Stage 4 Mind Map Helpers (AI Subtopic Expansion) ──
  const {
    isAiExpanding,
    handleAiExpandMindMap,
    apiKeyPromptOpen,
    closeApiKeyPrompt,
    submitApiKeyPrompt,
    pendingNodeTitle,
  } = useAiMindMap({
    strokesRef,
    undoStackRef,
    redoStackRef,
    canvasRef,
    activeColorRef,
    strokeSize,
    settings,
    updateSettings,
    redraw,
    persistStrokes,
    triggerToast,
    animateMindMapBlossom,
  });

  const handleStartMindMapPresentation = useCallback((targetStroke?: Stroke | null) => {
    let target = targetStroke;
    if (!target && selectedIndicesRef.current.length === 1) {
      const s = strokesRef.current[selectedIndicesRef.current[0]];
      if (s && s.type === 'text' && (s as TextStroke).isMindMap) {
        target = s;
      }
    }

    if (textInputRef.current && textInputRef.current.style.display !== 'none') {
      commitTextRef.current?.();
    }
    updateSelection([]);
    redraw();

    const success = startMindMapPresentationInternal(target);
    if (!success) {
      triggerToast('No mind map found on canvas to present. Create a mind map root first!');
    }
  }, [startMindMapPresentationInternal, updateSelection, redraw, triggerToast]);

  // Listen for actions triggered from the App shell header menu
  useEffect(() => {
    const handleTriggerExport = () => setExportModalOpen(true);
    const handleTriggerQuickExport = () => handleQuickExport();
    const handleTriggerClear = () => handleClearAction();
    const handleTriggerMindMap = () => handleStartMindMapPresentation();

    window.addEventListener('wb-trigger-export', handleTriggerExport);
    window.addEventListener('wb-trigger-quick-export', handleTriggerQuickExport);
    window.addEventListener('wb-trigger-clear', handleTriggerClear);
    window.addEventListener('wb-trigger-mindmap-presentation', handleTriggerMindMap);

    return () => {
      window.removeEventListener('wb-trigger-export', handleTriggerExport);
      window.removeEventListener('wb-trigger-quick-export', handleTriggerQuickExport);
      window.removeEventListener('wb-trigger-clear', handleTriggerClear);
      window.removeEventListener('wb-trigger-mindmap-presentation', handleTriggerMindMap);
    };
  }, [handleStartMindMapPresentation]);

  // ── Shape Resize Hook ──
  const {
    isResizingRef,
    tryStartResize,
    handleResizeMove,
    finishResize,
  } = useShapeResize({
    strokesRef,
    selectedIndicesRef,
    scaleRef,
    undoStackRef,
    redoStackRef,
    redraw,
    persistStrokes,
  });

  // ── Shape Rotate Hook ──
  const {
    isRotatingRef,
    tryStartRotate,
    handleRotateMove,
    finishRotate,
  } = useShapeRotate({
    strokesRef,
    selectedIndicesRef,
    scaleRef,
    undoStackRef,
    redoStackRef,
    redraw,
    persistStrokes,
  });

  // ── Multi-Touch Gestures Hook (Pinch-to-Zoom & Touch Navigation) ──
  const { isPinchingRef } = useMultiTouchGestures({
    canvasRef,
    activeTool,
    textInputRef,
    scaleRef,
    targetScaleRef,
    panXRef,
    panYRef,
    setScaleState,
    redraw,
    isDrawingRef,
    activeDrawingRef,
    isMarqueeSelectingRef,
    marqueeBoundsRef,
    setMarqueeBounds,
    isDraggingSelectionRef,
    isResizingRef,
    isRotatingRef,
    isPanningRef,
    setIsPanningState,
    longPressTimerRef,
    longPressStartPosRef,
    lastTapTimeRef,
    lastTapIndexRef,
    stopSpringAnimation,
    cancelViewportAnimations,
    saveViewportState,
  });

  // ── Pointer Event Handlers Hook ──
  const {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  } = usePointerHandlers({
    canvasRef,
    strokesRef,
    selectedIndicesRef,
    updateSelection,
    redraw,
    persistStrokes,
    scaleRef,
    panXRef,
    panYRef,
    targetPanXRef,
    targetPanYRef,
    panAnimRafIdRef,
    isPanningRef,
    setIsPanningState,
    panStartXRef,
    panStartYRef,
    panDownScreenXRef,
    panDownScreenYRef,
    panWasDragRef,
    cancelViewportAnimations,
    activeTool,
    strokeSize,
    highlighterSize,
    activeColorRef,
    highlighterColorRef,
    swatches,
    settings,
    spaceHeldRef,
    isDrawingRef,
    activeDrawingRef,
    middleButtonLineRef,
    setIsCanvasEmpty,
    startXRef,
    startYRef,
    lastXRef,
    lastYRef,
    updateShapePreview,
    finalizeShapeDraft,
    isPinchingRef,
    longPressTimerRef,
    longPressStartPosRef,
    setContextMenuPos,
    isDraggingSelectionRef,
    isMarqueeSelectingRef,
    marqueeBoundsRef,
    setMarqueeBounds,
    marqueeStartSelectionRef,
    selDragStartXRef,
    selDragStartYRef,
    selectedStrokesSnapshotRef,
    selOverlappingCandidatesRef,
    selHasMovedRef,
    ctrlPressedAtDownRef,
    hasDuplicatedRef,
    isDuplicatingRef,
    strokesSnapshotBeforeDuplicationRef,
    isResizingRef,
    tryStartResize,
    handleResizeMove,
    finishResize,
    isRotatingRef,
    tryStartRotate,
    handleRotateMove,
    finishRotate,
    mmDropTargetIdRef,
    stopSpringAnimation,
    startSpringAnimation,
    undoStackRef,
    redoStackRef,
    selectedIdxRef,
    setSelectedIdx,
    setFlashingIdx,
    setFlashOn,
    flashIntervalRef,
    textPosRef,
    textInputRef,
    openTextEdit,
    forceBlurTextarea,
    lastTapTimeRef,
    lastTapIndexRef,
    screenToWorld,
    getScreenPos,
    getNodeDepth,
    onTableClick: (wx, wy) => {
      const canvas = canvasRef.current;
      const ctx = canvas ? canvas.getContext('2d') : null;
      return handleTableCellClick(wx, wy, ctx);
    },
    tryToggleCollapseAtPoint,
    stopCollapseAnimation,
    notifyChange,
    saveViewportState,
    animateToViewport,
    isZoomMarqueeSelectingRef,
    zoomMarqueeBoundsRef,
    setZoomMarqueeBounds,
    onStepFontSize: handleStepFontSize,
    textFillModeRef,
    textBgColorRef,
    resolvedDarkRef,
    suppressNextClickRef,
    eraserHoverIdxRef,
    eraserPendingDeleteRef,
    eraserTrailRef,
    isDragErasingRef,
    eraserLastWorldPosRef,
  });

  // ── Eyedropper / Color Sampler Actions (Internal Canvas Zero-Latency Sampler) ──
  const handleTriggerEyedropper = useCallback(() => {
    if (isDrawingRef.current) return;
    if (samplingTarget === 'foreground') {
      setSamplingTarget(null);
      setActiveTool(samplerPrevToolRef.current);
      return;
    }

    if (samplingTarget === null) {
      samplerPrevToolRef.current = activeTool;
    }
    setSamplingTarget('foreground');
  }, [activeTool, samplingTarget, setActiveTool]);

  const handleTriggerTextBgEyedropper = useCallback(() => {
    if (isDrawingRef.current) return;
    if (samplingTarget === 'background') {
      setSamplingTarget(null);
      setActiveTool(samplerPrevToolRef.current);
      return;
    }

    if (samplingTarget === null) {
      samplerPrevToolRef.current = activeTool;
    }
    setSamplingTarget('background');
  }, [activeTool, samplingTarget, setActiveTool]);

  const handleCommitSampledColor = useCallback((pickedColor: string) => {
    const currentTarget = samplingTarget || 'foreground';
    setSamplingTarget(null);
    const prevTool = samplerPrevToolRef.current;

    if (currentTarget === 'background') {
      // 1. Update default text background color & persist
      setTextBgColor(pickedColor);
      textBgColorRef.current = pickedColor;
      try {
        localStorage.setItem('wb-text-bg-color', pickedColor);
      } catch {
        // Ignore storage write errors
      }

      // 2. Apply to selected non-mind-map text elements on canvas
      applyTextBgColorToSelected(pickedColor, false);

      // 3. If text editor is active, update active editing text background color
      if (textInputRef.current && textInputRef.current.style.display !== 'none') {
        if (textPosRef.current) {
          textPosRef.current.backgroundColor = pickedColor;
        }
        const editIdx = strokesRef.current.findIndex(s => s._editing);
        if (editIdx !== -1 && strokesRef.current[editIdx].type === 'text') {
          (strokesRef.current[editIdx] as TextStroke).backgroundColor = pickedColor;
          redraw();
        }
        syncTextBackdrop();
        textInputRef.current.focus({ preventScroll: true });
      }

      // 4. Restore previous tool (transient action guarantee)
      setActiveTool(prevTool);

      triggerToast(`Sampled text background ${pickedColor.toUpperCase()}`);
      return;
    }

    // Resolve target swatch slot
    let targetIdx = activeSwatchIdxRef.current;
    if (targetIdx < 0 || targetIdx >= swatches.length) {
      const found = swatches.findIndex(c => c.toLowerCase() === activeColorRef.current.toLowerCase());
      targetIdx = found !== -1 ? found : 0;
    }

    const isOnlyHlSelected =
      selectedIndicesRef.current.length > 0 &&
      selectedIndicesRef.current.every(idx => strokesRef.current[idx]?.type === 'highlighter');
    if (prevTool === 'highlighter' || isOnlyHlSelected) {
      setHighlighterColor(pickedColor);
      updateSwatchAtIndex(targetIdx, pickedColor);
      setActiveSwatchIdx(targetIdx);
      applyColorToSelected(pickedColor);
      setActiveTool(prevTool);
      triggerToast(`Sampled highlighter color ${pickedColor.toUpperCase()} to swatch ${targetIdx + 1}`);
      return;
    }

    // 1. Update active stroke color & ref
    setActiveColor(pickedColor);
    activeColorRef.current = pickedColor;
    textCurrentColorRef.current = pickedColor;
    setActiveSwatchIdx(targetIdx);

    // 2. Update active palette swatch & persistent storage
    updateSwatchAtIndex(targetIdx, pickedColor);

    // 3. Apply to selected elements on canvas
    applyColorToSelected(pickedColor);

    // 4. If text editor is active, update text editor color
    if (textInputRef.current && textInputRef.current.style.display !== 'none') {
      textCurrentColorRef.current = pickedColor;
      const ta = textInputRef.current;
      const start = ta.selectionStart ?? 0;
      const end = ta.selectionEnd ?? 0;
      if (start !== end) {
        const val = ta.value;
        const newColors = [...(charColorsRef.current || [])];
        while (newColors.length < val.length) {
          newColors.push(activeColorRef.current);
        }
        const sMin = Math.min(start, end);
        const sMax = Math.max(start, end);
        for (let i = sMin; i < sMax; i++) {
          newColors[i] = pickedColor;
        }
        charColorsRef.current = newColors;
        const editIdx = strokesRef.current.findIndex(s => s._editing);
        if (editIdx !== -1) {
          (strokesRef.current[editIdx] as TextStroke).charColors = newColors;
          redraw();
        }
      }
      syncTextBackdrop();
      ta.focus({ preventScroll: true });
    }

    // 5. Restore previous tool (transient action guarantee)
    setActiveTool(prevTool);

    triggerToast(`Sampled color ${pickedColor.toUpperCase()} to swatch ${targetIdx + 1}`);
  }, [
    samplingTarget,
    swatches,
    updateSwatchAtIndex,
    applyColorToSelected,
    applyTextBgColorToSelected,
    redraw,
    syncTextBackdrop,
    triggerToast,
    setActiveTool,
  ]);

  const handleCancelSampleColor = useCallback(() => {
    setSamplingTarget(null);
    setActiveTool(samplerPrevToolRef.current);
  }, [setActiveTool]);

  // ── Reset Color Palette Action (Defaults & Shortcut) ──
  const handleResetColors = useCallback(() => {
    resetSwatches();
    const defaults = resolvedDarkRef.current ? [...DEFAULT_DARK_SWATCHES] : [...DEFAULT_LIGHT_SWATCHES];
    const defaultColor = defaults[0] || '#1A1A1A';
    setActiveColor(defaultColor);
    activeColorRef.current = defaultColor;
    textCurrentColorRef.current = defaultColor;
    setActiveSwatchIdx(0);
    applyColorToSelected(defaultColor);

    // Reset default text background fill color to #FFFFFF (in both dark and light modes)
    setTextBgColor(DEFAULT_TEXT_BG_COLOR);
    textBgColorRef.current = DEFAULT_TEXT_BG_COLOR;
    try {
      localStorage.setItem('wb-text-bg-color', DEFAULT_TEXT_BG_COLOR);
    } catch {
      // Ignore storage write errors
    }
    applyTextBgColorToSelected(DEFAULT_TEXT_BG_COLOR, true);
    if (textInputRef.current && textInputRef.current.style.display !== 'none' && textPosRef.current?.backgroundColor) {
      textPosRef.current.backgroundColor = DEFAULT_TEXT_BG_COLOR;
      const editIdx = strokesRef.current.findIndex(s => s._editing);
      if (editIdx !== -1 && strokesRef.current[editIdx].type === 'text' && (strokesRef.current[editIdx] as TextStroke).backgroundColor) {
        (strokesRef.current[editIdx] as TextStroke).backgroundColor = DEFAULT_TEXT_BG_COLOR;
        redraw();
      }
      syncTextBackdrop();
    }

    setHighlighterColor(DEFAULT_HIGHLIGHTER_COLOR);

    triggerToast('Reset color palette and text background to defaults');
  }, [resetSwatches, setHighlighterColor, applyColorToSelected, applyTextBgColorToSelected, redraw, syncTextBackdrop, triggerToast]);

  const handleOpenBookmarksShortcut = useCallback(() => {
    if (isPdf && pageLayouts.length > 0) {
      setPdfBookmarksModalOpen(true);
    } else if (isVideo && videoSrc) {
      handleToggleVideoBookmarksDrawer();
    }
  }, [isPdf, pageLayouts.length, isVideo, videoSrc, handleToggleVideoBookmarksDrawer]);

  // Keep canvas synchronously in sync whenever per-tab element visibility changes
  useEffect(() => {
    elementsVisibleRef.current = elementsVisible;
    redrawNow();
  }, [elementsVisible, redrawNow]);

  const handleToggleElementsVisible = useCallback(() => {
    const currentlyVisible = elementsVisibleRef.current;
    if (currentlyVisible) {
      // Commit active edits and cancel any in-flight gestures before hiding
      commitTextRef.current?.();
      if (editingCell) {
        commitCellEdit();
      }
      isDrawingRef.current = false;
      activeDrawingRef.current = null;
      middleButtonLineRef.current = false;
      isDraggingSelectionRef.current = false;
      isResizingRef.current = false;
      if (isRotatingRef) isRotatingRef.current = false;
      isMarqueeSelectingRef.current = false;
      marqueeBoundsRef.current = null;
      setMarqueeBounds(null);
      updateSelection([]);
      stopSpringAnimation(true);
      stopCollapseAnimation(true);

      elementsVisibleRef.current = false;
      onToggleElementsVisible?.();
      redrawNow();
      triggerToast(`Elements hidden (Press ${toggleElementsShortcutLabel} to unhide)`);
    } else {
      elementsVisibleRef.current = true;
      onToggleElementsVisible?.();
      redrawNow();
      triggerToast('Elements visible');
    }
  }, [
    editingCell,
    commitCellEdit,
    isRotatingRef,
    setMarqueeBounds,
    updateSelection,
    stopSpringAnimation,
    stopCollapseAnimation,
    onToggleElementsVisible,
    redrawNow,
    triggerToast,
    toggleElementsShortcutLabel,
  ]);

  const handleSelectColorRef = useRef<(color: string, index?: number) => void>(() => {});
  const handleShortcutSelectColor = useCallback((color: string, index?: number) => {
    handleSelectColorRef.current(color, index);
  }, []);

  // ── Keyboard Shortcuts Listener Hook ──
  useKeyboardShortcuts({
    shortcutPanelOpen,
    textInputRef,
    shortcuts,
    activeTool,
    setActiveTool,
    uiVisibleRef,
    setUiVisible,
    triggerToast,
    swatches,
    setActiveColor,
    activeColorRef,
    highlighterColorRef,
    applyColorToSelected,
    doCopy,
    doCut,
    doPaste,
    doGroup,
    doUngroup,
    onReorderLayer: reorderSelection,
    doDuplicate,
    selectedIndicesRef,
    strokesRef,
    handleAiExpandMindMap,
    updateSelection,
    redraw,
    doUndo,
    doRedo,
    startZoom,
    viewport,
    targetScaleRef,
    zoomOriginXRef,
    zoomOriginYRef,
    zoomRafIdRef,
    animateZoom,
    undoViewport,
    redoViewport,
    saveViewportState,
    setShortcutPanelOpen,
    handleClearAction,
    undoStackRef,
    redoStackRef,
    persistStrokes,
    openTextEdit,
    scaleRef,
    isDrawingRef,
    activeDrawingRef,
    middleButtonLineRef,
    lastXRef,
    lastYRef,
    updateShapePreview,
    handleSelectTool,
    canvasRef,
    onQuickExport: handleQuickExport,
    lastMouseWorldPosRef,
    isPdf,
    isVideo,
    videoHudVisibleRef,
    setVideoHudVisible,
    currentPage,
    totalPages: pageLayouts.length,
    onJumpToPdfPage: handleJumpToPdfPage,
    onPdfFitWidth: handlePdfZoomWidth,
    onStepFontSize: handleStepFontSize,
    onOpenFile: triggerSmartOpenPicker,
    onStartMindMapPresentation: handleStartMindMapPresentation,
    isMindMapPresenting,
    onTriggerEyedropper: handleTriggerEyedropper,
    onTriggerTextBgEyedropper: handleTriggerTextBgEyedropper,
    onSelectFilledTextTool: handleSelectFilledTextTool,
    onSelectSwatchIndex: setActiveSwatchIdx,
    onSelectColor: handleShortcutSelectColor,
    onResetColors: handleResetColors,
    onOpenBookmarks: handleOpenBookmarksShortcut,
    elementsVisibleRef,
    onToggleElementsVisible: handleToggleElementsVisible,
    isModalOpen: isAnyModalOpen,
    isDragErasingRef,
    onCancelDragErase: clearEraserState,
  });

  const handleSelectColor = (color: string, index?: number) => {
    const isOnlyHighlighterSelected =
      selectedIndicesRef.current.length > 0 &&
      selectedIndicesRef.current.every(idx => strokesRef.current[idx]?.type === 'highlighter');
    const isEditingTextNow = Boolean(
      textPosRef.current &&
      textInputRef.current &&
      textInputRef.current.style.display !== 'none'
    );

    if (!isEditingTextNow && (isOnlyHighlighterSelected || (selectedIndicesRef.current.length === 0 && activeTool === 'highlighter'))) {
      setHighlighterColor(color);
      if (typeof index === 'number') {
        setActiveSwatchIdx(index);
      } else {
        const idx = swatches.findIndex(c => c.toLowerCase() === color.toLowerCase());
        if (idx !== -1) setActiveSwatchIdx(idx);
      }
      applyColorToSelected(color);
      return;
    }

    setActiveColor(color);
    activeColorRef.current = color;
    textCurrentColorRef.current = color;
    if (typeof index === 'number') {
      setActiveSwatchIdx(index);
    } else {
      const idx = swatches.findIndex(c => c.toLowerCase() === color.toLowerCase());
      if (idx !== -1) setActiveSwatchIdx(idx);
    }
    if (isEditingTextNow && textInputRef.current) {
      textCurrentColorRef.current = color;
      const ta = textInputRef.current;
      const start = ta.selectionStart ?? 0;
      const end = ta.selectionEnd ?? 0;
      if (start !== end) {
        const val = ta.value;
        const newColors = [...(charColorsRef.current || [])];
        while (newColors.length < val.length) {
          newColors.push(activeColorRef.current);
        }
        const sMin = Math.min(start, end);
        const sMax = Math.max(start, end);
        for (let i = sMin; i < sMax; i++) {
          newColors[i] = color;
        }
        charColorsRef.current = newColors;
        const editIdx = strokesRef.current.findIndex(s => s._editing);
        if (editIdx !== -1) {
          (strokesRef.current[editIdx] as TextStroke).charColors = newColors;
          redraw();
        }
      }
      syncTextBackdrop();
      ta.focus({ preventScroll: true });
    } else {
      applyColorToSelected(color);
    }
  };
  handleSelectColorRef.current = handleSelectColor;

  const handleOpenSwatchContextMenu = (idx: number, e: React.MouseEvent) => {
    e.preventDefault();
    setMenuTargetIdx(idx);
    setActiveSwatchIdx(idx);

    const menuWidth = 205;
    const menuHeight = 92;
    const margin = 12;

    const target = e.currentTarget as HTMLElement | null;
    const rect = target?.getBoundingClientRect?.();

    let x = e.clientX;
    let y = e.clientY;

    if (rect) {
      // Center horizontally over the swatch button
      x = rect.left + rect.width / 2 - menuWidth / 2;
      // Default to flipping upward above the swatch button if bottom edge clearance is insufficient
      if (rect.bottom + menuHeight + 8 > window.innerHeight - margin) {
        y = rect.top - menuHeight - 8;
      } else {
        y = rect.bottom + 8;
      }
    } else {
      // Fallback using raw cursor coords with upward flip
      if (y + menuHeight > window.innerHeight - margin) {
        y = y - menuHeight - 8;
      }
    }

    // Viewport bounds clamping
    if (x + menuWidth > window.innerWidth - margin) {
      x = window.innerWidth - menuWidth - margin;
    }
    if (x < margin) x = margin;

    if (y < margin) y = margin;
    if (y + menuHeight > window.innerHeight - margin) {
      y = window.innerHeight - menuHeight - margin;
    }

    setSwatchMenuPos({ x, y });
    setSwatchMenuOpen(true);
  };

  // Synchronize stroke size, highlighter size, and font size when element selection changes
  useEffect(() => {
    if (selectedIndices.length === 1) {
      const s = strokesRef.current[selectedIndices[0]];
      if (s) {
        if (s.type === 'text') {
          const fs = (s as TextStroke).fontSize ?? (s.size * 6 + 10);
          setFontSize(fs);
        } else if (s.type === 'highlighter') {
          setHighlighterSize(s.size);
          if (s.color) setHighlighterColor(s.color);
        } else {
          setStrokeSize(s.size);
        }
      }
    }
  }, [selectedIndices, setHighlighterSize, setHighlighterColor]);

  const handleChangeStrokeSize = (newSize: number) => {
    setStrokeSize(newSize);
    if (selectedIndicesRef.current.length > 0) {
      const nonTextIndices = selectedIndicesRef.current.filter(
        idx => strokesRef.current[idx]?.type !== 'text' && strokesRef.current[idx]?.type !== 'highlighter'
      );
      if (nonTextIndices.length > 0) {
        const before = JSON.parse(JSON.stringify(strokesRef.current));
        nonTextIndices.forEach(idx => {
          strokesRef.current[idx].size = newSize;
        });
        undoStackRef.current.push({
          type: 'clear',
          strokes: before,
        });
        redoStackRef.current = [];
        redraw();
        persistStrokes();
      }
    }
  };

  const handleChangeHighlighterSize = (newSize: number) => {
    const clamped = clampHighlighterSize(newSize);
    setHighlighterSize(clamped);
    if (selectedIndicesRef.current.length > 0) {
      const hlIndices = selectedIndicesRef.current.filter(
        idx => strokesRef.current[idx]?.type === 'highlighter'
      );
      if (hlIndices.length > 0) {
        const before = JSON.parse(JSON.stringify(strokesRef.current));
        hlIndices.forEach(idx => {
          strokesRef.current[idx].size = clamped;
        });
        undoStackRef.current.push({
          type: 'clear',
          strokes: before,
        });
        redoStackRef.current = [];
        redraw();
        persistStrokes();
      }
    }
  };

  const handleResetZoom = () => {
    saveViewportState(true);
    targetScaleRef.current = 1;
    zoomOriginXRef.current = viewport.w / 2;
    zoomOriginYRef.current = viewport.h / 2;
    if (!zoomRafIdRef.current) {
      zoomRafIdRef.current = requestAnimationFrame(animateZoom);
    }
  };

  const handleConvertText = (s: any) => {
    const before = JSON.parse(JSON.stringify(strokesRef.current));
    convertTextToMindMapRoot(s);
    undoStackRef.current.push({ type: 'clear', strokes: before });
    redoStackRef.current = [];
    persistStrokes();
    redraw();
    triggerToast('Converted text to Mind Map root');
  };

  return (
    <div 
      ref={whiteboardContainerRef}
      className="relative w-full h-full select-none overflow-hidden touch-none font-sans"
      onScroll={(e) => {
        e.currentTarget.scrollLeft = 0;
        e.currentTarget.scrollTop = 0;
      }}
    >
      
      {/* Video layer is hosted persistently at App level (PersistentMediaHost) so playback continues across tab switches */}

      {/* PDF Pages Layer (rendered underneath the whiteboard strokes) */}
      {isPdf && pdfDocId && pdfDoc && (
        <PdfLayer 
          ref={pdfLayerRef}
          pdfDoc={pdfDoc}
          pageLayouts={pageLayouts}
          panX={pdfTransform.panX}
          panY={pdfTransform.panY}
          scale={pdfTransform.scale}
          viewportW={viewport.w}
          viewportH={viewport.h}
          resolvedDark={resolvedDark}
        />
      )}

      {/* Classical Minimal PDF Loading Progress Bar */}
      {isPdf && (
        <PdfLoadingProgress
          loading={pdfLoading}
          progress={pdfProgress}
          error={pdfError}
          resolvedDark={resolvedDark}
        />
      )}

      {/* Primary HTML5 drawing canvas */}
      <canvas
        ref={canvasRef}
        width={viewport.w}
        height={viewport.h}
        style={{ WebkitTouchCallout: 'none' }}
        onPointerDown={(e) => {
          if (!elementsVisibleRef.current) {
            // Allow right-click pan and pan/zoom tool navigation while elements are hidden
            const isAllowedNavigation =
              e.button === 2 ||
              (e.button === 0 && (activeTool === 'pan' || activeTool === 'zoom' || spaceHeldRef.current));
            if (!isAllowedNavigation) {
              warnElementsHidden();
              return;
            }
          }
          if (isVideo && videoElementRef.current && !videoElementRef.current.paused) {
            if (activeTool !== 'select' && activeTool !== 'pan' && activeTool !== 'zoom') {
              videoElementRef.current.pause();
            }
          }
          handlePointerDown(e);
        }}
        onPointerMove={(e) => {
          const sp = getScreenPos(e);
          lastMouseWorldPosRef.current = screenToWorld(sp.x, sp.y);
          handlePointerMove(e);
        }}
        onPointerLeave={() => {
          lastMouseWorldPosRef.current = null;
          if (!isDragErasingRef.current && eraserHoverIdxRef.current !== null) {
            eraserHoverIdxRef.current = null;
            redraw({ cameraOnly: true });
          }
          if (canvasRef.current && !isRotatingRef.current && !isResizingRef.current) {
            canvasRef.current.style.cursor = '';
          }
        }}
        onPointerUp={(e) => {
          handlePointerUp(e);
          saveCurrentViewport();
        }}
        onPointerCancel={() => {
          if (longPressTimerRef.current) {
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
          if (isDragErasingRef.current || eraserHoverIdxRef.current !== null) {
            clearEraserState();
          }
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }
        }}
        onDrop={async (e) => {
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            const file = e.dataTransfer.files[0];
            if (file) {
              e.preventDefault();
              e.stopPropagation();
              const sp = getScreenPos(e);
              await handleSmartOpenFile(file, sp);
            }
          }
        }}
        onDoubleClick={(e) => {
          if (!elementsVisibleRef.current) return;
          handleDoubleClick(e);
        }}
        onClick={handleWhiteboardClick}
        onContextMenu={(e) => {
          e.preventDefault();
          if (panWasDragRef.current) return;

          if (elementsVisibleRef.current) {
            const canvas = canvasRef.current;
            if (canvas) {
              const ctx = canvas.getContext('2d');
              const sp = getScreenPos(e);
              const wp = screenToWorld(sp.x, sp.y);
              const hitIdx = hitTest(strokesRef.current, wp.x, wp.y, ctx);

              if (hitIdx !== -1) {
                if (!selectedIndicesRef.current.includes(hitIdx)) {
                  updateSelection([hitIdx]);
                  redraw();
                }
              }
            }
          }

          setContextMenuPos({ x: e.clientX, y: e.clientY });
        }}
        className={`absolute inset-0 z-10 cursor-crosshair ${isPdf || isVideo ? 'bg-transparent' : 'bg-[#F7F7F5] dark:bg-[#1C1C1E]'} ${getCanvasCursorClass()}`}
      />

      {/* Persian/English Typing Box overlay */}
      <TextEditorOverlay
        textBgRef={textBgRef}
        textInputRef={textInputRef}
        textBackdropRef={textBackdropRef}
        textPos={textPos}
        onKeyDown={handleTextOverlayKeyDown}
        onInput={handleTextOverlayInput}
        onKeyUp={syncTextBackdrop}
        onClick={syncTextBackdrop}
        onSelect={syncTextBackdrop}
        onFocus={syncTextBackdrop}
        onBlur={commitText}
      />

      {/* Table Cell Editor overlay */}
      <TableEditorOverlay
        table={activeTable}
        cell={editingCell}
        tempText={tempText}
        setTempText={setTempText}
        scale={viewport.scale}
        panX={viewport.panX}
        panY={viewport.panY}
        canvasRef={canvasRef}
        onKeyDown={handleCellNavigation}
        onCommit={commitCellEdit}
        onCancel={cancelCellEdit}
        onToggleHeader={toggleHeader}
        onUpdateTableStructure={updateTableStructure}
        isDark={resolvedDark}
        onBlur={blurTableEdit}
      />

      {/* Interactive PDF Audio Attachment Hotspot Layer (Rendered above Canvas at z-20) */}
      {isPdf && pdfDocId && audioAttachments && audioAttachments.length > 0 && (
        <PdfAudioOverlayLayer
          ref={pdfAudioLayerRef}
          audioAttachments={audioAttachments}
          pageLayouts={pageLayouts}
          panX={panXRef.current}
          panY={panYRef.current}
          scale={scaleRef.current}
          onPlay={handleAudioPlay}
          onContextMenu={handleOpenAudioContextMenu}
        />
      )}



      {/* Left Vertical Tool Palette (Photoshop-style) */}
      <LeftToolbar
        uiVisible={uiVisible}
        activeTool={activeTool}
        lastSelectedShape={lastSelectedShape}
        shortcuts={shortcuts}
        shapeMenuOpen={shapeMenuOpen}
        setShapeMenuOpen={setShapeMenuOpen}
        shapeMenuRef={shapeMenuRef}
        isFilledTextArmed={isFilledTextArmed}
        lastSelectedTextSubTool={lastSelectedTextSubTool}
        textBgColor={textBgColor}
        textMenuOpen={textMenuOpen}
        setTextMenuOpen={setTextMenuOpen}
        textMenuRef={textMenuRef}
        onSelectTool={handleSelectTool}
        onSelectFilledTextTool={handleSelectFilledTextTool}
        highlighterColor={highlighterColor}
        toolbarStyle={settings.toolbarStyle}
      />

      {/* Bottom Floating HUD Properties Bar */}
      <BottomHud
        uiVisible={uiVisible}
        isVideo={isVideo}
        swatches={swatches}
        activeColor={activeColor}
        onSelectColor={handleSelectColor}
        onOpenSwatchContextMenu={handleOpenSwatchContextMenu}
        activeTool={activeTool}
        isEditingText={Boolean(textPos)}
        strokeSize={strokeSize}
        onChangeStrokeSize={handleChangeStrokeSize}
        highlighterSize={highlighterSize}
        onChangeHighlighterSize={handleChangeHighlighterSize}
        highlighterColor={highlighterColor}
        fontSize={fontSize}
        onChangeFontSize={handleChangeFontSize}
        scaleState={scaleState}
        onResetZoom={handleResetZoom}
        selectedIndices={selectedIndices}
        strokes={strokesRef.current}
        onUndo={doUndo}
        onRedo={doRedo}
        onClearAction={handleClearAction}
        onOpenExportModal={() => setExportModalOpen(true)}
        toolbarStyle={settings.toolbarStyle}
      />

      {/* Audio Player HUD (PDF or Canvas) or PDF Navigation HUD */}
      {activeAudioAttachment ? (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 transition-opacity duration-300">
          <AudioPlayerHud
            key={`${tabId}-${activeAudioAttachment.id}`}
            tabId={tabId}
            attachment={activeAudioAttachment}
            mediaManager={mediaManager}
            onClose={handleCloseAudioPlayer}
            onToast={triggerToast}
          />
        </div>
      ) : isPdf && uiVisible && pageLayouts.length > 0 ? (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 transition-opacity duration-300">
          <PdfNavigationHud
            currentPage={currentPage}
            totalPages={pageLayouts.length}
            onPageChange={handleJumpToPdfPage}
            onOpenBookmarks={() => setPdfBookmarksModalOpen(true)}
            onZoomFit={() => handlePdfZoomFit()}
            onZoomWidth={handlePdfZoomWidth}
          />
        </div>
      ) : null}

      {/* Dedicated Video Player Floating Control HUD */}
      {isVideo && videoSrc && (
        <VideoPlayerHud
          videoRef={videoElementRef}
          videoTitle={videoFileName}
          bookmarks={videoBookmarks}
          onAddBookmark={handleAddVideoBookmark}
          onSelectBookmark={handleSelectVideoBookmark}
          onDeleteBookmark={handleDeleteVideoBookmark}
          onExportSnapshot={handleExportVideoSnapshot}
          onFitVideo={() => fitVideoToViewport()}
          onToggleFullscreen={handleToggleVideoFullscreen}
          isFullscreen={isVideoFullscreen}
          onToast={triggerToast}
          uiVisible={videoHudVisible && !pdfBookmarksModalOpen && !isMindMapPresenting}
          bookmarksDrawerOpen={isVideoBookmarksDrawerOpen}
          onToggleBookmarksDrawer={handleToggleVideoBookmarksDrawer}
          onCloseBookmarksDrawer={handleCloseVideoBookmarksDrawer}
          initialLoopA={persistentVideoSession?.loopA ?? null}
          initialLoopB={persistentVideoSession?.loopB ?? null}
          onLoopChange={(loopA, loopB) => mediaManager.setVideoLoopPoints(tabId, loopA, loopB)}
          mediaRevision={mediaManager.renderRevision}
        />
      )}

      {/* Transient Live Brush / Stroke Size Preview Dot (Shift + Scroll) */}
      <StrokeSizePreviewDot
        visible={strokeSizePreview.visible}
        x={strokeSizePreview.x}
        y={strokeSizePreview.y}
        size={strokeSizePreview.size}
        scale={strokeSizePreview.scale}
        color={strokePreviewColor}
        isDark={resolvedDark}
        viewportWidth={viewport.w}
        viewportHeight={viewport.h}
      />

      {/* Zero-Latency Internal Canvas Color Sampler */}
      {samplingTarget && (
        <CanvasColorSampler
          canvasRef={canvasRef}
          resolvedDark={resolvedDark}
          activeColor={samplingTarget === 'background' ? textBgColor : activeColor}
          target={samplingTarget}
          onSampleColor={handleCommitSampledColor}
          onCancel={handleCancelSampleColor}
        />
      )}

      {/* Whiteboard Modals, Dialogs, and Color Picker */}
      <WhiteboardModals
        swatchMenuOpen={swatchMenuOpen}
        setSwatchMenuOpen={setSwatchMenuOpen}
        swatchMenuPos={swatchMenuPos}
        swatches={swatches}
        menuTargetIdx={menuTargetIdx}
        updateSwatchAtIndex={updateSwatchAtIndex}
        activeColor={activeColor}
        setActiveColor={setActiveColor}
        highlighterColor={highlighterColor}
        setHighlighterColor={setHighlighterColor}
        onResetColors={handleResetColors}
        shortcutPanelOpen={shortcutPanelOpen}
        onCloseShortcutPanel={closeShortcutPanel}
        shortcuts={shortcuts}
        exportModalOpen={exportModalOpen}
        setExportModalOpen={setExportModalOpen}
        strokesRef={strokesRef}
        tabId={tabId}
        isPdf={isPdf}
        pdfDocId={pdfDocId}
        resolvedDark={resolvedDark}
        viewport={viewport}
        panX={panXRef.current}
        panY={panYRef.current}
        scale={scaleRef.current}
        selectedIdx={selectedIdx}
        setSelectedIdx={setSelectedIdx}
        selectedIdxRef={selectedIdxRef}
        updateSelection={updateSelection}
        undoStackRef={undoStackRef}
        redoStackRef={redoStackRef}
        redraw={redraw}
        persistStrokes={persistStrokes}
        canvasRef={canvasRef}
        activeColorRef={activeColorRef}
        strokeSize={strokeSize}
        clearConfirmOpen={clearConfirmOpen}
        setClearConfirmOpen={setClearConfirmOpen}
        pdfBookmarksModalOpen={pdfBookmarksModalOpen}
        setPdfBookmarksModalOpen={setPdfBookmarksModalOpen}
        pdfOutline={pdfOutline}
        currentPage={currentPage}
        totalPages={pageLayouts.length}
        onJumpToPdfPage={handleJumpToPdfPage}
        triggerToast={triggerToast}
      />

      {/* Google Gemini API Key Prompt Modal */}
      <AiApiKeyPromptModal
        isOpen={apiKeyPromptOpen}
        onClose={closeApiKeyPrompt}
        onSave={submitApiKeyPrompt}
        nodeTitle={pendingNodeTitle}
        initialKey={settings.geminiApiKey || ''}
      />

      {/* Context Menu Overlay */}
      <ContextMenu
        pos={contextMenuPos}
        onClose={() => setContextMenuPos(null)}
        selectedIndices={selectedIndices}
        strokes={strokesRef.current}
        onEditText={(idx) => openTextEdit(idx)}
        onGroup={doGroup}
        onUngroup={doUngroup}
        onBringToFront={bringToFront}
        onBringForward={bringForward}
        onSendBackward={sendBackward}
        onSendToBack={sendToBack}
        onCut={doCut}
        onCopy={doCopy}
        onPaste={(targetWorldPos) => {
          if (!elementsVisibleRef.current) {
            warnElementsHidden();
            return;
          }
          doPaste(targetWorldPos);
        }}
        onDuplicate={doDuplicate}
        onDelete={handleClearAction}
        screenToWorld={screenToWorld}
        onToggleHeader={toggleHeader}
        onUpdateTableStructure={updateTableStructure}
        editingCell={editingCell}
        editingTableId={editingTableId}
        isAiExpanding={isAiExpanding}
        onAiExpandMindMap={handleAiExpandMindMap}
        onAddChild={handleAddMindMapChild}
        onAddSibling={handleAddMindMapSibling}
        onApplyMindMapTheme={handleApplyMindMapTheme}
        onToggleCollapse={handleToggleMindMapCollapse}
        onConvertTextToMindMapRoot={handleConvertText}
        onStartPresentation={() => {
          const target = selectedIndices.length === 1 ? strokesRef.current[selectedIndices[0]] : null;
          handleStartMindMapPresentation(target);
        }}
        isVideo={isVideo && !!videoSrc}
        isVideoFullscreen={isVideoFullscreen}
        onStepVideoFrame={handleStepVideoFrame}
        onPinVideoFrame={handlePinCurrentVideoFrame}
        onToggleVideoBookmarks={handleToggleVideoBookmarksDrawer}
        onToggleVideoBookmarksTimeline={handleToggleVideoBookmarksDrawer}
        onCaptureVideoFrame={handleExportVideoSnapshot}
        onExportVideoSnapshot={handleExportVideoSnapshot}
        onFitVideoToScreen={() => fitVideoToViewport()}
        onToggleVideoFullscreen={handleToggleVideoFullscreen}
        uiVisible={uiVisible}
        onExitFullscreen={handleExitFullscreen}
      />

      {/* PDF Embedded Audio Context Menu Overlay */}
      <PdfAudioContextMenu
        pos={audioContextMenu.pos}
        attachment={audioContextMenu.attachment}
        onClose={handleCloseAudioContextMenu}
        onPlay={handleAudioPlay}
        onSave={handleAudioSave}
      />

      {/* Mind Map Presentation Navigation HUD */}
      {isMindMapPresenting && (
        <MindMapPresentationHud
          activeStep={activeMindMapStep}
          currentStepIndex={mindMapStepIndex}
          totalSteps={mindMapSteps.length}
          onNext={nextMindMapStep}
          onPrev={prevMindMapStep}
          onOverview={overviewMindMapStep}
          onExit={exitMindMapPresentation}
          onGoToStep={goToMindMapStep}
          isFullscreen={isPresentationFullscreen}
          onToggleFullscreen={handleTogglePresentationFullscreen}
        />
      )}

      {/* Toast Alert overlay notifications */}
      <div
        className={`fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-800/90 dark:bg-white/95 text-white dark:text-gray-900 font-semibold text-xs py-2 px-5 rounded-full shadow-lg border border-gray-700/50 dark:border-white/20 z-[400] pointer-events-none transition-all duration-200 ${
          showToast ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        {toastMsg}
      </div>
    </div>
  );
}
