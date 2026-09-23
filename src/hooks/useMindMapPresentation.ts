import { useState, useCallback, useEffect, useRef, RefObject } from 'react';
import { Stroke, TextStroke } from '../types';
import { 
  PresentationStep, 
  generateMindMapPresentationSteps, 
  calculateTargetViewport 
} from '../utils/mindmapPresentation';
import { layoutMindMapTree, getAllMindMapSubtreeIds } from '../utils/mindmap';

interface UseMindMapPresentationProps {
  strokes?: Stroke[];
  strokesRef?: RefObject<Stroke[]>;
  panXRef?: RefObject<number>;
  panYRef?: RefObject<number>;
  scaleRef?: RefObject<number>;
  panX?: number;
  panY?: number;
  scale?: number;
  animateToViewport: (target: { panX: number; panY: number; scale: number }) => void;
  canvasWidth?: number;
  canvasHeight?: number;
  redraw?: () => void;
  persistStrokes?: () => void;
}

export function useMindMapPresentation({
  strokes = [],
  strokesRef,
  panXRef,
  panYRef,
  scaleRef,
  panX = 0,
  panY = 0,
  scale = 1,
  animateToViewport,
  canvasWidth,
  canvasHeight,
  redraw,
  persistStrokes,
}: UseMindMapPresentationProps) {
  const [isPresenting, setIsPresenting] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [steps, setSteps] = useState<PresentationStep[]>([]);
  const [rootStroke, setRootStroke] = useState<Stroke | null>(null);

  // Store prior viewport before presentation started to restore upon exit
  const priorViewportRef = useRef<{ panX: number; panY: number; scale: number } | null>(null);
  
  // Snapshot of strokes before presentation to faithfully restore collapse states upon exit
  const prePresentationStrokesRef = useRef<Stroke[] | null>(null);

  const getWidth = useCallback(() => {
    return canvasWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1200);
  }, [canvasWidth]);

  const getHeight = useCallback(() => {
    return canvasHeight ?? (typeof window !== 'undefined' ? window.innerHeight : 800);
  }, [canvasHeight]);

  /**
   * Updates node collapse/reveal states up to the target presentation step (Progressive Disclosure).
   * Ensures the root and all ancestors of the target node are uncollapsed, while unvisited branches remain collapsed.
   */
  const syncProgressiveDisclosureForStep = useCallback((step: PresentationStep, targetIndex: number, stepList: PresentationStep[]) => {
    const currentStrokes = strokesRef?.current || strokes;
    if (!currentStrokes || currentStrokes.length === 0) return;

    const strokeMap = new Map<string, TextStroke>();
    currentStrokes.forEach(s => {
      if (s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).id) {
        strokeMap.set((s as TextStroke).id!, s as TextStroke);
      }
    });

    const rootNode = step.nodeId ? (strokeMap.get(step.nodeId)?.mindMapId ? strokeMap.get(strokeMap.get(step.nodeId)!.mindMapId!) : null) : null;
    const treeRootId = rootNode?.id || (step.nodeId ? strokeMap.get(step.nodeId)?.id : null) || (rootStroke as TextStroke | null)?.id;

    if (!treeRootId) return;

    // Determine all node IDs that should be expanded up to this step
    const nodesToExpand = new Set<string>();

    if (step.type === 'overview-end') {
      // At summary overview, reveal the entire tree
      const allTreeIds = getAllMindMapSubtreeIds(treeRootId, currentStrokes);
      allTreeIds.forEach(id => nodesToExpand.add(id));
    } else {
      // Always expand root
      nodesToExpand.add(treeRootId);

      // Collect all nodes traversed up to targetIndex
      for (let i = 0; i <= targetIndex; i++) {
        const pastStep = stepList[i];
        if (pastStep && pastStep.nodeId) {
          nodesToExpand.add(pastStep.nodeId);

          // Expand all ancestors of past steps as well
          let curr = strokeMap.get(pastStep.nodeId);
          while (curr && curr.parentId) {
            nodesToExpand.add(curr.parentId);
            curr = strokeMap.get(curr.parentId);
          }
        }
      }
    }

    // Apply isCollapsed flags
    strokeMap.forEach(n => {
      if (n.mindMapId === treeRootId || n.id === treeRootId) {
        if (n.childIds && n.childIds.length > 0) {
          n.isCollapsed = !nodesToExpand.has(n.id!);
        }
      }
    });

    // Re-layout tree with newly collapsed/expanded branches
    layoutMindMapTree(treeRootId, currentStrokes);
    redraw?.();
  }, [strokesRef, strokes, rootStroke, redraw]);

  // Navigate to a specific step
  const navigateToStep = useCallback((index: number, stepList: PresentationStep[] = steps) => {
    if (stepList.length === 0) return;
    const boundedIndex = Math.max(0, Math.min(index, stepList.length - 1));
    const step = stepList[boundedIndex];
    if (!step) return;

    setCurrentStepIndex(boundedIndex);

    // Progressive Disclosure: expand branches incrementally as we move through the presentation
    syncProgressiveDisclosureForStep(step, boundedIndex, stepList);

    // Re-calculate target bounding box after layout adjustment
    const currentStrokes = strokesRef?.current || strokes;
    const refreshed = generateMindMapPresentationSteps(currentStrokes, rootStroke);
    const freshStep = refreshed.steps.find(s => s.id === step.id) || refreshed.steps[boundedIndex] || step;

    const w = getWidth();
    const h = getHeight();

    // Custom padding based on step type
    const paddingRatio = (freshStep.type === 'overview-start' || freshStep.type === 'overview-end') ? 0.15 : 0.28;
    const target = calculateTargetViewport(freshStep.box, w, h, paddingRatio);

    animateToViewport(target);
  }, [steps, strokesRef, strokes, rootStroke, getWidth, getHeight, animateToViewport, syncProgressiveDisclosureForStep]);

  // Start presentation from target stroke or first available mind map root
  const startPresentation = useCallback((targetStroke?: Stroke | null) => {
    const currentStrokes = strokesRef?.current || strokes || [];
    const { steps: generatedSteps, rootStroke: root } = generateMindMapPresentationSteps(currentStrokes, targetStroke);
    
    if (generatedSteps.length === 0 || !root) {
      return false;
    }

    // Capture current camera before changing
    const currentPanX = panXRef?.current ?? panX ?? 0;
    const currentPanY = panYRef?.current ?? panY ?? 0;
    const currentScale = scaleRef?.current ?? scale ?? 1;
    priorViewportRef.current = { panX: currentPanX, panY: currentPanY, scale: currentScale };

    // Deep clone pre-presentation strokes state for restoration upon exit
    prePresentationStrokesRef.current = JSON.parse(JSON.stringify(currentStrokes));

    // Progressive Disclosure initialization: collapse all nodes except the root initially
    const strokeMap = new Map<string, TextStroke>();
    currentStrokes.forEach(s => {
      if (s.type === 'text' && (s as TextStroke).isMindMap && (s as TextStroke).id) {
        strokeMap.set((s as TextStroke).id!, s as TextStroke);
      }
    });

    strokeMap.forEach(n => {
      if ((n.mindMapId === root.id || n.id === root.id) && n.childIds && n.childIds.length > 0) {
        n.isCollapsed = n.id !== root.id; // Root starts uncollapsed, all children collapsed
      }
    });

    layoutMindMapTree(root.id!, currentStrokes);
    redraw?.();

    setSteps(generatedSteps);
    setRootStroke(root);
    setIsPresenting(true);

    // If a specific non-root node was selected, find its step index; otherwise start at 0
    let initialIndex = 0;
    if (targetStroke && targetStroke.id !== root.id) {
      const targetNodeId = (targetStroke as TextStroke).mindMapId || targetStroke.id;
      const matchIdx = generatedSteps.findIndex(s => s.strokeId === targetStroke.id || (targetNodeId && s.nodeId === targetNodeId));
      if (matchIdx !== -1) {
        initialIndex = matchIdx;
      }
    }

    navigateToStep(initialIndex, generatedSteps);
    return true;
  }, [strokes, strokesRef, panX, panY, scale, panXRef, panYRef, scaleRef, navigateToStep, redraw]);

  // Exit presentation and restore previous camera and stroke collapse states
  const exitPresentation = useCallback(() => {
    setIsPresenting(false);

    // Restore original stroke collapse states and layouts
    if (prePresentationStrokesRef.current && strokesRef?.current) {
      const originalStrokes = prePresentationStrokesRef.current;
      strokesRef.current.length = 0;
      strokesRef.current.push(...originalStrokes);
      prePresentationStrokesRef.current = null;

      if (rootStroke && (rootStroke as TextStroke).id) {
        layoutMindMapTree((rootStroke as TextStroke).id!, strokesRef.current);
      }

      redraw?.();
      persistStrokes?.();
    }

    if (priorViewportRef.current) {
      animateToViewport(priorViewportRef.current);
      priorViewportRef.current = null;
    }
  }, [animateToViewport, strokesRef, rootStroke, redraw, persistStrokes]);

  // Next step
  const nextStep = useCallback(() => {
    if (!isPresenting || steps.length === 0) return;
    if (currentStepIndex < steps.length - 1) {
      navigateToStep(currentStepIndex + 1);
    }
  }, [isPresenting, steps, currentStepIndex, navigateToStep]);

  // Previous step
  const prevStep = useCallback(() => {
    if (!isPresenting || steps.length === 0) return;
    if (currentStepIndex > 0) {
      navigateToStep(currentStepIndex - 1);
    }
  }, [isPresenting, steps, currentStepIndex, navigateToStep]);

  // Jump to start overview
  const goToOverview = useCallback(() => {
    if (!isPresenting || steps.length === 0) return;
    // If currently at overview, go to step 1 (root), otherwise go to step 0
    if (currentStepIndex === 0) {
      navigateToStep(1);
    } else {
      navigateToStep(0);
    }
  }, [isPresenting, steps, currentStepIndex, navigateToStep]);

  // Current active step
  const activeStep = isPresenting && steps.length > 0 ? steps[currentStepIndex] : null;

  return {
    isPresenting,
    currentStepIndex,
    totalSteps: steps.length,
    activeStep,
    steps,
    rootStroke,
    startPresentation,
    exitPresentation,
    nextStep,
    prevStep,
    navigateToStep,
    goToOverview,
  };
}
